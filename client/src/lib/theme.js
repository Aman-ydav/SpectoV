/**
 * Theme preference: "light" | "dark". Light is the default; the OS setting is ignored on purpose.
 * Stored in a plain first-party cookie (not localStorage): it is a harmless UI preference, not a
 * credential, and a cookie is readable by the tiny inline script in index.html that sets the
 * theme BEFORE first paint, so dark mode never flashes white.
 * A legacy value ("system") or anything unrecognised is treated as light.
 */
export const THEME_COOKIE = "dwim_theme";
const VALID = ["light", "dark"];

export function readPreference() {
    if (typeof document === "undefined") return "light";
    const match = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=(light|dark)(?:;|$)`));
    return match ? match[1] : "light";
}

export function writePreference(pref) {
    if (!VALID.includes(pref)) return;
    const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${THEME_COOKIE}=${pref}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

// Applies the theme to <html>: the .dark class drives every CSS token in index.css
export function applyTheme(resolved) {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#0e0e0d" : "#faf9f7");
}
