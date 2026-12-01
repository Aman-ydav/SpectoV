import crypto from "node:crypto";
import { env } from "../config/env.js";
import { COOKIE } from "../constants.js";
import { RefreshToken } from "../models/refreshToken.model.js";
import { User } from "../models/user.model.js";
import { ApiError } from "../utils/apiError.js";
import { clearAuthCookies, setAuthCookies } from "../utils/cookies.js";
import { durationToMs } from "../utils/dates.js";
import { hashRefreshToken, newRefreshToken, signAccessToken } from "../utils/tokens.js";

const GRACE_MS = 10_000; // two tabs refreshing at the same instant is normal, not theft

/** Creates a session: access JWT + a fresh refresh token (stored hashed), both set as httpOnly cookies. */
export async function issueSession(res, user, meta = {}, familyId = crypto.randomUUID()) {
    const accessToken = signAccessToken(user._id);
    const refreshToken = newRefreshToken();
    await RefreshToken.create({
        userId: user._id,
        familyId,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + durationToMs(env.REFRESH_TOKEN_EXPIRY)),
        userAgent: meta.userAgent?.slice(0, 300),
        ip: meta.ip,
    });
    setAuthCookies(res, { accessToken, refreshToken });
}

/**
 * Refresh-token rotation with reuse detection.
 *  - valid token → mark it replaced, issue a new pair in the same family
 *  - an already-used token → someone is replaying a stolen token: revoke the whole family
 *  - exception: a token replaced < 10 s ago just means two tabs raced; the winner's new
 *    cookies are already in the browser, so answer OK without revoking
 */
export async function rotateSession(req, res) {
    const raw = req.cookies?.[COOKIE.REFRESH];
    if (!raw) throw new ApiError(401, "Session expired, please sign in again");

    const doc = await RefreshToken.findOne({ tokenHash: hashRefreshToken(raw) });
    if (!doc || doc.expiresAt < new Date()) {
        clearAuthCookies(res);
        throw new ApiError(401, "Session expired, please sign in again");
    }

    const alreadyUsed = doc.revokedAt || doc.replacedAt;
    if (alreadyUsed) {
        const justRaced = !doc.revokedAt && doc.replacedAt && Date.now() - doc.replacedAt.getTime() < GRACE_MS;
        if (justRaced) return { grace: true };
        await RefreshToken.updateMany({ familyId: doc.familyId, revokedAt: null }, { revokedAt: new Date() });
        clearAuthCookies(res);
        throw new ApiError(401, "Session expired, please sign in again");
    }

    // Atomic claim: only one concurrent request can mark this token as replaced
    const claimed = await RefreshToken.findOneAndUpdate(
        { _id: doc._id, replacedAt: null, revokedAt: null },
        { replacedAt: new Date() }
    );
    if (!claimed) return { grace: true };

    const user = await User.findById(doc.userId);
    if (!user) {
        clearAuthCookies(res);
        throw new ApiError(401, "Session expired, please sign in again");
    }
    await issueSession(res, user, { userAgent: req.get("user-agent"), ip: req.ip }, doc.familyId);
    return { grace: false, user };
}

/** Logout: revoke this device's whole token family and clear cookies. */
export async function endSession(req, res) {
    const raw = req.cookies?.[COOKIE.REFRESH];
    if (raw) {
        const doc = await RefreshToken.findOne({ tokenHash: hashRefreshToken(raw) });
        if (doc) await RefreshToken.updateMany({ familyId: doc.familyId, revokedAt: null }, { revokedAt: new Date() });
    }
    clearAuthCookies(res);
}

/** Logout everywhere: revoke every refresh token this user has. */
export async function endAllSessions(userId, res) {
    await RefreshToken.updateMany({ userId, revokedAt: null }, { revokedAt: new Date() });
    clearAuthCookies(res);
}
