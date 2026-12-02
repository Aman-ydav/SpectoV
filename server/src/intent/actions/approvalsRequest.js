import { z } from "zod";
import { Approval } from "../../models/approval.model.js";

const argsSchema = z.object({
    action: z.string().max(60),
    summary: z.string().max(200),
    amountPaise: z.number().int().nullable().optional(),
    paymentId: z.string().nullable().optional(),
    runId: z.string(),
    stepIndex: z.number().int(),
});

// Internal: the engine calls this when a step needs an admin's sign-off (maker-checker). A planner
// can never ask for it (`internal: true` keeps it out of the prompt and out of accepted plans).
export default {
    name: "approvals.request",
    description: "Ask an admin to approve a step. Created by the engine, never planned.",
    kind: "server",
    risk: "write",
    gateway: false,
    internal: true,
    manualClicks: 0,
    permission: "approvals:request",
    deny: "request approvals",
    inputSchema: argsSchema,
    argsSchema,
    title: () => "Ask an admin to approve",
    audit: (a) => `Request approval: ${a.action}`,

    // One approval per (run, step): a replayed step returns the first one instead of creating a duplicate
    async execute(ctx, args) {
        const existing = await Approval.findOne({ workspaceId: ctx.workspace._id, runId: args.runId, stepIndex: args.stepIndex }).lean();
        if (existing) return { approvalId: existing._id.toString() };
        const label = { admin: "Admin", support: "Support", analyst: "Analyst", viewer: "Viewer" }[ctx.role] ?? ctx.role;
        const a = await Approval.create({
            workspaceId: ctx.workspace._id,
            action: args.action,
            summary: args.summary,
            amountPaise: args.amountPaise ?? null,
            paymentId: args.paymentId ?? null,
            runId: args.runId,
            stepIndex: args.stepIndex,
            requestedBy: ctx.user._id,
            requestedByName: `${ctx.user.name} (${label})`.slice(0, 60),
        });
        return { approvalId: a._id.toString() };
    },
};
