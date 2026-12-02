import { z } from "zod";
import { PAYMENT_STATUSES } from "../../constants.js";
import { listPayments } from "../../services/payment.service.js";
import { ymdSchema } from "../../validators/common.js";
import { fmtRange, inr, money, observedPath, rangeSchema, trimSlash } from "./shared.js";

const argsSchema = z.object({
    status: z.enum(PAYMENT_STATUSES).optional(),
    q: z.string().trim().min(1).max(80).optional(),
    from: ymdSchema.optional(),
    to: ymdSchema.optional(),
    minAmountPaise: money.optional(),
    maxAmountPaise: money.optional(),
});
const inputSchema = argsSchema.extend({ range: rangeSchema.optional() });

const KEYS = ["status", "q", "from", "to", "minAmountPaise", "maxAmountPaise"];
const count = (n, status) => `${n} ${status ? `${status.replace("_", " ")} ` : ""}payment${n === 1 ? "" : "s"}`;
const describeFilter = (a) => KEYS.filter((k) => a[k] !== undefined).map((k) => `${k}=${a[k]}`).join(", ") || "no filters";

export default {
    name: "payments.filter",
    description: "Go to the Payments page and filter the list (status, customer name search, date range, amount range).",
    kind: "ui",
    risk: "read",
    gateway: false,
    manualClicks: 3,
    permission: "payments:read",
    deny: "view payments",
    inputSchema,
    argsSchema,
    observedSchema: z.object({
        pathname: observedPath,
        params: z.record(z.string(), z.string().max(200)).default({}),
        total: z.number().int().min(0),
    }),
    title: (a) => {
        let t = `Show ${a.status ? `${a.status.replace("_", " ")} ` : ""}payments`;
        if (a.q) t += ` for ${a.q}`;
        if (a.minAmountPaise !== undefined && a.maxAmountPaise !== undefined) t += ` between ${inr(a.minAmountPaise)} and ${inr(a.maxAmountPaise)}`;
        else if (a.minAmountPaise !== undefined) t += ` of ${inr(a.minAmountPaise)} or more`;
        else if (a.maxAmountPaise !== undefined) t += ` of ${inr(a.maxAmountPaise)} or less`;
        if (a.from && a.to) t += ` · ${fmtRange(a.from, a.to)}`;
        return t;
    },
    audit: (a) => `Filter payments (${KEYS.filter((k) => a[k] !== undefined && k !== "q").join(", ") || "none"})`,
    // The expected count comes from the DATABASE with the same filters; the screen must show the same number
    async verify(ctx, args, observed) {
        if (trimSlash(observed.pathname) !== "/app/payments") {
            return { ok: false, expected: "On Payments", found: `On ${trimSlash(observed.pathname)}` };
        }
        const shown = {};
        for (const k of KEYS) if (observed.params[k] !== undefined && observed.params[k] !== "") shown[k] = observed.params[k].trim();
        const want = {};
        for (const k of KEYS) if (args[k] !== undefined) want[k] = String(args[k]);
        const sameParams = KEYS.every((k) => want[k] === shown[k]);
        if (!sameParams) return { ok: false, expected: `Filter: ${describeFilter(want)}`, found: `Filter: ${describeFilter(shown)}` };

        const expected = (await listPayments(ctx.workspace, { page: 1, limit: 1, sort: "createdAt", order: "desc", ...args })).total;
        return { ok: observed.total === expected, expected: count(expected, args.status), found: count(observed.total, args.status) };
    },
    describe: async (_ctx, _args, observed) => ({ total: observed.total }),
};
