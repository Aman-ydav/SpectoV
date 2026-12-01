import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/apiError.js";
import { verifyAccessToken } from "../utils/tokens.js";
import { COOKIE, ROLE_PERMISSIONS } from "../constants.js";
import { User } from "../models/user.model.js";
import { Workspace } from "../models/workspace.model.js";
import { Membership } from "../models/membership.model.js";

/**
 * verifyAuth: reads the httpOnly access cookie, loads the user, their workspace and role, and
 * attaches them to the request:
 *   req.user · req.workspace · req.membership · req.realRole · req.role · req.permissions
 * Everything downstream (controllers, the intent engine) scopes by req.workspace._id taken from
 * here, never from the request body.
 */
export const verifyAuth = asyncHandler(async (req, _res, next) => {
    const token = req.cookies?.[COOKIE.ACCESS];
    if (!token) throw new ApiError(401, "Please sign in");

    let payload;
    try {
        payload = verifyAccessToken(token);
    } catch {
        throw new ApiError(401, "Session expired"); // client answers with one silent refresh
    }

    const user = await User.findById(payload.sub);
    if (!user) throw new ApiError(401, "Please sign in");

    const membership =
        (user.defaultWorkspaceId && (await Membership.findOne({ userId: user._id, workspaceId: user.defaultWorkspaceId }))) ||
        (await Membership.findOne({ userId: user._id }));
    if (!membership) throw new ApiError(403, "Your account has no workspace");

    const workspace = await Workspace.findById(membership.workspaceId);
    if (!workspace) throw new ApiError(403, "Your account has no workspace");

    // "View as" only ever lowers privileges, and only for the owner of a demo workspace
    const canViewAs = workspace.isDemo && membership.role === "admin" && workspace.ownerId.equals(user._id);
    const role = canViewAs && membership.viewAsRole ? membership.viewAsRole : membership.role;

    req.user = user;
    req.workspace = workspace;
    req.membership = membership;
    req.realRole = membership.role;
    req.role = role;
    req.permissions = ROLE_PERMISSIONS[role] ?? [];
    next();
});

// requirePermission("payments:note") → 403 unless the effective role has every listed permission
export const requirePermission =
    (...needed) =>
    (req, _res, next) => {
        if (!needed.every((p) => req.permissions?.includes(p))) {
            throw new ApiError(403, "You don't have permission to do that");
        }
        next();
    };
