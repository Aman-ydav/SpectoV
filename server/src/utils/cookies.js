import { env } from "../config/env.js";
import { COOKIE } from "../constants.js";
import { durationToMs } from "./dates.js";

/**
 * Auth cookies. Tokens live ONLY here: httpOnly (JavaScript can't read them), Secure in
 * production, SameSite=Lax. The API is reached same-origin (Vite proxy in dev, Vercel rewrite
 * in prod) so these are first-party cookies. The refresh cookie's Path is narrowed so the
 * browser sends it only to the auth endpoints.
 */
const base = { httpOnly: true, secure: env.isProd, sameSite: "lax" };

export function setAuthCookies(res, { accessToken, refreshToken }) {
    res.cookie(COOKIE.ACCESS, accessToken, {
        ...base,
        path: COOKIE.ACCESS_PATH,
        maxAge: durationToMs(env.ACCESS_TOKEN_EXPIRY),
    });
    res.cookie(COOKIE.REFRESH, refreshToken, {
        ...base,
        path: COOKIE.REFRESH_PATH,
        maxAge: durationToMs(env.REFRESH_TOKEN_EXPIRY),
    });
}

export function clearAuthCookies(res) {
    res.clearCookie(COOKIE.ACCESS, { ...base, path: COOKIE.ACCESS_PATH });
    res.clearCookie(COOKIE.REFRESH, { ...base, path: COOKIE.REFRESH_PATH });
}
