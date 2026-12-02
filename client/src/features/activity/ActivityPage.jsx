import { Activity, Sparkles } from "lucide-react";
import { useDispatch } from "react-redux";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/PageHeader.jsx";
import { Pagination } from "@/components/Pagination.jsx";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/states.jsx";
import { DEFAULT_TZ, formatDateTime, formatNumber, formatRelative } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useUrlParams } from "@/lib/useUrlParams.js";
import { useGetIntentStatsQuery, useGetIntentsQuery } from "@/store/api.js";
import { openCommand } from "@/store/uiSlice.js";
import { useSession } from "@/features/auth/useSession.js";
import { AuditCard } from "./AuditCard.jsx";
import { RunSheet } from "./RunSheet.jsx";
import { RunStatusBadge } from "./runStatus.jsx";

const FILTERS = [
    { id: "all", label: "All" },
    { id: "succeeded", label: "Done" },
    { id: "partial", label: "Partly done" },
    { id: "rolled_back", label: "Undone" },
    { id: "failed", label: "Failed" },
];

function Headline() {
    const stats = useGetIntentStatsQuery();
    if (stats.isLoading) return <Skeleton className="h-5 w-72" />;
    if (stats.isError || !stats.data) return null;
    const { runs, clicks, scope } = stats.data;
    const who = scope === "workspace" ? "Your team saved" : "You saved";
    return runs > 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Sparkles className="size-4 text-brand-ink" aria-hidden="true" />
            <span>
                {who} <strong className="font-semibold text-foreground tabular-nums">{formatNumber(clicks.saved)} clicks</strong> across {formatNumber(runs)} {runs === 1 ? "request" : "requests"}.
            </span>
        </p>
    ) : null;
}

export default function ActivityPage() {
    usePageTitle("Activity");
    const dispatch = useDispatch();
    const { can, workspace } = useSession();
    const tz = workspace?.timezone || DEFAULT_TZ;
    const { params, update } = useUrlParams();
    const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);
    const filter = FILTERS.some((f) => f.id === params.get("status")) ? params.get("status") : "all";
    const openId = params.get("run") ?? "";

    // The server pages the list; the chips narrow the page that is loaded (50 per page keeps that useful).
    const query = useGetIntentsQuery({ page, limit: 50 });
    const items = (query.data?.items ?? []).filter((r) => filter === "all" || r.status === filter);
    const isAdmin = can("audit:read");

    return (
        <div className="grid grid-cols-1 gap-6">
            <PageHeader
                title="Activity"
                description={isAdmin ? "Everything asked of Dwim in this workspace, with the proof." : "Everything you've asked Dwim to do, with the proof."}
                actions={
                    <Button variant="outline" size="sm" onClick={() => dispatch(openCommand())}>
                        <Sparkles /> Ask Dwim
                    </Button>
                }
            />
            <Headline />

            {isAdmin ? <AuditCard /> : null}

            <div role="group" aria-label="Filter by outcome" className="flex flex-wrap items-center gap-2">
                {FILTERS.map((f) => (
                    <button
                        key={f.id}
                        type="button"
                        aria-pressed={filter === f.id}
                        onClick={() => update({ status: f.id === "all" ? "" : f.id, page: "" })}
                        className={cn(
                            "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-[background-color,border-color,color,transform] duration-200 hover:-translate-y-0.5",
                            filter === f.id ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted-foreground hover:text-foreground"
                        )}
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            {query.isLoading ? (
                <TableSkeleton rows={5} cols={4} />
            ) : query.isError ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : items.length === 0 ? (
                <EmptyState
                    icon={Activity}
                    title={filter === "all" ? "Nothing here yet" : "No requests with that outcome"}
                    description={filter === "all" ? "Press Ctrl+K (or ⌘K) and ask Dwim to do something. Every request and its proof lands here." : "Try another filter, or clear it to see everything."}
                    action={
                        filter === "all" ? (
                            <Button size="sm" onClick={() => dispatch(openCommand())}>
                                <Sparkles /> Ask Dwim
                            </Button>
                        ) : (
                            <Button size="sm" variant="outline" onClick={() => update({ status: "", page: "" })}>
                                Show everything
                            </Button>
                        )
                    }
                />
            ) : (
                <div className="grid grid-cols-1 gap-2">
                    <div className={cn("overflow-hidden rounded-2xl border border-border bg-card transition-opacity", query.isFetching && "opacity-60")}>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="hidden w-44 sm:table-cell">When</TableHead>
                                    <TableHead>Request</TableHead>
                                    <TableHead className="w-32">Outcome</TableHead>
                                    <TableHead className="hidden w-28 text-right md:table-cell">Clicks saved</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.map((r) => {
                                    const saved = Math.max(0, (r.clicks?.manual ?? 0) - (r.clicks?.dwim ?? 1));
                                    return (
                                        <TableRow key={r.id} className="cursor-pointer" onClick={() => update({ run: r.id }, { replace: false })} data-testid="activity-row">
                                            <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell" title={formatDateTime(r.createdAt, tz)}>
                                                {formatRelative(r.createdAt)}
                                            </TableCell>
                                            <TableCell className="max-w-0 whitespace-normal">
                                                <button
                                                    type="button"
                                                    className="block w-full rounded text-left font-medium underline-offset-2 hover:underline focus-visible:underline"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        update({ run: r.id }, { replace: false });
                                                    }}
                                                >
                                                    {r.summary || r.text}
                                                </button>
                                                <span className="block truncate text-[13px] text-muted-foreground">
                                                    <span className="sm:hidden">{formatRelative(r.createdAt)} · </span>“{r.text}”
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <RunStatusBadge status={r.status} />
                                            </TableCell>
                                            <TableCell className="hidden text-right tabular-nums text-muted-foreground md:table-cell">{saved > 0 ? `−${saved}` : "0"}</TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>
                    <Pagination data={query.data} isFetching={query.isFetching} onPage={(p) => update({ page: p === 1 ? "" : p })} />
                </div>
            )}

            <RunSheet id={openId} onClose={() => update({ run: "" })} />
        </div>
    );
}
