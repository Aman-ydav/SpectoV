import { Approval } from "../models/approval.model.js";
import { IntentRun } from "../models/intentRun.model.js";
import { appendAudit, maskArgs } from "./audit.js";
import { engineConfig, sleep } from "./config.js";
import { buildOutcome } from "./executor.js";
import { getAction, isReversible } from "./registry.js";
import { StepError, inr, loadPayment } from "./actions/shared.js";

/**
 * What happens AFTER an admin decides an approval request (maker-checker):
 *
 *   rejected  -> nothing runs. The run that asked (if any) shows that step as "Rejected by <name>".
 *   approved  -> the refund is carried out through the SAME action code the intent engine uses
 *                (precheck, gateway, idempotency key, read-back verify), with the admin as the actor.
 *                If it can't be done (gateway down, payment already refunded...) the approval stays
 *                "approved" with execution.status = "failed" and a plain reason. Never an exception.
 *
 * Every transition writes a hash-chained audit event. Running this twice for the same approval can't
 * refund twice: the refund carries the idempotency key "approval:<id>".
 */

const label = { "payments.refund": "refund" };

const failureOf = (err) => {
    if (err instanceof StepError) return { message: err.message, retryable: err.retryable };
    console.error(`[approval] unexpected error: ${err?.name ?? "Error"}`); // never the message: it could hold data
    return { message: "Something went wrong while issuing the refund.", retryable: false };
};

async function auditStep(ctx, approval, type, status, summary, args) {
    return appendAudit(ctx, {
        type,
        runId: approval.runId ?? null,
        stepIndex: approval.stepIndex ?? null,
        action: "payments.refund",
        status,
        summary,
        argsMasked: { approvalId: approval._id.toString(), ...maskArgs(args) },
    });
}

// Carries out an approved refund. Returns the execution record to store on the approval.
async function executeRefund(ctx, approval) {
    const action = getAction("payments.refund");
    const payment = await loadPayment(ctx.workspace._id, approval.paymentId);
    if (!payment) return { execution: { status: "failed", message: "That payment no longer exists. Nothing was refunded." } };

    const remaining = payment.amountPaise - (payment.refundedPaise ?? 0);
    const args = {
        paymentId: approval.paymentId.toString(),
        amountPaise: approval.amountPaise ?? remaining,
        reason: "Approved refund request",
        resolved: { reference: payment.reference, customerName: payment.customerId?.name, amountPaise: payment.amountPaise },
    };
    // The approval is a standalone gateway call. With chaos on, the gateway is down for it (ordinal 2 = "fails").
    const sctx = { ...ctx, run: approval.runId ? { id: approval.runId.toString() } : null, stepIndex: approval.stepIndex ?? null, idemKey: `approval:${approval._id}`, gatewayOrdinal: 2 };

    let result = await action.recover(sctx); // an earlier attempt already issued it? Then reuse, never repeat
    if (!result) {
        const pre = await action.precheck(sctx, args);
        if (!pre.ok) return { args, execution: { status: "failed", message: `${pre.reason} Nothing was refunded.` } };

        const maxAttempts = 1 + engineConfig.retryDelaysMs.length;
        let failure = null;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                result = await action.execute(sctx, args);
                failure = null;
                break;
            } catch (err) {
                failure = failureOf(err);
                if (!failure.retryable || attempt === maxAttempts) break;
                await auditStep(ctx, approval, "step.retried", "retrying", `Approved refund: attempt ${attempt} failed (${failure.message})`, args);
                await sleep(engineConfig.retryDelaysMs[attempt - 1]);
            }
        }
        if (failure) {
            await auditStep(ctx, approval, "step.failed", "failed", `Approved refund failed: ${failure.message}`, args);
            return { args, execution: { status: "failed", message: `${failure.message} Nothing was refunded.` } };
        }
    }

    await auditStep(ctx, approval, "step.executed", "executed", `Approved refund ${inr(args.amountPaise)} · ${payment.reference}`, args);
    let verdict;
    try {
        verdict = await action.verify(sctx, args, result);
    } catch (err) {
        verdict = { ok: false, expected: "A readable result", found: failureOf(err).message };
    }
    if (!verdict.ok) {
        if (isReversible(action)) await action.compensate(sctx, args, result).catch(() => {});
        await auditStep(ctx, approval, "step.failed", "failed", `Approved refund didn't check out: ${verdict.found}`, args);
        return { args, result, verdict, execution: { status: "failed", message: `The refund didn't check out (expected ${verdict.expected}, found ${verdict.found}). It was undone.` } };
    }
    await auditStep(ctx, approval, "step.verified", "verified", `Approved refund verified · ${payment.reference}`, args);
    return {
        args,
        result,
        verdict,
        execution: { status: "succeeded", message: `Refunded ${inr(args.amountPaise)} on ${payment.reference}.`, refundId: result.refundId },
    };
}

// The run that asked for this approval: update the waiting step and, if the run had finished, its outcome
async function syncRun(approval, change) {
    if (!approval.runId || approval.stepIndex == null) return;
    const run = await IntentRun.findOne({ _id: approval.runId, workspaceId: approval.workspaceId }).lean();
    const i = approval.stepIndex;
    const step = run?.steps?.[i];
    if (!step || step.status !== "approval_requested") return; // already settled: idempotent

    Object.assign(step, change);
    const sets = { [`steps.${i}`]: step };

    if (run.status === "partial" || run.status === "succeeded") {
        const attention = run.steps.some((s) => ["denied", "blocked", "approval_requested", "failed"].includes(s.status));
        const status = attention ? "partial" : "succeeded";
        const built = buildOutcome(run.steps);
        const rejected = run.steps.filter((s) => s.status === "blocked" && s.decision?.reason?.startsWith("Rejected by")).length;
        let outcome = built;
        if (status === "succeeded") outcome = { ...built, headline: "All steps done", detail: [built.headline, built.detail].filter(Boolean).join(". ") };
        else if (rejected) outcome = { ...built, headline: `${built.headline}, ${rejected} rejected` };
        sets.status = status;
        sets.outcome = outcome;
    }
    await IntentRun.updateOne({ _id: run._id, [`steps.${i}.status`]: "approval_requested" }, { $set: sets });
}

/**
 * Call right after the atomic decision. `approval` is the decided document (lean).
 * Returns nothing: the outcome is stored on the approval (`execution`) and on the run.
 */
export async function settleApproval(ctx, approval) {
    const decided = approval.status; // "approved" | "rejected"
    const amount = approval.amountPaise ? ` ${inr(approval.amountPaise)}` : "";
    await appendAudit(ctx, {
        type: "approval.decided",
        runId: approval.runId ?? null,
        stepIndex: approval.stepIndex ?? null,
        action: approval.action === "refund" ? "payments.refund" : null,
        status: decided,
        summary: `Approval ${decided}: ${label["payments." + approval.action] ?? approval.action}${amount}`,
        argsMasked: { approvalId: approval._id.toString(), ...(approval.paymentId ? { paymentId: approval.paymentId.toString() } : {}), ...(approval.amountPaise ? { amountPaise: approval.amountPaise } : {}) },
    });

    if (decided === "rejected") {
        await syncRun(approval, {
            status: "blocked",
            decision: { state: "blocked", reason: `Rejected by ${approval.decidedByName ?? "an admin"}`, approvalReason: null },
        });
        return;
    }

    if (approval.action !== "refund" || !approval.paymentId) return; // nothing to carry out for other kinds

    let done;
    try {
        done = await executeRefund(ctx, approval);
    } catch (err) {
        done = { execution: { status: "failed", message: `${failureOf(err).message} Nothing was refunded.` } };
    }
    await Approval.updateOne({ _id: approval._id }, { $set: { execution: { ...done.execution, at: new Date() } } });

    if (done.execution.status === "succeeded") {
        await syncRun(approval, {
            status: "succeeded",
            result: { ...done.result, approvalId: approval._id.toString() },
            verification: done.verdict,
            attempts: 1,
        });
    } else {
        await syncRun(approval, { status: "failed", error: { code: "APPROVED_REFUND_FAILED", message: done.execution.message } });
    }
}
