import { z } from "zod";
import { Payment } from "../../models/payment.model.js";
import { objectIdSchema } from "../../validators/common.js";
import { StepError, callGateway, loadPayment, selectorSchema, who } from "./shared.js";

const message = z.string().trim().max(300).optional();
const argsSchema = z.object({ paymentId: objectIdSchema, message, resolved: z.any().optional() });
const inputSchema = z.object({ payment: selectorSchema, message });

const LOG = "Customer notified by email";

export default {
    name: "payments.notify",
    description: "Email the customer about this payment. It can't be unsent, so it is always done last.",
    kind: "server",
    risk: "write",
    gateway: true,
    reversible: false, // no compensate: an email can't be recalled
    manualClicks: 4,
    permission: "payments:note",
    deny: "contact customers",
    payment: { statuses: null },
    inputSchema,
    argsSchema,
    title: (a) => `Notify ${who(a) ?? "the customer"}`,
    audit: (a) => `Notify customer of ${a.resolved?.reference ?? "payment"}`,

    async precheck(ctx, args) {
        const p = await loadPayment(ctx.workspace._id, args.paymentId);
        return p ? { ok: true } : { ok: false, reason: "That payment no longer exists." };
    },

    async execute(ctx, args) {
        await callGateway(ctx);
        const at = new Date();
        const updated = await Payment.findOneAndUpdate(
            { _id: args.paymentId, workspaceId: ctx.workspace._id },
            { $push: { logs: { ts: at, level: "info", message: LOG } } },
            { new: true, projection: { _id: 1 } }
        );
        if (!updated) throw new StepError("STATE_CHANGED", "That payment no longer exists.");
        return { at: at.toISOString(), reference: args.resolved?.reference ?? null };
    },

    async verify(ctx, args, result) {
        const found = await Payment.exists({
            _id: args.paymentId,
            workspaceId: ctx.workspace._id,
            logs: { $elemMatch: { message: LOG, ts: new Date(result.at) } },
        });
        return { ok: !!found, expected: "Customer notified", found: found ? "Customer notified" : "No notification recorded" };
    },
};
