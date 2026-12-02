import { Customer } from "../models/customer.model.js";
import { Payment } from "../models/payment.model.js";
import { addDaysYmd, daysBetweenYmd, startOfDayInTz, ymdInTz } from "../utils/dates.js";
import { escapeRegex } from "../utils/mask.js";
import { engineConfig } from "./config.js";
import { getAction } from "./registry.js";
import { inr } from "./actions/shared.js";

/**
 * Turns what a planner SAID ("Priya's failed payment", "last month") into what is TRUE in this
 * workspace (a payment id, two explicit dates). Names that match nothing block the step; names that
 * match several ask the user which one, so Dwim never guesses between payments.
 */

const pad = (n) => String(n).padStart(2, "0");

/** "last_month" → { from, to } as YYYY-MM-DD in the WORKSPACE timezone (never the server's). */
export function resolveRange(range, tz, now = new Date()) {
    const today = ymdInTz(now, tz);
    const [y, m] = today.split("-").map(Number);
    switch (range) {
        case "today":
            return { from: today, to: today };
        case "yesterday": {
            const d = addDaysYmd(today, -1);
            return { from: d, to: d };
        }
        case "last_7_days":
            return { from: addDaysYmd(today, -6), to: today };
        case "last_30_days":
            return { from: addDaysYmd(today, -29), to: today };
        case "this_month":
            return { from: `${y}-${pad(m)}-01`, to: today };
        case "last_month": {
            const py = m === 1 ? y - 1 : y;
            const pm = m === 1 ? 12 : m - 1;
            return { from: `${py}-${pad(pm)}-01`, to: addDaysYmd(`${y}-${pad(m)}-01`, -1) };
        }
        default:
            return null;
    }
}

const when = (date, tz, now) => {
    const days = daysBetweenYmd(ymdInTz(new Date(date), tz), ymdInTz(now, tz));
    return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};

async function findPayments(ctx, sel, statuses, limit) {
    const tz = ctx.workspace.timezone;
    const filter = { workspaceId: ctx.workspace._id };

    // Statuses: what the action allows, narrowed by what the planner asked for. Empty = nothing can match.
    const wanted = statuses ? (sel.status ? statuses.filter((s) => s === sel.status) : statuses) : sel.status ? [sel.status] : null;
    if (wanted) {
        if (!wanted.length) return { payments: [], customerMissing: false };
        filter.status = { $in: wanted };
    }

    const window = sel.range ? resolveRange(sel.range, tz, ctx.now) : { from: addDaysYmd(ymdInTz(ctx.now, tz), -engineConfig.searchWindowDays), to: ymdInTz(ctx.now, tz) };
    filter.createdAt = { $gte: startOfDayInTz(window.from, tz), $lt: startOfDayInTz(addDaysYmd(window.to, 1), tz) };

    if (sel.customer) {
        const tokens = sel.customer.replace(/['’]s\b/gi, "").split(/\s+/).filter(Boolean).slice(0, 4);
        const customers = await Customer.find({
            workspaceId: ctx.workspace._id,
            $and: tokens.map((t) => ({ name: new RegExp(`(^|\\s)${escapeRegex(t)}`, "i") })),
        })
            .select("_id")
            .limit(50)
            .lean();
        if (!customers.length) return { payments: [], customerMissing: true };
        filter.customerId = { $in: customers.map((c) => c._id) };
    }
    if (sel.amountPaise) filter.amountPaise = sel.amountPaise;
    if (sel.reference) filter.reference = new RegExp(`^${escapeRegex(sel.reference)}$`, "i");

    const payments = await Payment.find(filter).select("-logs -notes").sort({ createdAt: -1, _id: -1 }).limit(limit).populate("customerId", "name").lean();
    return { payments, customerMissing: false };
}

function noneReason(sel, statuses) {
    if (sel.all) return `There are no ${sel.status ?? (statuses?.[0] ?? "")} payments for that period.`.replace("  ", " ");
    const what = [sel.status ?? (statuses && statuses.length === 1 ? statuses[0] : statuses ? "refundable" : null), sel.amountPaise ? inr(sel.amountPaise) : null].filter(Boolean).join(" ");
    const article = /^[aeiou]/i.test(what || "p") ? "an" : "a";
    return `I couldn't find ${article} ${what ? `${what} ` : ""}payment${sel.customer ? ` for ${sel.customer}` : ""}${sel.range ? " in that period" : ""}.`;
}

const display = (p) => ({ reference: p.reference, customerName: p.customerId?.name ?? "Unknown", amountPaise: p.amountPaise, status: p.status, refundedPaise: p.refundedPaise ?? 0 });

/** Writes the chosen payment into a step's args (and fills defaults such as the refund amount). */
export function bindPayment(action, args, payment) {
    const next = { ...args, paymentId: payment._id.toString(), resolved: display(payment) };
    return action.normalizeArgs ? action.normalizeArgs(next, payment) : next;
}

async function resolveSelector(ctx, sel, action, context) {
    const statuses = action.payment?.statuses ?? null;

    if (sel.current) {
        const p = context.openPaymentId
            ? await Payment.findOne({ _id: context.openPaymentId, workspaceId: ctx.workspace._id }).select("-logs -notes").populate("customerId", "name").lean()
            : null;
        return p ? { kind: "one", payment: p } : { kind: "none", reason: "There's no payment open on your screen." };
    }

    if (sel.all) {
        const { payments } = await findPayments(ctx, { ...sel, latest: undefined }, statuses, engineConfig.maxBulk + 1);
        if (!payments.length) return { kind: "none", reason: noneReason(sel, statuses) };
        return { kind: "bulk", payments: payments.slice(0, engineConfig.maxBulk), capped: payments.length > engineConfig.maxBulk };
    }

    const { payments, customerMissing } = await findPayments(ctx, sel, statuses, 6);
    if (customerMissing) return { kind: "none", reason: `I couldn't find a customer named "${sel.customer}".` };
    if (!payments.length) return { kind: "none", reason: noneReason(sel, statuses) };
    if (payments.length === 1 || sel.latest) return { kind: "one", payment: payments[0] };

    const shown = payments.slice(0, 5);
    return {
        kind: "many",
        clarification: {
            question: payments.length > 5 ? "More than 5 payments match. Which one?" : `${payments.length} payments match. Which one?`,
            choices: shown.map((p) => ({
                id: p._id.toString(),
                label: inr(p.amountPaise),
                detail: `${p.customerId?.name ?? "Unknown"} · ${when(p.createdAt, ctx.workspace.timezone, ctx.now)} · ${p.reference}`,
            })),
        },
    };
}

const blankStep = (action, input, args) => ({
    action: action.name,
    title: "",
    kind: action.kind,
    risk: action.risk,
    input,
    args,
    selectorKey: null,
    status: "pending",
    decision: { state: "allowed", reason: null, approvalReason: null },
    attempts: 0,
    verification: null,
    result: null,
    error: null,
    skipReason: null,
    clarification: null,
});

const blocked = (step, reason) => ({ ...step, status: "blocked", decision: { state: "blocked", reason, approvalReason: null } });

/**
 * plannerSteps: [{ action, args }] exactly as a planner produced them (args may hold selectors and ranges).
 * Returns run steps (no indexes yet) with ids filled in, clarifications attached, and a note of anything
 * dropped. A bulk selector ("retry all failed payments") expands into one step per payment.
 */
export async function resolvePlan(ctx, plannerSteps, context = {}) {
    const tz = ctx.workspace.timezone;
    const out = [];
    const groups = new Map(); // plan position → what that step's payment turned out to be (for `sameAs`)
    let note = null;

    for (let pi = 0; pi < plannerSteps.length; pi++) {
        const action = getAction(plannerSteps[pi].action);
        if (!action || action.internal) continue; // closed registry: anything else is dropped

        const parsed = action.inputSchema.safeParse(plannerSteps[pi].args ?? {});
        const base = blankStep(action, plannerSteps[pi].args ?? {}, {});
        if (!parsed.success) {
            out.push(blocked({ ...base, title: action.title({}) }, "I couldn't make sense of the details for this step."));
            continue;
        }

        let args = { ...parsed.data };
        if (args.range !== undefined) {
            const r = resolveRange(args.range, tz, ctx.now);
            if (r && "from" in action.argsSchema.shape) {
                args.from ??= r.from;
                args.to ??= r.to;
            }
            delete args.range;
        }

        if (!action.payment) {
            const step = { ...base, args };
            // reports.create needs explicit dates by now: a planner that gave none can't be run
            if ("from" in action.argsSchema.shape && action.name === "reports.create" && (!args.from || !args.to)) {
                out.push(blocked({ ...step, title: action.title(args) }, "Tell me which dates the report should cover."));
            } else {
                out.push({ ...step, title: action.title(args) });
            }
            continue;
        }

        // ── steps that act on one payment ─────────────────────────
        const sel = args.payment;
        delete args.payment;
        const withName = (extra = {}) => ({ ...args, resolved: { customerName: sel.customer ?? null, amountPaise: sel.amountPaise ?? null, ...extra } });

        // "…for every payment" is only allowed for actions that opted in (retry). A planner can't smuggle in a bulk refund.
        if (sel.all && !action.payment.bulk) {
            const a = withName();
            out.push(blocked({ ...base, args: a, title: action.title(a) }, "I can't do that for every payment at once. Name the payment you mean."));
            groups.set(pi, { kind: "none", reason: "I can't do that for every payment at once. Name the payment you mean." });
            continue;
        }

        let info;
        if (sel.sameAs !== undefined && groups.has(sel.sameAs)) {
            info = groups.get(sel.sameAs);
        } else {
            const r = await resolveSelector(ctx, sel, action, context);
            if (r.kind === "bulk") {
                if (r.capped) note = `Only the first ${engineConfig.maxBulk} matching payments are included.`;
                for (const p of r.payments) {
                    const bound = bindPayment(action, args, p);
                    out.push({ ...base, input: { ...base.input, payment: { reference: p.reference } }, args: bound, title: action.title(bound) });
                }
                continue;
            }
            info = r.kind === "one" ? { kind: "one", payment: r.payment } : r;
            if (r.kind === "many") info.key = JSON.stringify([sel.customer ?? "", sel.amountPaise ?? "", sel.status ?? "", sel.reference ?? "", pi]);
        }
        groups.set(pi, info); // later steps may say "the same payment as step N", even through a chain

        if (info.kind === "one") {
            const bound = bindPayment(action, args, info.payment);
            out.push({ ...base, args: bound, title: action.title(bound) });
        } else if (info.kind === "many") {
            const a = withName();
            out.push({
                ...base,
                args: a,
                title: action.title(a),
                selectorKey: info.key,
                status: "needs_clarification",
                decision: { state: "needs_clarification", reason: null, approvalReason: null },
                clarification: info.clarification,
            });
        } else {
            const a = withName();
            out.push(blocked({ ...base, args: a, title: action.title(a) }, info.reason));
        }
    }
    return { steps: out, note };
}

const KEYS = ["status", "q", "from", "to"];
const pathFor = (page) => (page === "overview" ? "/app" : `/app/${page}`);
const trim = (p = "") => (p.length > 1 ? p.replace(/\/+$/, "") : p);

/**
 * After resolution: tidy the order and apply the shortest path.
 *  - `payments.notify` goes last (an email can't be unsent, so nothing may fail after it)
 *  - a bare `nav.go payments` right before `payments.filter` is redundant (filter navigates too)
 *  - steps whose result is ALREADY true on the user's screen are skipped, with the reason shown
 */
export function finishPlan(steps, context = {}) {
    let list = steps.filter((s, i) => !(s.action === "nav.go" && s.args.page === "payments" && steps[i + 1]?.action === "payments.filter"));
    list = [...list.filter((s) => s.action !== "payments.notify"), ...list.filter((s) => s.action === "payments.notify")];

    const path = trim(context.path);
    const filters = context.filters ?? {};
    list = list.map((s) => {
        let reason = null;
        if (s.status === "pending" || s.status === "blocked") {
            if (s.action === "nav.go" && path && path === pathFor(s.args.page)) reason = `You're already on ${s.args.page === "overview" ? "the overview" : s.args.page}.`;
            if (s.action === "payments.filter" && path === "/app/payments") {
                const planned = Object.keys(s.args).filter((k) => s.args[k] !== undefined);
                const onlyKnown = planned.every((k) => KEYS.includes(k));
                const same = KEYS.every((k) => (s.args[k] ?? "") === (filters[k] ?? ""));
                if (onlyKnown && same) reason = "The list already has that filter.";
            }
            if (s.action === "payments.open" && context.openPaymentId && s.args.paymentId === context.openPaymentId) reason = "That payment is already open.";
        }
        return reason && s.status === "pending" ? { ...s, status: "skipped", skipReason: reason } : s;
    });

    return list.map((s, index) => ({ ...s, index }));
}
