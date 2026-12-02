import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/PageHeader.jsx";
import { Pagination } from "@/components/Pagination.jsx";
import { PaymentStatusBadge } from "@/components/StatusBadge.jsx";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/states.jsx";
import { DEFAULT_TZ, formatDate, formatMoney, formatNumber, formatRelative } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useUrlParams } from "@/lib/useUrlParams.js";
import { useGetCustomerQuery, useGetCustomersQuery } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";

function CustomerSheet({ id, onClose }) {
    const { workspace } = useSession();
    const tz = workspace?.timezone || DEFAULT_TZ;
    const query = useGetCustomerQuery(id, { skip: !id });
    const c = query.data?.customer;

    return (
        <Sheet open={!!id} onOpenChange={(open) => !open && onClose()}>
            <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
                <SheetHeader>
                    <SheetTitle>{c?.name ?? "Customer"}</SheetTitle>
                    <SheetDescription>{c?.emailMasked ?? "Profile and recent payments"}</SheetDescription>
                </SheetHeader>

                {query.isLoading ? (
                    <div className="grid gap-4 px-4" aria-busy="true" aria-label="Loading customer">
                        <Skeleton className="h-20 rounded-2xl" />
                        <Skeleton className="h-48 rounded-2xl" />
                    </div>
                ) : query.isError ? (
                    <div className="px-4">
                        <ErrorState error={query.error} onRetry={query.refetch} />
                    </div>
                ) : c ? (
                    <div className="grid gap-5 px-4 pb-6">
                        <dl className="grid grid-cols-3 gap-3">
                            {[
                                ["Payments", formatNumber(c.paymentCount)],
                                ["Failed", formatNumber(c.failedCount)],
                                ["Total paid", formatMoney(c.totalPaidPaise)],
                            ].map(([label, value]) => (
                                <div key={label} className="rounded-2xl border border-border p-3">
                                    <dt className="text-xs text-muted-foreground">{label}</dt>
                                    <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
                                </div>
                            ))}
                        </dl>
                        <p className="text-sm text-muted-foreground">Last payment {c.lastPaymentAt ? `${formatRelative(c.lastPaymentAt)} (${formatDate(c.lastPaymentAt, tz)})` : "–"}</p>

                        <section aria-labelledby="cust-recent" className="grid gap-2">
                            <h3 id="cust-recent" className="font-medium">
                                Recent payments
                            </h3>
                            {query.data.payments.length === 0 ? (
                                <p className="py-4 text-center text-sm text-muted-foreground">No payments yet.</p>
                            ) : (
                                <ul className="grid">
                                    {query.data.payments.map((p) => (
                                        <li key={p.id}>
                                            <Link
                                                to={`/app/payments?open=${p.id}`}
                                                className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-[background-color,transform] duration-200 hover:translate-x-0.5 hover:bg-secondary"
                                            >
                                                <span className="grid">
                                                    <span className="font-mono text-xs">{p.reference}</span>
                                                    <span className="text-xs text-muted-foreground">{formatRelative(p.createdAt)}</span>
                                                </span>
                                                <span className="flex items-center gap-3">
                                                    <span className="text-sm font-medium tabular-nums">{formatMoney(p.amountPaise)}</span>
                                                    <PaymentStatusBadge status={p.status} />
                                                </span>
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    </div>
                ) : null}
            </SheetContent>
        </Sheet>
    );
}

export default function CustomersPage() {
    usePageTitle("Customers");
    const { workspace } = useSession();
    const tz = workspace?.timezone || DEFAULT_TZ;
    const { params, update } = useUrlParams();
    const q = params.get("q") ?? "";
    const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);
    const open = params.get("open") ?? "";

    const [qInput, setQInput] = useState(q);
    useEffect(() => setQInput(q), [q]);
    useEffect(() => {
        if (qInput.trim() === q) return undefined;
        const id = setTimeout(() => update({ q: qInput.trim() }), 350);
        return () => clearTimeout(id);
    }, [qInput, q, update]);

    // opening a sheet pushes a history entry (Back closes it); everything else replaces
    const setParam = (key, value, replace = true) => update({ [key]: value }, { replace });

    const query = useGetCustomersQuery({ q: q || undefined, page, limit: 20 });

    return (
        <div className="grid grid-cols-1 gap-6">
            <PageHeader title="Customers" description="Everyone who has paid (or tried to pay) in this workspace." />

            <div className="grid max-w-sm gap-1.5">
                <Label htmlFor="cust-q">Search customers</Label>
                <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                    <Input id="cust-q" data-intent-target="customers-search" type="search" className="pl-9" placeholder="Name…" value={qInput} onChange={(e) => setQInput(e.target.value)} maxLength={80} />
                </div>
            </div>

            {query.isLoading ? (
                <TableSkeleton rows={8} cols={5} />
            ) : query.isError ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : query.data.items.length === 0 ? (
                <EmptyState icon={Users} title={q ? "No customers match that name" : "No customers yet"} description={q ? "Check the spelling or try fewer letters." : "Customers appear when they make a payment."} />
            ) : (
                <div className="grid grid-cols-1 gap-2">
                    <div className={cn("overflow-x-auto rounded-2xl border border-border bg-card transition-opacity", query.isFetching && "opacity-60")}>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Customer</TableHead>
                                    <TableHead className="hidden md:table-cell">Email</TableHead>
                                    <TableHead className="text-right">Payments</TableHead>
                                    <TableHead className="text-right">Failed</TableHead>
                                    <TableHead className="hidden text-right sm:table-cell">Total paid</TableHead>
                                    <TableHead className="hidden lg:table-cell">Last payment</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {query.data.items.map((c) => (
                                    <TableRow
                                        key={c.id}
                                        onClick={() => setParam("open", c.id, false)}
                                        className="cursor-pointer transition-colors hover:bg-secondary/60 has-[:focus-visible]:bg-secondary"
                                    >
                                        {/* Real button for keyboard/screen readers; its click bubbles to the row handler. */}
                                        <TableCell className="font-medium">
                                            <button type="button" aria-label={`Open customer ${c.name}`} className="rounded-sm underline-offset-4 hover:underline">
                                                {c.name}
                                            </button>
                                        </TableCell>
                                        <TableCell className="hidden text-muted-foreground md:table-cell">{c.emailMasked}</TableCell>
                                        <TableCell className="text-right tabular-nums">{formatNumber(c.paymentCount)}</TableCell>
                                        <TableCell className={cn("text-right tabular-nums", c.failedCount > 0 && "text-danger-ink")}>{formatNumber(c.failedCount)}</TableCell>
                                        <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatMoney(c.totalPaidPaise)}</TableCell>
                                        <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{c.lastPaymentAt ? formatDate(c.lastPaymentAt, tz) : "–"}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    <Pagination data={query.data} isFetching={query.isFetching} onPage={(p) => setParam("page", p === 1 ? "" : p)} />
                </div>
            )}

            <CustomerSheet id={open} onClose={() => setParam("open", "", false)} />
        </div>
    );
}
