import { Customer } from "../models/customer.model.js";
import { Payment } from "../models/payment.model.js";
import { ApiError } from "../utils/apiError.js";
import { maskEmail, escapeRegex } from "../utils/mask.js";
import { paymentToDto } from "./payment.service.js";

const PAID = ["succeeded", "refunded", "partially_refunded"];

// Per-customer totals for a set of customer ids
async function statsFor(workspaceId, ids) {
    const rows = await Payment.aggregate([
        { $match: { workspaceId, customerId: { $in: ids } } },
        {
            $group: {
                _id: "$customerId",
                paymentCount: { $sum: 1 },
                failedCount: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
                totalPaidPaise: { $sum: { $cond: [{ $in: ["$status", PAID] }, { $subtract: ["$amountPaise", "$refundedPaise"] }, 0] } },
                lastPaymentAt: { $max: "$createdAt" },
            },
        },
    ]);
    return new Map(rows.map((r) => [r._id.toString(), r]));
}

const toDto = (c, s) => ({
    id: c._id.toString(),
    name: c.name,
    emailMasked: maskEmail(c.email),
    paymentCount: s?.paymentCount ?? 0,
    failedCount: s?.failedCount ?? 0,
    totalPaidPaise: s?.totalPaidPaise ?? 0,
    lastPaymentAt: s?.lastPaymentAt ?? null,
});

export async function listCustomers(workspaceId, { q, page, limit }) {
    const filter = { workspaceId };
    if (q) filter.name = new RegExp(escapeRegex(q.trim()), "i");

    const [customers, total] = await Promise.all([
        Customer.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(),
        Customer.countDocuments(filter),
    ]);
    const stats = await statsFor(workspaceId, customers.map((c) => c._id));
    return { items: customers.map((c) => toDto(c, stats.get(c._id.toString()))), page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getCustomer(workspaceId, id) {
    const customer = await Customer.findOne({ _id: id, workspaceId }).lean();
    if (!customer) throw new ApiError(404, "Customer not found");

    const [stats, recent] = await Promise.all([
        statsFor(workspaceId, [customer._id]),
        Payment.find({ workspaceId, customerId: customer._id }).select("-logs -notes").sort({ createdAt: -1 }).limit(10).populate("customerId", "name").lean(),
    ]);
    return { customer: toDto(customer, stats.get(customer._id.toString())), payments: recent.map(paymentToDto) };
}
