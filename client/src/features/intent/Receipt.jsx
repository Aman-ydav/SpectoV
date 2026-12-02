import { useId, useState } from "react";
import { ChevronDown, Link2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGetIntentQuery } from "@/store/api.js";
import { shortHash } from "./stepInfo.js";

const TYPE_WORDS = {
    "run.planned": "Understood your request",
    "step.decided": "Checked permissions",
    "run.started": "Started",
    "step.started": "Step started",
    "step.executed": "Step done",
    "step.verified": "Step checked",
    "step.failed": "Step failed",
    "step.retried": "Tried again",
    "step.rolled_back": "Step undone",
    "approval.requested": "Sent for approval",
    "run.completed": "Finished",
    "run.cancelled": "Cancelled",
};

/**
 * The receipt: every event of this run, each carrying a fingerprint (hash) that includes the previous event's,
 * so changing any past entry would break every later one. Loaded only when opened.
 */
export function Receipt({ runId }) {
    const [open, setOpen] = useState(false);
    const panelId = useId();
    const query = useGetIntentQuery(runId, { skip: !open });
    const events = query.data?.receipt ?? [];

    return (
        <section className="rounded-xl border border-border">
            <button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors hover:bg-secondary/60"
            >
                <span className="flex items-center gap-2">
                    <Link2 className="size-4 text-muted-foreground" aria-hidden="true" />
                    Receipt
                </span>
                <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
            </button>
            {open ? (
                <div id={panelId} className="border-t border-border px-3.5 py-3">
                    {query.isLoading ? (
                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading the receipt…
                        </p>
                    ) : query.isError ? (
                        <p role="alert" className="text-sm text-danger-ink">
                            {query.error?.message || "The receipt couldn't be loaded."}{" "}
                            <button type="button" className="underline underline-offset-2" onClick={query.refetch}>
                                Try again
                            </button>
                        </p>
                    ) : events.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No entries yet.</p>
                    ) : (
                        <>
                            <ol className="grid gap-1.5" aria-label="Receipt entries">
                                {events.map((e) => (
                                    <li key={e.seq} className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-2 text-[13px]" data-testid="receipt-event">
                                        <span className="font-mono text-xs text-muted-foreground">#{e.seq}</span>
                                        <span className="truncate">{e.summary || TYPE_WORDS[e.type] || e.type}</span>
                                        <span className="font-mono text-xs text-muted-foreground" title={e.hash}>
                                            {shortHash(e.hash)}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                            <p className="mt-2 text-xs text-muted-foreground">Each entry includes the fingerprint of the one before it, so a changed entry would show.</p>
                        </>
                    )}
                </div>
            ) : null}
        </section>
    );
}
