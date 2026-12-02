import { useState } from "react";
import { Check, CircleAlert, CircleCheck, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/PageHeader.jsx";
import { Pagination } from "@/components/Pagination.jsx";
import { ApprovalStatusBadge } from "@/components/StatusBadge.jsx";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/states.jsx";
import { DEFAULT_TZ, formatDateTime, formatMoney } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useUrlParams } from "@/lib/useUrlParams.js";
import { useGetApprovalsQuery } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";
import { DecideDialog } from "./DecideDialog.jsx";

const STATUSES = ["pending", "approved", "rejected"];
const EMPTY_COPY = {
    pending: ["Nothing waiting for a decision", "When someone asks for something above their limit, it lands here."],
    approved: ["No approved requests yet", "Approved requests are kept here for the record."],
    rejected: ["No rejected requests", "Rejected requests, with the reason given, are kept here."],
};

export default function ApprovalsPage() {
    usePageTitle("Approvals");
    const { can, workspace } = useSession();
    const tz = workspace?.timezone || DEFAULT_TZ;
    const canDecide = can("approvals:decide");

    const { params, update: setQuery } = useUrlParams();
    const status = STATUSES.includes(params.get("status")) ? params.get("status") : "pending";
    const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);
    const [target, setTarget] = useState(null);

    const query = useGetApprovalsQuery({ status, page, limit: 20 });

    return (
        <div className="grid grid-cols-1 gap-6">
            <PageHeader
                title="Approvals"
                description={canDecide ? "Review requests that need a second pair of eyes." : "Requests you've made that need an admin's decision."}
            />

            <Tabs value={status} onValueChange={(v) => setQuery({ status: v === "pending" ? "" : v, page: "" })}>
                <TabsList>
                    {STATUSES.map((s) => (
                        <TabsTrigger key={s} value={s} className="capitalize">
                            {s}
                        </TabsTrigger>
                    ))}
                </TabsList>
            </Tabs>

            {query.isLoading ? (
                <TableSkeleton rows={4} cols={4} />
            ) : query.isError ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : query.data.items.length === 0 ? (
                <EmptyState icon={ShieldCheck} title={EMPTY_COPY[status][0]} description={EMPTY_COPY[status][1]} />
            ) : (
                <div className="grid grid-cols-1 gap-2">
                    <ul className={cn("grid gap-3 transition-opacity", query.isFetching && "opacity-60")} aria-label={`${status} approvals`}>
                        {query.data.items.map((a) => (
                            <li key={a.id} className="grid gap-3 rounded-2xl border border-border bg-card p-4 transition-transform duration-200 hover:-translate-y-0.5 sm:grid-cols-[1fr_auto] sm:items-center">
                                <div className="grid gap-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <p className="font-medium">{a.summary}</p>
                                        <ApprovalStatusBadge status={a.status} />
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                        {a.amountPaise != null ? <span className="font-medium text-foreground tabular-nums">{formatMoney(a.amountPaise)} · </span> : null}
                                        Requested by {a.requestedByName} · {formatDateTime(a.createdAt, tz)}
                                    </p>
                                    {a.status !== "pending" ? (
                                        <p className="text-sm text-muted-foreground">
                                            {a.status === "approved" ? "Approved" : "Rejected"} by {a.decidedByName ?? "an admin"}
                                            {a.reason ? `: "${a.reason}"` : ""}
                                        </p>
                                    ) : null}
                                    {a.status === "approved" && a.execution ? (
                                        <p
                                            data-testid="approval-execution"
                                            className={cn("flex items-center gap-1.5 text-sm font-medium", a.execution.status === "failed" ? "text-danger-ink" : "text-success-ink")}
                                        >
                                            {a.execution.status === "failed" ? <CircleAlert className="size-4" aria-hidden="true" /> : <CircleCheck className="size-4" aria-hidden="true" />}
                                            {a.execution.status === "failed"
                                                ? `Refund didn't go through: ${a.execution.message || "the payment gateway didn't respond"}`
                                                : a.execution.message || "Refund sent ✓"}
                                        </p>
                                    ) : null}
                                </div>
                                {a.status === "pending" && canDecide && a.isMine ? (
                                    <p className="text-sm text-muted-foreground">Your request: another admin has to decide.</p>
                                ) : a.status === "pending" && canDecide ? (
                                    <div className="flex gap-2">
                                        <Button variant="outline" size="sm" onClick={() => setTarget({ approval: a, decision: "rejected" })}>
                                            <X /> Reject
                                        </Button>
                                        <Button size="sm" onClick={() => setTarget({ approval: a, decision: "approved" })}>
                                            <Check /> Approve
                                        </Button>
                                    </div>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                    <Pagination data={query.data} isFetching={query.isFetching} onPage={(p) => setQuery({ page: p === 1 ? "" : p })} />
                </div>
            )}

            <DecideDialog target={target} onClose={() => setTarget(null)} />
        </div>
    );
}
