/**
 * Landing page layout contract. Every animated piece (hero demo, "how it works" demos, bento tiles)
 * is a React component with the SAME props:
 *
 *     ({ width, height, theme, stacked }) => <Stage width={width} height={height} .../>
 *
 *  - width, height : the MEASURED picture slot in px. The Stage must be given exactly these as its
 *                    design size (Stageshow bento rule 12), and its content must flex to any width
 *                    from 300 to 640 (and the wider desktop sizes below).
 *  - theme         : "light" | "dark", the resolved site theme. Pass it to <Stage theme=...>.
 *  - stacked       : true on narrow screens (single column), false on the desktop grid.
 */

export const DESKTOP_MIN = 1024; // px viewport: at or above this the bento is a 4-column grid

// Desktop targets (container 1120px, 4 columns, 16px gap). The real width is measured, so a 1-column
// tile is ~266 wide (268 minus its 1px borders).
//   1 col ≈ 266   2 cols ≈ 550   4 cols ≈ 1118
export const TILE_SLOTS = {
    plan:       { desktop: { w: 550,  h: 566 }, stack: { h: 380 } }, // hero, 2x2
    clicks:     { desktop: { w: 266,  h: 230 }, stack: { h: 210 } }, // stat, 1x1
    perms:      { desktop: { w: 266,  h: 230 }, stack: { h: 270 } }, // component, 1x1
    privacy:    { desktop: { w: 266,  h: 566 }, stack: { h: 380 } }, // component, 1x2
    rollback:   { desktop: { w: 266,  h: 230 }, stack: { h: 270 } }, // diagram, 1x1
    audit:      { desktop: { w: 550,  h: 230 }, stack: { h: 270 } }, // diagram, 2x1
    resume:     { desktop: { w: 266,  h: 230 }, stack: { h: 290 } }, // object, 1x1
    resilience: { desktop: { w: 1118, h: 174 }, stack: { h: 250 } }, // collection, 4x1
};

// Tile copy sits OUTSIDE the picture (Stageshow rule 6): title + one short sentence.
// Keep descriptions under ~65 characters for the 1-column tiles (two lines at 14px).
export const TILE_COPY = {
    plan:       { title: "See the plan before it runs.", body: "Every step is checked against your role first: allowed, needs approval, or blocked." },
    clicks:     { title: "Five steps, one sentence.", body: "Finding why a payment failed: by hand versus by asking." },
    perms:      { title: "Your role is the limit.", body: "Ask for more than you may do and it goes to a manager." },
    privacy:    { title: "Names never reach the AI.", body: "Emails and card numbers too: swapped for placeholders first." },
    rollback:   { title: "Fails halfway? Put it back.", body: "Earlier steps are undone, so nothing is left half-finished." },
    audit:      { title: "Every step has a receipt.", body: "A tamper-evident trail of who asked, what ran and what changed." },
    resume:     { title: "Pick up on any device.", body: "Close the tab mid-task and resume right where you stopped." },
    resilience: { title: "Works even when the AI doesn't.", body: "If one AI provider is down or rate-limited the next one answers, and a built-in parser is the last resort." },
};

// Hero demo + "how it works" demos
export const DEMO_SLOTS = {
    hero:       { desktop: { w: 640, h: 440 }, stack: { h: 400 } },
    understand: { desktop: { w: 600, h: 380 }, stack: { h: 320 } },
    do:         { desktop: { w: 600, h: 380 }, stack: { h: 320 } },
    prove:      { desktop: { w: 600, h: 380 }, stack: { h: 320 } },
};
