/**
 * Formatting helpers. Money is integer paise everywhere in the app; it becomes a string only here.
 * Dates arrive as ISO UTC strings and are shown in the workspace timezone (default IST).
 */

export const DEFAULT_TZ = "Asia/Kolkata";

const inrFull = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const inrWhole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 1,
});
const intIN = new Intl.NumberFormat("en-IN");

/** 480000 -> "₹4,800" ; 480050 -> "₹4,800.50" */
export function formatMoney(paise) {
    if (paise === null || paise === undefined || Number.isNaN(Number(paise))) return "–";
    const rupees = Number(paise) / 100;
    return Number.isInteger(rupees) ? inrWhole.format(rupees) : inrFull.format(rupees);
}

/** 12480000 -> "₹1.2L" style compact (en-IN uses lakh/crore) for KPI tiles and chart ticks. */
export function formatMoneyCompact(paise) {
    if (paise === null || paise === undefined || Number.isNaN(Number(paise))) return "–";
    return inrCompact.format(Number(paise) / 100);
}

export function formatNumber(n) {
    return intIN.format(Number(n) || 0);
}

export function formatPercent(ratio, digits = 1) {
    if (ratio === null || ratio === undefined || Number.isNaN(Number(ratio))) return "–";
    return `${(Number(ratio) * 100).toFixed(digits)}%`;
}

export function formatDate(iso, tz = DEFAULT_TZ) {
    if (!iso) return "–";
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: tz }).format(new Date(iso));
}

export function formatTime(iso, tz = DEFAULT_TZ) {
    if (!iso) return "–";
    return new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: tz }).format(new Date(iso));
}

export function formatDateTime(iso, tz = DEFAULT_TZ) {
    if (!iso) return "–";
    return `${formatDate(iso, tz)}, ${formatTime(iso, tz)}`;
}

export function formatLogTime(iso, tz = DEFAULT_TZ) {
    if (!iso) return "";
    return new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZone: tz,
    }).format(new Date(iso));
}

/** "YYYY-MM-DD" for a trend point -> "3 Dec" */
export function formatDayLabel(ymd) {
    if (!ymd) return "";
    const [y, m, d] = ymd.split("-").map(Number);
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Today's date as YYYY-MM-DD in a timezone (used to forbid future report ranges). */
export function todayInTz(tz = DEFAULT_TZ) {
    return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: tz }).format(new Date());
}

const UNITS = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
];
const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "3 hours ago", "yesterday", "just now" */
export function formatRelative(iso) {
    if (!iso) return "–";
    const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
    const abs = Math.abs(seconds);
    if (abs < 45) return "just now";
    for (const [unit, size] of UNITS) {
        if (abs >= size) return rtf.format(Math.round(seconds / size), unit);
    }
    return rtf.format(Math.round(seconds / 60), "minute");
}

export function initials(name = "") {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export const STATUS_LABELS = {
    succeeded: "Succeeded",
    failed: "Failed",
    pending: "Pending",
    refunded: "Refunded",
    partially_refunded: "Partly refunded",
};

export const ROLE_LABELS = { admin: "Admin", support: "Support", analyst: "Analyst", viewer: "Viewer" };
export const METHOD_LABELS = { card: "Card", upi: "UPI", netbanking: "Net banking" };
