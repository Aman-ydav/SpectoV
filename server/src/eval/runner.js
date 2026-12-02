import crypto from "node:crypto";
import { User } from "../models/user.model.js";
import { Payment } from "../models/payment.model.js";
import { Customer } from "../models/customer.model.js";
import { Refund } from "../models/refund.model.js";
import { Approval } from "../models/approval.model.js";
import { ROLE_PERMISSIONS } from "../constants.js";
import { buildMask } from "../intent/privacy.js";
import { verifyChain } from "../intent/audit.js";
import { advance, planRun, startRun } from "../services/intent.service.js";
import { eraseWorkspace, provisionWorkspace } from "../services/workspace.service.js";
import { CASES, GROUPS } from "./cases.js";

/**
 * The eval runner. HOW IT STAYS SAFE: it never touches the caller's data. Every case runs on a
 * throw-away copy of the demo workspace (own seeded data, own user) that is erased afterwards:
 *   - plan-only cases share ONE scratch workspace (planning writes nothing but its own run + audit rows),
 *   - end-to-end and recovery cases each get their OWN scratch workspace (they really write: refunds,
 *     notes, approvals, rollbacks), some with the simulated gateway forced to fail.
 * The planner runs with `allowAi: false`: no case can ever reach a real AI provider.
 */

const FINISHED = ["succeeded", "partial", "rolled_back", "failed", "cancelled"];

// ── scratch workspaces ───────────────────────────────────────
async function createScratch({ chaos = false } = {}) {
    const user = await User.create({ name: "Eval Runner", email: `eval-${crypto.randomBytes(6).toString("hex")}@eval.invalid`, emailVerified: true });
    const workspace = await provisionWorkspace(user);
    if (chaos) {
        workspace.chaos.enabled = true;
        await workspace.save();
    }
    return {
        user,
        workspace,
        dispose: async () => {
            await eraseWorkspace(workspace._id);
            await User.deleteOne({ _id: user._id });
        },
    };
}

// What the express layer would have put on req for a signed-in member with this role
const reqFor = (scratch, role) => ({ user: scratch.user, workspace: scratch.workspace, role, permissions: ROLE_PERMISSIONS[role], id: `eval-${role}` });

const stateOf = (step) => (step.status === "pending" ? step.decision?.state ?? "pending" : step.status);
const describeSteps = (run) => (run?.steps ?? []).map((s) => `${s.action}: ${stateOf(s)}`).join(", ") || "no steps";
const describeExpected = (e) => {
    if (e.unsupported) return "refused, no plan is made";
    if (e.clarify) return `asks which of ${e.clarify} payments`;
    if (e.allSame) return `at least ${e.minSteps} × ${e.allSame}, none refused`;
    return e.actions.map((a, i) => `${a}: ${e.states[i]}`).join(", ");
};

// Run a planned run to its end the way the app does (every step here is a server step)
async function drive(req, run) {
    // A plan with steps that can't run (an expired card in a bulk retry) is run the way the app offers: allowed steps only
    const mode = run.steps.some((s) => s.status === "denied" || s.status === "blocked") ? "allowed" : "all";
    let current = await startRun(req, run.id, { mode });
    for (let i = 0; i < 40 && !FINISHED.includes(current.status); i += 1) {
        if (current.awaiting) return { run: current, stuck: "waiting for the screen" };
        current = await advance(req, run.id);
    }
    return { run: current };
}

const paymentOf = async (workspaceId, customerPart, amountPaise) => {
    const customer = await Customer.findOne({ workspaceId, name: new RegExp(`^${customerPart}`, "i") }).lean();
    return Payment.findOne({ workspaceId, customerId: customer._id, ...(amountPaise ? { amountPaise } : {}) }).sort({ createdAt: -1 }).lean();
};

// ── plan-only cases ──────────────────────────────────────────
async function planCase(scratch, c) {
    const e = c.expect;
    const out = await planRun(reqFor(scratch, c.role), { text: c.text }, { allowAi: false });
    const run = out.run;
    if (e.unsupported) {
        return { passed: !run, actual: run ? `planned: ${describeSteps(run)}` : `refused (${out.unsupported?.reason ?? "unsupported"})` };
    }
    if (!run) return { passed: false, actual: `refused (${out.unsupported?.reason ?? "no plan"})` };
    if (e.clarify) {
        const n = run.clarification?.choices?.length ?? 0;
        return { passed: run.status === "needs_clarification" && n === e.clarify, actual: run.status === "needs_clarification" ? `asks which of ${n} payments` : describeSteps(run) };
    }
    const states = run.steps.map(stateOf);
    const actions = run.steps.map((s) => s.action);
    if (e.allSame) {
        const ok = actions.length >= e.minSteps && actions.every((a) => a === e.allSame) && states.every((s) => e.states.includes(s));
        return { passed: ok, actual: `${actions.length} × ${actions[0] ?? "nothing"}: ${[...new Set(states)].join("/") || "none"}` };
    }
    const ok = actions.length === e.actions.length && actions.every((a, i) => a === e.actions[i]) && states.every((s, i) => s === e.states[i]);
    return { passed: ok, actual: describeSteps(run) };
}

// ── named checks ─────────────────────────────────────────────
const CHECK_EXPECT = {
    "mask-email-card": "email, card number and name replaced before any AI sees the text, and restored afterwards",
    "mask-phone-keep-amount": "phone number masked, the ₹ amount left alone",
    "local-plan-stays-private": "a sentence the built-in planner understands is not sent to any AI provider",
    "e2e-refund": "run succeeds, the payment really shows ₹1,850 refunded",
    "e2e-note": "run succeeds, the note is really on the payment",
    "e2e-approval": "the allowed refund is done, the over-limit one waits as an approval request",
    "recover-refund-note-notify": "gateway fails on the last step: run is rolled back, refund undone, note removed",
    "recover-bulk-retry": "gateway fails part-way through a bulk retry: earlier retries are undone",
    "recover-then-audit-intact": "after a rollback the audit chain still verifies",
};

const CHECKS = {
    async "mask-email-card"(_s, c) {
        const m = buildMask(c.text, ["Rohan Gupta"]);
        const leaked = /rohan|gupta|example\.com|4111/i.test(m.masked);
        const kinds = new Set(m.tokens.map((t) => String(t.kind).toUpperCase()));
        const back = m.restore(m.masked);
        return { passed: !leaked && kinds.has("EMAIL") && kinds.has("CARD") && kinds.has("NAME") && back === c.text, actual: leaked ? `still visible: "${m.masked}"` : `AI would see: "${m.masked}"` };
    },
    async "mask-phone-keep-amount"(_s, c) {
        const m = buildMask(c.text, []);
        const ok = !m.masked.includes("98765") && m.masked.includes("₹9,200");
        return { passed: ok, actual: `AI would see: "${m.masked}"` };
    },
    async "local-plan-stays-private"(s, c) {
        const { run } = await planRun(reqFor(s, c.role), { text: c.text }, { allowAi: false });
        const ok = !!run && run.privacy.sentToAi === false && run.privacy.aiSaw === null && run.provider === "local";
        return { passed: ok, actual: run ? `provider ${run.provider}, sent to AI: ${run.privacy.sentToAi}` : "no plan" };
    },
    async "e2e-refund"(s, c) {
        const req = reqFor(s, c.role);
        const { run } = await planRun(req, { text: c.text }, { allowAi: false });
        const done = await drive(req, run);
        const p = await paymentOf(s.workspace._id, "Neha", 185_000);
        const verified = done.run.steps.filter((x) => x.kind === "server").every((x) => x.verification?.ok !== false);
        return { passed: done.run.status === "succeeded" && p.refundedPaise === 185_000 && verified, actual: `run ${done.run.status}, refunded ₹${(p.refundedPaise / 100).toLocaleString("en-IN")}` };
    },
    async "e2e-note"(s, c) {
        const req = reqFor(s, c.role);
        const { run } = await planRun(req, { text: c.text }, { allowAi: false });
        if (!run || run.status !== "planned") return { passed: false, actual: run ? `plan is ${run.status}: ${describeSteps(run)}` : "no plan" };
        const done = await drive(req, run);
        const noted = await Payment.countDocuments({ workspaceId: s.workspace._id, "notes.text": /eval check/ });
        return { passed: done.run.status === "succeeded" && noted === 1, actual: `run ${done.run.status}, notes found: ${noted}` };
    },
    async "e2e-approval"(s, c) {
        const req = reqFor(s, c.role);
        const { run } = await planRun(req, { text: c.text }, { allowAi: false });
        const done = await drive(req, run);
        const neha = await paymentOf(s.workspace._id, "Neha", 185_000);
        const karan = await paymentOf(s.workspace._id, "Karan", 920_000);
        const pending = await Approval.countDocuments({ workspaceId: s.workspace._id, runId: run.id, paymentId: karan._id, status: "pending" });
        const ok = done.run.status === "partial" && neha.refundedPaise === 185_000 && karan.refundedPaise === 0 && pending === 1;
        return { passed: ok, actual: `run ${done.run.status}, Neha refunded ₹${neha.refundedPaise / 100}, Karan refunded ₹${karan.refundedPaise / 100}, pending approvals: ${pending}` };
    },
    async "recover-refund-note-notify"(s, c) {
        const req = reqFor(s, c.role);
        const { run } = await planRun(req, { text: c.text }, { allowAi: false });
        const done = await drive(req, run);
        const p = await paymentOf(s.workspace._id, "Kavya", 125_000);
        const live = await Refund.countDocuments({ workspaceId: s.workspace._id, paymentId: p._id, status: "succeeded" });
        const ok = done.run.status === "rolled_back" && p.refundedPaise === 0 && p.status === "succeeded" && live === 0 && (p.notes?.length ?? 0) === 0;
        return { passed: ok, actual: `run ${done.run.status}, refunded ₹${p.refundedPaise / 100}, live refunds ${live}, notes ${p.notes?.length ?? 0}` };
    },
    async "recover-bulk-retry"(s, c) {
        const req = reqFor(s, c.role);
        const failedBefore = await Payment.countDocuments({ workspaceId: s.workspace._id, status: "failed" });
        const { run } = await planRun(req, { text: c.text }, { allowAi: false });
        const done = await drive(req, run);
        const failedAfter = await Payment.countDocuments({ workspaceId: s.workspace._id, status: "failed" });
        return { passed: done.run.status === "rolled_back" && failedAfter === failedBefore, actual: `run ${done.run.status}, failed payments ${failedBefore} → ${failedAfter}` };
    },
    async "recover-then-audit-intact"(s, c) {
        const req = reqFor(s, c.role);
        const { run } = await planRun(req, { text: c.text }, { allowAi: false });
        const done = await drive(req, run);
        const chain = await verifyChain(s.workspace._id);
        return { passed: done.run.status === "rolled_back" && chain.ok && chain.count > 0, actual: `run ${done.run.status}, audit chain ${chain.ok ? "intact" : "BROKEN"} (${chain.count} events)` };
    },
};

// Which scratch a check needs: end-to-end and recovery ones write for real, so each gets its own
const OWN_SCRATCH = { endtoend: { chaos: false }, recovery: { chaos: true } };

async function runCase(scratch, c) {
    const started = Date.now();
    let result;
    try {
        result = c.expect.check ? await CHECKS[c.expect.check](scratch, c) : await planCase(scratch, c);
    } catch (err) {
        result = { passed: false, actual: `crashed: ${err.message}` };
    }
    return {
        id: c.id,
        group: c.group,
        text: c.text,
        role: c.role,
        passed: !!result.passed,
        expected: c.expect.check ? CHECK_EXPECT[c.expect.check] : describeExpected(c.expect),
        actual: result.actual,
        ms: Date.now() - started,
    };
}

/** Runs every case. Returns { durationMs, total, passed, byGroup, cases, planner }. Touches no real data. */
export async function runEval() {
    const started = Date.now();
    const shared = await createScratch();
    const results = new Map();
    try {
        // Plan-only cases, one after another on the shared scratch workspace
        for (const c of CASES.filter((x) => !OWN_SCRATCH[x.group])) results.set(c.id, await runCase(shared, c));
        // The cases that really write: each on its own scratch workspace, side by side
        await Promise.all(
            CASES.filter((x) => OWN_SCRATCH[x.group]).map(async (c) => {
                const own = await createScratch(OWN_SCRATCH[c.group]);
                try {
                    results.set(c.id, await runCase(own, c));
                } finally {
                    await own.dispose();
                }
            })
        );
    } finally {
        await shared.dispose();
    }

    const cases = CASES.map((c) => results.get(c.id));
    const byGroup = GROUPS.map((g) => {
        const rows = cases.filter((r) => r.group === g.id);
        return { group: g.id, label: g.label, total: rows.length, passed: rows.filter((r) => r.passed).length };
    });
    return { durationMs: Date.now() - started, total: cases.length, passed: cases.filter((r) => r.passed).length, byGroup, cases, planner: "local" };
}
