/**
 * Client-side mirror of server/src/validators/common.js, for instant feedback only.
 * The server stays the authority: if these ever drift, the server's 422 `errors[]` still wins
 * and is mapped onto the fields by the forms.
 *
 * Each validator returns "" when the value is fine, otherwise the message to show.
 */

// Same regex as the server (lower-cased + trimmed before testing).
const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/;
const NAME_RE = /^[\p{L}\p{M}' .-]+$/u;

export function validateEmail(value) {
    const v = (value ?? "").trim().toLowerCase();
    if (!v) return "Email is required";
    if (v.length < 5) return "Email is too short";
    if (v.length > 254) return "Email is too long";
    if (!EMAIL_RE.test(v)) return "Enter a valid email address, like name@company.com";
    return "";
}

export function validatePassword(value) {
    const v = value ?? "";
    if (!v) return "Password is required";
    if (v.length < 10) return "Use at least 10 characters";
    if (v.length > 128) return "Password is too long";
    if (!/[A-Za-z]/.test(v)) return "Include at least one letter";
    if (!/\d/.test(v)) return "Include at least one number";
    return "";
}

export function validateName(value) {
    const v = (value ?? "").trim();
    if (!v) return "Name is required";
    if (v.length < 2) return "Name is too short";
    if (v.length > 60) return "Name is too long";
    if (!NAME_RE.test(v)) return "Name has invalid characters";
    return "";
}

/**
 * Password strength for the meter: score 0-4 plus a label.
 * Length matters most; variety adds a little. It is guidance only, never a gate.
 */
export function passwordStrength(value) {
    const v = value ?? "";
    if (!v) return { score: 0, label: "" };

    let score = 0;
    if (v.length >= 10) score += 1;
    if (v.length >= 14) score += 1;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) score += 1;
    if (/\d/.test(v) && /[^A-Za-z0-9]/.test(v)) score += 1;
    if (/^(.)\1+$/.test(v) || /^(password|12345|qwerty)/i.test(v)) score = Math.min(score, 1);
    if (v.length < 10) score = Math.min(score, 1);

    const labels = ["Too short", "Weak", "Okay", "Good", "Strong"];
    return { score, label: labels[score] };
}

/** Report date-range rules from the Reports dialog: from <= to, <= 366 days, not in the future. */
export function validateDateRange(from, to, todayIso) {
    if (!from) return { from: "Choose a start date" };
    if (!to) return { to: "Choose an end date" };
    if (from > to) return { to: "End date must be on or after the start date" };
    if (todayIso && to > todayIso) return { to: "End date can't be in the future" };
    const days = (new Date(to) - new Date(from)) / 86_400_000;
    if (days > 366) return { to: "Choose a range of at most 366 days" };
    return {};
}
