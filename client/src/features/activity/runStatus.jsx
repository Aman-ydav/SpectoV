import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// One place for how a run's status reads. The word always carries the meaning; colour only backs it up.
export const RUN_STATUS = {
    planned: { label: "Planned", tone: "bg-secondary text-muted-foreground", dot: "bg-muted-foreground" },
    needs_clarification: { label: "Needs an answer", tone: "bg-info/12 text-info-ink", dot: "bg-info" },
    running: { label: "Running", tone: "bg-info/12 text-info-ink", dot: "bg-info" },
    succeeded: { label: "Done", tone: "bg-success/12 text-success-ink", dot: "bg-success" },
    partial: { label: "Partly done", tone: "bg-warning/15 text-warning-ink", dot: "bg-warning" },
    rolled_back: { label: "Undone", tone: "bg-warning/15 text-warning-ink", dot: "bg-warning" },
    failed: { label: "Failed", tone: "bg-destructive/12 text-danger-ink", dot: "bg-destructive" },
    cancelled: { label: "Cancelled", tone: "bg-secondary text-muted-foreground", dot: "bg-muted-foreground" },
};

export function RunStatusBadge({ status, className }) {
    const s = RUN_STATUS[status] ?? { label: status, tone: "bg-secondary text-muted-foreground", dot: "bg-muted-foreground" };
    return (
        <Badge variant="secondary" className={cn("gap-1.5 whitespace-nowrap border-0 font-medium", s.tone, className)}>
            <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
            {s.label}
        </Badge>
    );
}
