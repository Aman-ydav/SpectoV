import { escapeRegex } from "../../utils/mask.js";

/**
 * The built-in rule planner: deterministic, instant, and it never leaves this server, so it reads the
 * raw sentence (no masking needed). It handles the common phrasings; anything it isn't sure about
 * returns null and the planner falls through to the AI providers.
 *
 *   planLocal(text, { names }) → { summary, steps: [{ action, args }] } | null
 *
 * `names` are the workspace's customer names, so "priya's payment" and "Priya Nair" both work.
 * Steps carry selectors ("the failed payment of Priya"), not ids: the resolver finds the real ones.
 */

const norm = (t) => t.replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim();
const strip = (t) => t.replace(/[\s.!?]+$/, "");
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

const STOP = new Set([
    "find", "why", "did", "does", "do", "is", "was", "refund", "retry", "show", "me", "the", "a", "an", "to", "on", "for", "of", "add", "note",
    "notify", "customer", "and", "with", "please", "prepare", "create", "generate", "payment", "payments", "failed", "latest", "last", "this",
    "that", "out", "can", "you", "email", "about", "her", "his", "their", "from", "by", "in", "at", "it", "all", "every", "my", "our", "leave",
]);

// ── small parsers ────────────────────────────────────────────
const AMT = "(?:₹|\\brs\\.?|\\binr)\\s*([\\d,]+(?:\\.\\d{1,2})?)(\\s*k\\b)?";
const toPaise = (num, k) => {
    const n = parseFloat(String(num).replace(/,/g, ""));
    return Number.isFinite(n) && n > 0 ? Math.round(n * (k ? 1000 : 1) * 100) : null;
};

export function parseAmount(text) {
    const m = new RegExp(AMT, "i").exec(text) || /\b([\d,]+(?:\.\d{1,2})?)\s*(k\b)?\s*(?:rupees|rs\b)/i.exec(text);
    return m ? toPaise(m[1], m[2]) : null;
}

export function parseRange(text) {
    if (/\byesterday\b/i.test(text)) return "yesterday";
    if (/\btoday\b|\bthis morning\b/i.test(text)) return "today";
    if (/\blast (?:7|seven) days\b|\bpast (?:7|seven) days\b|\bpast week\b|\blast week\b|\bthis week\b/i.test(text)) return "last_7_days";
    if (/\blast (?:30|thirty) days\b|\bpast month\b|\bpast 30 days\b/i.test(text)) return "last_30_days";
    if (/\bthis month\b/i.test(text)) return "this_month";
    if (/\blast month\b/i.test(text)) return "last_month";
    return null;
}

const RANGE_LABEL = { today: "today", yesterday: "yesterday", last_7_days: "the last 7 days", last_30_days: "the last 30 days", this_month: "this month", last_month: "last month" };

function parseStatus(text) {
    if (/\bpartially[ -]refunded\b/i.test(text)) return "partially_refunded";
    if (/\b(failed|failures?|declined|unsuccessful)\b/i.test(text)) return "failed";
    if (/\b(succeeded|successful|successfully|paid|completed)\b/i.test(text)) return "succeeded";
    if (/\bpending\b/i.test(text)) return "pending";
    if (/\brefunded\b/i.test(text)) return "refunded";
    return null;
}

// Customer names: each full name, plus its first and last word as aliases (3+ letters, not a stop word)
function buildNameIndex(names) {
    const map = new Map();
    for (const name of names) {
        const parts = name.trim().split(/\s+/);
        for (const alias of [name.trim(), ...(parts.length > 1 ? parts : [])]) {
            const lower = alias.toLowerCase();
            if (alias.length < 3 || STOP.has(lower)) continue;
            if (!map.has(lower)) map.set(lower, new Set());
            map.get(lower).add(name.trim());
        }
    }
    return [...map.entries()].map(([lower, owners]) => ({ lower, owners })).sort((a, b) => b.lower.length - a.lower.length);
}

/** The customer a clause talks about: { typed, full } or null. `typed` is what the user wrote. */
function findMention(clause, index) {
    for (const { lower, owners } of index) {
        const m = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(lower)}(?![\\p{L}\\p{N}])`, "iu").exec(clause);
        if (m) return { typed: m[0], full: owners.size === 1 ? [...owners][0] : m[0] };
    }
    // A name we don't know ("Zoya's payment"): still pass it on, the resolver will say it found nobody
    const p = /((?:[\p{L}][\p{L}'-]*\s+){0,2}[\p{L}][\p{L}'-]*)'s\b/u.exec(clause);
    if (p) {
        const tokens = p[1].split(" ");
        while (tokens.length && STOP.has(tokens[0].toLowerCase())) tokens.shift();
        if (tokens.length) return { typed: tokens.join(" "), full: tokens.join(" ") };
    }
    return null;
}

const step = (action, args) => ({ action, args });

// Returned by an intent that recognises the request but refuses to guess (e.g. "refund everything")
const REFUSE = Symbol("refuse");

// ── intents ──────────────────────────────────────────────────
const NAV_RE = /^(?:please\s+)?(?:go to|goto|open|take me to|navigate to|show me|show|visit|switch to)\s+(?:the\s+)?(overview|dashboard|home|payments|customers|reports|approvals|settings)(?:\s+page)?$/i;
const PAGE = { dashboard: "overview", home: "overview" };

function planNav(t) {
    const m = NAV_RE.exec(strip(t));
    if (!m) return null;
    const key = m[1].toLowerCase();
    const page = PAGE[key] ?? key;
    return { summary: `Open ${page === "overview" ? "the overview" : page}`, steps: [step("nav.go", { page })] };
}

function planInvestigate(t, index) {
    if (!/\bwhy\b/i.test(t) || !/\b(fail|failed|failing|declin|didn'?t go through|did not go through|rejected|bounce)/i.test(t)) return null;
    const who = findMention(t, index);
    if (!who) return null;
    const range = parseRange(t);
    const extra = range ? { range } : {};
    return {
        summary: `Find why ${who.full}'s payment failed`,
        steps: [
            step("payments.filter", { status: "failed", q: who.typed, ...extra }),
            step("payments.open", { payment: { customer: who.typed, status: "failed", latest: true, ...extra }, section: "logs" }),
        ],
    };
}

function planReport(t) {
    if (!/\b(report|summary)\b/i.test(t) || !/\b(prepare|create|generate|build|make|run|export|download|pull|produce|get|give me|need|send)\b/i.test(t)) return null;
    const type = /\bfail/i.test(t) ? "failed_payments" : "payments_summary";
    const range = parseRange(t) ?? "last_30_days";
    return {
        summary: `Prepare the ${type === "failed_payments" ? "failed payments report" : "payments summary"} for ${RANGE_LABEL[range]}`,
        steps: [step("reports.create", { type, range }), step("reports.show", {})],
    };
}

const VERBS = {
    refund: /\b(refund|reimburse|give\s+back|money\s+back)\b/i,
    retry: /\b(retry|re-?try|reprocess|try\s+again|re-?run)\b/i,
    notify: /\b(notify|notified|inform|email|e-mail|let\s+(?:the\s+)?customer\s+know|tell\s+the\s+customer)\b/i,
};
const NOTE_ACT = /\b(add|leave|write|attach|put|log|save|make|record|create)\b[^.]{0,40}\bnote\b|^note\b|\bnote\s*:/i;
const detectVerb = (clause) => (VERBS.refund.test(clause) ? "refund" : VERBS.retry.test(clause) ? "retry" : VERBS.notify.test(clause) ? "notify" : NOTE_ACT.test(clause) ? "note" : null);
const BULK = /\b(all|every|everything)\b/i;

const DEFAULT_NOTE = { refund: "Refund issued.", retry: "Payment retried.", notify: "Customer notified.", note: "Note added from the intent bar." };

function planActions(t, index) {
    const wantsNote = NOTE_ACT.test(t);
    if (!VERBS.refund.test(t) && !VERBS.retry.test(t) && !VERBS.notify.test(t) && !wantsNote) return null;

    // 1. Lift the note text out first: it may contain commas and "and"
    let body = t;
    let noteText = null;
    if (wantsNote) {
        const quoted = /["“]([^"”]{1,500})["”]/.exec(body);
        const said = /(?:\bnote\b[^:]{0,60}:|\b(?:saying|that says|which says|reading|with the text|with text|stating)\b)\s*(.+)$/i.exec(body);
        if (quoted) {
            noteText = quoted[1].trim();
            body = body.replace(quoted[0], "");
        } else if (said) {
            noteText = strip(said[1]).trim();
            body = body
                .slice(0, said.index + said[0].length - said[1].length)
                .replace(/\b(?:saying|that says|which says|reading|with the text|with text|stating)\s*$/i, "")
                .replace(/:\s*$/, "");
        }
    }

    // 2. One clause per action: "refund X and add a note, then notify" → three clauses
    const clauses = body
        .replace(/(?<=\d),(?=\d)/g, "\u0001") // keep "₹1,250" in one piece while splitting
        .split(/\s*(?:,|;|\bthen\b|\band also\b|\balso\b|\bplus\b|\band\b)\s*/i)
        .map((c) => c.replace(/\u0001/g, ",").trim())
        .filter(Boolean);

    const steps = [];
    let prev = null; // { verb, pos } of the last step that names a payment
    for (const clause of clauses) {
        let verb = detectVerb(clause);
        const mention = findMention(clause, index);
        const amount = parseAmount(clause);
        const reference = /\bPAY-\d+\b/i.exec(clause)?.[0];
        const hasEntity = !!mention || amount !== null || !!reference;
        if (!verb && hasEntity && prev) verb = prev.verb; // "Karan's ₹9,200 payment and Neha's ₹1,850 one"
        if (!verb) continue; // filler such as "the customer" or "please"

        const own = hasEntity;
        const latest = /\b(latest|last|most recent|newest)\b/i.test(clause) || undefined;
        const status = parseStatus(clause);
        const selector = {
            ...(mention ? { customer: mention.typed } : {}),
            ...(amount !== null ? { amountPaise: amount } : {}),
            ...(reference ? { reference: reference.toUpperCase() } : {}),
            ...(latest ? { latest } : {}),
        };

        if (verb === "refund") {
            if (BULK.test(clause) || (!own && !prev)) return REFUSE; // "refund everything" is not something we do
            // "Refund Priya's FAILED payment" must not quietly refund a different (succeeded) one: keep the status the user said
            const sel = own ? { ...selector, ...(status ? { status } : {}) } : { sameAs: prev.pos };
            steps.push(step("payments.refund", { payment: sel }));
            prev = { verb, pos: steps.length - 1 };
        } else if (verb === "retry") {
            if (!own && (BULK.test(clause) || /\bfailed\b/i.test(clause) || !prev)) {
                const range = parseRange(clause) ?? parseRange(t) ?? "today";
                steps.push(step("payments.retry", { payment: { all: true, status: "failed", range } }));
            } else {
                steps.push(step("payments.retry", { payment: own ? { ...selector, status: "failed" } : { sameAs: prev.pos } }));
            }
            prev = { verb, pos: steps.length - 1 };
        } else if (verb === "notify") {
            if (!own && !prev) return null;
            steps.push(step("payments.notify", { payment: own ? { ...selector, ...(status ? { status } : {}) } : { sameAs: prev.pos } }));
            prev = { verb, pos: steps.length - 1 };
        } else if (verb === "note") {
            if (!own && !prev) return null;
            const text = noteText ?? DEFAULT_NOTE[prev?.verb ?? "note"];
            steps.push(step("payments.note", { payment: own ? { ...selector, ...(status ? { status } : {}) } : { sameAs: prev.pos }, text }));
            prev = { verb, pos: steps.length - 1 };
        }
    }
    if (!steps.length) return null;
    return { summary: cap(strip(t)), steps };
}

function planFilter(t, index) {
    if (!/\b(show|list|display|find|see|get|view|filter|search)\b/i.test(t) || !/\b(payments?|transactions?)\b/i.test(t)) return null;
    const args = {};
    const status = parseStatus(t);
    if (status) args.status = status;

    const between = new RegExp(`\\bbetween\\s+${AMT}\\s+(?:and|to)\\s+${AMT}`, "i").exec(t);
    if (between) {
        args.minAmountPaise = toPaise(between[1], between[2]);
        args.maxAmountPaise = toPaise(between[3], between[4]);
    } else {
        const min = new RegExp(`(?:\\bover|\\babove|\\bmore than|\\bgreater than|\\bat least|\\bexceeding|>=?|≥)\\s*${AMT}`, "i").exec(t);
        const max = new RegExp(`(?:\\bunder|\\bbelow|\\bless than|\\bat most|\\bup to|<=?|≤)\\s*${AMT}`, "i").exec(t);
        if (min) args.minAmountPaise = toPaise(min[1], min[2]);
        if (max) args.maxAmountPaise = toPaise(max[1], max[2]);
    }

    const who = findMention(t, index);
    if (who) args.q = who.typed;
    const range = parseRange(t);
    if (range) args.range = range;

    const clean = Object.fromEntries(Object.entries(args).filter(([, v]) => v !== null && v !== undefined));
    if (!Object.keys(clean).length) return { summary: "Open payments", steps: [step("nav.go", { page: "payments" })] };
    return { summary: cap(strip(t)), steps: [step("payments.filter", clean)] };
}

function planCustomers(t) {
    if (!/\b(find|search|show|open|look ?up|see|view|get|list)\b/i.test(t) || !/\bcustomers?\b/i.test(t)) return null;
    const m = /\bcustomers?\s+(?:named\s+|called\s+|for\s+)?(.+)$/i.exec(strip(t));
    const q = m ? strip(m[1]).trim() : "";
    if (!q || q.length > 80) return null;
    return { summary: `Find customer ${q}`, steps: [step("customers.search", { q })] };
}

/** Main entry. Returns a plan or null (not sure: let the AI providers try). */
export function planLocal(text, { names = [] } = {}) {
    const t = norm(String(text ?? ""));
    if (!t || t.length > 500) return null;
    const index = buildNameIndex(names);
    const direct = planNav(t) ?? planInvestigate(t, index) ?? planReport(t);
    if (direct) return direct;
    const acted = planActions(t, index);
    if (acted === REFUSE) return null;
    return acted ?? planFilter(t, index) ?? planCustomers(t) ?? null;
}
