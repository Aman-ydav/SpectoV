import { Link } from "react-router-dom";
import { AlertCircle, Check, Clock, Download, Lightbulb, MinusCircle, Undo2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_TZ } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { reportDownloadUrl } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";
import { Receipt } from "./Receipt.jsx";
import { StepList } from "./StepList.jsx";
import { useIntent } from "./IntentContext.jsx";

const LOOK = {
    succeeded: { Icon: Check, tone: "bg-success/15 text-success-ink", headline: "Done" },
    partial: { Icon: Clock, tone: "bg-warning/15 text-warning-ink", headline: "Done, with something waiting" },
    rolled_back: { Icon: Undo2, tone: "bg-secondary text-foreground", headline: "Back to how it was" },
    failed: { Icon: XCircle, tone: "bg-destructive/15 text-danger-ink", headline: "That didn't work" },
    cancelled: { Icon: MinusCircle, tone: "bg-secondary text-muted-foreground", headline: "Stopped" },
};

export const resultHeadline = (run) => run.outcome?.headline || LOOK[run.status]?.headline || "Finished";

/** What happened, in words first: the headline, the reason, the root cause or report if there is one, then the proof. */
export function ResultCard({ run }) {
    const intent = useIntent();
    const { can, workspace } = useSession();
    const tz = workspace?.timezone || DEFAULT_TZ;
    const look = LOOK[run.status] ?? { Icon: AlertCircle, tone: "bg-secondary", headline: "Finished" };
    const { Icon } = look;
    const o = run.outcome ?? {};
    const manual = run.clicks?.manual ?? 0;
    const counted = run.steps.filter((s) => s.status !== "skipped");
    const allChecked = run.status === "succeeded" && counted.length > 0 && counted.every((s) => s.status === "succeeded" && (!s.verification || s.verification.ok));

    return (
        <div className="grid gap-4" data-testid="result-card" data-status={run.status}>
            <div className="flex items-start gap-3">
                <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", look.tone)}>
                    <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="grid gap-1">
                    <h3 className="text-base font-semibold leading-snug" data-testid="result-headline">
                        {resultHeadline(run)}
                    </h3>
                    {o.detail && !o.rootCause ? <p className="text-sm text-muted-foreground">{o.detail}</p> : null}
                    {run.status === "rolled_back" && run.error?.message && !o.detail ? <p className="text-sm text-muted-foreground">{run.error.message}</p> : null}
                    {run.status === "cancelled" ? <p className="text-sm text-muted-foreground">Steps that already ran stay done.</p> : null}
                </div>
            </div>

            {o.rootCause ? (
                <section aria-label="Root cause" className="grid gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-3.5" data-testid="root-cause">
                    <p className="text-xs font-medium uppercase tracking-wider text-danger-ink">Root cause</p>
                    {/* The headline already says the cause; only repeat the title when it adds something. */}
                    {o.rootCause.title !== resultHeadline(run) ? <p className="text-sm font-medium leading-snug">{o.rootCause.title}</p> : null}
                    <p className="text-sm text-muted-foreground">{o.rootCause.explanation}</p>
                    {o.rootCause.suggestion ? (
                        <p className="flex items-start gap-2 rounded-lg bg-card px-3 py-2 text-sm">
                            <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden="true" />
                            <span>
                                <span className="font-medium">What to do: </span>
                                {o.rootCause.suggestion}
                            </span>
                        </p>
                    ) : null}
                </section>
            ) : null}

            {o.report ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border px-3.5 py-3 text-sm">
                    <span className="mr-auto font-medium">{o.report.title}</span>
                    <Button asChild size="sm" variant="outline">
                        <Link to={`/app/reports?highlight=${o.report.id}`}>Open in Reports</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                        <a href={reportDownloadUrl(o.report.id)} download>
                            <Download /> CSV
                        </a>
                    </Button>
                </div>
            ) : null}

            {o.approvals ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/30 bg-warning/5 px-3.5 py-3 text-sm">
                    <span className="flex items-center gap-2">
                        <Clock className="size-4 text-warning-ink" aria-hidden="true" />
                        {o.approvals === 1 ? "1 step is waiting for an admin to approve." : `${o.approvals} steps are waiting for an admin to approve.`}
                    </span>
                    {can("approvals:read") ? (
                        <Button asChild size="sm" variant="outline">
                            <Link to="/app/approvals">View approvals</Link>
                        </Button>
                    ) : null}
                </div>
            ) : null}

            <div>
                {allChecked ? (
                    <p className="mb-1 text-[13px] font-medium text-success-ink" data-testid="all-verified">
                        {counted.length} {counted.length === 1 ? "step" : "steps"} · all verified
                    </p>
                ) : null}
                <StepList steps={run.steps} mode="run" live={null} tz={tz} label="What happened" />
            </div>

            {manual > 1 && (run.status === "succeeded" || run.status === "partial") ? (
                <p className="text-sm text-muted-foreground" data-testid="clicks-saved">
                    Saved about <span className="font-medium text-foreground tabular-nums">{manual - 1}</span> clicks: {manual} by hand → 1 sentence.
                </p>
            ) : null}

            <Receipt runId={run.id} />

            <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => { intent.dismiss(); intent.open(); }}>
                    Ask something else
                </Button>
                <Button size="sm" variant="ghost" onClick={intent.dismiss}>
                    Done
                </Button>
            </div>
        </div>
    );
}
