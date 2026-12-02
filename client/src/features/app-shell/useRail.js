import { useCallback, useSyncExternalStore } from "react";

/**
 * Collapsed / expanded state of the desktop side rail.
 *
 * It is a UI preference (not a credential), so it lives in a plain first-party cookie, `dwim_rail`,
 * the same way the theme does. `useSyncExternalStore` keeps every component that reads it in step
 * (the rail, its toggle button, the `[` shortcut) without a Redux slice.
 */
export const RAIL_COOKIE = "dwim_rail";

const listeners = new Set();

function read() {
    if (typeof document === "undefined") return false;
    return new RegExp(`(?:^|; )${RAIL_COOKIE}=collapsed(?:;|$)`).test(document.cookie);
}

function write(collapsed) {
    const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${RAIL_COOKIE}=${collapsed ? "collapsed" : "open"}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    listeners.forEach((l) => l());
}

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

/** `const { collapsed, toggle, setCollapsed } = useRail()` */
export function useRail() {
    const collapsed = useSyncExternalStore(subscribe, read, () => false);
    const setCollapsed = useCallback((next) => write(Boolean(next)), []);
    const toggle = useCallback(() => write(!read()), []);
    return { collapsed, toggle, setCollapsed };
}
