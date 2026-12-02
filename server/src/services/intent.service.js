import { IntentRun } from "../models/intentRun.model.js";
import { AuditEvent } from "../models/auditEvent.model.js";
import { Payment } from "../models/payment.model.js";
import { ApiError } from "../utils/apiError.js";
import { appendAudit, maskArgs } from "../intent/audit.js";
import { advanceRun, cancelRun, reportUiStep } from "../intent/executor.js";
import { getAction, permissionOf } from "../intent/registry.js";
import { EXAMPLES, planIntent } from "../intent/planner/index.js";
import { bindPayment, finishPlan, resolvePlan } from "../intent/resolver.js";
import { validateStep } from "../intent/validator.js";
import { providerStatus } from "../intent/llm/provider.js";
import { auditEventDto, runSummaryDto, runToDto } from "../intent/dto.js";
import { addDaysYmd, ymdInTz } from "../utils/dates.js";

/**
 * Orchestrates one run's life: plan → (clarify) → run → advance... The pieces live in /intent;
 * this file only wires them together and owns the HTTP-facing rules (who may see which run, which
 * calls are allowed in which state).
 */

const ctxOf = (req) => ({ workspace: req.workspace, user: req.user, role: req.role, permissions: req.permissions, requestId: req.id, now: new Date() });

const fail = (status, code, message) => Object.assign(new ApiError(status, message), { code });

const findOwn = async (req, id) => {
    const run = await IntentRun.findOne({ _id: id, workspaceId: req.workspace._id, userId: req.user._id }).lean();
    if (!run) throw new ApiError(404, "Run not found"); // also what another workspace's id looks like: no probing
    return run;
};

// Step status for a validator decision. Allowed and needs-approval steps both wait as "pending".
const statusFor = (decision) => (decision.state === "denied" ? "denied" : decision.state === "blocked" ? "blocked" : "pending");

const tally = (steps) => ({
    allowed: steps.filter((s) => s.status === "pending" && s.decision.state === "allowed").length,
    needsApproval: steps.filter((s) => s.status === "pending" && s.decision.state === "needs_approval").length,
    denied: steps.filter((s) => s.status === "denied").length,
    blocked: steps.filter((s) => s.status === "blocked").length,
    skipped: steps.filter((s) => s.status === "skipped").length,
    needsClarification: steps.filter((s) => s.status === "needs_clarification").length,
});

// What doing this by hand would take, against "one sentence"
const clicksOf = (steps) => ({ manual: steps.filter((s) => s.status !== "skipped").reduce((n, s) => n + (getAction(s.action)?.manualClicks ?? 0), 0), dwim: 1 });

// The client sends where the user is; only these few fields are kept, and only to skip redundant steps
const cleanContext = (c = {}) => ({
    path: c.path,
    filters: c.filters ? { status: c.filters.status, q: c.filters.q, from: c.filters.from, to: c.filters.to } : undefined,
    openPaymentId: c.openPaymentId,
});

// ── plan ─────────────────────────────────────────────────────
export async function planRun(req, { text, context }, { allowAi = true } = {}) {
    const ctx = ctxOf(req);
    const ctxIn = cleanContext(context);
    const plan = await planIntent({ text, workspace: req.workspace, allowAi });
    if (plan.unsupported) return { run: null, unsupported: plan.unsupported };

    const { steps: resolved, note } = await resolvePlan(ctx, plan.steps, ctxIn);
    if (!resolved.length) {
        return { run: null, unsupported: { message: "None of that maps to something I can do.", reason: "no_valid_steps", examples: EXAMPLES } };
    }

    const steps = finishPlan(resolved, ctxIn);
    for (const step of steps) {
        // Don't ask someone which payment they meant for something their role may not do at all
        if (step.status === "needs_clarification") {
            const action = getAction(step.action);
            const needed = permissionOf(action, step.args);
            if (needed && !ctx.permissions.includes(needed)) {
                step.decision = { state: "denied", reason: `Your role (${ctx.role}) can't ${action.deny ?? "do that"}.`, approvalReason: null };
                step.status = "denied";
                step.clarification = null;
            }
            continue;
        }
        if (step.status !== "pending") continue; // blocked, skipped and needs-clarification are already decided
        const decision = await validateStep(ctx, getAction(step.action), step.args);
        step.decision = decision;
        step.status = statusFor(decision);
    }

    const run = await IntentRun.create({
        workspaceId: req.workspace._id,
        userId: req.user._id,
        text,
        summary: [plan.summary, note].filter(Boolean).join(" ").slice(0, 300),
        context: ctxIn,
        steps,
        status: steps.some((s) => s.status === "needs_clarification") ? "needs_clarification" : "planned",
        privacy: plan.privacy,
        provider: plan.provider,
        latencyMs: plan.latencyMs,
        clicks: clicksOf(steps),
        counts: tally(steps),
    });

    const stored = run.toObject();
    await appendAudit(ctx, { type: "run.planned", runId: run._id, status: "planned", summary: `Planned ${steps.length} step${steps.length === 1 ? "" : "s"}`, argsMasked: { provider: plan.provider, sentToAi: plan.privacy.sentToAi, steps: steps.length } });
    for (const s of stored.steps) {
        await appendAudit(ctx, {
            type: "step.decided",
            runId: run._id,
            stepIndex: s.index,
            action: s.action,
            status: s.decision.state,
            summary: `${getAction(s.action).audit(s.args)}: ${s.decision.state}`,
            argsMasked: maskArgs(s.args),
        });
    }
    return { run: runToDto(stored) };
}

// ── clarify ──────────────────────────────────────────────────
export async function clarifyRun(req, id, { stepIndex, choiceId }) {
    const ctx = ctxOf(req);
    const run = await findOwn(req, id);
    if (run.status !== "needs_clarification") throw fail(409, "NOT_CLARIFYING", "This plan isn't waiting for an answer.");

    const target = run.steps[stepIndex];
    if (!target || target.status !== "needs_clarification" || !target.clarification) {
        throw new ApiError(422, "That step isn't asking a question", [{ field: "stepIndex", message: "That step isn't asking a question" }]);
    }
    if (!target.clarification.choices.some((c) => c.id === choiceId)) {
        throw new ApiError(422, "That isn't one of the choices", [{ field: "choiceId", message: "That isn't one of the choices" }]);
    }
    const payment = await Payment.findOne({ _id: choiceId, workspaceId: req.workspace._id }).select("-logs -notes").populate("customerId", "name").lean();
    if (!payment) throw new ApiError(409, "That payment no longer exists. Please ask again.");

    // The answer applies to every step that was waiting on the same payment ("refund it, add a note...")
    const sets = {};
    for (const s of run.steps) {
        if (s.status !== "needs_clarification" || s.selectorKey !== target.selectorKey) continue;
        const action = getAction(s.action);
        s.args = bindPayment(action, s.args, payment);
        s.title = action.title(s.args);
        s.clarification = null;
        const decision = await validateStep(ctx, action, s.args);
        s.decision = decision;
        s.status = statusFor(decision);
        sets[`steps.${s.index}`] = s;
        await appendAudit(ctx, { type: "step.decided", runId: run._id, stepIndex: s.index, action: s.action, status: decision.state, summary: `${action.audit(s.args)}: ${decision.state} (clarified)`, argsMasked: maskArgs(s.args) });
    }

    const stillOpen = run.steps.some((s) => s.status === "needs_clarification");
    const updated = await IntentRun.findOneAndUpdate(
        { _id: run._id, status: "needs_clarification" },
        { $set: { ...sets, status: stillOpen ? "needs_clarification" : "planned", clicks: clicksOf(run.steps), counts: tally(run.steps) } },
        { new: true }
    ).lean();
    return runToDto(updated ?? (await findOwn(req, id)));
}

// ── run / advance / report / cancel ──────────────────────────
export async function startRun(req, id, { mode }) {
    const ctx = ctxOf(req);
    const run = await findOwn(req, id);
    if (run.status === "running") return runToDto(run); // safe to repeat
    if (run.status === "needs_clarification") throw fail(409, "NEEDS_CLARIFICATION", "Answer the question first, then run the plan.");
    if (run.status !== "planned") throw fail(409, "RUN_FINISHED", "This run already finished. Ask again to start a new one.");

    const blocked = run.steps.some((s) => s.status === "denied" || s.status === "blocked");
    const runnable = run.steps.some((s) => s.status === "pending");
    if (mode === "all" && blocked) throw fail(409, "PLAN_HAS_BLOCKED_STEPS", "Some steps can't run. Run only the allowed steps, or change the request.");
    if (!runnable && blocked) throw fail(409, "NOTHING_TO_RUN", "None of these steps can run with your role.");

    const updated = await IntentRun.findOneAndUpdate({ _id: run._id, status: "planned" }, { $set: { status: "running", mode } }, { new: true }).lean();
    if (!updated) return runToDto(await findOwn(req, id));
    await appendAudit(ctx, { type: "run.started", runId: run._id, status: "running", summary: `Run started (${mode})`, argsMasked: { mode } });
    return runToDto(updated);
}

export async function advance(req, id) {
    await findOwn(req, id); // 404 for anything that isn't yours
    return runToDto(await advanceRun(ctxOf(req), id));
}

export async function reportStep(req, id, n, body) {
    await findOwn(req, id);
    return runToDto(await reportUiStep(ctxOf(req), id, n, body));
}

export async function cancel(req, id) {
    await findOwn(req, id);
    return runToDto(await cancelRun(ctxOf(req), id));
}

// ── read ─────────────────────────────────────────────────────
export async function getRun(req, id) {
    const run = await IntentRun.findOne({ _id: id, workspaceId: req.workspace._id }).lean();
    // Your own runs, or any run in the workspace for an admin. Everyone else (and other workspaces): 404.
    if (!run || (!run.userId.equals(req.user._id) && req.role !== "admin")) throw new ApiError(404, "Run not found");
    const events = await AuditEvent.find({ workspaceId: req.workspace._id, runId: run._id }).sort({ seq: 1 }).limit(500).lean();
    return { run: runToDto(run), receipt: events.map(auditEventDto) };
}

export async function listRuns(req, { page, limit }) {
    const filter = { workspaceId: req.workspace._id };
    if (req.role !== "admin") filter.userId = req.user._id;
    const [items, total] = await Promise.all([
        IntentRun.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        IntentRun.countDocuments(filter),
    ]);
    return { items: items.map(runSummaryDto), page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

// The unfinished run to offer "resume" for: yours, still going (or never answered), touched in the last 24 hours
export async function activeRun(req) {
    const run = await IntentRun.findOne({
        workspaceId: req.workspace._id,
        userId: req.user._id,
        status: { $in: ["running", "needs_clarification", "planned"] },
        updatedAt: { $gte: new Date(Date.now() - 24 * 3_600_000) },
    })
        .sort({ updatedAt: -1 })
        .lean();
    return { run: run ? runToDto(run) : null };
}

export async function providers() {
    return { providers: await providerStatus(), local: { ready: true } };
}

// ── stats: how much clicking Dwim saved ──────────────────────
const STARTED = ["succeeded", "partial", "rolled_back", "failed", "running"];
const DELIVERED = ["succeeded", "partial"]; // a rolled-back run saved nothing
const ACTION_LABEL = {
    "nav.go": "Go to a page",
    "payments.filter": "Filter payments",
    "payments.open": "Open a payment",
    "payments.refund": "Refund a payment",
    "payments.retry": "Retry a payment",
    "payments.note": "Add a note",
    "payments.notify": "Notify a customer",
    "reports.create": "Build a report",
    "reports.show": "Open reports",
    "customers.search": "Search customers",
};

export async function intentStats(req) {
    const admin = req.role === "admin";
    const filter = { workspaceId: req.workspace._id, status: { $in: STARTED } };
    if (!admin) filter.userId = req.user._id;
    const runs = await IntentRun.find(filter).sort({ createdAt: -1 }).limit(5000).select("status clicks createdAt steps.action steps.status").lean();

    const tz = req.workspace.timezone;
    const today = ymdInTz(new Date(), tz);
    const last7 = Array.from({ length: 7 }, (_, k) => ({ date: addDaysYmd(today, k - 6), runs: 0, saved: 0 }));
    const byDate = new Map(last7.map((d) => [d.date, d]));

    const out = { scope: admin ? "workspace" : "you", runs: runs.length, succeeded: 0, partial: 0, rolledBack: 0, clicks: { manual: 0, dwim: 0, saved: 0 }, last7, topActions: [] };
    const counts = new Map();
    for (const run of runs) {
        const day = byDate.get(ymdInTz(run.createdAt, tz));
        if (day) day.runs += 1;
        if (run.status === "rolled_back") out.rolledBack += 1;
        if (!DELIVERED.includes(run.status)) continue;
        out[run.status] += 1;
        const manual = run.clicks?.manual ?? 0;
        out.clicks.manual += manual;
        out.clicks.dwim += 1;
        if (day) day.saved += Math.max(0, manual - 1);
        for (const s of run.steps) if (s.status === "succeeded") counts.set(s.action, (counts.get(s.action) ?? 0) + 1);
    }
    out.clicks.saved = Math.max(0, out.clicks.manual - out.clicks.dwim);
    out.topActions = [...counts.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, 5)
        .map(([action, count]) => ({ action, title: ACTION_LABEL[action] ?? action, count }));
    return out;
}
