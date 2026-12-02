/** Small helpers for driving the real screen: wait for something to be true, find a target, read the live URL. */

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Poll `check()` until it returns something truthy (returned to the caller) or `timeout` ms pass (throws `message`). */
export async function waitFor(check, { timeout = 8000, interval = 50, message = "The screen didn't respond in time." } = {}) {
    const end = Date.now() + timeout;
    for (;;) {
        const value = check();
        if (value) return value;
        if (Date.now() > end) throw new Error(message);
        await sleep(interval);
    }
}

/** The element a step points at, e.g. data-intent-target="payments-filter-failed". Null when it isn't on screen. */
export const findTarget = (name) => document.querySelector(`[data-intent-target="${name}"]`);

export const livePath = () => window.location.pathname;

/**
 * Change query params on the LIVE url (not a render-time snapshot), the same rule as lib/useUrlParams:
 * empty values remove the key. `navigate` is react-router's.
 */
export function patchSearch(navigate, patch, { replace = true } = {}) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
        if (value === "" || value === null || value === undefined || value === false) next.delete(key);
        else next.set(key, String(value));
    }
    const search = next.toString();
    navigate({ pathname: window.location.pathname, search: search ? `?${search}` : "" }, { replace });
}

/** Let React paint after a state change before we read the screen back. */
export const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
