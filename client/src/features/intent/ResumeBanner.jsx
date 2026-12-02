import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { RotateCcw } from "lucide-react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import { useGetActiveIntentQuery } from "@/store/api.js";
import { useIntent } from "./IntentContext.jsx";
import { progress } from "./stepInfo.js";
import "./intent.css";

/**
 * "Unfinished: step 3 of 5. Resume?" Reads /intents/active when the app opens and whenever this tab regains focus,
 * so a run started on another device or tab shows up here and can be picked up from the exact step where it stopped.
 */
export function ResumeBanner() {
    const intent = useIntent();
    const { data, refetch } = useGetActiveIntentQuery(undefined, { refetchOnMountOrArgChange: true });
    const { run: current, driving } = useSelector((s) => s.intent);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const onVisible = () => {
            if (document.visibilityState === "visible") refetch();
        };
        document.addEventListener("visibilitychange", onVisible);
        window.addEventListener("focus", onVisible);
        return () => {
            document.removeEventListener("visibilitychange", onVisible);
            window.removeEventListener("focus", onVisible);
        };
    }, [refetch]);

    const active = data?.run;
    // Hide it when this tab is already on it (running it, or showing its plan / result).
    if (!active || driving || (current && current.id === active.id)) return null;

    const running = active.status === "running";
    const { total, current: step } = progress(active);

    async function resume() {
        setBusy(true);
        if (running) await intent.resume(active);
        else {
            // A plan that was never run: open the bar on it.
            intent.openPlan(active);
        }
        setBusy(false);
    }
    async function discard() {
        setBusy(true);
        await intent.cancelById(active.id);
        await refetch();
        setBusy(false);
    }

    return createPortal(
        <div
            role="status"
            data-testid="resume-banner"
            className="intent-banner pointer-events-auto fixed left-1/2 top-16 z-[55] flex w-[min(92vw,560px)] -translate-x-1/2 flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border bg-card px-4 py-3"
        >
            <RotateCcw className="size-4 shrink-0 text-brand-ink" aria-hidden="true" />
            <div className="grid min-w-0 flex-1 gap-0.5 text-sm">
                <span className="font-medium">{running ? `Unfinished: step ${step} of ${total}` : "A plan is waiting for you"}</span>
                <span className="truncate text-muted-foreground">{active.summary}</span>
            </div>
            <div className="flex items-center gap-2">
                <Button size="sm" onClick={resume} disabled={busy}>
                    {running ? "Resume" : "Open"}
                </Button>
                <Button size="sm" variant="ghost" onClick={discard} disabled={busy}>
                    Discard
                </Button>
            </div>
        </div>,
        document.body
    );
}
