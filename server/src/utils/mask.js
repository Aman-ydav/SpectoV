// "priya.nair@example.com" → "p***@example.com"
export function maskEmail(email) {
    if (!email || !email.includes("@")) return "";
    const [local, domain] = email.split("@");
    return `${local[0] ?? ""}***@${domain}`;
}

// Escape user text before using it inside a RegExp (search boxes)
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
