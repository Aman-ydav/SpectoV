import { Ban, Check, CircleHelp, Clock, Loader2, Minus, MousePointerClick, Server, Undo2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { KIND_LABEL, RISK_LABEL, planChip, planReason, stepDetails } from "./stepInfo.js";

const CHIP_TONES = {
    ok: "bg-success/12 text-success-ink",
    warn: "bg-warning/15 text-warning-ink",
    bad: "bg-destructive/12 text-danger-ink",
    ask: "bg-info/12 text-info-ink",
    muted: "bg-secondary text-muted-foreground",
};

export function Chip({ tone = "muted", children, className }) {
    return <span className={cn("inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-medium leading-none", CHIP_TONES[tone], className)}>{children}</span>;
}

/** The small circle at the left of a step: its state as an icon plus (for screen readers) words. */
function StatusIcon({ step, live }) {
    const working = live && live.index === step.index;
    const base = "grid size-5 shrink-0 place-items-center rounded-full intent-pop";
    if (working) {
        return (
            <span className={cn(base, "text-brand-ink")} role="img" aria-label={live.phase === "checking" ? "Checking" : "Working"}>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            </span>
        );
    }
    switch (step.status) {
        case "succeeded":
            return (
                <span key="ok" className={cn(base, "bg-success/15 text-success-ink")} role="img" aria-label="Done and checked">
                    <Check className="size-3.5" aria-hidden="true" />
                </span>
            );
        case "failed":
            return (
                <span key="bad" className={cn(base, "bg-destructive/15 text-danger-ink")} role="img" aria-label="Failed">
                    <X className="size-3.5" aria-hidden="true" />
                </span>
            );
        case "rolled_back":
            return (
                <span key="undo" className={cn(base, "bg-secondary text-muted-foreground")} role="img" aria-label="Undone">
                    <Undo2 className="size-3.5" aria-hidden="true" />
                </span>
            );
        case "approval_requested":
            return (
                <span key="appr" className={cn(base, "bg-warning/15 text-warning-ink")} role="img" aria-label="Waiting for approval">
                    <Clock className="size-3.5" aria-hidden="true" />
                </span>
            );
        case "skipped":
            return (
                <span key="skip" className={cn(base, "bg-secondary text-muted-foreground")} role="img" aria-label="Skipped">
                    <Minus className="size-3.5" aria-hidden="true" />
                </span>
            );
        case "denied":
        case "blocked":
            return (
                <span key="no" className={cn(base, "bg-destructive/12 text-danger-ink")} role="img" aria-label="Not done">
                    <Ban className="size-3.5" aria-hidden="true" />
                </span>
            );
        case "needs_clarification":
            return (
                <span key="ask" className={cn(base, "bg-info/12 text-info-ink")} role="img" aria-label="Needs your answer">
                    <CircleHelp className="size-3.5" aria-hidden="true" />
                </span>
            );
        case "running":
        case "verifying":
        case "awaiting_ui":
            return (
                <span className={cn(base, "text-brand-ink")} role="img" aria-label="Working">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                </span>
            );
        default:
            return <span className="grid size-5 shrink-0 place-items-center" role="img" aria-label="Waiting"><span className="size-3.5 rounded-full border border-border" /></span>;
    }
}

/** One line of the live run: what the step is, and what happened to it. */
function RunRow({ step, live, tz }) {
    const working = live && live.index === step.index;
    const details = stepDetails(step, tz);
    let sub = null;
    if (working) sub = <span className="text-muted-foreground">{live.phase === "checking" ? "Checking…" : "Working…"}</span>;
    else if (step.status === "succeeded" && step.verification) {
        sub = (
            <span className={step.verification.ok ? "text-success-ink" : "text-danger-ink"}>
                Checked: expected {step.verification.expected} · found {step.verification.found}
                {step.attempts > 1 ? ` · took ${step.attempts} tries` : ""}
            </span>
        );
    } else if (step.status === "failed") {
        sub = (
            <span className="text-danger-ink">
                {step.error?.message || "This step didn't work."}
                {step.attempts > 1 ? ` Tried ${step.attempts} times.` : ""}
            </span>
        );
    } else if (step.status === "rolled_back") sub = <span className="text-muted-foreground">Undone, so nothing is left half-finished</span>;
    else if (step.status === "approval_requested") sub = <span className="text-warning-ink">Waiting for an admin to approve</span>;
    else if (step.status === "skipped") sub = <span className="text-muted-foreground">{step.skipReason || "Already done"}</span>;
    else if (step.status === "denied" || step.status === "blocked") sub = <span className="text-danger-ink">{planReason(step) || "Not done"}</span>;
    else if (details) sub = <span className="text-muted-foreground">{details}</span>;

    return (
        <li className="grid grid-cols-[20px_minmax(0,1fr)] items-start gap-3 py-2" data-step-index={step.index} data-step-status={step.status}>
            <div className="pt-0.5">
                <StatusIcon step={step} live={live} />
            </div>
            <div className="grid gap-0.5 text-sm">
                <span className={cn("font-medium leading-snug", step.status === "skipped" && "text-muted-foreground")}>{step.title}</span>
                {sub ? <span className="text-[13px] leading-snug">{sub}</span> : null}
            </div>
        </li>
    );
}

/** One line of the plan preview: the step, its verdict, and the reason for the verdict. */
function PlanRow({ step, tz }) {
    const chip = planChip(step);
    const reason = planReason(step);
    const details = stepDetails(step, tz);
    const KindIcon = step.kind === "ui" ? MousePointerClick : Server;
    return (
        <li className="grid grid-cols-[24px_minmax(0,1fr)] items-start gap-3 py-3" data-step-index={step.index} data-chip={chip.label}>
            <span className="mt-0.5 grid size-6 place-items-center rounded-full bg-secondary text-xs font-semibold tabular-nums text-muted-foreground">{step.index + 1}</span>
            <div className="grid gap-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={cn("text-sm font-medium leading-snug", step.status === "skipped" && "text-muted-foreground")}>{step.title}</span>
                    <Chip tone={chip.tone}>{chip.label}</Chip>
                </div>
                {details ? <p className="text-[13px] leading-snug text-muted-foreground">{details}</p> : null}
                {reason ? <p className={cn("text-[13px] leading-snug", chip.tone === "bad" ? "text-danger-ink" : chip.tone === "warn" ? "text-warning-ink" : "text-muted-foreground")}>{reason}</p> : null}
                <p className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                        <KindIcon className="size-3" aria-hidden="true" />
                        {KIND_LABEL[step.kind] ?? step.kind}
                    </span>
                    <span>{RISK_LABEL[step.risk] ?? step.risk}</span>
                </p>
            </div>
        </li>
    );
}

/** `mode="plan"` before anything runs; `mode="run"` while it runs and after. */
export function StepList({ steps, mode, live, tz, label }) {
    return (
        <ol className="divide-y divide-border" aria-label={label} aria-live={mode === "run" ? "polite" : undefined}>
            {steps.map((step) => (mode === "plan" ? <PlanRow key={step.index} step={step} tz={tz} /> : <RunRow key={step.index} step={step} live={live} tz={tz} />))}
        </ol>
    );
}
