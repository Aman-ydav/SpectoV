import { useSyncExternalStore } from "react";

// A tiny stand-in for motion's hook, so the signed-in app and the auth pages don't have to load the
// whole animation library just to ask "does this person prefer reduced motion?".
const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(callback) {
    const mq = window.matchMedia(QUERY);
    mq.addEventListener("change", callback);
    return () => mq.removeEventListener("change", callback);
}

export function useReducedMotion() {
    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(QUERY).matches,
        () => false
    );
}
