import { Approval } from "../models/approval.model.js";
import { ApiError } from "../utils/apiError.js";

// isMine lets the UI hide Approve/Reject on your own request (the server still enforces it)
export const approvalToDto = (a, userId) => ({
    id: a._id.toString(),
    isMine: !!(a.requestedBy && userId && a.requestedBy.equals(userId)),
    action: a.action,
    summary: a.summary,
    amountPaise: a.amountPaise ?? null,
    status: a.status,
    requestedByName: a.requestedByName,
    decidedByName: a.decidedByName ?? null,
    reason: a.reason ?? null,
    createdAt: a.createdAt,
});

// Admins see the whole queue; Support sees only the requests they made themselves
export async function listApprovals(req, { status, page, limit }) {
    const filter = { workspaceId: req.workspace._id };
    if (status) filter.status = status;
    if (req.role !== "admin") filter.requestedBy = req.user._id;

    const [items, total] = await Promise.all([
        Approval.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        Approval.countDocuments(filter),
    ]);
    return { items: items.map((a) => approvalToDto(a, req.user._id)), page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

/**
 * Maker-checker: an admin approves or rejects a pending request. Rules enforced here:
 * can't decide twice, can't decide your own request, decision is atomic (no double-approve).
 * (Executing an approved refund is wired to the intent engine in M3.)
 */
export async function decideApproval(req, id, { decision, reason }) {
    const approval = await Approval.findOne({ _id: id, workspaceId: req.workspace._id });
    if (!approval) throw new ApiError(404, "Approval request not found");
    if (approval.status !== "pending") throw new ApiError(409, `This request was already ${approval.status}`);
    if (approval.requestedBy && approval.requestedBy.equals(req.user._id)) {
        throw new ApiError(403, "You can't decide your own request");
    }

    const updated = await Approval.findOneAndUpdate(
        { _id: id, workspaceId: req.workspace._id, status: "pending" },
        { status: decision, decidedBy: req.user._id, decidedByName: req.user.name, decidedAt: new Date(), reason: reason?.trim() || null },
        { new: true }
    ).lean();
    if (!updated) throw new ApiError(409, "This request was just decided by someone else");
    return approvalToDto(updated, req.user._id);
}
