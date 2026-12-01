import { Payment } from "../models/payment.model.js";
import { Report } from "../models/report.model.js";
import { FAILURE_CODES } from "../constants.js";
import { toCsv } from "../utils/csv.js";
import { addDaysYmd, formatInTz, startOfDayInTz, ymdInTz } from "../utils/dates.js";
import { ApiError } from "../utils/apiError.js";

const rupees = (paise) => (paise / 100).toFixed(2);
const prettyDate = (ymd) =>
    new Date(`${ymd}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/**
 * Builds a report for a date range (inclusive, resolved in the WORKSPACE timezone) and stores
 * it. Used by POST /reports now and by the intent engine's `createReport` action later.
 */
export async function generateReport({ workspace, type, from, to, user }) {
    const tz = workspace.timezone;
    const start = startOfDayInTz(from, tz);
    const end = startOfDayInTz(addDaysYmd(to, 1), tz); // exclusive upper bound

    let rows;
    let title;

    if (type === "failed_payments") {
        const payments = await Payment.find({ workspaceId: workspace._id, status: "failed", createdAt: { $gte: start, $lt: end } })
            .sort({ createdAt: 1 })
            .populate("customerId", "name")
            .lean();
        title = `Failed payments · ${prettyDate(from)} – ${prettyDate(to)}`;
        rows = [
            ["Reference", "Date and time", "Customer", "Amount (INR)", "Method", "Failure reason"],
            ...payments.map((p) => [
                p.reference,
                formatInTz(p.createdAt, tz),
                p.customerId?.name ?? "Unknown",
                rupees(p.amountPaise),
                p.method,
                FAILURE_CODES[p.failureCode]?.label ?? "Unknown",
            ]),
        ];
    } else {
        const perDay = await Payment.aggregate([
            { $match: { workspaceId: workspace._id, createdAt: { $gte: start, $lt: end } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: tz } },
                    payments: { $sum: 1 },
                    succeeded: { $sum: { $cond: [{ $in: ["$status", ["succeeded", "refunded", "partially_refunded"]] }, 1, 0] } },
                    failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
                    volumePaise: { $sum: { $cond: [{ $in: ["$status", ["succeeded", "partially_refunded"]] }, "$amountPaise", 0] } },
                },
            },
            { $sort: { _id: 1 } },
        ]);
        title = `Payments summary · ${prettyDate(from)} – ${prettyDate(to)}`;
        rows = [
            ["Date", "Payments", "Succeeded", "Failed", "Volume (INR)"],
            ...perDay.map((d) => [d._id, d.payments, d.succeeded, d.failed, rupees(d.volumePaise)]),
        ];
    }

    const report = await Report.create({
        workspaceId: workspace._id,
        title,
        type,
        from,
        to,
        rowCount: rows.length - 1,
        csv: toCsv(rows),
        createdBy: user?._id ?? null,
        createdByName: user?.name ?? "System",
    });
    return report;
}

export const reportToDto = (r) => ({
    id: r._id.toString(),
    title: r.title,
    type: r.type,
    range: { from: r.from, to: r.to },
    rowCount: r.rowCount,
    createdAt: r.createdAt,
    createdByName: r.createdByName,
});

export async function listReports(workspaceId, { page, limit }) {
    const filter = { workspaceId };
    const [items, total] = await Promise.all([
        Report.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        Report.countDocuments(filter),
    ]);
    return { items: items.map(reportToDto), page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getReportCsv(workspaceId, id) {
    const report = await Report.findOne({ _id: id, workspaceId }).select("+csv").lean();
    if (!report) throw new ApiError(404, "Report not found");
    return report;
}

// Validates a requested range: from ≤ to, not in the future, at most 366 days
export function assertReportRange(workspace, from, to, now = new Date()) {
    const today = ymdInTz(now, workspace.timezone);
    if (from > to) throw new ApiError(422, "Start date must be on or before the end date", [{ field: "from", message: "Must be on or before the end date" }]);
    if (to > today) throw new ApiError(422, "The end date can't be in the future", [{ field: "to", message: "Can't be in the future" }]);
    const spanDays = Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86_400_000) + 1;
    if (spanDays > 366) throw new ApiError(422, "Reports can cover at most 366 days", [{ field: "from", message: "Range is too long" }]);
}
