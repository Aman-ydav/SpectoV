import { z } from "zod";
import { Payment } from "../../models/payment.model.js";
import { Refund } from "../../models/refund.model.js";
import { REFUND_WITHOUT_APPROVAL_PAISE } from "../../constants.js";
import { objectIdSchema } from "../../validators/common.js";
import { REFUNDABLE, StepError, callGateway, inr, loadPayment, money, selectorSchema, who } from "./shared.js";

const common = { amountPaise: money.optional(), reason: z.string().trim().max(200).optional() };
const argsSchema = z.object({ paymentId: objectIdSchema, ...common, resolved: z.any().optional() });
const inputSchema = z.object({ payment: selectorSchema, ...common });

// Why a refund can't happen, or null when it can. Used at plan time (precheck) AND at execution time.
function blocker(p, amountPaise) {
    if (!p) return "That payment no longer exists.";
    if (!REFUNDABLE.includes(p.status)) {
        if (p.status === "failed") return "This payment failed, so there is nothing to refund.";
        if (p.status === "pending") return "This payment is still pending, so it can't be refunded yet.";
        return "This payment was already fully refunded.";
    }
    const remaining = p.amountPaise - (p.refundedPaise ?? 0);
    if (amountPaise > remaining) return `Only ${inr(remaining)} is left to refund on this payment.`;
    return null;
}

const refundedStatus = (p, total) => (total >= p.amountPaise ? "refunded" : "partially_refunded");

export default {
    name: "payments.refund",
    description: "Refund a succeeded payment, in full or in part. Refunds over the role's limit wait for an admin's approval.",
    kind: "server",
    risk: "destructive",
    gateway: true,
    manualClicks: 5,
    permission: "payments:refund",
    deny: "issue refunds",
    payment: { statuses: REFUNDABLE },
    inputSchema,
    argsSchema,
    // Fill the amount in at plan time, so the preview and the approval rule see the real number
    normalizeArgs: (args, payment) => ({ ...args, amountPaise: args.amountPaise ?? payment.amountPaise - (payment.refundedPaise ?? 0) }),
    title: (a) => `Refund ${a.amountPaise ? inr(a.amountPaise) : a.resolved?.amountPaise ? inr(a.resolved.amountPaise) : "the payment"} to ${who(a) ?? "the customer"}`,
    audit: (a) => `Refund ${inr(a.amountPaise ?? 0)} · ${a.resolved?.reference ?? ""}`.trim(),

    async precheck(ctx, args) {
        const reason = blocker(await loadPayment(ctx.workspace._id, args.paymentId), args.amountPaise);
        return reason ? { ok: false, reason } : { ok: true };
    },
    approval: (ctx, args) =>
        args.amountPaise > REFUND_WITHOUT_APPROVAL_PAISE && ctx.role !== "admin"
            ? `Over the ${inr(REFUND_WITHOUT_APPROVAL_PAISE)} limit: an admin has to approve.`
            : null,

    // Did an earlier attempt of THIS step (same idempotency key) already issue the refund? Then reuse it.
    async recover(ctx) {
        const existing = ctx.idemKey ? await Refund.findOne({ idempotencyKey: ctx.idemKey }).lean() : null;
        if (!existing) return null;
        return {
            refundId: existing._id.toString(),
            amountPaise: existing.amountPaise,
            replayed: true,
            _undo: { prevStatus: existing.prevStatus, prevRefundedPaise: existing.prevRefundedPaise },
        };
    },

    async execute(ctx, args) {
        await callGateway(ctx);
        const p = await loadPayment(ctx.workspace._id, args.paymentId);
        const earlier = await this.recover(ctx);
        if (earlier) return { ...earlier, reference: p?.reference };

        const why = blocker(p, args.amountPaise);
        if (why) throw new StepError("STATE_CHANGED", why);

        const total = (p.refundedPaise ?? 0) + args.amountPaise;
        const status = refundedStatus(p, total);
        // Only applies if nobody changed the payment since we read it (no lost updates)
        const updated = await Payment.findOneAndUpdate(
            { _id: p._id, workspaceId: ctx.workspace._id, status: p.status, refundedPaise: p.refundedPaise ?? 0 },
            { $set: { status, refundedPaise: total }, $push: { logs: { ts: new Date(), level: "info", message: `${status === "refunded" ? "Full" : "Partial"} refund of ${inr(args.amountPaise)} issued` } } },
            { new: true }
        );
        if (!updated) throw new StepError("PAYMENT_CHANGED", "The payment changed while the refund was running. Nothing was refunded.");

        let refund;
        try {
            refund = await Refund.create({
                workspaceId: ctx.workspace._id,
                paymentId: p._id,
                amountPaise: args.amountPaise,
                status: "succeeded",
                reason: args.reason || "Refund requested from the intent bar",
                requestedBy: ctx.user._id,
                idempotencyKey: ctx.idemKey,
                prevStatus: p.status,
                prevRefundedPaise: p.refundedPaise ?? 0,
            });
        } catch (err) {
            await Payment.updateOne({ _id: p._id, workspaceId: ctx.workspace._id }, { $set: { status: p.status, refundedPaise: p.refundedPaise ?? 0 } });
            throw err;
        }
        return {
            refundId: refund._id.toString(),
            amountPaise: args.amountPaise,
            reference: p.reference,
            _undo: { prevStatus: p.status, prevRefundedPaise: p.refundedPaise ?? 0 },
        };
    },

    // Read it back: the refund row exists AND the payment's total moved by exactly this amount
    async verify(ctx, args, result) {
        const [p, r] = await Promise.all([loadPayment(ctx.workspace._id, args.paymentId), Refund.findById(result.refundId).lean()]);
        const expectedTotal = (result._undo?.prevRefundedPaise ?? 0) + args.amountPaise;
        const ok = !!r && r.status === "succeeded" && !!p && p.refundedPaise === expectedTotal;
        return {
            ok,
            expected: `${inr(args.amountPaise)} refund recorded`,
            found: ok ? `${inr(args.amountPaise)} refund recorded` : r ? `Refunded so far: ${inr(p?.refundedPaise ?? 0)}` : "No matching refund found",
        };
    },

    async compensate(ctx, args, result) {
        const voided = await Refund.findOneAndUpdate({ _id: result.refundId, status: "succeeded" }, { $set: { status: "voided" } });
        if (!voided) return; // already undone
        const p = await Payment.findOne({ _id: args.paymentId, workspaceId: ctx.workspace._id }).lean();
        if (!p) return;
        const total = Math.max(0, (p.refundedPaise ?? 0) - args.amountPaise);
        const status = total === 0 ? result._undo?.prevStatus ?? "succeeded" : "partially_refunded";
        await Payment.updateOne(
            { _id: p._id, workspaceId: ctx.workspace._id },
            { $set: { status, refundedPaise: total }, $push: { logs: { ts: new Date(), level: "warn", message: "Refund voided (rolled back)" } } }
        );
    },
};
