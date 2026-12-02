import { Suspense, lazy } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider.jsx";
import { cn } from "@/lib/utils";
import { ART } from "./art/artLook.js";
import "./overview.css";

// The corner pictures are Stageshow scenes: loaded on their own so the numbers paint first.
const KpiArt = lazy(() => import("./art/KpiArt.jsx"));

/**
 * One headline number with a plain-language caption and a small animated picture in the corner.
 * `kind` picks the picture (volume | rate | failed | approvals); `to` makes the whole card a link.
 * Hover lifts the card itself (no shadow). The picture never competes with the number: it sits in the
 * bottom-right corner, the number bottom-left.
 */
export function KpiCard({ label, caption, value, tone, kind, artProps, to, index = 0 }) {
    const { resolved } = useTheme();
    const Tag = to ? Link : "div";
    return (
        <Tag
            {...(to ? { to } : {})}
            style={{ "--i": index }}
            className={cn(
                "ov-rise group relative grid min-h-[172px] content-between gap-4 overflow-hidden rounded-2xl border border-border bg-card p-5 transition-transform duration-200",
                to && "hover:-translate-y-0.5"
            )}
        >
            <div className="grid gap-0.5">
                <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">{label}</p>
                    {to ? <ArrowUpRight className="size-4 text-muted-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" /> : null}
                </div>
                <p className="text-xs text-muted-foreground">{caption}</p>
            </div>
            <p
                className={cn(
                    "text-[28px] font-semibold leading-none tracking-tight tabular-nums",
                    tone === "danger" && "text-danger-ink",
                    tone === "warning" && "text-warning-ink",
                    tone === "success" && "text-success-ink"
                )}
            >
                {value}
            </p>
            <div className="pointer-events-none absolute bottom-0 right-0" style={{ width: ART.w, height: ART.h }} aria-hidden="true">
                <Suspense fallback={null}>
                    <KpiArt kind={kind} theme={resolved} {...artProps} />
                </Suspense>
            </div>
        </Tag>
    );
}
