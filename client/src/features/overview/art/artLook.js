import { stageLook } from "@/features/landing/stageLook.js";

// The corner picture on a KPI card: a fixed 112 x 100 slot, drawn 1:1 (design size = slot size).
export const ART = { w: 112, h: 100 };

/**
 * The shared landing look (saffron accent, flat hairline shadows) with the stage ground set to the
 * card colour, so the picture melts into the card instead of sitting on a grey plate in it.
 */
export function artLook(theme) {
    const look = stageLook(theme);
    return {
        ...look,
        tokens: {
            ...look.tokens,
            "--ss-canvas": "var(--card)",
            "--ss-surface": "var(--secondary)",
            "--ss-line": "var(--border)",
        },
    };
}
