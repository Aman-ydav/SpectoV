import { HOW_TAB_EVENT } from "./navConfig.js";

/**
 * Take the visitor to a section of the landing page.
 *  - "How it works" items also say which tab to open, through a window event the section listens for.
 *  - Smooth scroll unless the visitor asked for reduced motion.
 *  - The hash is written into the address bar without adding a history entry.
 */
export function goToSection(hash, tab) {
    if (tab) window.dispatchEvent(new CustomEvent(HOW_TAB_EVENT, { detail: tab }));
    const el = document.getElementById(hash.replace("#", ""));
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    window.history.replaceState(window.history.state, "", hash);
}

/** Clicking the logo while already on the landing page scrolls back to the top instead of doing nothing. */
export function scrollTopIfHome(event) {
    if (window.location.pathname !== "/") return;
    event.preventDefault();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
}
