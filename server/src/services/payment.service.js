import { Payment } from "../models/payment.model.js";
import { Customer } from "../models/customer.model.js";
import { Refund } from "../models/refund.model.js";
import { FAILURE_CODES } from "../constants.js";
import { ApiError } from "../utils/apiError.js";
import { addDaysYmd, startOfDayInTz } from "../utils/dates.js";
import { escapeRegex } from "../utils/mask.js";

export const paymentToDto = (p) => ({
    id: p._id.toString(),
    reference: p.reference,
    customer: { id: (p.customerId?._id ?? p.customerId).toString(), name: p.customerId?.name ?? "Unknown" },
    amountPaise: p.amountPaise,
    currency: p.currency,
    status: p.status,
    failureCode: p.failureCode ?? null,
    failureReason: p.failureCode ? FAILURE_CODES[p.failureCode]?.label ?? null : null,
    method: p.method,
    cardLast4: p.cardLast4 ?? null,
    refundedPaise: p.refundedPaise ?? 0,
    createdAt: p.createdAt,
});

export async function listPayments(workspace, query) {
    const tz = workspace.timezone;
    const filter = { workspaceId: workspace._id };

    if (query.status) filter.status = query.status;
    if (query.customerId) filter.customerId = query.customerId;

    if (query.from || query.to) {
        if (query.from && query.to && query.from > query.to) {
            throw new ApiError(422, "Start date must be on or before the end date", [{ field: "from", message: "Must be on or before the end date" }]);
        }
        filter.createdAt = {};
        if (query.from) filter.createdAt.$gte = startOfDayInTz(query.from, tz);
        if (query.to) filter.createdAt.$lt = startOfDayInTz(addDaysYmd(query.to, 1), tz); // whole end day included
    }

    if (query.minAmountPaise != null || query.maxAmountPaise != null) {
        if (query.minAmountPaise != null && query.maxAmountPaise != null && query.minAmountPaise > query.maxAmountPaise) {
            throw new ApiError(422, "Minimum amount can't exceed the maximum", [{ field: "minAmountPaise", message: "Must not exceed the maximum" }]);
        }
        filter.amountPaise = {};
        if (query.minAmountPaise != null) filter.amountPaise.$gte = query.minAmountPaise;
        if (query.maxAmountPaise != null) filter.amountPaise.$lte = query.maxAmountPaise;
    }

    if (query.q) {
        const term = escapeRegex(query.q.trim());
        const customers = await Customer.find({ workspaceId: workspace._id, name: new RegExp(term, "i") }).select("_id").limit(200).lean();
        filter.$or = [{ reference: new RegExp(`^${term}`, "i") }, ...(customers.length ? [{ customerId: { $in: customers.map((c) => c._id) } }] : [])];
    }

    const sort = { [query.sort]: query.order === "asc" ? 1 : -1, _id: -1 };
    const [rows, total] = await Promise.all([
        Payment.find(filter).select("-logs -notes").sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).populate("customerId", "name").lean(),
        Payment.countDocuments(filter),
    ]);

    return { items: rows.map(paymentToDto), page: query.page, limit: query.limit, total, pages: Math.max(1, Math.ceil(total / query.limit)) };
}

export async function getPaymentDetail(workspaceId, id) {
    const p = await Payment.findOne({ _id: id, workspaceId }).populate("customerId", "name").lean();
    if (!p) throw new ApiError(404, "Payment not found"); // 404 (not 403) for other workspaces' ids: no probing

    const refunds = await Refund.find({ workspaceId, paymentId: p._id }).sort({ createdAt: -1 }).lean();
    const cause = p.failureCode ? FAILURE_CODES[p.failureCode] : null;

    return {
        ...paymentToDto(p),
        logs: [...p.logs].sort((a, b) => a.ts - b.ts).map((l) => ({ ts: l.ts, level: l.level, message: l.message })),
        notes: [...p.notes].sort((a, b) => b.createdAt - a.createdAt).map((n) => ({ id: n._id.toString(), authorName: n.authorName, text: n.text, createdAt: n.createdAt })),
        refunds: refunds.map((r) => ({ id: r._id.toString(), amountPaise: r.amountPaise, status: r.status, createdAt: r.createdAt })),
        rootCause: cause ? { code: p.failureCode, title: cause.title, explanation: cause.explanation, suggestion: cause.suggestion } : null,
    };
}

// Strips control characters; React escapes the rest when rendering
const cleanText = (s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();

export async function addNote(workspaceId, id, user, text) {
    const clean = cleanText(text);
    if (!clean) throw new ApiError(422, "Note can't be empty", [{ field: "text", message: "Note can't be empty" }]);

    const updated = await Payment.findOneAndUpdate(
        { _id: id, workspaceId },
        { $push: { notes: { $each: [{ authorId: user._id, authorName: user.name, text: clean, createdAt: new Date() }], $slice: -100 } } },
        { new: true, projection: { notes: { $slice: -1 } } }
    ).lean();
    if (!updated) throw new ApiError(404, "Payment not found");

    const n = updated.notes.at(-1);
    return { id: n._id.toString(), authorName: n.authorName, text: n.text, createdAt: n.createdAt };
}
