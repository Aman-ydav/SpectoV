import { ChevronDown, ChevronUp, Loader2, PauseCircle, RefreshCw, Square, X } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import { DEFAULT_TZ } from "@/lib/format.js";
import { useSession } from "@/features/auth/useSession.js";
import { setDockMin } from "@/store/intentSlice.js";
import { StepList } from "./StepList.jsx";
import { ResultCard, resultHeadline } from "./ResultCard.jsx";
import { useIntent } from "./IntentContext.jsx";
import { isFinal, progress } from "./stepInfo.js";
import "./intent.css";

/**
 * The run, docked at the bottom left (beside the rail) so the real app stays visible while it moves, and so the payment sheet that
 * opens on the right is not covered. pointer-events-auto: a Radix sheet makes the rest of the page inert, but this must stay clickable.
 * Live steps while running, then the result. It is a view of Redux state: closing the bar does not touch the run.
 */
export function RunDock() {
    const dispatch = useDispatch();
    const intent = useIntent();
    const { workspace } = useSession();
    const { run, live, driving, dockOpen, dockMin, error } = useSelector((s) => s.intent);
    if (!dockOpen || !run) return null;

    const tz = workspace?.timezone || DEFAULT_TZ;
    const finished = isFinal(run);
    const { total, current } = progress(run);
    const stalled = !finished && !driving; // the loop stopped (connection lost) but the run is still open on the server

    if (dockMin) {
        return (
            <button
                type="button"
                onClick={() => dispatch(setDockMin(false))}
                className="intent-dock pointer-events-auto fixed bottom-4 left-4 z-[60] inline-flex h-10 md:left-[17rem] items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium transition-transform hover:-translate-y-0.5"
                aria-label={finished ? "Show the result" : "Show progress"}
                data-testid="run-pill"
            >
                {finished ? null : stalled ? <PauseCircle className="size-4 text-warning-ink" aria-hidden="true" /> : <Loader2 className="size-4 animate-spin text-brand-ink" aria-hidden="true" />}
                {finished ? resultHeadline(run) : stalled ? "Paused" : `Running ${current}/${total}…`}
                <ChevronUp className="size-4 text-muted-foreground" aria-hidden="true" />
            </button>
        );
    }

    return (
        <section
            aria-label="Dwim run"
            data-testid="run-dock"
            data-status={run.status}
            className="intent-dock pointer-events-auto fixed bottom-4 left-4 z-[60] flex max-h-[min(78vh,640px)] w-[400px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card max-sm:inset-x-4 max-sm:w-auto md:left-[17rem]"
        >
            <header className="flex items-center gap-2 border-b border-border px-4 py-3">
                <div className="grid min-w-0 flex-1 gap-0.5">
                    <p className="truncate text-sm font-semibold leading-tight">{run.summary}</p>
                    <p className="text-xs text-muted-foreground" aria-live="polite" data-testid="run-status-line">
                        {finished ? "Finished" : stalled ? "Paused: your place is saved" : `Step ${current} of ${total}`}
                    </p>
                </div>
                <Button variant="ghost" size="icon" className="size-8" onClick={() => dispatch(setDockMin(true))} aria-label="Minimise">
                    <ChevronDown />
                </Button>
                {finished ? (
                    <Button variant="ghost" size="icon" className="size-8" onClick={intent.dismiss} aria-label="Close">
                        <X />
                    </Button>
                ) : null}
            </header>

            <div className="overflow-y-auto px-4 py-3">
                {finished ? (
                    <ResultCard run={run} />
                ) : (
                    <div className="grid gap-3">
                        <StepList steps={run.steps} mode="run" live={live} tz={tz} label="Progress" />
                        {error ? (
                            <div role="alert" className="grid gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-danger-ink">
                                <p>{error.message}</p>
                                {error.retryable !== false ? (
                                    <Button size="sm" variant="outline" className="w-fit text-foreground" onClick={intent.retry}>
                                        <RefreshCw /> Try again
                                    </Button>
                                ) : null}
                            </div>
                        ) : null}
                        <div className="flex items-center justify-between gap-2">
                            <p className="text-xs text-muted-foreground">You can keep using the app. This won't stop.</p>
                            <Button size="sm" variant="outline" onClick={intent.cancel} disabled={!driving && !error}>
                                <Square /> Stop
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
