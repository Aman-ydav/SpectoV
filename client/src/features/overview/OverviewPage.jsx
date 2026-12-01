import { Link } from "react-router-dom";
import { ArrowUpRight, CircleCheck } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader.jsx";
import { PaymentStatusBadge } from "@/components/StatusBadge.jsx";
import { EmptyState, ErrorState } from "@/components/states.jsx";
import { formatMoney, formatMoneyCompact, formatNumber, formatPercent, formatRelative } from "@/lib/format.js";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useGetOverviewQuery } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";
import { KpiTile } from "./KpiTile.jsx";
import { TrendChart } from "./TrendChart.jsx";

function OverviewSkeleton() {
    return (
        <div className="grid grid-cols-1 gap-6" aria-busy="true" aria-label="Loading overview">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-32 rounded-2xl" />
                ))}
            </div>
            <Skeleton className="h-80 rounded-2xl" />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Skeleton className="h-64 rounded-2xl" />
                <Skeleton className="h-64 rounded-2xl" />
            </div>
        </div>
    );
}

function FailureReasons({ reasons }) {
    const total = reasons.reduce((s, r) => s + r.count, 0);
    const max = Math.max(1, ...reasons.map((r) => r.count));
    return (
        <section aria-labelledby="reasons-title" className="grid content-start gap-4 rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
                <h2 id="reasons-title" className="font-medium">
                    Why payments fail
                </h2>
                <Link to="/app/payments?status=failed" className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-transform duration-200 hover:translate-x-0.5 hover:text-foreground">
                    View failed <ArrowUpRight className="size-3.5" />
                </Link>
            </div>
            {reasons.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No failed payments to analyse.</p>
            ) : (
                <ul className="grid gap-3.5">
                    {reasons.map((r) => (
                        <li key={r.code} className="grid gap-1.5">
                            <div className="flex items-baseline justify-between gap-3 text-sm">
                                <span>{r.label}</span>
                                <span className="tabular-nums text-muted-foreground">
                                    {formatNumber(r.count)} · {total ? Math.round((r.count / total) * 100) : 0}%
                                </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
                                <div className="h-full rounded-full bg-brand transition-[width] duration-700 ease-out" style={{ width: `${(r.count / max) * 100}%` }} />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function RecentFailures({ items }) {
    return (
        <section aria-labelledby="recent-title" className="grid content-start gap-3 rounded-2xl border border-border bg-card p-5">
            <h2 id="recent-title" className="font-medium">
                Recent failures
            </h2>
            {items.length === 0 ? (
                <div className="grid place-items-center gap-2 py-8 text-center">
                    <CircleCheck className="size-6 text-success-ink" aria-hidden="true" />
                    <p className="text-sm text-muted-foreground">No recent failures. Nice.</p>
                </div>
            ) : (
                <ul className="grid">
                    {items.map((p) => (
                        <li key={p.id}>
                            <Link
                                to={`/app/payments?status=failed&open=${p.id}`}
                                className="-mx-2 grid grid-cols-[1fr_auto] items-center gap-x-3 rounded-lg px-2 py-2.5 transition-[background-color,transform] duration-200 hover:translate-x-0.5 hover:bg-secondary"
                            >
                                <span className="min-w-0">
                                    <span className="block truncate text-sm font-medium">{p.customer?.name}</span>
                                    <span className="block truncate text-xs text-muted-foreground">
                                        {p.failureReason ?? "Payment failed"} · {formatRelative(p.createdAt)}
                                    </span>
                                </span>
                                <span className="grid justify-items-end gap-1">
                                    <span className="text-sm font-medium tabular-nums">{formatMoney(p.amountPaise)}</span>
                                    <PaymentStatusBadge status={p.status} />
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export default function OverviewPage() {
    usePageTitle("Overview");
    const { user } = useSession();
    const query = useGetOverviewQuery();

    const firstName = user?.name?.split(" ")[0];

    return (
        <div className="grid grid-cols-1 gap-6">
            <PageHeader title={firstName ? `Welcome back, ${firstName}` : "Overview"} description="How payments are doing across your workspace." />

            {query.isLoading ? (
                <OverviewSkeleton />
            ) : query.isError ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : query.data.kpis.totalPayments === 0 ? (
                <EmptyState title="No payments yet" description="Once payments arrive, volume, success rate and failure reasons show up here." />
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                        <KpiTile label="Volume" value={formatMoneyCompact(query.data.kpis.volumePaise)} note="Last 30 days" />
                        <KpiTile
                            label="Success rate"
                            value={formatPercent(query.data.kpis.successRate)}
                            tone={query.data.kpis.successRate < 0.9 ? "warning" : "success"}
                            note={`${formatNumber(query.data.kpis.totalPayments)} payments`}
                        />
                        <KpiTile
                            label="Failed today"
                            value={formatNumber(query.data.kpis.failedToday)}
                            tone={query.data.kpis.failedToday > 0 ? "danger" : undefined}
                            to="/app/payments?status=failed"
                            note="Open the list"
                        />
                        <KpiTile
                            label="Pending approvals"
                            value={formatNumber(query.data.kpis.pendingApprovals)}
                            to="/app/approvals"
                            note={query.data.kpis.pendingApprovals ? "Waiting for a decision" : "All clear"}
                        />
                        <KpiTile label="Total payments" value={formatNumber(query.data.kpis.totalPayments)} note="In this workspace" />
                    </div>

                    <section aria-labelledby="trend-title" className="rounded-2xl border border-border bg-card p-5">
                        <h2 id="trend-title" className="sr-only">
                            30-day trend
                        </h2>
                        <TrendChart trend={query.data.trend} />
                    </section>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        <FailureReasons reasons={query.data.failureReasons} />
                        <RecentFailures items={query.data.recentFailures} />
                    </div>
                </>
            )}
        </div>
    );
}
