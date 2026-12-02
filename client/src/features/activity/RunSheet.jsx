import { Ban, Check, Clock, Minus, ShieldCheck, Undo2, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/states.jsx";
import { DEFAULT_TZ, formatDateTime } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { useGetIntentQuery } from "@/store/api.js";
import { Receipt } from "@/features/intent/Receipt.jsx";
import { useSession } from "@/features/auth/useSession.js";
import { RunStatusBadge } from "./runStatus.jsx";

const STEP_ICON = {
    succeeded: { Icon: Check, tone: "bg-success/12 text-success-ink" },
    failed: { Icon: X, tone: "bg-destructive/12 text-danger-ink" },
    rolled_back: { Icon: Undo2, tone: "bg-warning/15 text-warning-ink" },
    skipped: { Icon: Minus, tone: "bg-secondary text-muted-foreground" },
    denied: { Icon: Ban, tone: "bg-destructive/12 text-danger-ink" },
    blocked: { Icon: Ban, tone: "bg-destructive/12 text-danger-ink" },
    approval_requested: { Icon: ShieldCheck, tone: "bg-warning/15 text-warning-ink" },
};
const STEP_WORD = {
    succeeded: "Done",
    failed: "Failed",
    rolled_back: "Undone",
    skipped: "Skipped",
    denied: "Not allowed",
    blocked: "Blocked",
    approval_requested: "Sent for approval",
    pending: "Not run",
    needs_clarification: "Needed an answer",
};

function StepRow({ step }) {
    const { Icon, tone } = STEP_ICON[step.status] ?? { Icon: Clock, tone: "bg-secondary text-muted-foreground" };
    const v = step.verification;
    const detail = step.error?.message || (step.status === "skipped" ? step.skipReason : null) || (["denied", "blocked"].includes(step.status) ? step.decision?.reason : null);
    return (
        <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3 py-3">
            <span className={cn("mt-0.5 grid size-7 place-items-center rounded-full", tone)}>
                <Icon className="size-3.5" aria-hidden="true" />
            </span>
            <div className="grid gap-0.5">
                <p className="text-sm font-medium">
                    {step.title} <span className="font-normal text-muted-foreground">· {STEP_WORD[step.status] ?? step.status}</span>
                </p>
                {v ? (
                    <p className={cn("text-[13px]", v.ok ? "text-muted-foreground" : "text-danger-ink")}>
                        {v.ok ? "Checked: " : "Check failed: "}expected {v.expected} · found {v.found}
                    </p>
                ) : null}
                {detail ? <p className="text-[13px] text-muted-foreground">{detail}</p> : null}
                {step.attempts > 1 ? <p className="text-[13px] text-muted-foreground">Tried {step.attempts} times</p> : null}
            </div>
        </li>
    );
}

/** One run in full: what was asked, each step with its check, the outcome and the hash-chained receipt. */
export function RunSheet({ id, onClose }) {
    const { workspace } = useSession();
    const tz = workspace?.timezone || DEFAULT_TZ;
    const query = useGetIntentQuery(id, { skip: !id });
    const run = query.data?.run;

    return (
        <Sheet open={!!id} onOpenChange={(open) => !open && onClose()}>
            <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
                <SheetHeader>
                    <SheetTitle>Request details</SheetTitle>
                    <SheetDescription>What was asked, what ran, and the proof.</SheetDescription>
                </SheetHeader>
                <div className="grid gap-5 px-4 pb-6">
                    {query.isLoading ? (
                        <div className="grid gap-3" aria-busy="true" aria-label="Loading">
                            <Skeleton className="h-6 w-3/4" />
                            <Skeleton className="h-20" />
                            <Skeleton className="h-32" />
                        </div>
                    ) : query.isError ? (
                        <ErrorState error={query.error} onRetry={query.refetch} />
                    ) : run ? (
                        <>
                            <div className="grid gap-2">
                                <p className="text-lg font-semibold leading-snug">{run.summary || run.text}</p>
                                <p className="text-sm text-muted-foreground">“{run.text}”</p>
                                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                                    <RunStatusBadge status={run.status} />
                                    <span>{formatDateTime(run.createdAt, tz)}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{run.clicks?.manual ?? 0} clicks by hand → 1 sentence</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{run.provider === "local" ? "Built-in parser" : `AI: ${run.provider}`}</span>
                                </div>
                            </div>

                            {run.outcome ? (
                                <section aria-label="Outcome" className="grid gap-1 rounded-xl border border-border bg-secondary/40 p-3.5">
                                    <p className="font-medium">{run.outcome.headline}</p>
                                    {run.outcome.detail ? <p className="text-sm text-muted-foreground">{run.outcome.detail}</p> : null}
                                </section>
                            ) : null}

                            <section aria-labelledby="run-steps">
                                <h3 id="run-steps" className="text-sm font-medium">
                                    Steps
                                </h3>
                                <ol className="mt-1 divide-y divide-border">
                                    {run.steps.map((s) => (
                                        <StepRow key={s.index} step={s} />
                                    ))}
                                </ol>
                            </section>

                            <Receipt runId={run.id} />
                        </>
                    ) : null}
                </div>
            </SheetContent>
        </Sheet>
    );
}
