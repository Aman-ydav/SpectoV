/**
 * Timezone helpers. Dates are stored in UTC; "today", "last month" and report ranges are
 * resolved in the WORKSPACE timezone (default Asia/Kolkata) so an Indian user's 11:30pm
 * payment lands on the right day. Uses only Intl (no date library).
 */
const formatters = new Map();

function formatter(tz) {
    if (!formatters.has(tz)) {
        formatters.set(
            tz,
            new Intl.DateTimeFormat("en-CA", {
                timeZone: tz,
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hourCycle: "h23",
            })
        );
    }
    return formatters.get(tz);
}

const pad = (n) => String(n).padStart(2, "0");

function parts(date, tz) {
    const p = Object.fromEntries(formatter(tz).formatToParts(date).map((x) => [x.type, x.value]));
    return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second };
}

// Offset (ms) of `tz` from UTC at the given instant
function offsetMs(date, tz) {
    const p = parts(date, tz);
    return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(date.getTime() / 1000) * 1000;
}

export function isValidYmd(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function ymdInTz(date, tz) {
    const p = parts(date, tz);
    return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

export function addDaysYmd(ymd, n) {
    const [y, m, d] = ymd.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function daysBetweenYmd(fromYmd, toYmd) {
    const a = new Date(`${fromYmd}T00:00:00Z`).getTime();
    const b = new Date(`${toYmd}T00:00:00Z`).getTime();
    return Math.round((b - a) / 86_400_000);
}

// The UTC instant at which calendar day `ymd` begins in `tz`
export function startOfDayInTz(ymd, tz) {
    const [y, m, d] = ymd.split("-").map(Number);
    const guess = Date.UTC(y, m - 1, d);
    let t = guess - offsetMs(new Date(guess), tz);
    t = guess - offsetMs(new Date(t), tz); // second pass handles DST edges
    return new Date(t);
}

// "2026-11-30 10:42" in `tz`
export function formatInTz(date, tz) {
    const p = parts(new Date(date), tz);
    return `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`;
}

export function isValidTimezone(tz) {
    try {
        new Intl.DateTimeFormat("en", { timeZone: tz });
        return true;
    } catch {
        return false;
    }
}

// "15m" / "7d" / "12h" / "30s" → milliseconds
export function durationToMs(value) {
    const m = /^(\d+)\s*(ms|s|m|h|d)$/.exec(String(value).trim());
    if (!m) throw new Error(`Invalid duration: ${value}`);
    const n = Number(m[1]);
    const unit = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[m[2]];
    return n * unit;
}
