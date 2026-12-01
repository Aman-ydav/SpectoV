import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { applyTheme, readPreference, systemPrefersDark, writePreference } from "@/lib/theme.js";

const ThemeContext = createContext(null);

/**
 * Provides { preference, resolved, setPreference }.
 *  - preference: what the user chose ("light" | "dark" | "system")
 *  - resolved:   what is actually shown ("light" | "dark"); follows the OS while preference is "system"
 * Stageshow demos read `resolved` so every animated tile matches the page.
 */
export function ThemeProvider({ children }) {
    const [preference, setPref] = useState(readPreference);
    const [systemDark, setSystemDark] = useState(systemPrefersDark);

    useEffect(() => {
        const mq = window.matchMedia("(prefers-color-scheme: dark)");
        const onChange = (e) => setSystemDark(e.matches);
        mq.addEventListener("change", onChange);
        return () => mq.removeEventListener("change", onChange);
    }, []);

    const resolved = preference === "system" ? (systemDark ? "dark" : "light") : preference;
    useEffect(() => applyTheme(resolved), [resolved]);

    const setPreference = useCallback((next) => {
        writePreference(next);
        setPref(next);
    }, []);

    const value = useMemo(() => ({ preference, resolved, setPreference }), [preference, resolved, setPreference]);
    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    const ctx = useContext(ThemeContext);
    if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
    return ctx;
}
