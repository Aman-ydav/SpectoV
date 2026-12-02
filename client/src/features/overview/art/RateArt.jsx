import { useMemo } from "react";
import { Icon, Stage } from "@/stageshow";
import { artLook } from "./artLook.js";
import "./art.css";

// SUCCESS RATE: one track and one arc (round caps). The arc sweeps to the workspace's real rate, a tick
// grows in the middle, then the ring is re-measured: it dissolves and a fresh empty one takes its place.
// `rate` is 0..1.

const makeScript = (rate) => async (a) => {
    await a.wait(1000);
    await a.set({ p: rate });
    await a.wait(1500);
    await a.set({ tick: true });
    await a.wait(3300);
    await a.set({ gone: true }); // re-measure: dissolve...
    await a.wait(520);
    await a.snap({ p: 0, tick: false }); // ...reset while unseen...
    await a.set({ gone: false }); // ...and the fresh ring fades back in
    await a.wait(700);
};

export default function RateArt({ width, height, theme, rate = 0.95, tone = "success" }) {
    const value = Math.min(1, Math.max(0, Number(rate) || 0));
    const script = useMemo(() => makeScript(value), [value]);
    const initial = { p: 0, tick: false, gone: false };
    const poster = { p: value, tick: true, gone: false };
    return (
        <Stage width={width} height={height} {...artLook(theme)} initial={initial} poster={poster} script={script} play="loop" className="ov-art ov-rate">
            {(s) => (
                <div className="ov-rate-ring" data-gone={s.gone || undefined}>
                    <svg viewBox="0 0 60 60" width="60" height="60" aria-hidden="true">
                        <circle cx="30" cy="30" r="25" fill="none" stroke="var(--ss-ink-3)" strokeWidth="6" />
                        <circle
                            cx="30"
                            cy="30"
                            r="25"
                            fill="none"
                            stroke={tone === "warning" ? "var(--ss-warning)" : "var(--ss-success)"}
                            strokeWidth="6"
                            strokeLinecap="round"
                            pathLength="100"
                            strokeDasharray="100"
                            strokeDashoffset={100 - s.p * 100}
                            transform="rotate(-90 30 30)"
                            className="ov-rate-arc"
                        />
                    </svg>
                    <span className="ov-rate-tick" data-tone={tone} data-on={s.tick || undefined}>
                        <Icon name="check" size={20} stroke={2.25} />
                    </span>
                </div>
            )}
        </Stage>
    );
}
