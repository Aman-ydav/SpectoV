// Integration tests for Milestone 3 (approvals execute, stats, audit summary): the real Express app against an in-memory MongoDB.
// No network: every AI provider here is a fake. Run: npm test
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "a".repeat(48);
process.env.REFRESH_TOKEN_SECRET = "b".repeat(48);
process.env.CLIENT_URL = "http://localhost:5173";
// Make sure no real provider could ever be reached from the tests, whatever is in server/.env
for (const k of ["GROQ_API_KEY", "GROQ_MODEL", "GEMINI_API_KEY", "GEMINI_MODEL", "OPENROUTER_API_KEY", "OPENROUTER_MODEL"]) process.env[k] = "";

let mongod, server, base, mongoose;
let M = {}; // lazily imported modules

class Jar {
    cookies = new Map();
    store(res) {
        for (const line of res.headers.getSetCookie()) {
            const [pair, ...attrs] = line.split(";").map((s) => s.trim());
            const [name, ...v] = pair.split("=");
            const value = v.join("=");
            const path = attrs.find((a) => a.toLowerCase().startsWith("path="))?.slice(5) ?? "/";
            if (!value || attrs.some((a) => /^max-age=0$/i.test(a)) || /expires=thu, 01 jan 1970/i.test(line)) this.cookies.delete(name);
            else this.cookies.set(name, { value, path });
        }
    }
    headerFor(url) {
        const p = new URL(url).pathname;
        return [...this.cookies.entries()].filter(([, c]) => p.startsWith(c.path)).map(([n, c]) => `${n}=${c.value}`).join("; ");
    }
}

async function call(method, path, { body, jar, headers = {} } = {}) {
    const url = `${base}/api/v1${path}`;
    const h = { "X-Requested-With": "dwim-web", ...headers };
    if (body !== undefined) h["Content-Type"] = "application/json";
    const cookie = jar?.headerFor(url);
    if (cookie) h.Cookie = cookie;
    const res = await fetch(url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    jar?.store(res);
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* csv */ }
    return { status: res.status, json, text, headers: res.headers, data: json?.data };
}

// A fresh user = a fresh seeded workspace, so tests never disturb each other's data
async function newUser(label) {
    const jar = new Jar();
    const r = await call("POST", "/auth/signup", { jar, body: { name: "Test User", email: `${label}@example.com`, password: "correct-horse-9", acceptTerms: true } });
    assert.equal(r.status, 201, `signup ${label}`);
    return jar;
}
const viewAs = (jar, role) => call("POST", "/workspaces/current/view-as", { jar, body: { role } });
const plan = async (jar, text, context) => call("POST", "/intents/plan", { jar, body: { text, ...(context ? { context } : {}) } });
const startRun = (jar, id, mode = "all") => call("POST", `/intents/${id}/run`, { jar, body: { mode } });
const advance = (jar, id) => call("POST", `/intents/${id}/advance`, { jar });

// What the browser would report after doing a UI step on the real screen
async function perform(jar, step) {
    const a = step.args;
    switch (step.action) {
        case "nav.go": return { pathname: a.page === "overview" ? "/app" : `/app/${a.page}` };
        case "payments.filter": {
            const keys = ["status", "q", "from", "to", "minAmountPaise", "maxAmountPaise"];
            const params = Object.fromEntries(keys.filter((k) => a[k] !== undefined).map((k) => [k, String(a[k])]));
            const total = (await call("GET", `/payments?${new URLSearchParams({ ...params, limit: "1" })}`, { jar })).data.total;
            return { pathname: "/app/payments", params, total };
        }
        case "payments.open": return { openId: a.paymentId, hasLogs: true };
        case "customers.search": return { pathname: "/app/customers", params: { q: a.q } };
        case "reports.show": return { pathname: "/app/reports" };
        default: throw new Error(`no performer for ${step.action}`);
    }
}

// Plays the client: keep advancing, and perform each UI step the server hands over
async function drive(jar, id) {
    let run = (await advance(jar, id)).data.run;
    for (let guard = 0; guard < 60; guard++) {
        if (run.status !== "running") return run;
        if (run.awaiting) {
            const step = run.steps[run.awaiting.stepIndex];
            const observed = await perform(jar, step);
            run = (await call("POST", `/intents/${id}/steps/${step.index}/report`, { jar, body: { ok: true, observed } })).data.run;
        } else {
            run = (await advance(jar, id)).data.run;
        }
    }
    throw new Error("run did not finish");
}
async function planAndRun(jar, text, mode = "all") {
    const p = await plan(jar, text);
    assert.equal(p.status, 201, `plan "${text}": ${p.json?.message}`);
    const started = await startRun(jar, p.data.run.id, mode);
    assert.equal(started.status, 200, `run "${text}": ${started.json?.message}`);
    return drive(jar, p.data.run.id);
}

// Fake AI provider: records what it was sent
const fake = (name, handler) => {
    const p = {
        name,
        calls: 0,
        seen: [],
        isConfigured: () => true,
        async call({ messages }) {
            p.calls += 1;
            p.seen.push(messages);
            return handler(p.calls, messages);
        },
    };
    return p;
};
const planJson = (steps, summary = "Test plan") => JSON.stringify({ summary, steps });
const ODD = "tidy up the books for me"; // something the built-in planner doesn't understand, so the AI chain is asked

before(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongod.getUri("dwim_test_m3");
    await (await import("../src/config/db.js")).connectDB();
    ({ default: mongoose } = await import("mongoose"));
    M = {
        ...(await import("../src/intent/config.js")),
        ...(await import("../src/intent/llm/provider.js")),
        ...(await import("../src/intent/planner/local.js")),
        ...(await import("../src/intent/planner/prompt.js")),
        ...(await import("../src/intent/privacy.js")),
        ...(await import("../src/intent/resolver.js")),
        ...(await import("../src/intent/audit.js")),
        ...(await import("../src/intent/golden.js")),
        ...(await import("../src/intent/registry.js")),
        Payment: (await import("../src/models/payment.model.js")).Payment,
        Refund: (await import("../src/models/refund.model.js")).Refund,
        Approval: (await import("../src/models/approval.model.js")).Approval,
        Customer: (await import("../src/models/customer.model.js")).Customer,
        IntentRun: (await import("../src/models/intentRun.model.js")).IntentRun,
        AuditEvent: (await import("../src/models/auditEvent.model.js")).AuditEvent,
        Workspace: (await import("../src/models/workspace.model.js")).Workspace,
        User: (await import("../src/models/user.model.js")).User,
        Membership: (await import("../src/models/membership.model.js")).Membership,
        ...(await import("../src/intent/approvals.js")),
        ...(await import("../src/utils/dates.js")),
        FAILURE_CODES: (await import("../src/constants.js")).FAILURE_CODES,
    };
    // No sleeping in tests, and a clock we can move
    M.engineConfig.retryDelaysMs = [0, 0];
    M.engineConfig.gatewayDelayMs = 0;
    M.engineConfig.llmRetryDelayMs = 0;
    M.setProviders([]);
    const { app } = await import("../src/app.js");
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    server?.close();
    await mongoose?.disconnect();
    await mongod?.stop();
});

const wsOf = async (jar) => (await call("GET", "/auth/me", { jar })).data.workspace.id;
const paymentBy = async (jar, name, amountPaise) => {
    const ws = await wsOf(jar);
    const c = await M.Customer.findOne({ workspaceId: ws, name });
    return M.Payment.findOne({ workspaceId: ws, customerId: c._id, amountPaise }).sort({ createdAt: -1 }); // newest first
};


// A second person in the owner's workspace (their default workspace becomes the owner's)
async function addMember(ownerJar, label, role) {
    const jar = await newUser(label);
    const owner = await wsOf(ownerJar);
    const user = await M.User.findOne({ email: `${label}@example.com` });
    await M.Membership.create({ workspaceId: owner, userId: user._id, role });
    await M.User.updateOne({ _id: user._id }, { $set: { defaultWorkspaceId: owner } });
    return { jar, user };
}
const approvalFor = (runId) => M.Approval.findOne({ runId });
const decide = (jar, id, decision, reason) => call("POST", `/approvals/${id}/decide`, { jar, body: { decision, ...(reason ? { reason } : {}) } });

// Support asks for Karan's over-limit refund; returns the finished (partial) run
async function supportRequestsKaran(ownerJar, text = "Refund Karan's ₹9,200 payment") {
    await viewAs(ownerJar, "support");
    const done = await planAndRun(ownerJar, text);
    await viewAs(ownerJar, "admin");
    return done;
}

describe("approving a refund executes it", () => {
    it("support asks, a second admin approves: the refund is issued, verified, audited, and the run completes", async () => {
        const jar = await newUser("m3approve");
        const { jar: admin2, user: admin2User } = await addMember(jar, "m3approve-admin2", "admin");
        const done = await supportRequestsKaran(jar);
        assert.equal(done.status, "partial");
        assert.equal(done.steps[0].status, "approval_requested");
        const approval = await approvalFor(done.id);
        assert.equal(approval.status, "pending");

        const r = await decide(admin2, approval._id.toString(), "approved", "Looks fine");
        assert.equal(r.status, 200);
        assert.equal(r.data.approval.status, "approved");
        assert.equal(r.data.approval.execution.status, "succeeded");
        assert.match(r.data.approval.execution.message, /^Refunded ₹9,200 on PAY-/);
        assert.ok(r.data.approval.execution.refundId);

        const karan = await paymentBy(jar, "Karan Shah", 920000);
        assert.equal(karan.status, "refunded");
        assert.equal(karan.refundedPaise, 920000);
        const refund = await M.Refund.findOne({ idempotencyKey: `approval:${approval._id}` });
        assert.ok(refund && refund.status === "succeeded" && refund.amountPaise === 920000);
        assert.equal(refund.paymentId.toString(), karan._id.toString());

        // the run that asked is now complete
        const run = (await call("GET", `/intents/${done.id}`, { jar })).data;
        assert.equal(run.run.status, "succeeded");
        assert.equal(run.run.outcome.headline, "All steps done");
        assert.equal(run.run.steps[0].status, "succeeded");
        assert.equal(run.run.steps[0].verification.ok, true);
        assert.equal(run.run.steps[0].result._undo, undefined, "undo data never leaves the server");
        const types = run.receipt.map((e) => e.type);
        for (const t of ["approval.requested", "approval.decided", "step.executed", "step.verified"]) assert.ok(types.includes(t), `receipt has ${t}`);

        // the audit trail still verifies and the deciding admin is the actor
        const events = await M.AuditEvent.find({ runId: done.id, type: { $in: ["approval.decided", "step.executed", "step.verified"] } }).sort({ seq: 1 });
        assert.deepEqual(events.map((e) => e.type), ["approval.decided", "step.executed", "step.verified"]);
        assert.ok(events.every((e) => e.actorId.equals(admin2User._id)));
        assert.equal(events[0].status, "approved");
        assert.ok(!JSON.stringify(events.map((e) => e.argsMasked)).includes("Karan"), "no customer name in the audit trail");
        const verify = await call("GET", "/audit/verify", { jar: admin2 });
        assert.equal(verify.data.ok, true);

        // the DTO is stable when read again
        const again = await call("GET", "/approvals?status=approved", { jar: admin2 });
        assert.equal(again.data.items.find((a) => a.id === approval._id.toString()).execution.status, "succeeded");
    });

    it("rejecting records it on the run and refunds nothing", async () => {
        const jar = await newUser("m3reject");
        const { jar: admin2 } = await addMember(jar, "m3reject-admin2", "admin");
        const done = await supportRequestsKaran(jar, "Refund Karan's ₹9,200 payment and Neha's ₹1,850 one");
        assert.equal(done.outcome.headline, "1 refund done, 1 waiting for approval");
        const approval = await approvalFor(done.id);

        const r = await decide(admin2, approval._id.toString(), "rejected", "Outside the window");
        assert.equal(r.status, 200);
        assert.equal(r.data.approval.status, "rejected");
        assert.equal(r.data.approval.execution, null);
        assert.equal(await M.Refund.countDocuments({ idempotencyKey: `approval:${approval._id}` }), 0);
        const karan = await paymentBy(jar, "Karan Shah", 920000);
        assert.equal(karan.status, "succeeded");
        assert.equal(karan.refundedPaise, 0);

        const run = (await call("GET", `/intents/${done.id}`, { jar })).data.run;
        assert.equal(run.status, "partial");
        assert.equal(run.steps[0].status, "blocked");
        assert.match(run.steps[0].decision.reason, /^Rejected by /);
        assert.equal(run.outcome.headline, "1 refund done, 1 rejected");
        const decided = await M.AuditEvent.findOne({ runId: done.id, type: "approval.decided" });
        assert.equal(decided.status, "rejected");
        assert.equal((await call("GET", "/audit/verify", { jar: admin2 })).data.ok, true);
    });

    it("chaos on: approving never 5xx, the approval stays approved with a failed execution and nothing is refunded", async () => {
        const jar = await newUser("m3chaos");
        const { jar: admin2 } = await addMember(jar, "m3chaos-admin2", "admin");
        assert.equal((await call("PATCH", "/workspaces/current/chaos", { jar, body: { enabled: true } })).status, 200);
        const done = await supportRequestsKaran(jar);
        const approval = await approvalFor(done.id);

        const r = await decide(admin2, approval._id.toString(), "approved");
        assert.equal(r.status, 200);
        assert.equal(r.data.approval.status, "approved");
        assert.equal(r.data.approval.execution.status, "failed");
        assert.match(r.data.approval.execution.message, /gateway isn't responding\. Nothing was refunded\./);
        assert.equal(await M.Refund.countDocuments({ idempotencyKey: `approval:${approval._id}` }), 0);
        const karan = await paymentBy(jar, "Karan Shah", 920000);
        assert.equal(karan.status, "succeeded");
        assert.equal(karan.refundedPaise, 0);

        const run = (await call("GET", `/intents/${done.id}`, { jar })).data.run;
        assert.equal(run.steps[0].status, "failed");
        assert.equal(run.steps[0].error.code, "APPROVED_REFUND_FAILED");
        assert.equal(run.status, "partial");
        const types = (await M.AuditEvent.find({ runId: done.id }).sort({ seq: 1 })).map((e) => e.type);
        assert.ok(types.includes("step.retried") && types.includes("step.failed"));
        assert.equal((await call("GET", "/audit/verify", { jar: admin2 })).data.ok, true);
    });

    it("a payment that is no longer refundable fails the execution in plain words", async () => {
        const jar = await newUser("m3gone");
        const { jar: admin2 } = await addMember(jar, "m3gone-admin2", "admin");
        const done = await supportRequestsKaran(jar);
        const approval = await approvalFor(done.id);
        const karan = await paymentBy(jar, "Karan Shah", 920000);
        await M.Payment.updateOne({ _id: karan._id }, { $set: { status: "refunded", refundedPaise: 920000 } }); // someone else refunded it meanwhile
        const r = await decide(admin2, approval._id.toString(), "approved");
        assert.equal(r.status, 200);
        assert.equal(r.data.approval.execution.status, "failed");
        assert.match(r.data.approval.execution.message, /already fully refunded\. Nothing was refunded\./);
        assert.equal(await M.Refund.countDocuments({ idempotencyKey: `approval:${approval._id}` }), 0);
    });

    it("deciding twice is a 409, your own request is a 403, a viewer is a 403", async () => {
        const jar = await newUser("m3rules");
        const { jar: admin2 } = await addMember(jar, "m3rules-admin2", "admin");
        const { jar: viewer } = await addMember(jar, "m3rules-viewer", "viewer");
        const done = await supportRequestsKaran(jar);
        const id = (await approvalFor(done.id))._id.toString();

        assert.equal((await decide(jar, id, "approved")).status, 403, "the requester can't approve their own request");
        assert.equal((await decide(viewer, id, "approved")).status, 403, "a viewer can't decide");
        assert.equal((await decide(admin2, id, "approved")).status, 200);
        assert.equal((await decide(admin2, id, "approved")).status, 409);
        assert.equal((await decide(admin2, id, "rejected")).status, 409);
        assert.equal(await M.Refund.countDocuments({ idempotencyKey: `approval:${id}` }), 1);
    });

    it("running the settlement again can't refund twice (idempotency key)", async () => {
        const jar = await newUser("m3idem");
        const { jar: admin2, user: admin2User } = await addMember(jar, "m3idem-admin2", "admin");
        const done = await supportRequestsKaran(jar);
        const approval = await approvalFor(done.id);
        assert.equal((await decide(admin2, approval._id.toString(), "approved")).status, 200);

        const decided = await M.Approval.findById(approval._id).lean();
        const ws = await M.Workspace.findById(decided.workspaceId);
        const ctx = { workspace: ws, user: admin2User, role: "admin", permissions: ["approvals:decide"], requestId: "replay" };
        await M.settleApproval(ctx, decided);
        await M.settleApproval(ctx, decided);

        const karan = await paymentBy(jar, "Karan Shah", 920000);
        assert.equal(karan.refundedPaise, 920000, "refunded exactly once");
        assert.equal(await M.Refund.countDocuments({ paymentId: karan._id, status: "succeeded" }), 1);
        const stored = await M.Approval.findById(approval._id).lean();
        assert.equal(stored.execution.status, "succeeded");
    });

    it("a seeded approval (no run) executes too", async () => {
        const jar = await newUser("m3seeded");
        const { jar: admin2 } = await addMember(jar, "m3seeded-admin2", "admin");
        const queue = await call("GET", "/approvals?status=pending", { jar: admin2 });
        const karanReq = queue.data.items.find((a) => a.summary.includes("Karan Shah"));
        assert.ok(karanReq, "the seeded Karan request is waiting");
        const r = await decide(admin2, karanReq.id, "approved", "Verified with the customer");
        assert.equal(r.status, 200);
        assert.equal(r.data.approval.execution.status, "succeeded");
        const karan = await paymentBy(jar, "Karan Shah", 920000);
        assert.equal(karan.status, "refunded");
        // the other seeded request refers to a payment that may or may not be refundable: either way no 5xx
        const other = queue.data.items.find((a) => a.id !== karanReq.id);
        const r2 = await decide(admin2, other.id, "approved");
        assert.equal(r2.status, 200);
        assert.ok(["succeeded", "failed"].includes(r2.data.approval.execution.status));
    });
});

describe("clicks saved: GET /intents/stats", () => {
    it("counts only runs that delivered, in the workspace timezone, zero-filled for 7 days", async () => {
        const jar = await newUser("m3stats");
        const empty = (await call("GET", "/intents/stats", { jar })).data;
        assert.equal(empty.runs, 0);
        assert.equal(empty.last7.length, 7);
        assert.ok(empty.last7.every((d) => d.runs === 0 && d.saved === 0));

        const a = await planAndRun(jar, "Find why Priya's payment failed"); // 3 + 2 = 5 clicks by hand
        const b = await planAndRun(jar, "Refund Neha's ₹1,850 payment"); // 5 clicks by hand
        assert.equal(a.status, "succeeded");
        assert.equal(b.status, "succeeded");
        assert.equal(a.clicks.manual, 5);
        assert.equal(b.clicks.manual, 5);
        const never = await plan(jar, "Go to approvals"); // planned, never run: must not count
        const cancelled = await plan(jar, "Go to reports");
        await call("POST", `/intents/${cancelled.data.run.id}/cancel`, { jar });
        assert.ok(never.data.run);

        const s = (await call("GET", "/intents/stats", { jar })).data;
        assert.equal(s.scope, "workspace", "the owner is an admin");
        assert.equal(s.runs, 2);
        assert.equal(s.succeeded, 2);
        assert.equal(s.partial, 0);
        assert.equal(s.rolledBack, 0);
        assert.deepEqual(s.clicks, { manual: 10, dwim: 2, saved: 8 });
        assert.equal(s.last7.length, 7);
        const ws = await M.Workspace.findById(await wsOf(jar));
        const today = M.ymdInTz(new Date(), ws.timezone);
        assert.equal(s.last7[6].date, today);
        assert.equal(s.last7[0].date, M.addDaysYmd(today, -6));
        assert.deepEqual(s.last7[6], { date: today, runs: 2, saved: 8 });
        assert.ok(s.last7.slice(0, 6).every((d) => d.runs === 0 && d.saved === 0));
        const top = Object.fromEntries(s.topActions.map((t) => [t.action, t]));
        assert.equal(top["payments.refund"].count, 1);
        assert.equal(top["payments.refund"].title, "Refund a payment");
        assert.ok(s.topActions.length <= 5);
    });

    it("'you' versus 'workspace', and a rolled-back run saves nothing", async () => {
        const jar = await newUser("m3scope");
        const { jar: support } = await addMember(jar, "m3scope-support", "support");
        const { jar: viewer } = await addMember(jar, "m3scope-viewer", "viewer");
        await planAndRun(jar, "Find why Priya's payment failed"); // owner (admin): 5 clicks
        await planAndRun(support, "Refund Neha's ₹1,850 payment"); // support: 5 clicks

        const mine = (await call("GET", "/intents/stats", { jar: support })).data;
        assert.equal(mine.scope, "you");
        assert.deepEqual([mine.runs, mine.clicks.saved], [1, 4]);
        const all = (await call("GET", "/intents/stats", { jar })).data;
        assert.equal(all.scope, "workspace");
        assert.deepEqual([all.runs, all.clicks.saved], [2, 8]);
        const none = (await call("GET", "/intents/stats", { jar: viewer })).data;
        assert.deepEqual([none.scope, none.runs, none.clicks.saved], ["you", 0, 0]);

        // owner viewing as support only sees their own runs (privileges only go down)
        await viewAs(jar, "support");
        assert.equal((await call("GET", "/intents/stats", { jar })).data.scope, "you");
        await viewAs(jar, "admin");

        // a rolled-back run counts as run but saves nothing
        assert.equal((await call("PATCH", "/workspaces/current/chaos", { jar, body: { enabled: true } })).status, 200);
        const rb = await planAndRun(jar, "Refund Kavya's ₹1,250 payment, add a note and notify the customer");
        assert.equal(rb.status, "rolled_back");
        const after = (await call("GET", "/intents/stats", { jar })).data;
        assert.equal(after.runs, 3);
        assert.equal(after.rolledBack, 1);
        assert.equal(after.clicks.saved, 8, "unchanged by the rolled-back run");
    });
});

describe("audit: filter, summary, export", () => {
    it("filters by type, summarises, stays formula-safe, and is admin-only", async () => {
        const jar = await newUser("m3audit");
        const { jar: support } = await addMember(jar, "m3audit-support", "support");
        await planAndRun(jar, "Find why Priya's payment failed");

        const decided = await call("GET", "/audit?type=run.completed&limit=100", { jar });
        assert.equal(decided.status, 200);
        assert.ok(decided.data.items.length >= 1 && decided.data.items.every((e) => e.type === "run.completed"));
        assert.equal((await call("GET", "/audit?type=Nope!", { jar })).status, 422);

        const sum = (await call("GET", "/audit/summary", { jar })).data;
        const ver = (await call("GET", "/audit/verify", { jar })).data;
        assert.ok(sum.count >= 5);
        assert.equal(sum.count, ver.count);
        assert.equal(sum.headHash, ver.headHash);
        assert.ok(new Date(sum.firstTs) <= new Date(sum.lastTs));

        // a hostile summary can't turn into a spreadsheet formula
        const ws = await M.Workspace.findById(await wsOf(jar));
        await M.appendAudit({ workspace: ws, user: null, requestId: "t" }, { type: "run.planned", status: "x", summary: '=HYPERLINK("http://evil")' });
        const csv = await call("GET", "/audit/export.csv", { jar });
        assert.equal(csv.status, 200);
        assert.ok(csv.text.includes("'=HYPERLINK"), "prefixed with an apostrophe");
        assert.ok(!/(^|,)=HYPERLINK/m.test(csv.text));

        assert.equal((await call("GET", "/audit/summary", { jar: support })).status, 403);
        assert.equal((await call("GET", "/audit?type=run.completed", { jar: support })).status, 403);
        assert.equal((await call("GET", "/audit/summary")).status, 401);
    });
});
