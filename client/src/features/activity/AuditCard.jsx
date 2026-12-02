import { CircleAlert, Download, Link2, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { auditExportUrl, useVerifyAuditQuery } from "@/store/api.js";
import { shortHash } from "@/features/intent/stepInfo.js";
import { cn } from "@/lib/utils";

/**
 * Admin-only integrity card. The audit trail is a chain: every entry carries the fingerprint of the one before,
 * so editing any old entry breaks every later one. "Verify again" recomputes the whole chain on the server.
 */
export function AuditCard() {
    const q = useVerifyAuditQuery(undefined, { refetchOnMountOrArgChange: true });
    const d = q.data;
    const checking = q.isFetching;
    const broken = d && !d.ok;

    return (
        <section
            aria-labelledby="audit-card-title"
            className={cn("grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-[1fr_auto] sm:items-center", broken ? "border-destructive/40" : "border-border")}
        >
            <div className="flex items-start gap-3">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", broken ? "bg-destructive/12 text-danger-ink" : "bg-success/12 text-success-ink")}>
                    {checking ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : broken ? (
                        <CircleAlert className="size-4" aria-hidden="true" />
                    ) : (
                        <ShieldCheck className="size-4" aria-hidden="true" />
                    )}
                </span>
                <div className="grid gap-0.5">
                    <h2 id="audit-card-title" className="font-medium">
                        {q.isError ? "Couldn't check the audit trail" : !d ? "Checking the audit trail…" : broken ? "Audit trail has been altered" : "Chain intact ✓"}
                    </h2>
                    <p className="text-sm text-muted-foreground" aria-live="polite">
                        {q.isError ? (
                            q.error?.message || "Try again in a moment."
                        ) : !d ? (
                            "Recomputing every fingerprint."
                        ) : broken ? (
                            <span className="text-danger-ink">
                                Entry #{d.brokenAt?.seq} doesn't match its fingerprint{d.brokenAt?.reason ? ` (${d.brokenAt.reason})` : ""}. Entries after it can't be trusted.
                            </span>
                        ) : d.count === 0 ? (
                            "No entries yet. The first request you make starts the chain."
                        ) : (
                            <>
                                {d.count} {d.count === 1 ? "entry" : "entries"} checked
                                {d.headHash ? (
                                    <>
                                        {" "}
                                        · latest fingerprint{" "}
                                        <span className="font-mono text-xs" title={d.headHash}>
                                            {shortHash(d.headHash)}
                                        </span>
                                    </>
                                ) : null}
                            </>
                        )}
                    </p>
                </div>
            </div>
            <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => q.refetch()} disabled={checking}>
                    <Link2 /> Verify again
                </Button>
                <Button asChild variant="outline" size="sm">
                    <a href={auditExportUrl} download>
                        <Download /> Export CSV
                    </a>
                </Button>
            </div>
        </section>
    );
}
