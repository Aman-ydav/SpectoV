/**
 * Tiny helpers for the three "how it works" demos: a camera that glides from action to action.
 *
 * `Camera` (Stageshow kit) pushes in on a rect given in stage pixels and keeps `pad` of air around it.
 * These helpers build that rect from a zoom factor, so every shot is "look at THIS, at 1.6x". The
 * view is clamped inside the scene (the camera cannot show past the edge), and the focus rect is the
 * view minus `PAD`, so what the camera pushes in on always sits clear of the soft feathered edge.
 */

export const PAD = 24; // air the camera keeps around its focus, in stage px (more than the feather)
export const FEATHER = 18; // soft edge while zoomed
export const CAM = 950; // one camera move, ms. The script waits this long, so the cursor only moves once the view has settled

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The focus rect for a view `zoom` times closer, centred as near (cx, cy) as the scene allows. */
export const view = (W, H, zoom, cx, cy) => {
    const vw = W / zoom;
    const vh = H / zoom;
    const x = clamp(cx - vw / 2, 0, W - vw);
    const y = clamp(cy - vh / 2, 0, H - vh);
    return { x: x + PAD, y: y + PAD, width: vw - 2 * PAD, height: vh - 2 * PAD };
};

/**
 * Build a `look(name, zoom, opts)` for one stage size. `ax`/`ay` pick the point inside the target
 * (0 to 1, centre by default); `dx`/`dy` nudge it in stage px. Measures the LAYOUT rect, so the
 * zoom itself never feeds back into the measure.
 */
export function makeLook(a, W, H) {
    return (name, zoom, { ax = 0.5, ay = 0.5, dx = 0, dy = 0 } = {}) => {
        const r = a.rect(name, { layout: true });
        return view(W, H, zoom, r.x + r.width * ax + dx, r.y + r.height * ay + dy);
    };
}

/** Like `look`, but centred between two targets (the mid-point of their centres). */
export function makeLookBetween(a, W, H) {
    return (nameA, nameB, zoom, { ax = 0.5, dx = 0, dy = 0 } = {}) => {
        const p = a.rect(nameA, { layout: true });
        const q = a.rect(nameB, { layout: true });
        const cx = (p.x + p.width * ax + q.x + q.width * ax) / 2;
        const cy = (p.y + p.height / 2 + q.y + q.height / 2) / 2;
        return view(W, H, zoom, cx + dx, cy + dy);
    };
}
