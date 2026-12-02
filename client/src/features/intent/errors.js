/**
 * Turns whatever an API call threw (normalised by store/api.js to { status, message, errors, requestId })
 * into one friendly object: { kind, message, requestId?, retryable }.
 */
export function friendlyError(err) {
    const status = err?.status;
    const requestId = err?.requestId;
    if (status === 429) {
        return { kind: "rate", message: "You're going a little fast. Wait a few seconds and try again.", requestId, retryable: true };
    }
    if (typeof status === "number" && status >= 500) {
        return { kind: "server", message: "Something went wrong on our side. Nothing was changed by this request. Try again in a moment.", requestId, retryable: true };
    }
    if (status === 401) {
        return { kind: "auth", message: "Your session ended. Sign in again to continue.", requestId, retryable: false };
    }
    if (status === 422) {
        return { kind: "invalid", message: err?.errors?.[0]?.message || err?.message || "That request wasn't valid.", requestId, retryable: false };
    }
    if (status === "FETCH_ERROR" || status === undefined) {
        return { kind: "network", message: err?.message || "We couldn't reach the server. Check your connection and try again.", requestId, retryable: true };
    }
    return { kind: "other", message: err?.message || "That didn't work.", requestId, retryable: status === 409 ? false : true };
}
