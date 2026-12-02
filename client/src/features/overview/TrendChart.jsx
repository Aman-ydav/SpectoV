import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { formatDayLabel, formatMoney, formatMoneyCompact, formatNumber } from "@/lib/format.js";
import "./overview.css";

const HEIGHT = 300;
const PAD = { top: 18, right: 18, bottom: 32, left: 54 };
const RANGES = [7, 14, 30];
const METRICS = [
    { id: "volume", label: "Volume" },
    { id: "payments", label: "Payments" },
];

// ── geometry helpers ───────────────────────────────────────────────────────────────────────────

/** A "nice" axis: round step (1, 2, 2.5, 5 x 10^n), 4 intervals, so ticks read as ₹10K / ₹20K, never ₹13.7K. */
function niceScale(max, intervals = 4) {
    const safe = Math.max(max, 1e-9);
    const raw = safe / intervals;
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const frac = raw / pow;
    const step = (frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10) * pow;
    return { step, max: step * Math.ceil(safe / step - 1e-9) };
}

/**
 * Smooth path through the points that never overshoots them (monotone cubic, Fritsch-Carlson):
 * a day with no failures can't dip the curve below zero.
 */
function smoothPath(pts) {
    const n = pts.length;
    if (n === 0) return "";
    if (n === 1) return `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    const dx = [];
    const slope = [];
    for (let i = 0; i < n - 1; i++) {
        dx[i] = pts[i + 1].x - pts[i].x;
        slope[i] = (pts[i + 1].y - pts[i].y) / dx[i];
    }
    const t = [slope[0]];
    for (let i = 1; i < n - 1; i++) {
        t[i] =
            slope[i - 1] * slope[i] <= 0
                ? 0
                : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / slope[i - 1] + (dx[i] + 2 * dx[i - 1]) / slope[i]);
    }
    t[n - 1] = slope[n - 2];
    let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) {
        const c1x = pts[i].x + dx[i] / 3;
        const c1y = pts[i].y + (t[i] * dx[i]) / 3;
        const c2x = pts[i + 1].x - dx[i] / 3;
        const c2y = pts[i + 1].y - (t[i + 1] * dx[i]) / 3;
        d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${pts[i + 1].x.toFixed(1)},${pts[i + 1].y.toFixed(1)}`;
    }
    return d;
}

const compactCount = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n % 1000 ? 1 : 0)}K` : String(Math.round(n)));

// ── small controls ─────────────────────────────────────────────────────────────────────────────

function Choice({ label, options, value, onChange, format = (o) => o.label ?? String(o) }) {
    return (
        <div role="group" aria-label={label} className="inline-flex rounded-lg bg-secondary p-0.5">
            {options.map((o) => {
                const id = o.id ?? o;
                const on = id === value;
                return (
                    <button
                        key={id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onChange(id)}
                        className={cn(
                            "h-7 rounded-md px-2.5 text-xs font-medium transition-[background-color,color,transform] duration-200 active:scale-95",
                            on ? "bg-card text-foreground ring-1 ring-border" : "text-muted-foreground hover:text-foreground"
                        )}
                    >
                        {format(o)}
                    </button>
                );
            })}
        </div>
    );
}

function Legend({ items }) {
    return (
        <ul className="flex items-center gap-4 text-xs text-muted-foreground">
            {items.map((i) => (
                <li key={i.label} className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{ background: i.color }} aria-hidden="true" />
                    {i.label}
                </li>
            ))}
        </ul>
    );
}

// ── the chart ──────────────────────────────────────────────────────────────────────────────────

/**
 * Daily trend, hand-written SVG (no chart library).
 *  - "Volume" is one saffron area; "Payments" is succeeded vs failed counts.
 *  - 7 / 14 / 30 day range, derived from the 30 days the API returns.
 *  - Hover, touch-drag or focus + arrow keys scrub a hairline and a tooltip; the headline follows.
 *    Idle, the headline is the total for the range.
 */
export function TrendChart({ trend }) {
    const wrapRef = useRef(null);
    const [width, setWidth] = useState(720);
    const [range, setRange] = useState(30);
    const [metric, setMetric] = useState("volume");
    const [active, setActive] = useState(null);
    const uid = useId().replace(/:/g, "");

    useEffect(() => {
        const el = wrapRef.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.floor(entry.contentRect.width))));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    const data = useMemo(() => trend.slice(-range), [trend, range]);
    const n = data.length;

    const model = useMemo(() => {
        const innerW = width - PAD.left - PAD.right;
        const innerH = HEIGHT - PAD.top - PAD.bottom;
        const baseY = PAD.top + innerH;
        const xAt = (i) => PAD.left + (n === 1 ? innerW / 2 : (i / (n - 1)) * innerW);

        const series =
            metric === "volume"
                ? [{ key: "volumePaise", label: "Volume", color: "var(--brand)", values: data.map((d) => d.volumePaise) }]
                : [
                      { key: "succeeded", label: "Succeeded", color: "var(--success)", values: data.map((d) => d.succeeded) },
                      { key: "failed", label: "Failed", color: "var(--destructive)", values: data.map((d) => d.failed) },
                  ];
        const rawMax = Math.max(0, ...series.flatMap((s) => s.values));
        // volume is niced in rupees so the ticks land on round rupee amounts
        const unit = metric === "volume" ? 100 : 1;
        const scale = niceScale(rawMax / unit, 4);
        const top = scale.max * unit;
        const yAt = (v) => baseY - (top > 0 ? (v / top) * innerH : 0);

        const ticks = Array.from({ length: Math.round(scale.max / scale.step) + 1 }, (_, i) => {
            const v = i * scale.step * unit;
            return { y: yAt(v), v, label: metric === "volume" ? formatMoneyCompact(v) : compactCount(v) };
        });

        const lines = series.map((s) => {
            const pts = s.values.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
            const line = smoothPath(pts);
            const area = pts.length ? `${line} L${pts[pts.length - 1].x.toFixed(1)},${baseY} L${pts[0].x.toFixed(1)},${baseY} Z` : "";
            return { ...s, pts, line, area };
        });

        // x labels: as many as fit, always ending on the latest day
        const maxLabels = Math.max(2, Math.floor(innerW / 76));
        const step = Math.ceil(n / maxLabels);
        const labelIdx = Array.from({ length: n }, (_, i) => i).filter((i) => (n - 1 - i) % step === 0);

        return { innerW, baseY, xAt, ticks, lines, labelIdx, rawMax };
    }, [data, n, width, metric]);

    const idle = active === null;
    const day = idle ? null : data[active];

    // The headline: the range total when idle, the day under the pointer otherwise
    const totals = useMemo(
        () => ({
            volume: data.reduce((s, d) => s + d.volumePaise, 0),
            succeeded: data.reduce((s, d) => s + d.succeeded, 0),
            failed: data.reduce((s, d) => s + d.failed, 0),
        }),
        [data]
    );
    const view = idle ? { succeeded: totals.succeeded, failed: totals.failed, volume: totals.volume } : { succeeded: day.succeeded, failed: day.failed, volume: day.volumePaise };
    const headline = metric === "volume" ? formatMoney(view.volume) : `${formatNumber(view.succeeded + view.failed)} payments`;
    const caption = idle ? `Last ${range} days` : formatDayLabel(day.date);

    function indexFromEvent(e) {
        const rect = e.currentTarget.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left - PAD.left) / model.innerW));
        return Math.round(ratio * (n - 1));
    }

    function onKeyDown(e) {
        if (e.key === "ArrowLeft") setActive((i) => Math.max(0, (i ?? n) - 1));
        else if (e.key === "ArrowRight") setActive((i) => Math.min(n - 1, (i ?? -1) + 1));
        else if (e.key === "Home") setActive(0);
        else if (e.key === "End") setActive(n - 1);
        else if (e.key === "Escape") setActive(null);
        else return;
        e.preventDefault();
    }

    if (!n) return null;

    const allZero = model.rawMax === 0;
    const anchorX = active === null ? 0 : model.xAt(active);
    const tipW = 150;
    const tipLeft = Math.min(width - tipW / 2 - 4, Math.max(tipW / 2 + 4, anchorX));
    const tipTop = active === null ? 0 : Math.min(...model.lines.map((l) => l.pts[active].y));
    const animKey = `${metric}-${range}`;

    return (
        <div className="grid grid-cols-1 gap-5">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div aria-live="polite" aria-atomic="true">
                    <p className="text-sm text-muted-foreground">
                        {METRICS.find((m) => m.id === metric).label} <span aria-hidden="true">·</span> {caption}
                    </p>
                    <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight">{headline}</p>
                    <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                        <span className="text-success-ink">{formatNumber(view.succeeded)} succeeded</span>
                        {" · "}
                        <span className={view.failed ? "text-danger-ink" : undefined}>{formatNumber(view.failed)} failed</span>
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Choice label="Measure" options={METRICS} value={metric} onChange={setMetric} />
                    <Choice
                        label="Range"
                        options={RANGES}
                        value={range}
                        onChange={(r) => {
                            setRange(r);
                            setActive(null);
                        }}
                        format={(r) => `${r}d`}
                    />
                </div>
            </div>

            <div ref={wrapRef} className="relative w-full min-w-0">
                <svg
                    width={width}
                    height={HEIGHT}
                    viewBox={`0 0 ${width} ${HEIGHT}`}
                    className="block touch-pan-y select-none overflow-visible rounded-lg outline-offset-4"
                    role="img"
                    aria-label={`${METRICS.find((m) => m.id === metric).label} per day for the last ${range} days. Focus the chart, then use the left and right arrow keys to read each day.`}
                    tabIndex={0}
                    onPointerMove={(e) => setActive(indexFromEvent(e))}
                    onPointerDown={(e) => setActive(indexFromEvent(e))}
                    onPointerLeave={() => setActive(null)}
                    onKeyDown={onKeyDown}
                    onFocus={() => setActive((i) => i ?? n - 1)}
                    onBlur={() => setActive(null)}
                >
                    <defs>
                        {model.lines.map((l) => (
                            <linearGradient key={l.key} id={`${uid}-${l.key}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={l.color} stopOpacity={metric === "volume" ? 0.24 : 0.16} />
                                <stop offset="100%" stopColor={l.color} stopOpacity="0" />
                            </linearGradient>
                        ))}
                    </defs>

                    {model.ticks.map((tk, i) => (
                        <g key={tk.v}>
                            <line x1={PAD.left} x2={width - PAD.right} y1={tk.y} y2={tk.y} stroke="var(--border)" strokeWidth="1" strokeDasharray={i === 0 ? undefined : "3 5"} />
                            <text x={PAD.left - 10} y={tk.y + 4} textAnchor="end" fontSize="11" fill="var(--muted-foreground)" className="tabular-nums">
                                {tk.label}
                            </text>
                        </g>
                    ))}

                    {model.labelIdx.map((i) => {
                        const x = model.xAt(i);
                        const anchor = x < PAD.left + 14 ? "start" : x > width - PAD.right - 14 ? "end" : "middle";
                        return (
                            <text key={i} x={x} y={model.baseY + 21} textAnchor={anchor} fontSize="11" fill="var(--muted-foreground)">
                                {formatDayLabel(data[i].date)}
                            </text>
                        );
                    })}

                    {allZero ? (
                        <text x={PAD.left + model.innerW / 2} y={PAD.top + (model.baseY - PAD.top) / 2} textAnchor="middle" fontSize="13" fill="var(--muted-foreground)">
                            No payments in this range.
                        </text>
                    ) : (
                        <g key={animKey}>
                            {model.lines.map((l) => (
                                <g key={l.key}>
                                    <path d={l.area} fill={`url(#${uid}-${l.key})`} className="ov-area" />
                                    <path d={l.line} pathLength="1" fill="none" stroke={l.color} strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" className="ov-line" />
                                </g>
                            ))}
                        </g>
                    )}

                    {active !== null && !allZero ? (
                        <g>
                            <line x1={anchorX} x2={anchorX} y1={PAD.top} y2={model.baseY} stroke="var(--foreground)" strokeOpacity="0.28" strokeWidth="1" />
                            {model.lines.map((l) => (
                                <circle key={l.key} cx={l.pts[active].x} cy={l.pts[active].y} r="4.5" fill="var(--card)" stroke={l.color} strokeWidth="2.5" />
                            ))}
                        </g>
                    ) : null}
                </svg>

                {active !== null && !allZero ? (
                    <div
                        className="pointer-events-none absolute z-10 rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground"
                        style={{ left: tipLeft, top: Math.max(0, tipTop - 12), width: tipW, transform: "translate(-50%, -100%)" }}
                    >
                        <p className="font-medium">{formatDayLabel(day.date)}</p>
                        <ul className="mt-1 grid gap-0.5">
                            {model.lines.map((l) => (
                                <li key={l.key} className="flex items-center justify-between gap-3 tabular-nums">
                                    <span className="flex items-center gap-1.5 text-muted-foreground">
                                        <span className="size-2 rounded-full" style={{ background: l.color }} aria-hidden="true" />
                                        {l.label}
                                    </span>
                                    <span className="font-medium">{metric === "volume" ? formatMoney(l.values[active]) : formatNumber(l.values[active])}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}
            </div>

            {metric === "payments" ? <Legend items={model.lines.map((l) => ({ label: l.label, color: l.color }))} /> : null}
        </div>
    );
}
