import dns from "node:dns/promises";
import { ApiError } from "./apiError.js";
import { env } from "../config/env.js";

// Starter list of throwaway-mail domains. Extend with the open-source `disposable-email-domains` list.
const DISPOSABLE = new Set([
    "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com",
    "trashmail.com", "getnada.com", "sharklasers.com", "dispostable.com", "maildrop.cc", "throwawaymail.com",
    "fakeinbox.com", "mintemail.com", "moakt.com", "emailondeck.com", "mohmal.com", "tempr.email",
    "discard.email", "spamgourmet.com", "mailnesia.com", "burnermail.io", "inboxkitten.com", "mailcatch.com",
]);

const withTimeout = (promise, ms) =>
    Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), ms))]);

const reject = (message) => new ApiError(422, message, [{ field: "email", message }]);

/**
 * Beyond the syntax check: is this a domain that can actually receive mail, and not a
 * throwaway one? Falls back to A/AAAA records (valid per RFC 5321), and FAILS OPEN on
 * network trouble, so a DNS hiccup never blocks a real person from signing up.
 */
export async function assertEmailDeliverable(email) {
    const domain = email.split("@")[1];
    if (DISPOSABLE.has(domain)) throw reject("Please use a permanent email address");
    if (env.NODE_ENV === "test") return;

    try {
        const mx = await withTimeout(dns.resolveMx(domain), 3000);
        if (mx?.length) return;
    } catch (err) {
        if (!["ENOTFOUND", "ENODATA"].includes(err.code)) return; // timeout / resolver error: fail open
    }
    try {
        const addrs = await withTimeout(dns.resolve4(domain), 3000);
        if (addrs?.length) return;
    } catch (err) {
        if (!["ENOTFOUND", "ENODATA"].includes(err.code)) return;
    }
    throw reject("That email domain can't receive mail. Check for typos");
}
