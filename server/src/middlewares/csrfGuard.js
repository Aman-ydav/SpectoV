import { env } from "../config/env.js";
import { ApiError } from "../utils/apiError.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF defence for cookie auth, layered (no deprecated csurf):
 *  1. SameSite=Lax cookies (browser won't attach them to cross-site POSTs)
 *  2. the API is same-origin via proxy, so no cross-site requests are needed at all
 *  3. every state-changing request must carry a custom header. A cross-site page can't add
 *     one without a CORS preflight, which our allow-list rejects
 *  4. if an Origin header is present it must be one of ours
 *  5. a body, if any, must be JSON (HTML forms can't send that)
 */
export const csrfGuard = (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    if (req.get("x-requested-with") !== "dwim-web") {
        throw new ApiError(403, "Request blocked: missing required header");
    }
    const origin = req.get("origin");
    if (origin && !env.clientOrigins.includes(origin)) {
        throw new ApiError(403, "Request blocked: origin not allowed");
    }
    const hasBody = Number(req.get("content-length") ?? 0) > 0;
    if (hasBody && !(req.get("content-type") ?? "").includes("application/json")) {
        throw new ApiError(415, "Request body must be JSON");
    }
    next();
};
