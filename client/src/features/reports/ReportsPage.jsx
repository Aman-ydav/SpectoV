import { useState } from "react";
import { Download, FilePlus2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/PageHeader.jsx";
import { Pagination } from "@/components/Pagination.jsx";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/states.jsx";
import { DEFAULT_TZ, formatDate, formatDateTime, formatNumber } from "@/lib/format.js";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useUrlParams } from "@/lib/useUrlParams.js";
import { reportDownloadUrl, useGetReportsQuery } from "@/store/api.js";
import { useSession } from "@/features/auth/useSession.js";
import { GenerateReportDialog } from "./GenerateReportDialog.jsx";

const TYPE_LABELS = { payments_summary: "Payments summary", failed_payments: "Failed payments" };

export default function ReportsPage() {
    usePageTitle("Reports");
    const { can, workspace } = useSession();
    const tz = workspace?.timezone || DEFAULT_TZ;
    const { params, update } = useUrlParams();
    const page = Math.max(1, parseInt(params.get("page") ?? "1", 10) || 1);
    const highlight = params.get("highlight") ?? ""; // set by the intent bar: the report it just built
    const [dialogOpen, setDialogOpen] = useState(false);

    const query = useGetReportsQuery({ page, limit: 20 });
    const canCreate = can("reports:create");

    const generateButton = canCreate ? (
        <Button onClick={() => setDialogOpen(true)}>
            <FilePlus2 /> Generate report
        </Button>
    ) : null;

    return (
        <div className="grid grid-cols-1 gap-6">
            <PageHeader title="Reports" description="Download CSV reports of payments for any date range." actions={generateButton} />

            {query.isLoading ? (
                <TableSkeleton rows={5} cols={5} />
            ) : query.isError ? (
                <ErrorState error={query.error} onRetry={query.refetch} />
            ) : query.data.items.length === 0 ? (
                <EmptyState
                    icon={FileText}
                    title="No reports yet"
                    description={canCreate ? "Generate your first report to see it here." : "Reports created by your team will show up here."}
                    action={generateButton}
                />
            ) : (
                <div className="grid grid-cols-1 gap-2">
                    <div className={cn("overflow-x-auto rounded-2xl border border-border bg-card transition-opacity", query.isFetching && "opacity-60")}>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Report</TableHead>
                                    <TableHead className="hidden sm:table-cell">Range</TableHead>
                                    <TableHead className="text-right">Rows</TableHead>
                                    <TableHead className="hidden md:table-cell">Created</TableHead>
                                    <TableHead className="text-right">
                                        <span className="sr-only">Download</span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {query.data.items.map((r) => (
                                    <TableRow
                                        key={r.id}
                                        data-intent-target={`reports-row-${r.id}`}
                                        className={cn(highlight === r.id && "bg-brand/10")}
                                    >
                                        <TableCell>
                                            <span className="block font-medium">{r.title}</span>
                                            <span className="block text-xs text-muted-foreground">{TYPE_LABELS[r.type] ?? r.type}</span>
                                        </TableCell>
                                        <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">
                                            {formatDate(r.range?.from, tz)} – {formatDate(r.range?.to, tz)}
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">{formatNumber(r.rowCount)}</TableCell>
                                        <TableCell className="hidden text-muted-foreground md:table-cell">
                                            {formatDateTime(r.createdAt, tz)}
                                            <span className="block text-xs">by {r.createdByName}</span>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button variant="outline" size="sm" asChild>
                                                <a href={reportDownloadUrl(r.id)} download aria-label={`Download ${r.title} as CSV`}>
                                                    <Download /> CSV
                                                </a>
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    <Pagination
                        data={query.data}
                        isFetching={query.isFetching}
                        onPage={(p) => update({ page: p === 1 ? "" : p })}
                    />
                </div>
            )}

            {canCreate ? <GenerateReportDialog key={String(dialogOpen)} open={dialogOpen} onOpenChange={setDialogOpen} /> : null}
        </div>
    );
}
