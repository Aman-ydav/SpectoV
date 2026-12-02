import { z } from "zod";
import { Payment } from "../../models/payment.model.js";
import { PAYMENT_STATUSES } from "../../constants.js";
import { engineConfig, sleep } from "../config.js";

export const inr = (paise) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// Display helpers for titles: the customer and amount a step is about (when known)
export const who = (a) => a.resolved?.customerName ?? null;
export const amountOf = (a) => a.resolved?.amountPaise ?? null;

export const REFUNDABLE = ["succeeded", "partially_refunded"];

/**
 * A failure inside a step. `retryable: true` means trying again might work (a gateway hiccup);
 * `false` means it never will (the payment changed under us), so the engine stops at once.
 */
export class StepError extends Error {
    constructor(code, message, { retryable = false } = {}) {
        super(message);
        this.code = code;
        this.retryable = retryable;
    }
}

/**
 * The simulated payment gateway every money-moving step goes through. With the workspace's chaos
 * switch on, the 2nd, 4th, 6th... gateway step of a run fails on EVERY attempt, which is what makes
 * the retry-then-rollback demo reproducible (contract §7). ctx.gatewayOrdinal is set by the executor.
 */
export async function callGateway(ctx) {
    await sleep(engineConfig.gatewayDelayMs);
    if (ctx.workspace?.chaos?.enabled && ctx.gatewayOrdinal % 2 === 0) {
        throw new StepError("GATEWAY_UNAVAILABLE", "The payment gateway isn't responding.", { retryable: true });
    }
}

export const loadPayment = (workspaceId, id) => Payment.findOne({ _id: id, workspaceId }).populate("customerId", "name").lean();

export const RANGES = ["today", "yesterday", "last_7_days", "last_30_days", "this_month", "last_month"];
export const rangeSchema = z.enum(RANGES);

export const money = z.coerce.number().int().positive().max(1_000_000_000);

/**
 * How a planner (local or LLM) points at a payment without knowing ids. The resolver turns it into
 * a paymentId, or asks the user which one. `sameAs` reuses another step's payment (by plan position).
 */
export const selectorSchema = z.object({
    customer: z.string().trim().min(1).max(80).optional(),
    amountPaise: money.optional(),
    status: z.enum(PAYMENT_STATUSES).optional(),
    reference: z.string().trim().min(1).max(20).optional(),
    latest: z.boolean().optional(),
    current: z.boolean().optional(),
    all: z.boolean().optional(),
    range: rangeSchema.optional(),
    sameAs: z.number().int().min(0).max(30).optional(),
});

export const observedPath = z.string().max(200);
export const trimSlash = (p) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

const pretty = (ymd) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const fmtRange = (from, to) => (from === to ? pretty(from) : `${pretty(from)} – ${pretty(to)}`);
