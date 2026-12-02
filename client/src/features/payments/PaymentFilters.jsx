import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { STATUS_LABELS } from "@/lib/format.js";
import { cn } from "@/lib/utils";

const STATUSES = ["", "succeeded", "failed", "pending", "refunded", "partially_refunded"];

const SORTS = [
    { value: "createdAt:desc", label: "Newest first" },
    { value: "createdAt:asc", label: "Oldest first" },
    { value: "amountPaise:desc", label: "Amount: high to low" },
    { value: "amountPaise:asc", label: "Amount: low to high" },
];

export function PaymentFilters({ filters, update, errors, activeCount, clear }) {
    // Search is debounced: typing updates local state; the URL (and the query) follow 350 ms later.
    const [qInput, setQInput] = useState(filters.q);
    useEffect(() => setQInput(filters.q), [filters.q]);
    useEffect(() => {
        if (qInput === filters.q) return undefined;
        const id = setTimeout(() => update({ q: qInput.trim() }), 350);
        return () => clearTimeout(id);
    }, [qInput, filters.q, update]);

    return (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
                {STATUSES.map((s) => {
                    const active = filters.status === s;
                    return (
                        <button
                            key={s || "all"}
                            type="button"
                            data-intent-target={`payments-filter-${s || "all"}`}
                            aria-pressed={active}
                            onClick={() => update({ status: s })}
                            className={cn(
                                "h-8 rounded-full border px-3.5 text-sm font-medium transition-[transform,background-color,color,border-color] duration-200 hover:-translate-y-px",
                                active ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"
                            )}
                        >
                            {s ? STATUS_LABELS[s] : "All"}
                        </button>
                    );
                })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1fr_1.2fr]">
                <div className="grid gap-1.5 sm:col-span-2 lg:col-span-1">
                    <Label htmlFor="pf-q">Search</Label>
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        <Input
                            id="pf-q"
                            data-intent-target="payments-search"
                            type="search"
                            value={qInput}
                            onChange={(e) => setQInput(e.target.value)}
                            placeholder="Customer or PAY-…"
                            className="pl-9"
                            maxLength={80}
                        />
                    </div>
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="pf-from">From</Label>
                    <Input id="pf-from" type="date" value={filters.from} onChange={(e) => update({ from: e.target.value })} aria-invalid={!!errors.range} />
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="pf-to">To</Label>
                    <Input id="pf-to" type="date" value={filters.to} onChange={(e) => update({ to: e.target.value })} aria-invalid={!!errors.range} />
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="pf-min">Min ₹</Label>
                    <Input id="pf-min" type="number" min="0" inputMode="decimal" value={filters.min} onChange={(e) => update({ min: e.target.value })} aria-invalid={!!errors.amount} placeholder="0" />
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="pf-max">Max ₹</Label>
                    <Input id="pf-max" type="number" min="0" inputMode="decimal" value={filters.max} onChange={(e) => update({ max: e.target.value })} aria-invalid={!!errors.amount} placeholder="Any" />
                </div>
                <div className="grid gap-1.5">
                    <Label htmlFor="pf-sort">Sort</Label>
                    <Select
                        value={`${filters.sort}:${filters.order}`}
                        onValueChange={(v) => {
                            const [sort, order] = v.split(":");
                            update({ sort, order });
                        }}
                    >
                        <SelectTrigger id="pf-sort" className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {SORTS.map((s) => (
                                <SelectItem key={s.value} value={s.value}>
                                    {s.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-danger-ink" aria-live="polite">
                    {errors.range || errors.amount || ""}
                </p>
                {activeCount > 0 ? (
                    <Button variant="ghost" size="sm" onClick={clear}>
                        <X /> Clear {activeCount} {activeCount === 1 ? "filter" : "filters"}
                    </Button>
                ) : null}
            </div>
        </div>
    );
}
