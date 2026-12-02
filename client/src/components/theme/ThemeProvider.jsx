import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { applyTheme, readPreference, writePreference } from "@/lib/theme.js";

const ThemeContext = createContext(null);

const REVEAL_MS = 1200;

// Where the circle starts: the middle of the button that was pressed (works for keyboard presses too,
// because a click event's currentTarget is still the button). Falls back to the top-right corner.
function originOf(el) {
    if (el && typeof el.getBoundingClientRect === "function") {
        const r = el.getBoundingClientRect();
        if (r.width > 0 || r.height > 0) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return { x: window.innerWidth - 40, y: 40 };
}

/**
 * Provides { preference, resolved, setPreference, toggle }.
 *  - preference / resolved: "light" | "dark" (identical now that there is no "system" option)
 *  - setPreference(next):   switch instantly, no animation
 *  - toggle(originEl?):     flip the theme; the new theme grows as a circle out of `originEl`
 * Stageshow demos read `resolved` so every animated tile matches the page.
 */
export function ThemeProvider({ children }) {
    const [preference, setPref] = useState(readPreference);
    const busy = useRef(false);

    useEffect(() => {
        applyTheme(preference);
    }, [preference]);

    const setPreference = useCallback((next) => {
        const value = next === "dark" ? "dark" : "light";
        writePreference(value);
        applyTheme(value);
        setPref(value);
    }, []);

    const toggle = useCallback((originEl) => {
        if (busy.current) return; // ignore clicks while a transition is running
        const root = document.documentElement;
        const next = root.classList.contains("dark") ? "light" : "dark";

        // Class + cookie + React state all change inside the transition callback, so the "new" snapshot
        // is the finished page (including re-themed Stageshow demos).
        const commit = () => {
            writePreference(next);
            applyTheme(next);
            flushSync(() => setPref(next));
        };

        const canAnimate =
            typeof document.startViewTransition === "function" &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!canAnimate) {
            commit();
            return;
        }

        const { x, y } = originOf(originEl);
        const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
        busy.current = true;
        const transition = document.startViewTransition(commit);

        // Same effect both ways: the NEW theme grows as a circle out of the button until it covers the page.
        transition.ready
            .then(() => {
                const from = `circle(0px at ${x}px ${y}px)`;
                const full = `circle(${radius}px at ${x}px ${y}px)`;
                root.animate(
                    { clipPath: [from, full] },
                    { duration: REVEAL_MS, easing: "cubic-bezier(0.22, 0.8, 0.24, 1)", pseudoElement: "::view-transition-new(root)" }
                );
            })
            .catch(() => {});

        transition.finished.finally(() => {
            busy.current = false;
        });
    }, []);

    const value = useMemo(
        () => ({ preference, resolved: preference, setPreference, toggle }),
        [preference, setPreference, toggle]
    );
    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    const ctx = useContext(ThemeContext);
    if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
    return ctx;
}
