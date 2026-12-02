// Integration test for Milestone 1: boots the real Express app against an in-memory MongoDB and
// exercises cookie auth, role permissions, workspace scoping, seeded data and edge cases.
// Run: npm test   (first run downloads a MongoDB binary once)
import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "a".repeat(48);
process.env.REFRESH_TOKEN_SECRET = "b".repeat(48);
process.env.CLIENT_URL = "http://localhost:5173";
// This suite checks the "Google not configured" path, so it must not pick up a real client id from server/.env
process.env.GOOGLE_CLIENT_ID = "";

let mongod, server, base, mongoose, RefreshToken, Payment, Workspace;

// A minimal browser-like cookie jar that honours Path, so the narrow refresh-cookie path is really tested
class Jar {
    cookies = new Map();
    store(res) {
        for (const line of res.headers.getSetCookie()) {
            const [pair, ...attrs] = line.split(";").map((s) => s.trim());
            const [name, ...v] = pair.split("=");
            const value = v.join("=");
            const path = attrs.find((a) => a.toLowerCase().startsWith("path="))?.slice(5) ?? "/";
            if (!value || attrs.some((a) => /^max-age=0$/i.test(a)) || /expires=thu, 01 jan 1970/i.test(line)) this.cookies.delete(name);
            else this.cookies.set(name, { value, path, raw: line });
        }
    }
    headerFor(url) {
        const p = new URL(url).pathname;
        return [...this.cookies.entries()].filter(([, c]) => p.startsWith(c.path)).map(([n, c]) => `${n}=${c.value}`).join("; ");
    }
}

async function call(method, path, { body, jar, headers = {}, csrf = true } = {}) {
    const url = `${base}/api/v1${path}`;
    const h = { ...headers };
    if (csrf) h["X-Requested-With"] = "dwim-web";
    if (body !== undefined) h["Content-Type"] = "application/json";
    const cookie = jar?.headerFor(url);
    if (cookie) h.Cookie = cookie;
    const res = await fetch(url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    jar?.store(res);
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* csv etc. */ }
    return { status: res.status, json, text, headers: res.headers, data: json?.data };
}

const good = { name: "Maya Rao", email: "maya@example.com", password: "correct-horse-9", acceptTerms: true };
const signup = (jar, over = {}) => call("POST", "/auth/signup", { body: { ...good, ...over }, jar });

before(async () => {
    mongod = await MongoMemoryServer.create();
    process.env.MONGODB_URI = mongod.getUri("dwim_test");
    const dbMod = await import("../src/config/db.js");
    await dbMod.connectDB();
    ({ default: mongoose } = await import("mongoose"));
    ({ RefreshToken } = await import("../src/models/refreshToken.model.js"));
    ({ Payment } = await import("../src/models/payment.model.js"));
    ({ Workspace } = await import("../src/models/workspace.model.js"));
    const { app } = await import("../src/app.js");
    server = app.listen(0);
    base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    server?.close();
    await mongoose?.disconnect();
    await mongod?.stop();
});

describe("auth: cookies, validation, sessions", () => {
    const jar = new Jar();

    it("signup creates the account and sets httpOnly cookies with narrow paths (no token in the body)", async () => {
        const r = await signup(jar);
        assert.equal(r.status, 201);
        assert.equal(r.data.user.email, "maya@example.com");
        assert.ok(!JSON.stringify(r.json).match(/eyJ/), "no JWT in the response body");
        const at = jar.cookies.get("at"), rt = jar.cookies.get("rt");
        assert.ok(at && rt, "both cookies set");
        assert.match(at.raw, /HttpOnly/i); assert.match(at.raw, /SameSite=Lax/i); assert.equal(at.path, "/api");
        assert.match(rt.raw, /HttpOnly/i); assert.match(rt.raw, /SameSite=Lax/i); assert.equal(rt.path, "/api/v1/auth");
    });

    it("rejects a duplicate email in any letter case (409) and normalises on signup", async () => {
        const r = await signup(new Jar(), { email: "  MAYA@Example.com " });
        assert.equal(r.status, 409);
        assert.equal(r.json.errors[0].field, "email");
    });

    it("validates fields on the server (422 with per-field errors)", async () => {
        const bad = await signup(new Jar(), { email: "nope", password: "short", name: "x", acceptTerms: false });
        assert.equal(bad.status, 422);
        const fields = bad.json.errors.map((e) => e.field).sort();
        assert.deepEqual(fields, ["acceptTerms", "email", "name", "password"]);
        const disposable = await signup(new Jar(), { email: "x@mailinator.com" });
        assert.equal(disposable.status, 422);
        const nosql = await call("POST", "/auth/login", { body: { email: { $ne: null }, password: "x" } });
        assert.equal(nosql.status, 422);
    });

    it("CSRF guard: mutating calls need the custom header and an allowed origin", async () => {
        const noHeader = await call("POST", "/auth/login", { body: { email: "a@b.co", password: "x" }, csrf: false });
        assert.equal(noHeader.status, 403);
        const evil = await call("POST", "/auth/login", { body: { email: "a@b.co", password: "x" }, headers: { Origin: "https://evil.example" } });
        assert.equal(evil.status, 403);
        const form = await fetch(`${base}/api/v1/auth/login`, { method: "POST", headers: { "X-Requested-With": "dwim-web", "Content-Type": "application/x-www-form-urlencoded" }, body: "email=a&password=b" });
        assert.equal(form.status, 415);
    });

    it("/auth/me returns role, permissions and limits for the signed-in cookie session", async () => {
        const r = await call("GET", "/auth/me", { jar });
        assert.equal(r.status, 200);
        assert.equal(r.data.role, "admin");
        assert.ok(r.data.permissions.includes("approvals:decide"));
        assert.equal(r.data.limits.refundWithoutApprovalPaise, 500000);
        assert.equal(r.data.workspace.isDemo, true);
        const anon = await call("GET", "/auth/me");
        assert.equal(anon.status, 401);
    });

    it("login: generic error for wrong password and unknown email; lockout after 5 failures", async () => {
        const j = new Jar();
        const wrong = await call("POST", "/auth/login", { body: { email: "maya@example.com", password: "wrong-pass-1" }, jar: j });
        const unknown = await call("POST", "/auth/login", { body: { email: "nobody@example.com", password: "wrong-pass-1" }, jar: j });
        assert.equal(wrong.status, 401); assert.equal(unknown.status, 401);
        assert.equal(wrong.json.message, unknown.json.message);
        for (let i = 0; i < 4; i++) await call("POST", "/auth/login", { body: { email: "maya@example.com", password: "wrong-pass-1" } });
        const locked = await call("POST", "/auth/login", { body: { email: "maya@example.com", password: good.password } });
        assert.equal(locked.status, 429, "even the correct password is refused while locked");
        const { User } = await import("../src/models/user.model.js");
        await User.updateOne({ email: "maya@example.com" }, { lockUntil: null, failedLogins: 0 });
        const ok = await call("POST", "/auth/login", { body: { email: "maya@example.com", password: good.password }, jar: j });
        assert.equal(ok.status, 200);
    });

    it("refresh rotates tokens; replaying an old refresh token revokes the whole family", async () => {
        const j = new Jar();
        await call("POST", "/auth/login", { body: { email: "maya@example.com", password: good.password }, jar: j });
        const oldRt = j.cookies.get("rt").value;
        const r1 = await call("POST", "/auth/refresh", { jar: j });
        assert.equal(r1.status, 200);
        const newRt = j.cookies.get("rt").value;
        assert.notEqual(oldRt, newRt, "refresh token rotated");

        // age the rotation beyond the 10 s race window, then replay the OLD token (thief scenario)
        await RefreshToken.updateMany({ replacedAt: { $ne: null } }, { replacedAt: new Date(Date.now() - 60_000) });
        const thief = new Jar();
        thief.cookies.set("rt", { value: oldRt, path: "/api/v1/auth", raw: "" });
        const replay = await call("POST", "/auth/refresh", { jar: thief });
        assert.equal(replay.status, 401);
        const legit = await call("POST", "/auth/refresh", { jar: j });
        assert.equal(legit.status, 401, "the legitimate (newer) token in the same family is revoked too");
    });

    it("refresh cookie is only sent to /auth paths", async () => {
        const j = new Jar();
        await call("POST", "/auth/login", { body: { email: "maya@example.com", password: good.password }, jar: j });
        assert.ok(j.headerFor(`${base}/api/v1/auth/refresh`).includes("rt="));
        assert.ok(!j.headerFor(`${base}/api/v1/payments`).includes("rt="));
    });

    it("google sign-in is refused cleanly when not configured", async () => {
        const r = await call("POST", "/auth/google", { body: { credential: "x".repeat(40) } });
        assert.equal(r.status, 503);
    });

    it("logout clears cookies and revokes the refresh token", async () => {
        const j = new Jar();
        await call("POST", "/auth/login", { body: { email: "maya@example.com", password: good.password }, jar: j });
        const rt = j.cookies.get("rt").value;
        const out = await call("POST", "/auth/logout", { jar: j });
        assert.equal(out.status, 200);
        assert.equal(j.cookies.has("rt"), false);
        const stale = new Jar();
        stale.cookies.set("rt", { value: rt, path: "/api/v1/auth", raw: "" });
        assert.equal((await call("POST", "/auth/refresh", { jar: stale })).status, 401);
    });
});

describe("data: seeded workspace, filters, scoping", () => {
    const jar = new Jar();
    let failedPriya;

    before(async () => {
        await call("POST", "/auth/login", { body: { email: "maya@example.com", password: good.password }, jar });
    });

    it("overview has KPIs, a zero-filled 30-day trend and today's failures", async () => {
        const r = await call("GET", "/overview", { jar });
        assert.equal(r.status, 200);
        assert.ok(r.data.kpis.totalPayments >= 400);
        assert.equal(r.data.trend.length, 30);
        assert.ok(r.data.kpis.failedToday >= 5);
        assert.ok(r.data.kpis.successRate > 0.8 && r.data.kpis.successRate < 1);
        assert.equal(r.data.recentFailures.length, 5);
        assert.ok(r.data.kpis.pendingApprovals >= 2);
    });

    it("finds Priya's failed ₹4,800 payment and explains the root cause (the demo flow)", async () => {
        const list = await call("GET", "/payments?status=failed&q=priya", { jar });
        assert.equal(list.status, 200);
        failedPriya = list.data.items.find((p) => p.amountPaise === 480000);
        assert.ok(failedPriya, "Priya's ₹4,800 failed payment exists");
        assert.equal(failedPriya.failureCode, "insufficient_funds");
        const d = await call("GET", `/payments/${failedPriya.id}`, { jar });
        assert.equal(d.status, 200);
        assert.ok(d.data.logs.length >= 4);
        assert.equal(d.data.rootCause.code, "insufficient_funds");
    });

    it("filters: amount range, dates in workspace timezone, pagination, bad combos", async () => {
        const big = await call("GET", "/payments?minAmountPaise=500000&limit=5&sort=amountPaise&order=desc", { jar });
        assert.ok(big.data.items.every((p) => p.amountPaise >= 500000));
        assert.ok(big.data.items[0].amountPaise >= big.data.items.at(-1).amountPaise);
        assert.equal(big.data.items.length, 5);
        assert.equal((await call("GET", "/payments?from=2026-12-05&to=2026-12-01", { jar })).status, 422);
        assert.equal((await call("GET", "/payments?from=2026-02-30", { jar })).status, 422);
        assert.equal((await call("GET", "/payments?minAmountPaise=900&maxAmountPaise=100", { jar })).status, 422);
        assert.equal((await call("GET", "/payments?status=bogus", { jar })).status, 422);
        assert.equal((await call("GET", "/payments?status=&q=", { jar })).status, 200, "empty filters are ignored");
        assert.equal((await call("GET", "/payments/not-an-id", { jar })).status, 422);
        const regex = await call("GET", "/payments?q=.*", { jar });
        assert.equal(regex.data.total, 0, "search text is escaped, not treated as a regex");
    });

    it("data is scoped to the workspace: another user's ids are 404", async () => {
        const other = new Jar();
        await signup(other, { email: "other@example.com", name: "Omar Khan" });
        assert.equal((await call("GET", `/payments/${failedPriya.id}`, { jar: other })).status, 404);
        const mine = await call("GET", "/payments?limit=1", { jar: other });
        assert.notEqual(mine.data.items[0].id, undefined);
        const wsCount = await Workspace.countDocuments();
        assert.ok(wsCount >= 2);
    });

    it("customers list and detail work and mask emails", async () => {
        const list = await call("GET", "/customers?q=arjun%20mehta", { jar });
        assert.equal(list.data.items[0].name, "Arjun Mehta");
        assert.match(list.data.items[0].emailMasked, /^a\*\*\*@/);
        const d = await call("GET", `/customers/${list.data.items[0].id}`, { jar });
        assert.ok(d.data.customer.paymentCount >= 3);
        assert.ok(d.data.payments.length >= 3, "Arjun has several payments (clarification demo)");
    });

    it("notes: sanitised, validated, permission-gated", async () => {
        const ok = await call("POST", `/payments/${failedPriya.id}/notes`, { jar, body: { text: "Called the customer.\u0007" } });
        assert.equal(ok.status, 201);
        assert.equal(ok.data.note.text, "Called the customer.");
        assert.equal((await call("POST", `/payments/${failedPriya.id}/notes`, { jar, body: { text: "   " } })).status, 422);
        assert.equal((await call("POST", `/payments/${failedPriya.id}/notes`, { jar, body: { text: "x".repeat(501) } })).status, 422);
    });

    it("view-as lowers permissions (and only lowers them)", async () => {
        const asViewer = await call("POST", "/workspaces/current/view-as", { jar, body: { role: "viewer" } });
        assert.equal(asViewer.status, 200);
        assert.equal(asViewer.data.role, "viewer");
        assert.equal(asViewer.data.realRole, "admin");
        assert.ok(!asViewer.data.permissions.includes("payments:note"));
        assert.equal((await call("POST", `/payments/${failedPriya.id}/notes`, { jar, body: { text: "nope" } })).status, 403);
        assert.equal((await call("GET", "/approvals", { jar })).status, 403);
        assert.equal((await call("GET", "/workspaces/current/members", { jar })).status, 403);
        assert.equal((await call("POST", "/reports", { jar, body: { type: "payments_summary", from: "2026-11-01", to: "2026-11-30" } })).status, 403);
        const asSupport = await call("POST", "/workspaces/current/view-as", { jar, body: { role: "support" } });
        assert.ok(asSupport.data.permissions.includes("payments:refund"));
        const back = await call("POST", "/workspaces/current/view-as", { jar, body: { role: null } });
        assert.equal(back.data.role, "admin");
    });

    it("reports: validated ranges, CSV download with formula-injection protection", async () => {
        const list = await call("GET", "/reports", { jar });
        assert.ok(list.data.items.length >= 1, "starter report exists");
        assert.equal((await call("POST", "/reports", { jar, body: { type: "payments_summary", from: "2026-12-01", to: "2026-11-01" } })).status, 422);
        assert.equal((await call("POST", "/reports", { jar, body: { type: "payments_summary", from: "2026-11-01", to: "2099-01-01" } })).status, 422);
        assert.equal((await call("POST", "/reports", { jar, body: { type: "payments_summary", from: "2024-01-01", to: "2026-11-30" } })).status, 422, "> 366 days");
        assert.equal((await call("POST", "/reports", { jar, body: { type: "nope", from: "2026-11-01", to: "2026-11-30" } })).status, 422);
        const today = new Date().toISOString().slice(0, 10);
        const made = await call("POST", "/reports", { jar, body: { type: "failed_payments", from: "2026-09-01", to: today } });
        assert.equal(made.status, 201);
        assert.ok(made.data.report.rowCount > 0);
        const csv = await call("GET", `/reports/${made.data.report.id}/download`, { jar });
        assert.equal(csv.status, 200);
        assert.match(csv.headers.get("content-type"), /text\/csv/);
        assert.match(csv.headers.get("content-disposition"), /attachment/);
        assert.match(csv.text, /Reference,Date and time,Customer/);
        const { csvCell } = await import("../src/utils/csv.js");
        assert.equal(csvCell("=HYPERLINK(\"http://x\")"), `"'=HYPERLINK(""http://x"")"`);
        assert.equal(csvCell("+1"), "'+1");
        assert.equal(csvCell("a,b"), '"a,b"');
    });

    it("approvals: queue, atomic decision, no double-decide, support sees only their own", async () => {
        const pending = await call("GET", "/approvals?status=pending", { jar });
        assert.ok(pending.data.items.length >= 2);
        const id = pending.data.items[0].id;
        const approve = await call("POST", `/approvals/${id}/decide`, { jar, body: { decision: "approved", reason: "Duplicate charge" } });
        assert.equal(approve.status, 200);
        assert.equal(approve.data.approval.status, "approved");
        assert.equal((await call("POST", `/approvals/${id}/decide`, { jar, body: { decision: "rejected" } })).status, 409);
        assert.equal((await call("POST", `/approvals/${id}/decide`, { jar, body: { decision: "maybe" } })).status, 422);
        await call("POST", "/workspaces/current/view-as", { jar, body: { role: "support" } });
        const asSupport = await call("GET", "/approvals", { jar });
        assert.equal(asSupport.status, 200);
        assert.equal(asSupport.data.items.length, 0, "support sees only requests they made");
        assert.equal((await call("POST", `/approvals/${id}/decide`, { jar, body: { decision: "approved" } })).status, 403);
        await call("POST", "/workspaces/current/view-as", { jar, body: { role: null } });
    });

    it("members: the last admin can't be demoted", async () => {
        const members = await call("GET", "/workspaces/current/members", { jar });
        assert.equal(members.data.items.length, 1);
        const me = members.data.items[0];
        const demote = await call("PATCH", `/workspaces/current/members/${me.userId}`, { jar, body: { role: "viewer" } });
        assert.equal(demote.status, 422);
    });

    it("chaos switch is admin-only and persists", async () => {
        const on = await call("PATCH", "/workspaces/current/chaos", { jar, body: { enabled: true } });
        assert.equal(on.data.chaos.enabled, true);
        assert.equal((await call("GET", "/auth/me", { jar })).data.workspace.chaos.enabled, true);
        await call("PATCH", "/workspaces/current/chaos", { jar, body: { enabled: false } });
        assert.equal((await call("PATCH", "/workspaces/current/chaos", { jar, body: { enabled: "yes" } })).status, 422);
    });

    it("unknown routes are 404 JSON, even when signed out", async () => {
        const r = await call("GET", "/definitely-not-a-route");
        assert.equal(r.status, 404);
        assert.equal(r.json.success, false);
    });
});

describe("privacy: export and erasure", () => {
    it("export has no password hash; delete requires the typed confirmation and erases everything", async () => {
        const jar = new Jar();
        await signup(jar, { email: "erase.me@example.com", name: "Erin Maas" });
        const exp = await call("GET", "/auth/me/export", { jar });
        assert.equal(exp.status, 200);
        assert.match(exp.headers.get("content-disposition"), /attachment/);
        assert.ok(!exp.text.includes("passwordHash") && !exp.text.includes("$2"), "no hash in export");

        const me = await call("GET", "/auth/me", { jar });
        const wsId = me.data.workspace.id;
        assert.ok((await Payment.countDocuments({ workspaceId: wsId })) > 0);

        assert.equal((await call("DELETE", "/auth/me", { jar, body: { confirm: "delete" } })).status, 422);
        const del = await call("DELETE", "/auth/me", { jar, body: { confirm: "DELETE MY ACCOUNT" } });
        assert.equal(del.status, 200);
        assert.equal(await Payment.countDocuments({ workspaceId: wsId }), 0, "workspace data erased");
        assert.equal((await call("POST", "/auth/login", { body: { email: "erase.me@example.com", password: good.password } })).status, 401);
    });
});
