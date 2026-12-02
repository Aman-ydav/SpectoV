import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { MousePointerClick } from "lucide-react";
import { AskIcon } from "@/components/AskIcon.jsx";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDayLabel, formatNumber } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { useGetIntentStatsQuery } from "@/store/api.js";
import { openCommand } from "@/store/uiSlice.js";

const weekday = (ymd) => {
    const [y, m, d] = ymd.split("-").map(Number);
    return new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
};

/** Seven small bars, one per day. They grow from the baseline when they first appear. */
function WeekBars({ days }) {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        const id = requestAnimationFrame(() => setReady(true));
        return () => cancelAnimationFrame(id);
    }, []);
    const max = Math.max(1, ...days.map((d) => d.saved));
    return (
        <div>
            <ul className="grid h-24 grid-cols-7 items-end gap-2" aria-label="Clicks saved per day, last 7 days">
                {days.map((d, i) => {
                    const pct = (d.saved / max) * 100;
                    return (
                        <li key={d.date} className="group grid h-full grid-rows-[1fr_auto] items-end gap-1" title={`${formatDayLabel(d.date)}: ${d.saved} clicks saved, ${d.runs} ${d.runs === 1 ? "request" : "requests"}`}>
                            <div className="flex h-full items-end">
                                <div
                                    className={cn("w-full rounded-t-md transition-[height,transform] duration-700 ease-[var(--ease-out-soft)] group-hover:-translate-y-0.5", d.saved > 0 ? "bg-brand" : "bg-secondary")}
                                    style={{ height: ready ? `${Math.max(d.saved > 0 ? 8 : 4, pct)}%` : "0%", transitionDelay: `${i * 45}ms` }}
                                />
                            </div>
                            <span className="text-center text-[11px] text-muted-foreground">{weekday(d.date)}</span>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

/**
 * "Time saved by asking": how many clicks the intent bar replaced. Numbers come from the server
 * (each action knows how many clicks it takes by hand); nothing here is estimated on the client.
 */
export function ClicksSaved() {
    const dispatch = useDispatch();
    const query = useGetIntentStatsQuery();
    const s = query.data;

    return (
        <section aria-labelledby="saved-title" className="grid content-start gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
                <h2 id="saved-title" className="font-medium">
                    Time saved by asking
                </h2>
                {s?.runs > 0 ? <span className="text-sm text-muted-foreground">{s.scope === "workspace" ? "Whole team" : "You"}</span> : null}
            </div>

            {query.isLoading ? (
                <div className="grid gap-3 @min-[760px]:grid-cols-3" aria-busy="true" aria-label="Loading">
                    <Skeleton className="h-24" />
                    <Skeleton className="h-24" />
                    <Skeleton className="h-24" />
                </div>
            ) : query.isError ? (
                <p role="alert" className="text-sm text-danger-ink">
                    {query.error?.message || "Couldn't load this."}{" "}
                    <button type="button" className="underline underline-offset-2" onClick={query.refetch}>
                        Try again
                    </button>
                </p>
            ) : !s || s.runs === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-secondary/50 p-4">
                    <div className="flex items-center gap-3">
                        <span className="grid size-10 place-items-center rounded-xl bg-brand/15 text-brand-ink">
                            <MousePointerClick className="size-5" aria-hidden="true" />
                        </span>
                        <p className="max-w-md text-sm text-muted-foreground">
                            Nothing yet. Ask Dwim for something with <kbd className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-xs">Ctrl K</kbd> and the clicks it saves you show up here.
                        </p>
                    </div>
                    <Button size="sm" onClick={() => dispatch(openCommand())}>
                        <AskIcon /> Ask Dwim
                    </Button>
                </div>
            ) : (
                <div className="grid items-start gap-6 @min-[760px]:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="grid gap-1">
                        <p className="text-4xl font-semibold tracking-tight tabular-nums" data-testid="clicks-saved">
                            {formatNumber(s.clicks.saved)}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            clicks saved across {formatNumber(s.runs)} {s.runs === 1 ? "request" : "requests"}
                        </p>
                        <p className="text-xs text-muted-foreground">{formatNumber(s.clicks.manual)} by hand → {formatNumber(s.clicks.dwim)} sentences</p>
                    </div>
                    <WeekBars days={s.last7} />
                    <div className="grid gap-2">
                        <p className="text-sm font-medium">Most asked for</p>
                        {s.topActions.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Nothing yet.</p>
                        ) : (
                            <ol className="grid gap-1.5">
                                {s.topActions.slice(0, 4).map((a) => (
                                    <li key={a.action} className="flex items-center justify-between gap-3 text-sm">
                                        <span className="truncate">{a.title}</span>
                                        <span className="shrink-0 tabular-nums text-muted-foreground">{formatNumber(a.count)}×</span>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>
                </div>
            )}
        </section>
    );
}
