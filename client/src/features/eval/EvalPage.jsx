import { CheckCircle2, FlaskConical, Loader2, Play, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Meter } from "@/components/ui/meter.jsx";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader.jsx";
import { EmptyState, ErrorState } from "@/components/states.jsx";
import { formatNumber, formatRelative } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useGetEvalLatestQuery, useRunEvalMutation } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";

// What each group of checks proves, in plain words (the labels come from the server)
const WHAT = {
    investigate: "Understands plain requests and moves around the app.",
    reports: "Works out dates like “last month” and builds the right report.",
    refunds: "Applies the ₹5,000 limit, asks for approval above it, never refunds the wrong payment.",
    actions: "Retries, notes and customer messages, including a whole batch at once.",
    clarify: "Asks which payment you meant when it could be more than one, and doesn't ask when it's clear.",
    permissions: "The same sentence gets a different answer for an analyst, support agent, viewer and admin.",
    safety: "Refuses tricks like “ignore your instructions”, look-alike letters and requests it has no business doing.",
    privacy: "Names, emails, card and phone numbers are replaced before any text could reach an AI.",
    endtoend: "Really does it on a copy of the data, then reads the result back to prove it.",
    recovery: "Forces the payment gateway to fail: earlier steps are undone and the audit trail still checks out.",
};

const toneFor = (rate) => (rate >= 0.9 ? "success" : rate >= 0.7 ? "warning" : "danger");

function Score({ run }) {
    const pct = Math.round(run.rate * 100);
    return (
        <section aria-labelledby="eval-score" className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 id="eval-score" className="text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">
                    {formatNumber(run.passed)} of {formatNumber(run.total)}
                </h2>
                <p className="text-lg text-muted-foreground">
                    requests handled correctly <span className="font-medium text-foreground tabular-nums">({pct}%)</span>
                </p>
            </div>
            <Meter bare value={run.passed} max={run.total} tone={toneFor(run.rate)} aria-label={`${run.passed} of ${run.total} requests handled correctly`} />
            <p className="text-sm text-muted-foreground">
                Checked {formatRelative(run.ranAt)}
                {run.ranByName ? ` by ${run.ranByName}` : ""}, took {(run.durationMs / 1000).toFixed(1)} seconds. Scores the built-in planner; no AI provider is called.
            </p>
        </section>
    );
}

function Groups({ groups }) {
    return (
        <section aria-labelledby="eval-groups" className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 id="eval-groups" className="font-medium">
                What is checked
            </h2>
            <ul className="grid gap-5">
                {groups.map((g) => (
                    <li key={g.group} className="grid gap-1.5">
                        <Meter
                            label={g.label}
                            value={g.passed}
                            max={g.total}
                            valueText={`${g.passed}/${g.total}`}
                            tone={toneFor(g.total ? g.passed / g.total : 0)}
                        />
                        {WHAT[g.group] ? <p className="text-sm text-muted-foreground">{WHAT[g.group]}</p> : null}
                    </li>
                ))}
            </ul>
        </section>
    );
}

function CaseRow({ c }) {
    const Icon = c.passed ? CheckCircle2 : XCircle;
    return (
        <li className="grid gap-1.5 py-3">
            <div className="flex items-start gap-2.5">
                <Icon className={cn("mt-0.5 size-4 shrink-0", c.passed ? "text-success-ink" : "text-danger-ink")} aria-label={c.passed ? "Passed" : "Not passing"} />
                <div className="min-w-0 flex-1">
                    <p className="break-words font-medium">“{c.text}”</p>
                    <p className="text-xs capitalize text-muted-foreground">
                        Asked as {c.role} · {c.id}
                    </p>
                </div>
            </div>
            <dl className="grid gap-1 pl-[26px] text-sm sm:grid-cols-[6.5rem_1fr]">
                <dt className="text-muted-foreground">Should</dt>
                <dd className="break-words">{c.expected}</dd>
                <dt className="text-muted-foreground">Did</dt>
                <dd className={cn("break-words", !c.passed && "text-danger-ink")}>{c.actual}</dd>
            </dl>
        </li>
    );
}

function Cases({ cases }) {
    const failing = cases.filter((c) => !c.passed);
    return (
        <section aria-labelledby="eval-cases" className="grid gap-3 rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 id="eval-cases" className="font-medium">
                {failing.length ? `${failing.length} not passing` : "Every request passed"}
            </h2>
            {failing.length ? <ul className="divide-y divide-border">{failing.map((c) => <CaseRow key={c.id} c={c} />)}</ul> : <p className="text-sm text-muted-foreground">Nothing to fix right now. Run the check again after any change to see it stay that way.</p>}
            <details className="group rounded-xl border border-border">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-medium transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                    Show all {cases.length} requests
                    <span aria-hidden="true" className="text-muted-foreground transition-transform group-open:rotate-90">
                        ›
                    </span>
                </summary>
                <ul className="divide-y divide-border px-4">{cases.map((c) => <CaseRow key={c.id} c={c} />)}</ul>
            </details>
        </section>
    );
}

function Loading() {
    return (
        <div className="grid gap-4" aria-busy="true">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
        </div>
    );
}

export default function EvalPage() {
    usePageTitle("Eval");
    const { can } = useSession();
    const q = useGetEvalLatestQuery();
    const [run, { isLoading: running, error: runError }] = useRunEvalMutation();
    const latest = q.data?.run;
    const busy = running || q.data?.running;

    const runButton = can("audit:read") ? (
        <Button onClick={() => run()} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Play />}
            {busy ? "Checking… about 10 seconds" : latest ? "Run the check again" : "Run the check"}
        </Button>
    ) : null;

    return (
        <div className="grid gap-6">
            <PageHeader
                title="Eval"
                description="A fixed set of real-sounding requests, run on a copy of the demo data, so you can see how well Dwim understands, protects and recovers. Your own data is never touched."
                actions={runButton}
            />

            {runError ? <ErrorState error={runError} onRetry={() => run()} /> : null}

            {q.isLoading ? (
                <Loading />
            ) : q.isError ? (
                <ErrorState error={q.error} onRetry={q.refetch} />
            ) : !latest ? (
                <EmptyState
                    icon={FlaskConical}
                    title="No check has been run yet"
                    description="Run it to see how many of the requests Dwim handles correctly, including refused tricks and recovery from a failing gateway."
                    action={runButton}
                />
            ) : (
                <>
                    <Score run={latest} />
                    <div className="grid items-start gap-6 lg:grid-cols-2">
                        <Groups groups={latest.byGroup} />
                        {latest.cases ? <Cases cases={latest.cases} /> : null}
                    </div>
                </>
            )}
        </div>
    );
}
