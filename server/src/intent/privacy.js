import { escapeRegex } from "../utils/mask.js";

/**
 * Privacy gateway. Before a sentence goes to ANY outside AI provider, personal data in it is swapped
 * for placeholders (EMAIL_1, CARD_1, PHONE_1, NAME_1...). The map back lives only in memory for the
 * length of one request: never stored, never logged. After the provider answers, placeholders found
 * inside the plan are swapped back. The local rule planner never leaves this server, so it reads the
 * raw text and needs none of this.
 */

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}/g;
// A digit run that is part of a longer group of digits is never a card or phone number on its own
const CARD_RE = /(?<!\d[ -]?)\d(?:[ -]?\d){12,18}(?![ -]?\d)/g; // 13-19 digits, optionally spaced or dashed
const PHONE_RE = /(?<!\d[ -]?)(?:\+\d{1,3}[ -]?)?\d(?:[ -]?\d){8,11}(?![ -]?\d)/g;
const TOKEN_RE = /\b(EMAIL|CARD|PHONE|NAME)_(\d+)\b/g;

const NOT_NAMES = new Set(["the", "and", "for", "all", "payment", "refund", "note", "failed", "today"]);

// Luhn checksum: real card numbers pass it, a random 16-digit order number almost never does
export function luhn(digits) {
    let sum = 0;
    let dbl = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let n = digits.charCodeAt(i) - 48;
        if (dbl) {
            n *= 2;
            if (n > 9) n -= 9;
        }
        sum += n;
        dbl = !dbl;
    }
    return digits.length > 0 && sum % 10 === 0;
}

// "Priya Nair" → aliases: the full name, the first name, the last name (each 3+ letters)
function aliasesOf(name) {
    const parts = name.trim().split(/\s+/);
    const all = [name.trim(), ...(parts.length > 1 ? parts : [])];
    return all.filter((a) => a.length >= 3 && !NOT_NAMES.has(a.toLowerCase()));
}

/**
 * Masks `text`. `names` are the workspace's customer names.
 * Returns { masked, tokens: [{ token, kind }], restore(valueOrObject), sentAnything }.
 */
export function buildMask(text, names = []) {
    const map = new Map(); // token → original text
    const byOriginal = new Map(); // "kind|lowercased original" → token
    const counters = { EMAIL: 0, CARD: 0, PHONE: 0, NAME: 0 };

    const tokenFor = (kind, original) => {
        const key = `${kind}|${original.toLowerCase()}`;
        if (byOriginal.has(key)) return byOriginal.get(key);
        counters[kind] += 1;
        const token = `${kind}_${counters[kind]}`;
        byOriginal.set(key, token);
        map.set(token, original);
        return token;
    };

    let out = text;
    out = out.replace(EMAIL_RE, (m) => tokenFor("EMAIL", m));
    out = out.replace(CARD_RE, (m) => (luhn(m.replace(/[ -]/g, "")) ? tokenFor("CARD", m) : m));
    out = out.replace(PHONE_RE, (m, offset, whole) => {
        const before = whole.slice(Math.max(0, offset - 4), offset).toLowerCase();
        if (/₹\s*$|rs\.?\s*$|inr\s*$/.test(before)) return m; // an amount, not a phone number
        const digits = m.replace(/\D/g, "").length;
        return digits >= 10 && digits <= 13 ? tokenFor("PHONE", m) : m;
    });

    // Customer names. One token per person, whether the user wrote "Priya Nair" or just "Priya".
    // An alias shared by several customers ("Arjun") gets its own token so it stays ambiguous.
    const people = new Map(); // alias (lowercase) → Set of full names
    for (const name of names) {
        for (const alias of aliasesOf(name)) {
            const k = alias.toLowerCase();
            if (!people.has(k)) people.set(k, new Set());
            people.get(k).add(name);
        }
    }
    const aliases = [...people.keys()].sort((a, b) => b.length - a.length);
    for (const alias of aliases) {
        const re = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegex(alias)}(?![\\p{L}\\p{N}_])`, "giu");
        out = out.replace(re, (m) => {
            const owners = people.get(alias);
            if (owners.size === 1) return tokenFor("NAME", [...owners][0]); // same person → same token
            return tokenFor("NAME", m); // shared alias: keep what was typed
        });
    }

    const tokens = [...map.keys()].map((token) => ({ token, kind: token.split("_")[0].toLowerCase() }));

    // Swap placeholders back inside strings, arrays and objects (the plan the provider returned)
    const restore = (value) => {
        if (typeof value === "string") return value.replace(TOKEN_RE, (m) => map.get(m) ?? m);
        if (Array.isArray(value)) return value.map(restore);
        if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, restore(v)]));
        return value;
    };

    return { masked: out, tokens, restore };
}
