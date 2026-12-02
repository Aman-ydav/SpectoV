import { useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, MousePointerClick, Pencil, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_TZ } from "@/lib/format.js";
import { useSession } from "@/features/auth/useSession.js";
import { AiSaw } from "./AiSaw.jsx";
import { Chip, StepList } from "./StepList.jsx";
import { useIntent } from "./IntentContext.jsx";
import { hasApproval, hasRefused, isRunnable } from "./stepInfo.js";

/** The "which one?" question: the choices are real buttons, so the keyboard and screen readers work. */
function Clarification({ run }) {
    const intent = useIntent();
    const [busyId, setBusyId] = useState(null);
    const first = useRef(null);
    const { clarification } = run;

    useEffect(() => {
        first.current?.focus();
    }, [clarification?.stepIndex]);

    async function choose(id) {
        setBusyId(id);
        await intent.clarify(clarification.stepIndex, id);
        setBusyId(null);
    }

    return (
        <section aria-labelledby="clarify-q" className="grid gap-3 rounded-2xl border border-info/30 bg-info/5 p-4">
            <p id="clarify-q" className="text-sm font-medium">
                {clarification.question}
            </p>
            <ul className="grid gap-2" aria-label="Choices">
                {clarification.choices.map((c, i) => (
                    <li key={c.id}>
                        <button
                            ref={i === 0 ? first : undefined}
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => choose(c.id)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5 text-left transition-[transform,border-color] duration-200 hover:-translate-y-px hover:border-foreground/40 disabled:opacity-60"
                        >
                            <span className="grid gap-0.5">
                                <span className="text-sm font-medium">{c.label}</span>
                                {c.detail ? <span className="text-[13px] text-muted-foreground">{c.detail}</span> : null}
                            </span>
                            {busyId === c.id ? <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden="true" /> : <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />}
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Counts({ run }) {
    const c = run.counts ?? {};
    const bits = [];
    if (c.allowed) bits.push({ n: c.allowed, label: "allowed", tone: "ok" });
    if (c.needsApproval) bits.push({ n: c.needsApproval, label: "need approval", tone: "warn" });
    if (c.denied) bits.push({ n: c.denied, label: "not allowed", tone: "bad" });
    if (c.blocked) bits.push({ n: c.blocked, label: "blocked", tone: "bad" });
    if (c.skipped) bits.push({ n: c.skipped, label: "skipped", tone: "muted" });
    if (!bits.length) return null;
    return (
        <p className="flex flex-wrap gap-1.5" aria-label="Summary of the plan">
            {bits.map((b) => (
                <Chip key={b.label} tone={b.tone}>
                    {b.n} {b.label}
                </Chip>
            ))}
        </p>
    );
}

/**
 * The plan, shown BEFORE anything runs: every step with its verdict, so there are no surprises.
 * A plain "Run" is only offered when nothing is refused; otherwise it is "Run allowed steps".
 */
export function PlanPreview({ run, error }) {
    const intent = useIntent();
    const { workspace } = useSession();
    const tz = workspace?.timezone || DEFAULT_TZ;
    const [starting, setStarting] = useState(false);
    const asking = run.status === "needs_clarification";
    const runnable = !asking && isRunnable(run);
    const refused = hasRefused(run);
    const partial = refused || hasApproval(run);
    const manual = run.clicks?.manual;

    async function start() {
        setStarting(true);
        await intent.start(refused ? "allowed" : "all");
        setStarting(false);
    }

    return (
        <div className="grid gap-4 p-4 sm:p-5" data-testid="plan-preview">
            <div className="grid gap-2">
                <h2 className="text-base font-semibold leading-snug" tabIndex={-1}>
                    {run.summary}
                </h2>
                {asking ? null : <Counts run={run} />}
            </div>

            {asking && run.clarification ? <Clarification run={run} /> : null}

            <StepList steps={run.steps} mode="plan" tz={tz} label="Planned steps" />

            {!asking && manual ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="clicks-line">
                    <MousePointerClick className="size-4" aria-hidden="true" />
                    <span>
                        <span className="font-medium text-foreground tabular-nums">{manual}</span> clicks by hand → <span className="font-medium text-foreground">1 sentence</span>
                    </span>
                </p>
            ) : null}

            <AiSaw run={run} />

            {error ? (
                <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-danger-ink">
                    {error.message}
                </p>
            ) : null}

            {!asking && !runnable ? (
                <p className="rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground">
                    {run.steps.every((s) => s.status === "skipped") ? "Nothing to do: you're already there." : "Nothing in this request can run for your role right now."}
                </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
                {runnable ? (
                    <Button onClick={start} disabled={starting}>
                        {starting ? <Loader2 className="animate-spin" /> : <Play />}
                        {partial ? "Run allowed steps" : "Run"}
                    </Button>
                ) : null}
                <Button variant="outline" onClick={() => intent.discard({ keepText: true })}>
                    <Pencil /> Edit
                </Button>
                <Button variant="ghost" onClick={() => { intent.discard(); intent.close(); }}>
                    Cancel
                </Button>
            </div>
        </div>
    );
}
