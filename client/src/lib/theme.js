/**
 * Theme preference: "light" | "dark" | "system".
 * Stored in a plain first-party cookie (not localStorage): it is a harmless UI preference, not a
 * credential, and a cookie is readable by the tiny inline script in index.html that sets the
 * theme BEFORE first paint, so dark mode never flashes white.
 */
export const THEME_COOKIE = "dwim_theme";
const VALID = ["light", "dark", "system"];

export function readPreference() {
    if (typeof document === "undefined") return "system";
    const match = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=(light|dark|system)`));
    return match && VALID.includes(match[1]) ? match[1] : "system";
}

export function writePreference(pref) {
    if (!VALID.includes(pref)) return;
    const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${THEME_COOKIE}=${pref}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

export const systemPrefersDark = () =>
    typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches;

export const resolveTheme = (pref) => (pref === "system" ? (systemPrefersDark() ? "dark" : "light") : pref);

// Applies the resolved theme to <html>: the .dark class drives every CSS token in index.css
export function applyTheme(resolved) {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#0e0e0d" : "#faf9f7");
}
