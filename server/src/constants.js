// App-wide constants. Keep roles/permissions in sync with docs/10-M1-CONTRACT.md.

export const ROLES = ["admin", "support", "analyst", "viewer"];

const READ = ["overview:read", "payments:read", "customers:read", "reports:read"];

// The client gates UI by these strings; the server enforces them on every route.
export const ROLE_PERMISSIONS = {
    viewer: [...READ],
    analyst: [...READ, "reports:create"],
    support: [...READ, "payments:note", "payments:retry", "payments:refund", "approvals:request", "approvals:read"],
    admin: [
        ...READ,
        "reports:create",
        "payments:note",
        "payments:retry",
        "payments:refund",
        "approvals:request",
        "approvals:read",
        "approvals:decide",
        "team:manage",
        "workspace:chaos",
        "audit:read",
    ],
};

// Refunds above this need an admin's approval (maker-checker). Integer paise: ₹5,000.
export const REFUND_WITHOUT_APPROVAL_PAISE = 500_000;

export const COOKIE = {
    ACCESS: "at",
    REFRESH: "rt",
    ACCESS_PATH: "/api",
    REFRESH_PATH: "/api/v1/auth", // the refresh cookie is only ever sent to auth endpoints
};

// Bump when the legal pages change materially; consent is stored with the version accepted.
export const LEGAL = { termsVersion: "1.0", privacyVersion: "1.0" };

export const PAYMENT_STATUSES = ["succeeded", "failed", "pending", "refunded", "partially_refunded"];
export const PAYMENT_METHODS = ["card", "upi", "netbanking"];
export const REPORT_TYPES = ["payments_summary", "failed_payments"];

// Why payments fail: label (short), plain-language root cause and the legal next move.
export const FAILURE_CODES = {
    insufficient_funds: {
        label: "Not enough balance",
        title: "The customer's account had too little balance",
        explanation: "The customer's bank declined the payment because the account didn't have enough balance.",
        suggestion: "Ask the customer to try another card or UPI app, or retry later.",
        logLine: "Bank replied: declined (insufficient funds)",
    },
    issuer_unavailable: {
        label: "Bank unavailable",
        title: "The customer's bank didn't respond",
        explanation: "The card's issuing bank didn't answer in time, so the payment couldn't be confirmed.",
        suggestion: "Retry in a few minutes. This is usually temporary.",
        logLine: "Issuer did not respond within 8s",
    },
    three_ds_failed: {
        label: "Verification failed",
        title: "The OTP / 3-D Secure check wasn't completed",
        explanation: "The customer didn't finish, or failed, the one-time-password check their bank requires.",
        suggestion: "Ask the customer to try again and complete the OTP step.",
        logLine: "3-D Secure authentication failed",
    },
    card_expired: {
        label: "Card expired",
        title: "The card has expired",
        explanation: "The card used for this payment is past its expiry date.",
        suggestion: "Ask the customer for a new card.",
        logLine: "Bank replied: declined (expired card)",
    },
    network_timeout: {
        label: "Network timeout",
        title: "The connection to the payment gateway timed out",
        explanation: "The request to the payment gateway took too long and was dropped before a result came back.",
        suggestion: "It is safe to retry. If it keeps happening, check the gateway's status.",
        logLine: "Gateway request timed out after 10s",
    },
};
