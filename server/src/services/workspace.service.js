import { Workspace } from "../models/workspace.model.js";
import { Membership } from "../models/membership.model.js";
import { User } from "../models/user.model.js";
import { Customer } from "../models/customer.model.js";
import { Payment } from "../models/payment.model.js";
import { Refund } from "../models/refund.model.js";
import { Approval } from "../models/approval.model.js";
import { Report } from "../models/report.model.js";
import { IntentRun } from "../models/intentRun.model.js";
import { AuditEvent } from "../models/auditEvent.model.js";
import { EvalRun } from "../models/evalRun.model.js";
import { ApiError } from "../utils/apiError.js";
import { seedWorkspace } from "./seed.service.js";
import { REFUND_WITHOUT_APPROVAL_PAISE, ROLE_PERMISSIONS } from "../constants.js";

/** Gives a new user their own seeded demo workspace and makes them its admin. */
export async function provisionWorkspace(user) {
    const workspace = await Workspace.create({ name: "Northwind Pay", ownerId: user._id });
    try {
        await Membership.create({ workspaceId: workspace._id, userId: user._id, role: "admin" });
        await seedWorkspace(workspace);
        user.defaultWorkspaceId = workspace._id;
        await user.save();
    } catch (err) {
        await eraseWorkspace(workspace._id); // don't leave a half-built workspace behind
        throw err;
    }
    return workspace;
}

/** Permanently deletes a workspace and everything in it. */
export async function eraseWorkspace(workspaceId) {
    await Promise.all([
        Payment.deleteMany({ workspaceId }),
        Customer.deleteMany({ workspaceId }),
        Refund.deleteMany({ workspaceId }),
        Approval.deleteMany({ workspaceId }),
        Report.deleteMany({ workspaceId }),
        IntentRun.deleteMany({ workspaceId }),
        AuditEvent.deleteMany({ workspaceId }),
        EvalRun.deleteMany({ workspaceId }),
        Membership.deleteMany({ workspaceId }),
    ]);
    await Workspace.deleteOne({ _id: workspaceId });
}

// What GET /auth/me returns (shape: docs/10-M1-CONTRACT.md)
export function buildMe(req) {
    return {
        user: req.user.toPublic(),
        workspace: req.workspace.toPublic(),
        role: req.role,
        realRole: req.realRole,
        permissions: req.permissions,
        limits: { refundWithoutApprovalPaise: REFUND_WITHOUT_APPROVAL_PAISE },
    };
}

export async function listMembers(workspaceId, currentUserId) {
    const memberships = await Membership.find({ workspaceId }).lean();
    const users = await User.find({ _id: { $in: memberships.map((m) => m.userId) } }).select("name email").lean();
    const byId = new Map(users.map((u) => [u._id.toString(), u]));
    return memberships.map((m) => {
        const u = byId.get(m.userId.toString());
        return { userId: m.userId.toString(), name: u?.name ?? "Unknown", email: u?.email ?? "", role: m.role, isYou: m.userId.equals(currentUserId) };
    });
}

export async function changeMemberRole(workspaceId, userId, role) {
    const membership = await Membership.findOne({ workspaceId, userId });
    if (!membership) throw new ApiError(404, "Member not found");
    if (membership.role === "admin" && role !== "admin") {
        const admins = await Membership.countDocuments({ workspaceId, role: "admin" });
        if (admins <= 1) throw new ApiError(422, "A workspace needs at least one admin", [{ field: "role", message: "Last admin can't be demoted" }]);
    }
    membership.role = role;
    if (role !== "admin") membership.viewAsRole = null;
    await membership.save();
    return { userId: userId.toString(), role };
}

export async function setViewAs(req, role) {
    const { workspace, membership, user } = req;
    if (!workspace.isDemo || membership.role !== "admin" || !workspace.ownerId.equals(user._id)) {
        throw new ApiError(403, "“View as” is only available to the owner of a demo workspace");
    }
    membership.viewAsRole = role && role !== "admin" ? role : null;
    await membership.save();
    // reflect the new effective role on this request so the response is correct
    req.role = membership.viewAsRole ?? membership.role;
    req.permissions = ROLE_PERMISSIONS[req.role];
}

export async function setChaos(workspace, enabled) {
    workspace.chaos.enabled = enabled;
    await workspace.save();
    return { enabled };
}
