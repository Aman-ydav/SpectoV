import { z } from "zod";
import { Payment } from "../../models/payment.model.js";
import { objectIdSchema } from "../../validators/common.js";
import { StepError, amountOf, callGateway, inr, loadPayment, selectorSchema, who } from "./shared.js";

const argsSchema = z.object({ paymentId: objectIdSchema, resolved: z.any().optional() });
const inputSchema = z.object({ payment: selectorSchema });

function blocker(p) {
    if (!p) return "That payment no longer exists.";
    if (p.status !== "failed") return "Only failed payments can be retried.";
    if (p.failureCode === "card_expired") return "The card has expired, a retry can't work.";
    return null;
}

export default {
    name: "payments.retry",
    description: "Retry a failed payment through the gateway. Not possible when the card has expired.",
    kind: "server",
    risk: "write",
    gateway: true,
    manualClicks: 3,
    permission: "payments:retry",
    deny: "retry payments",
    payment: { statuses: ["failed"], bulk: true }, // "retry all failed payments" is allowed (capped); no other action is bulk
    inputSchema,
    argsSchema,
    title: (a) => `Retry ${who(a) ? `${who(a)}'s ` : "the "}${amountOf(a) ? `${inr(amountOf(a))} ` : ""}payment`,
    audit: (a) => `Retry payment ${a.resolved?.reference ?? ""}`.trim(),

    async precheck(ctx, args) {
        const reason = blocker(await loadPayment(ctx.workspace._id, args.paymentId));
        return reason ? { ok: false, reason } : { ok: true };
    },

    async execute(ctx, args) {
        await callGateway(ctx);
        const p = await loadPayment(ctx.workspace._id, args.paymentId);
        const why = blocker(p);
        if (why) throw new StepError("STATE_CHANGED", why);
        const now = new Date();
        const updated = await Payment.findOneAndUpdate(
            { _id: p._id, workspaceId: ctx.workspace._id, status: "failed" },
            {
                $set: { status: "succeeded", failureCode: null },
                $push: {
                    logs: {
                        $each: [
                            { ts: now, level: "info", message: "Retry requested" },
                            { ts: new Date(now.getTime() + 600), level: "info", message: "Bank approved the payment" },
                            { ts: new Date(now.getTime() + 800), level: "info", message: "Payment captured" },
                        ],
                    },
                },
            },
            { new: true }
        );
        if (!updated) throw new StepError("PAYMENT_CHANGED", "The payment changed while the retry was running.");
        return { reference: p.reference, status: "succeeded", _undo: { status: p.status, failureCode: p.failureCode ?? null, logCount: p.logs.length } };
    },

    async verify(ctx, args) {
        const p = await loadPayment(ctx.workspace._id, args.paymentId);
        const ok = p?.status === "succeeded";
        return { ok, expected: "Payment succeeded", found: ok ? "Payment succeeded" : `Payment is ${p?.status ?? "missing"}` };
    },

    // Put the payment back exactly as it was: status, failure code and log lines
    async compensate(ctx, args, result) {
        const u = result._undo;
        await Payment.updateOne({ _id: args.paymentId, workspaceId: ctx.workspace._id }, [
            { $set: { status: u.status, failureCode: u.failureCode, logs: { $slice: ["$logs", u.logCount] } } },
        ]);
    },
};
