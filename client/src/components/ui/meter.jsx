import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const FILL = {
    brand: "bg-brand",
    success: "bg-success",
    danger: "bg-destructive",
    warning: "bg-warning",
    info: "bg-info",
    neutral: "bg-foreground/55",
};

/**
 * The ONE progress / range bar of the product. Same height, radius, track and fill animation
 * wherever it appears (failure reasons, limits, shares), so every bar reads as part of one system.
 *
 *   <Meter label="Not enough balance" value={12} max={40} valueText="12 · 30%" tone="brand" />
 *   <Meter value={0.94} aria-label="Success rate" bare />       // just the bar
 *
 * `value` is clamped to 0..max. The fill grows from 0 when it first appears. It is announced as
 * role="meter" (a value inside a known range, which is what a share-of-total bar is).
 */
export function Meter({ value = 0, max = 1, label, valueText, tone = "brand", bare = false, className, "aria-label": ariaLabel }) {
    const safeMax = max > 0 ? max : 1;
    const clamped = Math.min(safeMax, Math.max(0, Number(value) || 0));
    const pct = (clamped / safeMax) * 100;

    // Start empty, then fill on the next frame so the width transition has something to animate from
    const [ready, setReady] = useState(false);
    useEffect(() => {
        const id = requestAnimationFrame(() => setReady(true));
        return () => cancelAnimationFrame(id);
    }, []);

    const bar = (
        <div
            role="meter"
            aria-label={label || ariaLabel}
            aria-valuemin={0}
            aria-valuemax={safeMax}
            aria-valuenow={clamped}
            aria-valuetext={valueText}
            className="h-2 w-full overflow-hidden rounded-full bg-secondary"
        >
            <div
                className={cn("h-full rounded-full transition-[width] duration-700 ease-[var(--ease-out-soft)]", FILL[tone] ?? FILL.brand)}
                style={{ width: ready ? `${pct}%` : "0%" }}
            />
        </div>
    );

    if (bare) return <div className={className}>{bar}</div>;

    return (
        <div className={cn("grid gap-1.5", className)}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{label}</span>
                {valueText ? <span className="shrink-0 tabular-nums text-muted-foreground">{valueText}</span> : null}
            </div>
            {bar}
        </div>
    );
}
