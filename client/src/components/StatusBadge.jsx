import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, STATUS_LABELS } from "@/lib/format.js";

// Status is never colour-only: every badge carries a text label (and a leading dot).
const PAYMENT_TONES = {
    succeeded: "bg-success/12 text-success-ink",
    failed: "bg-destructive/12 text-danger-ink",
    pending: "bg-warning/15 text-warning-ink",
    refunded: "bg-info/12 text-info-ink",
    partially_refunded: "bg-info/12 text-info-ink",
};
const DOT_TONES = {
    succeeded: "bg-success",
    failed: "bg-destructive",
    pending: "bg-warning",
    refunded: "bg-info",
    partially_refunded: "bg-info",
};

export function PaymentStatusBadge({ status, className }) {
    return (
        <Badge variant="secondary" className={cn("gap-1.5 border-0 font-medium", PAYMENT_TONES[status], className)}>
            <span className={cn("size-1.5 rounded-full", DOT_TONES[status])} aria-hidden="true" />
            {STATUS_LABELS[status] ?? status}
        </Badge>
    );
}

const APPROVAL_TONES = {
    pending: "bg-warning/15 text-warning-ink",
    approved: "bg-success/12 text-success-ink",
    rejected: "bg-destructive/12 text-danger-ink",
};

export function ApprovalStatusBadge({ status }) {
    return (
        <Badge variant="secondary" className={cn("border-0 font-medium capitalize", APPROVAL_TONES[status])}>
            {status}
        </Badge>
    );
}

export function RoleBadge({ role, className }) {
    return (
        <Badge variant="secondary" className={cn("border-0 bg-brand/15 font-medium text-foreground", className)}>
            {ROLE_LABELS[role] ?? role}
        </Badge>
    );
}
