import { Link } from "react-router-dom";
import { AlertTriangle, ArrowUpRight, CircleCheck, ShieldCheck, XCircle } from "lucide-react";
import { AskIcon } from "@/components/AskIcon.jsx";
import { useDispatch } from "react-redux";
import { Button } from "@/components/ui/button";
import { Meter } from "@/components/ui/meter.jsx";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader.jsx";
import { PaymentStatusBadge } from "@/components/StatusBadge.jsx";
import { EmptyState, ErrorState } from "@/components/states.jsx";
import { DEFAULT_TZ, formatMoney, formatMoneyCompact, formatNumber, formatPercent, formatRelative } from "@/lib/format.js";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useGetOverviewQuery } from "@/store/api.js";
import { openCommand } from "@/store/uiSlice.js";
import { useSession } from "@/features/auth/useSession.js";
import { ClicksSaved } from "./ClicksSaved.jsx";
import { KpiCard } from "./KpiCard.jsx";
import { TrendChart } from "./TrendChart.jsx";

/** Opens the intent bar with a sentence already typed (the bar listens for `dwim:ask`). */
function useAskDwim() {
    const dispatch = useDispatch();
    return (text) => {
        dispatch(openCommand());
        window.dispatchEvent(new CustomEvent("dwim:ask", { detail: { text } }));
    };
}

function greeting(tz) {
    const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: tz }).format(new Date())) % 24;
    return hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

function OverviewSkeleton() {
    return (
        <div className="grid grid-cols-1 gap-6" aria-busy="true" aria-label="Loading overview">
            <div className="grid grid-cols-1 gap-4 @min-[512px]:grid-cols-2 @min-[960px]:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-[172px] rounded-2xl" />
                ))}
            </div>
            <div className="grid gap-4 @min-[880px]:grid-cols-3">
                <Skeleton className="h-[420px] rounded-2xl @min-[880px]:col-span-2" />
                <Skeleton className="h-[420px] rounded-2xl" />
            </div>
            <div className="grid grid-cols-1 gap-4 @min-[760px]:grid-cols-2">
                <Skeleton className="h-64 rounded-2xl" />
                <Skeleton className="h-64 rounded-2xl" />
            </div>
        </div>
    );
}

function Panel({ id, title, action, children, className }) {
    return (
        <section aria-labelledby={id} className={`grid content-start gap-4 rounded-2xl border border-border bg-card p-5 ${className ?? ""}`}>
            <div className="flex items-center justify-between gap-3">
                <h2 id={id} className="font-medium">
                    {title}
                </h2>
                {action}
            </div>
            {children}
        </section>
    );
}

const PanelLink = ({ to, children }) => (
    <Link to={to} className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-transform duration-200 hover:translate-x-0.5 hover:text-foreground">
        {children} <ArrowUpRight className="size-3.5" aria-hidden="true" />
    </Link>
);

/** What needs a person right now, each with the one action that deals with it. */
function Attention({ kpis, latest, can, ask }) {
    const items = [];
    if (kpis.failedToday > 0) {
        items.push({
            key: "failed",
            icon: AlertTriangle,
            tone: "bg-destructive/12 text-danger-ink",
            title: `${formatNumber(kpis.failedToday)} ${kpis.failedToday === 1 ? "payment" : "payments"} failed today`,
            detail: latest ? `Latest: ${latest.customer?.name}, ${(latest.failureReason ?? "payment failed").toLowerCase()}.` : "Open the list to see why.",
            actions: (
                <>
                    <Button asChild size="sm" variant="outline">
                        <Link to="/app/payments?status=failed">Review</Link>
                    </Button>
                    {can("payments:retry") ? (
                        <Button size="sm" onClick={() => ask("Retry the failed payments from today")}>
                            <AskIcon /> Ask Dwim to retry
                        </Button>
                    ) : null}
                </>
            ),
        });
    }
    if (kpis.pendingApprovals > 0 && can("approvals:read")) {
        items.push({
            key: "approvals",
            icon: ShieldCheck,
            tone: "bg-warning/15 text-warning-ink",
            title: `${formatNumber(kpis.pendingApprovals)} ${kpis.pendingApprovals === 1 ? "refund is" : "refunds are"} waiting for approval`,
            detail: "Large refunds need an admin's OK before the money moves.",
            actions: (
                <Button asChild size="sm" variant="outline">
                    <Link to="/app/approvals">Review</Link>
                </Button>
            ),
        });
    }

    return (
        <Panel id="attention-title" title="Needs your attention">
            {items.length === 0 ? (
                <div className="flex items-start gap-3 rounded-xl bg-secondary/60 p-4">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-success/12 text-success-ink">
                        <CircleCheck className="size-4" aria-hidden="true" />
                    </span>
                    <p className="text-sm">
                        <span className="font-medium">All clear.</span> <span className="text-muted-foreground">No failed payments today and nothing is waiting for approval.</span>
                    </p>
                </div>
            ) : (
                <ul className="grid gap-3">
                    {items.map((it) => (
                        <li key={it.key} className="grid gap-3 rounded-xl bg-secondary/60 p-4">
                            <div className="flex items-start gap-3">
                                <span className={`grid size-8 shrink-0 place-items-center rounded-full ${it.tone}`}>
                                    <it.icon className="size-4" aria-hidden="true" />
                                </span>
                                <div className="grid gap-0.5">
                                    <p className="text-sm font-medium">{it.title}</p>
                                    <p className="text-xs text-muted-foreground">{it.detail}</p>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2 pl-11">{it.actions}</div>
                        </li>
                    ))}
                </ul>
            )}

        </Panel>
    );
}

/** Sentences worth trying, as one-tap chips: each opens the intent bar with the words already typed. */
function AskChips({ can, ask }) {
    const prompts = [
        "Find why Priya's payment failed",
        can("reports:create") ? "Prepare last month's report" : null,
        can("payments:refund") ? "Refund Neha's ₹1,850 payment" : null,
    ].filter(Boolean);
    return (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Try asking Dwim">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <AskIcon /> Try asking
            </span>
            {prompts.map((p) => (
                <button
                    key={p}
                    type="button"
                    onClick={() => ask(p)}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-left text-xs transition-[transform,border-color] duration-200 hover:-translate-y-0.5 hover:border-foreground/40"
                >
                    {p}
                </button>
            ))}
        </div>
    );
}

function FailureReasons({ reasons }) {
    const total = reasons.reduce((s, r) => s + r.count, 0);
    const max = Math.max(1, ...reasons.map((r) => r.count));
    return (
        <Panel id="reasons-title" title="Why payments fail" action={<PanelLink to="/app/payments?status=failed">View failed</PanelLink>}>
            {reasons.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No failed payments to analyse.</p>
            ) : (
                <ul className="grid gap-4">
                    {reasons.map((r) => (
                        <li key={r.code}>
                            <Meter label={r.label} value={r.count} max={max} valueText={`${formatNumber(r.count)} · ${total ? Math.round((r.count / total) * 100) : 0}%`} />
                        </li>
                    ))}
                </ul>
            )}
        </Panel>
    );
}

function RecentFailures({ items, canRetry, ask }) {
    return (
        <Panel
            id="recent-title"
            title="Recent failures"
            action={
                canRetry && items.length > 0 ? (
                    <Button size="sm" variant="outline" onClick={() => ask("Retry the failed payments from today")}>
                        <AskIcon /> Ask Dwim to retry these
                    </Button>
                ) : null
            }
        >
            {items.length === 0 ? (
                <div className="grid place-items-center gap-2 py-8 text-center">
                    <CircleCheck className="size-6 text-success-ink" aria-hidden="true" />
                    <p className="text-sm text-muted-foreground">No recent failures. Nice.</p>
                </div>
            ) : (
                <ul className="grid gap-3">
                    {items.map((p) => {
                        const first = p.customer?.name?.split(" ")[0] ?? "this customer";
                        const cannotRetry = p.failureCode === "card_expired"; // a retry can never work on an expired card
                        return (
                            <li key={p.id} className="grid gap-3 rounded-xl bg-secondary/60 p-3.5">
                                <div className="flex items-start gap-3">
                                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-destructive/12 text-danger-ink">
                                        <XCircle className="size-[18px]" aria-hidden="true" />
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-baseline justify-between gap-3">
                                            <Link to={`/app/payments?status=failed&open=${p.id}`} className="truncate text-sm font-medium underline-offset-4 hover:underline">
                                                {p.customer?.name}
                                            </Link>
                                            <span className="shrink-0 text-sm font-semibold tabular-nums">{formatMoney(p.amountPaise)}</span>
                                        </div>
                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                            {p.failureReason ?? "Payment failed"} · {formatRelative(p.createdAt)}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2 pl-12">
                                    <PaymentStatusBadge status={p.status} />
                                    <div className="flex items-center gap-2">
                                        {canRetry && !cannotRetry ? (
                                            <Button size="sm" variant="outline" onClick={() => ask(`Retry ${first}'s failed payment`)}>
                                                <AskIcon /> Retry
                                            </Button>
                                        ) : cannotRetry ? (
                                            <span className="text-xs text-muted-foreground">Needs a new card</span>
                                        ) : null}
                                        <Button asChild size="sm" variant="ghost">
                                            <Link to={`/app/payments?status=failed&open=${p.id}`}>Details</Link>
                                        </Button>
                                    </div>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Panel>
    );
}

export default function OverviewPage() {
    usePageTitle("Overview");
    const { user, workspace, can } = useSession();
    const query = useGetOverviewQuery();
    const ask = useAskDwim();

    const tz = workspace?.timezone || DEFAULT_TZ;
    const firstName = user?.name?.split(" ")[0];
    const kpis = query.data?.kpis;

    return (
        <div className="@container grid grid-cols-1 gap-6">
            <PageHeader
                title={firstName ? `${greeting(tz)}, ${firstName}` : "Overview"}
                description="Here is how payments are doing across your workspace."
                actions={
                    <Button variant="outline" size="sm" onClick={() => ask("")}>
                        <AskIcon /> Ask Dwim
                    </Button>
                }
            />

            <AskChips can={can} ask={ask} />

            {query.isLoading ? (
                <OverviewSkeleton />
            ) : query.isError ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : kpis.totalPayments === 0 ? (
                <EmptyState title="No payments yet" description="Once payments arrive, volume, success rate and failure reasons show up here." />
            ) : (
                <>
                    <div className="grid grid-cols-1 gap-4 @min-[512px]:grid-cols-2 @min-[960px]:grid-cols-4">
                        <KpiCard index={0} kind="volume" label="Volume" caption="Money in, last 30 days" value={formatMoneyCompact(kpis.volumePaise)} />
                        <KpiCard
                            index={1}
                            kind="rate"
                            artProps={{ rate: kpis.successRate, tone: kpis.successRate < 0.9 ? "warning" : "success" }}
                            label="Success rate"
                            caption={`${formatNumber(kpis.totalPayments)} payments went through`}
                            value={formatPercent(kpis.successRate)}
                            tone={kpis.successRate < 0.9 ? "warning" : "success"}
                        />
                        <KpiCard
                            index={2}
                            kind="failed"
                            label="Failed today"
                            caption="Needs a look or a retry"
                            value={formatNumber(kpis.failedToday)}
                            tone={kpis.failedToday > 0 ? "danger" : undefined}
                            to="/app/payments?status=failed"
                        />
                        <KpiCard
                            index={3}
                            kind="approvals"
                            label="Pending approvals"
                            caption={kpis.pendingApprovals ? "Waiting for an admin" : "Nothing waiting"}
                            value={formatNumber(kpis.pendingApprovals)}
                            to={can("approvals:read") ? "/app/approvals" : undefined}
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 @min-[880px]:grid-cols-3">
                        <section aria-labelledby="trend-title" className="rounded-2xl border border-border bg-card p-5 @min-[880px]:col-span-2">
                            <h2 id="trend-title" className="sr-only">
                                Payment trend
                            </h2>
                            <TrendChart trend={query.data.trend} />
                        </section>
                        <Attention kpis={kpis} latest={query.data.recentFailures[0]} can={can} ask={ask} />
                    </div>

                    <div className="grid grid-cols-1 gap-4 @min-[760px]:grid-cols-2">
                        <FailureReasons reasons={query.data.failureReasons} />
                        <RecentFailures items={query.data.recentFailures} canRetry={can("payments:retry")} ask={ask} />
                    </div>

                    <ClicksSaved />
                </>
            )}
        </div>
    );
}
