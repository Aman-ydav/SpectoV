// One look for every landing Stage: our saffron accent on the kit's own light and dark themes,
// so the animated product shots match the page in both modes.
export const BRAND_ACCENT = "#F26B1D";

/**
 * House rule: no drop shadows. The kit's shadow tokens are replaced by 1px hairlines, so windows,
 * cards and phones keep their edge in light and dark without any blur.
 */
export const flatShadows = (theme) => {
    const hair = `0 0 0 1px ${theme === "dark" ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)"}`;
    return {
        "--ss-shadow-window": hair,
        "--ss-shadow-float": hair,
        "--ss-shadow-card": hair,
        "--ss-shadow-hero": hair,
        "--ss-shadow-lift": hair,
        "--ss-shadow-satellite": hair,
        "--ss-shadow-ground": hair,
    };
};

/** Spread onto every <Stage {...stageLook(theme)}>: theme, accent and flat (shadowless) tokens. */
export function stageLook(theme) {
    return {
        theme: theme === "dark" ? "dark" : "light",
        palette: "accent",
        accent: BRAND_ACCENT,
        fidelity: "standard",
        tokens: flatShadows(theme),
    };
}
