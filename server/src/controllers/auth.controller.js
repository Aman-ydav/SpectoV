import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { clearAuthCookies } from "../utils/cookies.js";
import * as authService from "../services/auth.service.js";
import { endAllSessions, endSession, issueSession, rotateSession } from "../services/session.service.js";
import { buildMe } from "../services/workspace.service.js";

// Controllers stay thin: validate (route middleware) → service → ApiResponse. No try/catch;
// asyncHandler forwards every error to the central errorHandler.
const meta = (req) => ({ userAgent: req.get("user-agent"), ip: req.ip });

export const signup = asyncHandler(async (req, res) => {
    const user = await authService.signup(req.valid.body);
    await issueSession(res, user, meta(req));
    res.status(201).json(new ApiResponse(201, { user: user.toPublic() }, "Account created"));
});

export const login = asyncHandler(async (req, res) => {
    const user = await authService.login(req.valid.body);
    await issueSession(res, user, meta(req));
    res.status(200).json(new ApiResponse(200, { user: user.toPublic() }, "Signed in"));
});

export const google = asyncHandler(async (req, res) => {
    const { user, isNew } = await authService.googleSignIn(req.valid.body);
    await issueSession(res, user, meta(req));
    res.status(isNew ? 201 : 200).json(new ApiResponse(isNew ? 201 : 200, { user: user.toPublic(), isNew }, "Signed in with Google"));
});

export const refresh = asyncHandler(async (req, res) => {
    await rotateSession(req, res);
    res.status(200).json(new ApiResponse(200, {}, "Session refreshed"));
});

export const logout = asyncHandler(async (req, res) => {
    await endSession(req, res);
    res.status(200).json(new ApiResponse(200, {}, "Signed out"));
});

export const logoutAll = asyncHandler(async (req, res) => {
    await endAllSessions(req.user._id, res);
    res.status(200).json(new ApiResponse(200, {}, "Signed out everywhere"));
});

export const me = asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.status(200).json(new ApiResponse(200, buildMe(req)));
});

export const exportData = asyncHandler(async (req, res) => {
    const data = await authService.exportUserData(req.user);
    res.set("Cache-Control", "no-store");
    res.attachment("dwim-data-export.json").type("application/json").send(JSON.stringify(data, null, 2));
});

export const remove = asyncHandler(async (req, res) => {
    await authService.deleteAccount(req.user);
    clearAuthCookies(res);
    res.status(200).json(new ApiResponse(200, {}, "Your account and data have been deleted"));
});
