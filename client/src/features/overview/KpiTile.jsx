import { cn } from "@/lib/utils";

// One big number with a label and a one-line note. Hover lifts the tile (no shadow).
export function KpiTile({ label, value, note, tone, to }) {
    const Tag = to ? "a" : "div";
    return (
        <Tag
            href={to}
            className={cn(
                "grid content-between gap-6 rounded-2xl border border-border bg-card p-5 transition-transform duration-200",
                to && "hover:-translate-y-0.5"
            )}
        >
            <p className="text-sm text-muted-foreground">{label}</p>
            <div className="grid gap-1">
                <p
                    className={cn(
                        "text-3xl font-semibold tracking-tight tabular-nums",
                        tone === "danger" && "text-danger-ink",
                        tone === "warning" && "text-warning-ink",
                        tone === "success" && "text-success-ink"
                    )}
                >
                    {value}
                </p>
                {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
            </div>
        </Tag>
    );
}
