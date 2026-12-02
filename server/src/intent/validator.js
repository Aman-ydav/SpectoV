import { permissionOf } from "./registry.js";

/**
 * Validates ONE step. Runs when the plan is made AND again just before the step executes, because
 * the world can change in between (a payment refunded by someone else, a role changed with "view as").
 *
 * In order: arguments fit the action's schema → the effective role may do it → the state allows it
 * (precheck) → does it need an admin's approval?
 *
 * Result: { state: "allowed" | "needs_approval" | "denied" | "blocked", reason, approvalReason }
 *   denied  = your ROLE says no       blocked = the STATE says no (nothing found, wrong status...)
 */
export async function validateStep(ctx, action, args) {
    const parsed = action.argsSchema.safeParse(args);
    if (!parsed.success) {
        return { state: "blocked", reason: "I couldn't make sense of the details for this step.", approvalReason: null };
    }
    const clean = parsed.data;

    const needed = permissionOf(action, clean);
    if (needed && !ctx.permissions.includes(needed)) {
        return { state: "denied", reason: `Your role (${ctx.role}) can't ${action.deny ?? "do that"}.`, approvalReason: null };
    }

    if (action.precheck) {
        const pre = await action.precheck(ctx, clean);
        if (!pre.ok) return { state: "blocked", reason: pre.reason, approvalReason: null };
    }

    const approvalReason = action.approval ? action.approval(ctx, clean) : null;
    if (approvalReason) {
        if (!ctx.permissions.includes("approvals:request")) {
            return { state: "denied", reason: `Your role (${ctx.role}) can't request approvals.`, approvalReason: null };
        }
        return { state: "needs_approval", reason: null, approvalReason };
    }
    return { state: "allowed", reason: null, approvalReason: null };
}
