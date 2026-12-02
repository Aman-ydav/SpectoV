import { STATUS_LABELS, formatDayLabel, formatMoney } from "@/lib/format.js";

/** Plain-language labels and small helpers shared by the plan preview, the live run view and the result card. */

export const RISK_LABEL = { read: "Read only", write: "Changes data", destructive: "High impact" };
export const KIND_LABEL = { ui: "On screen", server: "In the system" };

const REPORT_TYPES = { payments_summary: "Payments summary", failed_payments: "Failed payments" };

/** "Asia/Kolkata" -> "IST" (short name from Intl; falls back to the zone id). */
export function tzShort(tz) {
    try {
        const part = new Intl.DateTimeFormat("en-IN", { timeZone: tz, timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName");
        return part?.value ?? tz;
    } catch {
        return tz;
    }
}

/** What the planner decided about one step, as a chip: { label, tone } (tone picks the colour; the word always carries the meaning). */
export function planChip(step) {
    if (step.status === "skipped") return { label: "Skipped", tone: "muted" };
    switch (step.decision?.state) {
        case "allowed":
            return { label: "Allowed", tone: "ok" };
        case "needs_approval":
            return { label: "Needs approval", tone: "warn" };
        case "denied":
            return { label: "Not allowed", tone: "bad" };
        case "blocked":
            return { label: "Blocked", tone: "bad" };
        case "needs_clarification":
            return { label: "Needs your answer", tone: "ask" };
        default:
            return { label: "Allowed", tone: "ok" };
    }
}

/** The one sentence that explains the chip: the server's reason, or why a step was skipped. */
export function planReason(step) {
    if (step.status === "skipped") return step.skipReason || "Already done";
    const d = step.decision;
    if (!d) return "";
    if (d.state === "needs_approval") return d.approvalReason || d.reason || "An admin has to approve this first.";
    if (d.state === "denied" || d.state === "blocked") return d.reason || "";
    return "";
}

/** A short "what exactly" line from the step's resolved arguments (dates are shown as explicit dates in the workspace zone). */
export function stepDetails(step, tz) {
    const a = step.args || {};
    const parts = [];
    const r = a.resolved;
    if (r?.reference) parts.push(r.reference);
    if (r?.customerName) parts.push(r.customerName);
    const amount = a.amountPaise ?? r?.amountPaise;
    if (amount != null && (step.action === "payments.refund" || r?.amountPaise)) parts.push(formatMoney(amount));
    if (a.status) parts.push(STATUS_LABELS[a.status] ?? a.status);
    if (a.q) parts.push(`“${a.q}”`);
    if (a.minAmountPaise != null) parts.push(`at least ${formatMoney(a.minAmountPaise)}`);
    if (a.maxAmountPaise != null) parts.push(`up to ${formatMoney(a.maxAmountPaise)}`);
    if (a.type && REPORT_TYPES[a.type]) parts.push(REPORT_TYPES[a.type]);
    if (a.from && a.to) {
        const range = a.from === a.to ? formatDayLabel(a.from) : `${formatDayLabel(a.from)} – ${formatDayLabel(a.to)}`;
        parts.push(`${range} (${tzShort(tz)})`);
    }
    if (a.text) parts.push(a.text.length > 60 ? `“${a.text.slice(0, 57)}…”` : `“${a.text}”`);
    return parts.join(" · ");
}

export const FINAL_STATUSES = ["succeeded", "partial", "rolled_back", "failed", "cancelled"];
export const isFinal = (run) => !!run && FINAL_STATUSES.includes(run.status);

/** Steps that count as "done" for the "step 3 of 5" counter. */
const DONE_STEP = ["succeeded", "skipped", "denied", "blocked", "approval_requested", "rolled_back", "failed"];
export function progress(run) {
    const total = run.steps.length;
    const done = run.steps.filter((s) => DONE_STEP.includes(s.status)).length;
    return { total, done, current: Math.min(done + 1, total) };
}

/** Can anything in this plan actually run? (allowed or needs-approval steps that are still pending) */
export function isRunnable(run) {
    return run.steps.some((s) => s.status === "pending" && ["allowed", "needs_approval"].includes(s.decision?.state));
}

/** Any step the role/state refuses: then a plain "Run" would be rejected, so only "Run allowed steps" is offered. */
export const hasRefused = (run) => run.steps.some((s) => ["denied", "blocked"].includes(s.decision?.state));
export const hasApproval = (run) => run.steps.some((s) => s.status !== "skipped" && s.decision?.state === "needs_approval");

/** First step the loop should show as "working". */
export function nextIndex(run) {
    if (run.awaiting) return run.awaiting.stepIndex;
    const i = run.steps.findIndex((s) => ["pending", "running", "verifying", "awaiting_ui"].includes(s.status));
    return i === -1 ? null : i;
}

/** First 6 and last 4 characters of a hash, for the receipt. */
export const shortHash = (h) => (h && h.length > 12 ? `${h.slice(0, 6)}…${h.slice(-4)}` : (h ?? ""));
