import { z } from "zod";
import { getPaymentDetail } from "../../services/payment.service.js";
import { objectIdSchema } from "../../validators/common.js";
import { amountOf, inr, observedPath, selectorSchema, who } from "./shared.js";

const base = { section: z.enum(["logs", "notes"]).optional() };
const argsSchema = z.object({ paymentId: objectIdSchema, ...base, resolved: z.any().optional() });
const inputSchema = z.object({ payment: selectorSchema, ...base });

export default {
    name: "payments.open",
    description: "Open one payment's detail panel, optionally scrolled to its logs or notes. Shows why a payment failed.",
    kind: "ui",
    risk: "read",
    gateway: false,
    manualClicks: 2,
    permission: "payments:read",
    deny: "view payments",
    payment: { statuses: null },
    inputSchema,
    argsSchema,
    observedSchema: z.object({ pathname: observedPath.optional(), openId: z.string().max(64), hasLogs: z.boolean().optional() }),
    title: (a) => `Open ${who(a) ? `${who(a)}'s ` : "the "}${amountOf(a) ? `${inr(amountOf(a))} ` : ""}payment`,
    audit: (a) => `Open payment ${a.resolved?.reference ?? ""}`.trim(),
    async verify(_ctx, args, observed) {
        const ref = args.resolved?.reference ?? "the payment";
        const ok = observed.openId === args.paymentId;
        return { ok, expected: `${ref} open`, found: ok ? `${ref} open` : "A different payment is open" };
    },
    // The root cause is the answer the user asked for: read it from the database, never from the screen
    async describe(ctx, args) {
        const d = await getPaymentDetail(ctx.workspace._id, args.paymentId);
        return {
            payment: { id: d.id, reference: d.reference, customerName: d.customer.name, amountPaise: d.amountPaise, status: d.status, failureCode: d.failureCode },
            rootCause: d.rootCause,
        };
    },
};
