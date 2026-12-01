import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Empty state: icon, one clear sentence, optional action. */
export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
    return (
        <div className={cn("grid place-items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-14 text-center", className)}>
            <span className="grid size-11 place-items-center rounded-full bg-secondary text-muted-foreground">
                <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="grid gap-1">
                <p className="font-medium">{title}</p>
                {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
            </div>
            {action}
        </div>
    );
}

/** Error state: shows the server's message (never a stack) with a retry and the request id for tracing. */
export function ErrorState({ error, onRetry, className }) {
    const message = error?.message || "Something went wrong.";
    return (
        <div
            role="alert"
            className={cn("grid place-items-center gap-3 rounded-2xl border border-border bg-card px-6 py-12 text-center", className)}
        >
            <span className="grid size-11 place-items-center rounded-full bg-destructive/10 text-danger-ink">
                <AlertTriangle className="size-5" aria-hidden="true" />
            </span>
            <div className="grid gap-1">
                <p className="font-medium">We couldn't load this</p>
                <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
                {error?.requestId ? (
                    <p className="font-mono text-xs text-muted-foreground">Reference: {error.requestId}</p>
                ) : null}
            </div>
            {onRetry ? (
                <Button variant="outline" size="sm" onClick={onRetry}>
                    <RefreshCw /> Try again
                </Button>
            ) : null}
        </div>
    );
}

/** Table-shaped skeleton rows. */
export function TableSkeleton({ rows = 6, cols = 5 }) {
    return (
        <div className="grid gap-2" aria-busy="true" aria-label="Loading">
            {Array.from({ length: rows }).map((_, r) => (
                <div key={r} className="grid gap-4 rounded-xl border border-border bg-card p-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
                    {Array.from({ length: cols }).map((__, c) => (
                        <Skeleton key={c} className="h-4" />
                    ))}
                </div>
            ))}
        </div>
    );
}

/**
 * Standard wrapper for any query: renders skeleton / error / empty / content.
 * `isEmpty` decides the empty state; `skeleton` overrides the default loading UI.
 */
export function QueryState({ query, isEmpty, empty, skeleton, children }) {
    if (query.isLoading) return skeleton ?? <TableSkeleton />;
    if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
    if (isEmpty) return empty;
    return children;
}
