import mongoose from "mongoose";
import { Customer } from "../models/customer.model.js";
import { Payment } from "../models/payment.model.js";
import { Refund } from "../models/refund.model.js";
import { Approval } from "../models/approval.model.js";
import { FAILURE_CODES } from "../constants.js";
import { addDaysYmd, startOfDayInTz, ymdInTz } from "../utils/dates.js";
import { generateReport } from "./report.service.js";

/**
 * Deterministic demo dataset for a new workspace (fictional people, example.* emails).
 * Same seed → same shape every time, with dates anchored to "now" so the dashboard always
 * looks live. A few hand-placed records make the demo flows work:
 *   - Priya Nair: a failed ₹4,800 payment today (the "find why it failed" flow)
 *   - Arjun Mehta: three recent payments (the "which one?" clarification flow)
 *   - Karan Shah: a ₹9,200 payment (refund above the ₹5,000 limit → needs approval)
 *   - Neha Rao: a ₹1,850 payment (refund within a Support user's limit)
 */
const SEED = 20261201;
const PAYMENT_COUNT = 420;
const DAYS = 90;

const FIRST = ["Priya", "Arjun", "Neha", "Karan", "Isha", "Vikram", "Ananya", "Rohan", "Meera", "Aditya", "Sneha", "Rahul", "Pooja", "Amit", "Kavya", "Siddharth", "Divya", "Nikhil", "Riya", "Manish", "Tanvi", "Harsh", "Aarav", "Diya", "Kabir", "Saanvi", "Yash", "Ira", "Dev", "Nisha"];
const LAST = ["Nair", "Mehta", "Rao", "Shah", "Verma", "Singh", "Iyer", "Gupta", "Patel", "Sharma", "Reddy", "Kapoor", "Joshi", "Menon", "Das", "Bose", "Khan", "Pillai", "Chopra", "Malhotra"];
const DOMAINS = ["example.com", "example.org", "example.in"];

// Named people required by the demo flows (must exist before random ones)
const MUST_HAVE = ["Priya Nair", "Arjun Mehta", "Neha Rao", "Karan Shah", "Kavya Menon", "Isha Verma", "Vikram Singh", "Ananya Iyer", "Rohan Gupta", "Meera Kapoor"];

// People the demo flows talk about by first name ("Refund Arjun's payment"). Their first names belong to
// them alone, and they get ONLY their hand-placed payments, so each sentence matches exactly what it should.
const DEMO_ONLY = ["Priya Nair", "Arjun Mehta", "Neha Rao", "Karan Shah", "Kavya Menon"];
const RESERVED_FIRST = new Set(MUST_HAVE.map((n) => n.split(" ")[0]));

function mulberry32(seed) {
    let a = seed;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function weighted(rand, entries) {
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let r = rand() * total;
    for (const [value, w] of entries) {
        if ((r -= w) <= 0) return value;
    }
    return entries[entries.length - 1][0];
}

const ID = () => new mongoose.Types.ObjectId();

function buildLogs({ createdAt, status, method, cardLast4, failureCode }) {
    const at = (ms) => new Date(createdAt.getTime() + ms);
    const via = method === "card" ? `Card ending ${cardLast4} sent to issuing bank` : method === "upi" ? "UPI collect request sent" : "Redirected to net banking";
    const logs = [
        { ts: at(0), level: "info", message: "Payment initiated" },
        { ts: at(400), level: "info", message: "Customer details validated" },
        { ts: at(1100), level: "info", message: via },
    ];
    if (status === "failed") {
        logs.push({ ts: at(2600), level: "error", message: FAILURE_CODES[failureCode].logLine });
        logs.push({ ts: at(2700), level: "warn", message: "Payment marked as failed" });
    } else if (status === "pending") {
        logs.push({ ts: at(2500), level: "warn", message: "Awaiting confirmation from the bank" });
    } else {
        logs.push({ ts: at(2300), level: "info", message: "Bank approved the payment" });
        logs.push({ ts: at(2500), level: "info", message: "Payment captured" });
        if (status === "refunded" || status === "partially_refunded") {
            logs.push({ ts: at(6 * 3_600_000), level: "info", message: status === "refunded" ? "Full refund issued" : "Partial refund issued" });
        }
    }
    return logs;
}

export async function seedWorkspace(workspace, { now = new Date() } = {}) {
    const tz = workspace.timezone;
    const workspaceId = workspace._id;
    const rand = mulberry32(SEED);
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];
    const todayYmd = ymdInTz(now, tz);

    // ── Customers ────────────────────────────────────────────
    const names = [...MUST_HAVE];
    const seen = new Set(names);
    while (names.length < 60) {
        const first = pick(FIRST);
        const n = `${first} ${pick(LAST)}`;
        if (!RESERVED_FIRST.has(first) && !seen.has(n)) {
            seen.add(n);
            names.push(n);
        }
    }
    const customers = names.map((name) => ({
        _id: ID(),
        workspaceId,
        name,
        email: `${name.toLowerCase().replace(/\s+/g, ".")}@${pick(DOMAINS)}`,
    }));
    const byName = Object.fromEntries(customers.map((c) => [c.name, c]));
    const pool = customers.filter((c) => !DEMO_ONLY.includes(c.name)); // random history is spread over everyone else
    await Customer.insertMany(customers, { ordered: false });

    // ── Payments ─────────────────────────────────────────────
    const drafts = [];
    const dayInstant = (daysAgo, hour, minute) =>
        new Date(startOfDayInTz(addDaysYmd(todayYmd, -daysAgo), tz).getTime() + (hour * 60 + minute) * 60_000);

    const make = ({ customer, amountRupees, status, method = "card", failureCode = null, createdAt, refundedPaise = 0 }) => {
        const isCard = method === "card";
        return {
            workspaceId,
            customerId: customer._id,
            amountPaise: Math.round(amountRupees * 100),
            currency: "INR",
            status,
            failureCode: status === "failed" ? failureCode : null,
            method,
            cardLast4: isCard ? String(1000 + Math.floor(rand() * 9000)) : null,
            refundedPaise,
            createdAt,
            updatedAt: createdAt,
        };
    };

    // Random history
    for (let i = 0; i < PAYMENT_COUNT; i++) {
        const customer = pick(pool);
        const daysAgo = Math.floor(Math.pow(rand(), 1.15) * DAYS);
        const hour = 8 + Math.floor(rand() * 15);
        const minute = Math.floor(rand() * 60);
        let createdAt = dayInstant(daysAgo, hour, minute);
        if (createdAt > now) createdAt = new Date(now.getTime() - (1 + rand() * 5) * 3_600_000);

        const band = rand();
        const rupees = band < 0.6 ? 300 + rand() * 2200 : band < 0.88 ? 2500 + rand() * 5500 : 8000 + rand() * 16000;
        const amountRupees = Math.round(rupees / 10) * 10;
        const method = weighted(rand, [["card", 55], ["upi", 35], ["netbanking", 10]]);
        const status = weighted(rand, [["succeeded", 86], ["failed", 9.5], ["pending", 1.5], ["refunded", 2], ["partially_refunded", 1]]);

        let failureCode = null;
        if (status === "failed") {
            failureCode = weighted(rand, [["insufficient_funds", 38], ["issuer_unavailable", 18], ["three_ds_failed", 24], ["card_expired", 8], ["network_timeout", 12]]);
            if (method !== "card" && (failureCode === "three_ds_failed" || failureCode === "card_expired")) failureCode = "insufficient_funds";
        }
        const refundedPaise = status === "refunded" ? Math.round(amountRupees * 100) : status === "partially_refunded" ? Math.round((amountRupees * 100) / 2) : 0;
        drafts.push(make({ customer, amountRupees, status, method, failureCode, createdAt, refundedPaise }));
    }

    // Hand-placed demo records
    const minutesAgo = (m) => new Date(now.getTime() - m * 60_000);
    // A time "today" in the workspace timezone. If that clock time hasn't happened yet (e.g. it's
    // 00:20), spread it proportionally across the part of today that has elapsed, so it never
    // falls back into yesterday and "failed today" is never empty.
    const todayStart = startOfDayInTz(todayYmd, tz);
    const todayAt = (h, m) => {
        const t = dayInstant(0, h, m);
        if (t <= now) return t;
        const elapsed = now.getTime() - todayStart.getTime();
        return new Date(todayStart.getTime() + Math.max(60_000, elapsed * ((h * 60 + m) / 1440)));
    };
    const failedToday = [
        ["Priya Nair", 4800, "insufficient_funds", "card", todayAt(10, 42)],
        ["Isha Verma", 640, "three_ds_failed", "card", todayAt(9, 15)],
        ["Vikram Singh", 3200, "issuer_unavailable", "card", todayAt(11, 5)],
        ["Ananya Iyer", 7400, "network_timeout", "upi", todayAt(11, 50)],
        ["Rohan Gupta", 1999, "card_expired", "card", todayAt(8, 30)],
    ];
    for (const [name, rupees, code, method, createdAt] of failedToday) {
        drafts.push(make({ customer: byName[name], amountRupees: rupees, status: "failed", method, failureCode: code, createdAt }));
    }
    const ok = (name, rupees, daysAgo, hour, minute, method = "card") =>
        drafts.push(make({ customer: byName[name], amountRupees: rupees, status: "succeeded", method, createdAt: dayInstant(daysAgo, hour, minute) }));
    // Succeeded payments today, so the dashboard's "today" never reads ₹0
    for (const [name, rupees, method, h, m] of [["Meera Kapoor", 2300, "upi", 9, 40], ["Kavya Menon", 1250, "card", 10, 10], ["Rahul Das", 4150, "card", 11, 20], ["Pooja Iyer", 780, "upi", 12, 5]]) {
        const customer = byName[name] ?? pool[(rupees + h) % pool.length];
        drafts.push(make({ customer, amountRupees: rupees, status: "succeeded", method, createdAt: todayAt(h, m) }));
    }
    ok("Karan Shah", 9200, 1, 15, 20);
    ok("Neha Rao", 1850, 1, 12, 5, "upi");
    ok("Arjun Mehta", 1200, 3, 10, 10);
    ok("Arjun Mehta", 2450, 2, 14, 40, "upi");
    ok("Arjun Mehta", 5600, 1, 18, 5);
    ok("Priya Nair", 4800, 2, 16, 30);

    drafts.sort((a, b) => a.createdAt - b.createdAt);
    const payments = drafts.map((d, i) => ({
        ...d,
        _id: ID(),
        reference: `PAY-${48000 + i + 1}`,
        logs: buildLogs({ createdAt: d.createdAt, status: d.status, method: d.method, cardLast4: d.cardLast4, failureCode: d.failureCode }),
    }));
    await Payment.insertMany(payments, { ordered: false });

    // ── Refund records for already-refunded payments ─────────
    const refunds = payments
        .filter((p) => p.refundedPaise > 0)
        .map((p) => ({
            workspaceId,
            paymentId: p._id,
            amountPaise: p.refundedPaise,
            status: "succeeded",
            reason: "Customer request",
            createdAt: new Date(p.createdAt.getTime() + 6 * 3_600_000),
        }));
    if (refunds.length) await Refund.insertMany(refunds, { ordered: false });

    // ── Approvals (maker-checker queue) ──────────────────────
    const nameOf = (p) => customers.find((c) => c._id.equals(p.customerId)).name;
    const bigOk = payments.filter((p) => p.status === "succeeded" && p.amountPaise > 500_000).slice(-3);
    const fmt = (paise) => `₹${(paise / 100).toLocaleString("en-IN")}`;
    const approvalDocs = [];
    const karan = payments.find((p) => p.customerId.equals(byName["Karan Shah"]._id) && p.amountPaise === 920_000);
    if (karan) {
        approvalDocs.push({ workspaceId, action: "refund", summary: `Refund ${fmt(karan.amountPaise)} · ${karan.reference} (Karan Shah)`, amountPaise: karan.amountPaise, paymentId: karan._id, status: "pending", requestedByName: "Meera Kapoor (Support)", createdAt: minutesAgo(95) });
    }
    const other = bigOk.find((p) => !karan || !p._id.equals(karan._id));
    if (other) {
        approvalDocs.push({ workspaceId, action: "refund", summary: `Refund ${fmt(other.amountPaise)} · ${other.reference} (${nameOf(other)})`, amountPaise: other.amountPaise, paymentId: other._id, status: "pending", requestedByName: "Meera Kapoor (Support)", createdAt: minutesAgo(240) });
    }
    approvalDocs.push({ workspaceId, action: "refund", summary: "Refund ₹7,500 · PAY-47911 (earlier request)", amountPaise: 750_000, status: "approved", requestedByName: "Meera Kapoor (Support)", decidedByName: "System", decidedAt: minutesAgo(60 * 30), reason: "Duplicate charge confirmed", createdAt: minutesAgo(60 * 31) });
    approvalDocs.push({ workspaceId, action: "refund", summary: "Refund ₹12,000 · PAY-47802 (earlier request)", amountPaise: 1_200_000, status: "rejected", requestedByName: "Meera Kapoor (Support)", decidedByName: "System", decidedAt: minutesAgo(60 * 70), reason: "Outside the refund window", createdAt: minutesAgo(60 * 72) });
    await Approval.insertMany(approvalDocs, { ordered: false });

    // ── One starter report so the Reports page isn't empty ───
    const last30From = addDaysYmd(todayYmd, -30);
    const last30To = addDaysYmd(todayYmd, -1);
    await generateReport({ workspace, type: "payments_summary", from: last30From, to: last30To, user: null });

    return { customers: customers.length, payments: payments.length, approvals: approvalDocs.length };
}
