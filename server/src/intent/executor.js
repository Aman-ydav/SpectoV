import { IntentRun } from "../models/intentRun.model.js";
import { Approval } from "../models/approval.model.js";
import { ApiError } from "../utils/apiError.js";
import { appendAudit, maskArgs } from "./audit.js";
import { engineConfig, sleep } from "./config.js";
import { getAction, isReversible } from "./registry.js";
import { StepError, inr } from "./actions/shared.js";
import { validateStep } from "./validator.js";

/**
 * The executor advances a run ONE step at a time and is safe to call again and again:
 *
 *   advanceRun        runs the next step. A UI step is handed to the browser ("awaiting_ui"); a server step
 *                     is executed here, verified by reading the data back, retried if the gateway hiccups,
 *                     and if it still fails the earlier writes are undone (rolled back).
 *   reportUiStep      the browser says what the real screen shows; the server compares it with what it expects.
 *   cancelRun         stops the run; steps that haven't started are skipped.
 *
 * Every transition writes a hash-chained audit event. Two requests racing for the same step can't both run
 * it: a step is CLAIMED with one atomic database update, and the loser simply gets the run back.
 */

const TERMINAL = new Set(["succeeded", "skipped", "denied", "blocked", "approval_requested", "rolled_back", "failed"]);
const NOT_STARTED = new Set(["pending", "awaiting_ui", "needs_clarification"]);

const reload = (run) => IntentRun.findById(run._id).lean();
const saveStep = (run, i, extra = {}) => IntentRun.updateOne({ _id: run._id }, { $set: { [`steps.${i}`]: run.steps[i], ...extra } });
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

async function audit(ctx, run, i, type, extra = {}) {
    const step = i === null ? null : run.steps[i];
    const action = step ? getAction(step.action) : null;
    return appendAudit(ctx, {
        type,
        runId: run._id,
        stepIndex: i,
        action: step?.action ?? null,
        status: extra.status ?? step?.status ?? run.status,
        summary: extra.summary ?? (action ? action.audit(step.args) : `Run ${type.split(".")[1]}`),
        argsMasked: step ? maskArgs(step.args) : (extra.argsMasked ?? {}),
    });
}

// The context an action sees: who, where, and this step's idempotency key and gateway position
function stepContext(ctx, run, i) {
    const calls = run.steps.slice(0, i + 1).filter((s) => {
        const a = getAction(s.action);
        return a?.gateway && ["pending", "running", "verifying", "succeeded", "failed"].includes(s.status) && s.decision?.state !== "needs_approval";
    });
    return { ...ctx, run: { id: run._id.toString() }, stepIndex: i, idemKey: `${run._id}:${i}`, gatewayOrdinal: calls.length };
}

function toError(err, action) {
    if (err instanceof StepError) return { code: err.code, message: err.message, retryable: err.retryable };
    if (err instanceof ApiError) return { code: "REJECTED", message: err.message, retryable: false };
    console.error(`[intent] unexpected error in ${action.name}: ${err?.name ?? "Error"}`); // never the message: it could hold data
    return { code: "UNEXPECTED", message: "Something went wrong while running this step.", retryable: false };
}

// ── outcome text ─────────────────────────────────────────────
export function buildOutcome(steps) {
    const ok = (name) => steps.filter((s) => s.action === name && s.status === "succeeded");
    const refunds = ok("payments.refund").length;
    const waiting = steps.filter((s) => s.status === "approval_requested").length;
    const retried = ok("payments.retry").length;
    const notes = ok("payments.note").length;
    const notified = ok("payments.notify").length;

    const parts = [];
    if (refunds) parts.push(`${plural(refunds, "refund")} done`);
    if (waiting) parts.push(`${waiting} waiting for approval`);
    if (retried) parts.push(`${plural(retried, "payment")} retried`);
    if (notes) parts.push(plural(notes, "note") + " added");
    if (notified) parts.push(notified === 1 ? "customer notified" : `${notified} customers notified`);

    const lines = steps
        .filter((s) => s.kind === "server" && s.status === "succeeded")
        .map((s) => `${s.title} ✓`)
        .concat(steps.filter((s) => s.status === "approval_requested").map((s) => `${s.title}: ${s.decision.approvalReason ?? "waiting for approval"}`))
        .concat(steps.filter((s) => s.status === "denied" || s.status === "blocked").map((s) => `${s.title}: ${s.decision.reason}`))
        .concat(steps.filter((s) => s.status === "failed").map((s) => `${s.title}: ${s.error?.message ?? "didn't go through"}`));

    const open = ok("payments.open")[0];
    const report = ok("reports.create")[0];
    const filter = ok("payments.filter")[0];

    if (parts.length) {
        return { headline: parts.join(", "), detail: lines.join(" "), ...(waiting ? { approvals: waiting } : {}), ...(report ? { report: { id: report.result.report.id, title: report.result.report.title } } : {}) };
    }
    if (open?.result?.rootCause) {
        const rc = open.result.rootCause;
        return { headline: rc.title, detail: `${rc.explanation} ${rc.suggestion}`, rootCause: rc };
    }
    if (open?.result?.payment) {
        const p = open.result.payment;
        return { headline: `${p.reference} is ${p.status.replace("_", " ")}`, detail: `${p.customerName}'s ${inr(p.amountPaise)} payment has nothing to fix.` };
    }
    if (report) {
        return { headline: `Report ready: ${report.result.report.title}`, detail: `${plural(report.result.report.rowCount, "row")}. It's saved under Reports.`, report: { id: report.result.report.id, title: report.result.report.title } };
    }
    if (filter) return { headline: `Showing ${plural(filter.result?.total ?? 0, `${filter.args.status ? `${filter.args.status.replace("_", " ")} ` : ""}payment`)}`, detail: filter.title };

    const done = steps.filter((s) => s.status === "succeeded");
    if (!done.length) return { headline: "Already there", detail: steps.find((s) => s.skipReason)?.skipReason ?? "Nothing needed doing." };
    return { headline: done.at(-1).title, detail: lines.join(" ") };
}

async function finalizeRun(ctx, run) {
    const needsAttention = run.steps.some((s) => ["denied", "blocked", "approval_requested"].includes(s.status));
    const status = needsAttention ? "partial" : "succeeded";
    const done = await IntentRun.findOneAndUpdate(
        { _id: run._id, status: "running" },
        { $set: { status, outcome: buildOutcome(run.steps), awaiting: null, completedAt: new Date() } },
        { new: true }
    ).lean();
    if (!done) return reload(run); // cancelled or finished by someone else in the meantime
    await audit(ctx, done, null, "run.completed", { status, summary: `Run ${status}` });
    return done;
}

// After a step finishes: finalize if nothing is left to do, otherwise hand the run back as it is
async function afterStep(ctx, run) {
    const fresh = await reload(run);
    if (fresh.status === "running" && fresh.steps.every((s) => TERMINAL.has(s.status))) return finalizeRun(ctx, fresh);
    return fresh;
}

// ── failure: stop, undo, explain ─────────────────────────────
async function failRun(ctx, run, failedIndex, error) {
    const step = run.steps[failedIndex];
    const action = getAction(step.action);
    step.status = "failed";
    step.error = { code: error.code, message: error.message };
    const undone = [];
    const stuck = [];
    const irreversible = [];

    // A step that wrote something and then failed verification is undone first
    if (step.result && isReversible(action)) {
        try {
            await action.compensate(stepContext(ctx, run, failedIndex), step.args, step.result);
        } catch {
            stuck.push(step.title);
        }
    }
    await saveStep(run, failedIndex);
    await audit(ctx, run, failedIndex, "step.failed", { summary: `${action.audit(step.args)} failed: ${error.message}` });

    // Earlier writes are compensated, newest first
    for (let j = failedIndex - 1; j >= 0; j--) {
        const s = run.steps[j];
        if (s.status !== "succeeded" || s.kind !== "server" || s.risk === "read") continue;
        const a = getAction(s.action);
        if (!isReversible(a)) {
            irreversible.push(s.title);
            continue;
        }
        try {
            await a.compensate(stepContext(ctx, run, j), s.args, s.result);
            s.status = "rolled_back";
            await saveStep(run, j);
            await audit(ctx, run, j, "step.rolled_back", { summary: `Undid: ${a.audit(s.args)}` });
            undone.push(s.title);
        } catch {
            stuck.push(s.title);
            await audit(ctx, run, j, "step.failed", { status: "rollback_failed", summary: `Could not undo: ${a.audit(s.args)}` });
        }
    }

    // Whatever hadn't started will not start
    const sets = {};
    run.steps.forEach((s, k) => {
        if (k > failedIndex && NOT_STARTED.has(s.status)) {
            s.status = "skipped";
            s.skipReason = "Stopped because an earlier step failed.";
            sets[`steps.${k}`] = s;
        }
    });

    const tries = step.attempts > 1 ? ` after ${plural(step.attempts, "try")}` : "";
    const status = stuck.length ? "failed" : undone.length ? "rolled_back" : "failed";
    const note = irreversible.length ? ` ${irreversible.join(", ")} can't be undone.` : "";
    const outcome =
        stuck.length
            ? { headline: "Some changes could not be undone", detail: `"${step.title}" failed${tries}: ${error.message} Please check: ${stuck.join(", ")}.${note}` }
            : undone.length
              ? { headline: "Back to how it was", detail: `"${step.title}" failed${tries}: ${error.message} Undone: ${undone.join("; ")}.${note}` }
              : { headline: "Stopped", detail: `"${step.title}" failed${tries}: ${error.message}${note}` };

    const done = await IntentRun.findOneAndUpdate(
        { _id: run._id, status: "running" },
        { $set: { ...sets, status, outcome, awaiting: null, error: { code: error.code, message: error.message }, completedAt: new Date() } },
        { new: true }
    ).lean();
    if (done) await audit(ctx, done, null, "run.completed", { status, summary: `Run ${status.replace("_", " ")}` });
    return done ?? reload(run);
}

// ── one server step ──────────────────────────────────────────
async function runServerStep(ctx, run, i, action, sctx) {
    const step = run.steps[i];
    const maxAttempts = 1 + engineConfig.retryDelaysMs.length;
    let result = null;
    let failure = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        step.attempts = attempt;
        await saveStep(run, i);
        try {
            result = await action.execute(sctx, step.args);
            failure = null;
            break;
        } catch (err) {
            failure = toError(err, action);
            if (!failure.retryable || attempt === maxAttempts) break;
            await audit(ctx, run, i, "step.retried", { status: "retrying", summary: `${action.audit(step.args)}: attempt ${attempt} failed (${failure.message})` });
            await sleep(engineConfig.retryDelaysMs[attempt - 1]);
        }
    }
    if (failure) return failRun(ctx, run, i, failure);
    return verifyServerStep(ctx, run, i, action, sctx, result);
}

// Read the result back from the database and compare with what was meant to happen
async function verifyServerStep(ctx, run, i, action, sctx, result) {
    const step = run.steps[i];
    step.result = result;
    step.status = "verifying";
    await saveStep(run, i);
    await audit(ctx, run, i, "step.executed", { status: "executed" });

    let verdict;
    try {
        verdict = await action.verify(sctx, step.args, result);
    } catch (err) {
        verdict = { ok: false, expected: "A readable result", found: toError(err, action).message };
    }
    step.verification = verdict;
    if (!verdict.ok) {
        return failRun(ctx, run, i, { code: "VERIFY_FAILED", message: `The result didn't check out: expected ${verdict.expected}, found ${verdict.found}.` });
    }
    step.status = "succeeded";
    await saveStep(run, i);
    await audit(ctx, run, i, "step.verified", { status: "verified" });
    return afterStep(ctx, run);
}

const approvalSummary = (step) => {
    const a = step.args;
    const ref = a.resolved?.reference ?? "";
    if (step.action === "payments.refund") return `Refund ${inr(a.amountPaise)} · ${ref} (${a.resolved?.customerName ?? "customer"})`;
    return `${step.title} · ${ref}`.slice(0, 200);
};

async function runApprovalStep(ctx, run, i, sctx) {
    const step = run.steps[i];
    const request = getAction("approvals.request");
    const created = await request.execute(sctx, {
        action: step.action.split(".")[1],
        summary: approvalSummary(step),
        amountPaise: step.args.amountPaise ?? null,
        paymentId: step.args.paymentId ?? null,
        runId: run._id.toString(),
        stepIndex: i,
    });
    const pending = await Approval.exists({ _id: created.approvalId, workspaceId: ctx.workspace._id, status: "pending" });
    step.result = { approvalId: created.approvalId, reason: step.decision.approvalReason };
    step.verification = { ok: !!pending, expected: "Approval request created", found: pending ? "Approval request created" : "Approval request missing" };
    step.status = "approval_requested";
    await saveStep(run, i);
    await audit(ctx, run, i, "approval.requested", { status: "approval_requested", summary: `Approval requested: ${getAction(step.action).audit(step.args)}` });
    return afterStep(ctx, run);
}

// ── public API ───────────────────────────────────────────────
export async function advanceRun(ctx, runId) {
    let run = await IntentRun.findOne({ _id: runId, workspaceId: ctx.workspace._id, userId: ctx.user._id }).lean();
    if (!run || run.status !== "running") return run;

    const i = run.steps.findIndex((s) => !TERMINAL.has(s.status));
    if (i === -1) return finalizeRun(ctx, run);
    if (run.steps[i].status === "awaiting_ui") return run; // the browser owes us a report

    // Claim the step with one atomic update. A step stuck in "running" for too long (a crashed worker)
    // may be taken over; otherwise whoever lost the race just gets the run back.
    const stale = new Date(engineConfig.now() - engineConfig.staleClaimMs);
    const claimed = await IntentRun.updateOne(
        {
            _id: run._id,
            status: "running",
            $or: [{ [`steps.${i}.status`]: "pending" }, { [`steps.${i}.status`]: "running", [`steps.${i}.startedAt`]: { $lt: stale } }],
        },
        { $set: { [`steps.${i}.status`]: "running", [`steps.${i}.startedAt`]: new Date(engineConfig.now()) } }
    );
    if (claimed.modifiedCount !== 1) return reload(run);
    run = await reload(run);

    const step = run.steps[i];
    const action = getAction(step.action);
    const sctx = stepContext(ctx, run, i);

    // A step that was already carried out under this idempotency key (a crash or retry after the work
    // happened) is not done twice: pick up its result and just verify it.
    if (action.kind === "server" && action.recover) {
        const earlier = await action.recover(sctx, step.args);
        if (earlier) {
            await audit(ctx, run, i, "step.started", { status: "resumed" });
            return verifyServerStep(ctx, run, i, action, sctx, earlier);
        }
    }

    // The world may have changed since the plan was made: check again right before acting
    const fresh = await validateStep(sctx, action, step.args);
    step.decision = fresh;
    if (fresh.state === "denied" || fresh.state === "blocked") {
        return failRun(ctx, run, i, { code: "NO_LONGER_ALLOWED", message: fresh.reason });
    }
    await audit(ctx, run, i, "step.started", { status: "started" });

    if (action.kind === "ui") {
        // A "show the report" step points at the report the earlier step just built
        if (step.action === "reports.show" && !step.args.reportId) {
            const made = run.steps.find((s) => s.action === "reports.create" && s.status === "succeeded");
            if (made?.result?.report?.id) step.args = { ...step.args, reportId: made.result.report.id };
        }
        step.status = "awaiting_ui";
        step.attempts = 0;
        await saveStep(run, i, { awaiting: { stepIndex: i } });
        return reload(run);
    }
    if (fresh.state === "needs_approval") return runApprovalStep(ctx, run, i, sctx);
    return runServerStep(ctx, run, i, action, sctx);
}

/** The browser reports what the real screen shows after performing a UI step. */
export async function reportUiStep(ctx, runId, index, { ok, observed, error }) {
    const run = await IntentRun.findOne({ _id: runId, workspaceId: ctx.workspace._id, userId: ctx.user._id }).lean();
    if (!run) return null;
    const step = run.steps[index];
    if (run.status !== "running" || !step || step.status !== "awaiting_ui") {
        throw new ApiError(409, "That step isn't waiting for the screen right now.");
    }
    const action = getAction(step.action);
    const sctx = stepContext(ctx, run, index);
    step.attempts = (step.attempts ?? 0) + 1;

    let verdict;
    let seen = null;
    if (!ok) {
        verdict = { ok: false, expected: "The screen to reach the expected state", found: error ? String(error).slice(0, 120) : "The step couldn't be done on screen" };
    } else {
        const parsed = action.observedSchema.safeParse(observed ?? {});
        if (!parsed.success) {
            verdict = { ok: false, expected: "A readable screen state", found: "No usable state was reported" };
        } else {
            seen = parsed.data;
            try {
                verdict = await action.verify(sctx, step.args, seen);
            } catch (err) {
                verdict = { ok: false, expected: "A readable result", found: toError(err, action).message };
            }
        }
    }
    step.verification = verdict;

    if (verdict.ok) {
        try {
            step.result = action.describe ? await action.describe(sctx, step.args, seen) : null;
        } catch {
            step.result = null; // the answer card is a bonus: the step itself already verified
        }
        step.status = "succeeded";
        await saveStep(run, index, { awaiting: null });
        await audit(ctx, run, index, "step.verified", { status: "verified" });
        return afterStep(ctx, run);
    }

    if (step.attempts < engineConfig.uiMaxAttempts) {
        // Stays awaiting: the client performs it once more and reports again
        await saveStep(run, index);
        await audit(ctx, run, index, "step.retried", { status: "retrying", summary: `${action.audit(step.args)}: the screen didn't match, trying again` });
        return reload(run);
    }
    await IntentRun.updateOne({ _id: run._id }, { $set: { awaiting: null } });
    return failRun(ctx, run, index, { code: "VERIFY_FAILED", message: `The screen didn't match: expected ${verdict.expected}, found ${verdict.found}.` });
}

/** Cancel: steps that haven't started are skipped; finished ones stay as they are (no rollback). */
export async function cancelRun(ctx, runId) {
    const run = await IntentRun.findOne({ _id: runId, workspaceId: ctx.workspace._id, userId: ctx.user._id }).lean();
    if (!run) return null;
    if (!["planned", "needs_clarification", "running"].includes(run.status)) {
        throw new ApiError(409, "This run already finished, so there is nothing to cancel.");
    }
    const sets = {};
    run.steps.forEach((s, k) => {
        if (NOT_STARTED.has(s.status)) sets[`steps.${k}`] = { ...s, status: "skipped", skipReason: "Cancelled." };
    });
    const done = await IntentRun.findOneAndUpdate(
        { _id: run._id, status: { $in: ["planned", "needs_clarification", "running"] } },
        { $set: { ...sets, status: "cancelled", awaiting: null, completedAt: new Date(), outcome: { headline: "Cancelled", detail: "Steps that already finished were kept." } } },
        { new: true }
    ).lean();
    if (done) await audit(ctx, done, null, "run.cancelled", { status: "cancelled", summary: "Run cancelled" });
    return done ?? reload(run);
}
