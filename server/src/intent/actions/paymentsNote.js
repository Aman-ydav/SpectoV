import { z } from "zod";
import { Payment } from "../../models/payment.model.js";
import { addNote } from "../../services/payment.service.js";
import { objectIdSchema } from "../../validators/common.js";
import { StepError, loadPayment, selectorSchema, who } from "./shared.js";

const text = z.string().trim().min(1).max(500);
const argsSchema = z.object({ paymentId: objectIdSchema, text, resolved: z.any().optional() });
const inputSchema = z.object({ payment: selectorSchema, text });

export default {
    name: "payments.note",
    description: "Add a short internal note (max 500 characters) to a payment.",
    kind: "server",
    risk: "write",
    gateway: false,
    manualClicks: 4,
    permission: "payments:note",
    deny: "add notes",
    payment: { statuses: null },
    inputSchema,
    argsSchema,
    title: (a) => `Add a note to ${who(a) ? `${who(a)}'s` : "the"} payment`,
    audit: (a) => `Add note to ${a.resolved?.reference ?? "payment"}`,

    async precheck(ctx, args) {
        const p = await loadPayment(ctx.workspace._id, args.paymentId);
        return p ? { ok: true } : { ok: false, reason: "That payment no longer exists." };
    },

    async execute(ctx, args) {
        const note = await addNote(ctx.workspace._id, args.paymentId, ctx.user, args.text).catch((err) => {
            if (err.statusCode === 404) throw new StepError("STATE_CHANGED", "That payment no longer exists.");
            throw err;
        });
        return { noteId: note.id, reference: args.resolved?.reference ?? null };
    },

    async verify(ctx, args, result) {
        const found = await Payment.exists({ _id: args.paymentId, workspaceId: ctx.workspace._id, "notes._id": result.noteId });
        return { ok: !!found, expected: "Note saved on the payment", found: found ? "Note saved on the payment" : "Note not found" };
    },

    async compensate(ctx, args, result) {
        await Payment.updateOne({ _id: args.paymentId, workspaceId: ctx.workspace._id }, { $pull: { notes: { _id: result.noteId } } });
    },
};
