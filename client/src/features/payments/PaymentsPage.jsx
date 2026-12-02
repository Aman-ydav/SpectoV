import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/PageHeader.jsx";
import { Pagination } from "@/components/Pagination.jsx";
import { PaymentStatusBadge } from "@/components/StatusBadge.jsx";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/states.jsx";
import { DEFAULT_TZ, METHOD_LABELS, formatDateTime, formatMoney } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useGetPaymentsQuery } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";
import { PaymentFilters } from "./PaymentFilters.jsx";
import { PaymentSheet } from "./PaymentSheet.jsx";
import { usePaymentFilters } from "./usePaymentFilters.js";

export default function PaymentsPage() {
    usePageTitle("Payments");
    const { workspace } = useSession();
    const tz = workspace?.timezone || DEFAULT_TZ;
    const { filters, update, errors, apiParams, activeCount, clear } = usePaymentFilters();

    const invalid = Boolean(errors.range || errors.amount);
    const query = useGetPaymentsQuery(apiParams, { skip: invalid });
    const data = query.data;

    const openPayment = (id) => update({ open: id }, { replace: false }); // push, so Back closes the sheet
    const closePayment = () => update({ open: "" }, { replace: false });

    // What the intent bar reads back from this screen to verify a "filter payments" step: the filters in force and how many
    // payments the table is showing. (Read by features/intent/runner; it does not change how the page looks.)
    const num = (v) => (v === "" ? null : Number(v));
    const listState = invalid ? "invalid" : query.isLoading || query.isFetching ? "loading" : query.isError ? "error" : data?.items.length === 0 ? "empty" : "ready";
    const listFilters = JSON.stringify({ status: filters.status, q: filters.q, from: filters.from, to: filters.to, min: num(filters.min), max: num(filters.max) });

    return (
        <div className="grid grid-cols-1 gap-6">
            <PageHeader title="Payments" description="Search, filter and open any payment to see what happened." />

            <PaymentFilters filters={filters} update={update} errors={errors} activeCount={activeCount} clear={clear} />

            <div className="contents" data-intent-list="payments" data-intent-state={listState} data-intent-total={data?.total ?? ""} data-intent-filters={listFilters}>
            {invalid ? (
                <EmptyState icon={SearchX} title="Fix the filter to see results" description={errors.range || errors.amount} />
            ) : query.isLoading ? (
                <TableSkeleton rows={8} cols={6} />
            ) : query.isError ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : data.items.length === 0 ? (
                <EmptyState
                    icon={SearchX}
                    title="No payments match"
                    description={activeCount ? "Try removing a filter or widening the date range." : "Payments will appear here as they come in."}
                    action={
                        activeCount ? (
                            <Button variant="outline" size="sm" onClick={clear}>
                                Clear filters
                            </Button>
                        ) : null
                    }
                />
            ) : (
                <div className="grid grid-cols-1 gap-2">
                    <div className={cn("overflow-x-auto rounded-2xl border border-border bg-card transition-opacity", query.isFetching && "opacity-60")} aria-busy={query.isFetching}>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Reference</TableHead>
                                    <TableHead>Customer</TableHead>
                                    <TableHead className="text-right">Amount</TableHead>
                                    <TableHead className="hidden md:table-cell">Method</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="hidden sm:table-cell">Date</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {data.items.map((p) => (
                                    <TableRow
                                        key={p.id}
                                        data-intent-target={`payments-row-${p.id}`}
                                        onClick={() => openPayment(p.id)}
                                        className="cursor-pointer transition-colors hover:bg-secondary/60 has-[:focus-visible]:bg-secondary"
                                    >
                                        {/* The row click is a mouse convenience; this real button is the keyboard/screen-reader way in
                                            (its click bubbles to the row handler, so it opens exactly once). */}
                                        <TableCell className="font-mono text-xs">
                                            <button type="button" aria-label={`Open payment ${p.reference} for ${p.customer?.name}`} className="rounded-sm underline-offset-4 hover:underline">
                                                {p.reference}
                                            </button>
                                        </TableCell>
                                        <TableCell className="font-medium">{p.customer?.name}</TableCell>
                                        <TableCell className="text-right tabular-nums">{formatMoney(p.amountPaise)}</TableCell>
                                        <TableCell className="hidden text-muted-foreground md:table-cell">
                                            {METHOD_LABELS[p.method] ?? p.method}
                                            {p.cardLast4 ? ` ••${p.cardLast4}` : ""}
                                        </TableCell>
                                        <TableCell>
                                            <PaymentStatusBadge status={p.status} />
                                        </TableCell>
                                        <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">{formatDateTime(p.createdAt, tz)}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    <Pagination data={data} isFetching={query.isFetching} onPage={(page) => update({ page })} />
                </div>
            )}
            </div>

            <PaymentSheet id={filters.open} onClose={closePayment} />
        </div>
    );
}
