import { useEffect, useId, useMemo, useRef, useState } from "react";
import { formatDayLabel, formatMoney, formatMoneyCompact, formatNumber } from "@/lib/format.js";

const HEIGHT = 240;
const PAD = { top: 16, right: 12, bottom: 28, left: 52 };

/**
 * 30-day volume trend, hand-written SVG (no chart library).
 * Hover or touch scrubs a hairline + dot along the line and the headline number follows it.
 * Keyboard: focus the chart and use Left/Right/Home/End. Leaving returns to the latest day.
 */
export function TrendChart({ trend }) {
    const wrapRef = useRef(null);
    const [width, setWidth] = useState(640);
    const [active, setActive] = useState(trend.length - 1);
    const gradId = useId();

    useEffect(() => {
        const el = wrapRef.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.floor(entry.contentRect.width))));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        setActive(trend.length - 1);
    }, [trend.length]);

    const { points, maxV, line, area } = useMemo(() => {
        const innerW = width - PAD.left - PAD.right;
        const innerH = HEIGHT - PAD.top - PAD.bottom;
        const max = Math.max(1, ...trend.map((d) => d.volumePaise));
        const niceMax = max * 1.1;
        const pts = trend.map((d, i) => ({
            x: PAD.left + (trend.length === 1 ? innerW / 2 : (i / (trend.length - 1)) * innerW),
            y: PAD.top + innerH - (d.volumePaise / niceMax) * innerH,
        }));
        const l = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        const baseY = PAD.top + innerH;
        const a = pts.length ? `${l} L${pts[pts.length - 1].x.toFixed(1)},${baseY} L${pts[0].x.toFixed(1)},${baseY} Z` : "";
        return { points: pts, maxV: niceMax, line: l, area: a };
    }, [trend, width]);

    const day = trend[active] ?? trend[trend.length - 1];
    const pt = points[active] ?? points[points.length - 1];
    const baseY = HEIGHT - PAD.bottom;
    const ticks = [0, 0.5, 1].map((t) => ({ t, y: PAD.top + (HEIGHT - PAD.top - PAD.bottom) * (1 - t), v: (maxV / 1.1) * t }));

    function indexFromEvent(e) {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const innerW = width - PAD.left - PAD.right;
        const ratio = Math.min(1, Math.max(0, (x - PAD.left) / innerW));
        return Math.round(ratio * (trend.length - 1));
    }

    function onKeyDown(e) {
        if (e.key === "ArrowLeft") setActive((i) => Math.max(0, i - 1));
        else if (e.key === "ArrowRight") setActive((i) => Math.min(trend.length - 1, i + 1));
        else if (e.key === "Home") setActive(0);
        else if (e.key === "End") setActive(trend.length - 1);
        else return;
        e.preventDefault();
    }

    if (!trend.length) return null;

    return (
        <div className="grid grid-cols-1 gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2" aria-live="polite">
                <div>
                    <p className="text-sm text-muted-foreground">Volume · {formatDayLabel(day.date)}</p>
                    <p className="text-3xl font-semibold tracking-tight tabular-nums">{formatMoney(day.volumePaise)}</p>
                </div>
                <p className="text-sm text-muted-foreground tabular-nums">
                    <span className="text-success-ink">{formatNumber(day.succeeded)} succeeded</span>
                    {" · "}
                    <span className="text-danger-ink">{formatNumber(day.failed)} failed</span>
                </p>
            </div>

            <div ref={wrapRef} className="w-full min-w-0 overflow-hidden">
                <svg
                    width={width}
                    height={HEIGHT}
                    viewBox={`0 0 ${width} ${HEIGHT}`}
                    className="touch-none select-none rounded-lg"
                    role="img"
                    aria-label="Payment volume per day over the last 30 days. Use left and right arrow keys to move between days."
                    tabIndex={0}
                    onPointerMove={(e) => setActive(indexFromEvent(e))}
                    onPointerDown={(e) => setActive(indexFromEvent(e))}
                    onPointerLeave={() => setActive(trend.length - 1)}
                    onKeyDown={onKeyDown}
                    onBlur={() => setActive(trend.length - 1)}
                >
                    <defs>
                        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
                        </linearGradient>
                    </defs>

                    {ticks.map((tk) => (
                        <g key={tk.t}>
                            <line x1={PAD.left} x2={width - PAD.right} y1={tk.y} y2={tk.y} stroke="var(--border)" strokeWidth="1" strokeDasharray={tk.t === 0 ? undefined : "3 4"} />
                            <text x={PAD.left - 8} y={tk.y + 4} textAnchor="end" fontSize="11" fill="var(--muted-foreground)">
                                {formatMoneyCompact(tk.v)}
                            </text>
                        </g>
                    ))}

                    <path d={area} fill={`url(#${gradId})`} />
                    <path d={line} fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

                    {[0, Math.floor((trend.length - 1) / 2), trend.length - 1].map((i, k) => (
                        <text
                            key={i}
                            x={points[i].x}
                            y={baseY + 18}
                            textAnchor={k === 0 ? "start" : k === 2 ? "end" : "middle"}
                            fontSize="11"
                            fill="var(--muted-foreground)"
                        >
                            {formatDayLabel(trend[i].date)}
                        </text>
                    ))}

                    <line x1={pt.x} x2={pt.x} y1={PAD.top} y2={baseY} stroke="var(--foreground)" strokeOpacity="0.35" strokeWidth="1" />
                    <circle cx={pt.x} cy={pt.y} r="5" fill="var(--card)" stroke="var(--brand)" strokeWidth="2.5" />
                </svg>
            </div>
        </div>
    );
}
