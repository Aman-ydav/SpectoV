import { Payment } from "../models/payment.model.js";
import { Approval } from "../models/approval.model.js";
import { FAILURE_CODES } from "../constants.js";
import { addDaysYmd, startOfDayInTz, ymdInTz } from "../utils/dates.js";
import { paymentToDto } from "./payment.service.js";

const PAID = ["succeeded", "refunded", "partially_refunded"];

export async function getOverview(workspace) {
    const tz = workspace.timezone;
    const workspaceId = workspace._id;
    const now = new Date();
    const today = ymdInTz(now, tz);
    const firstDay = addDaysYmd(today, -29); // 30 days including today
    const since = startOfDayInTz(firstDay, tz);
    const todayStart = startOfDayInTz(today, tz);

    const [daily, reasons, failedToday, pendingApprovals, totalPayments, recent] = await Promise.all([
        Payment.aggregate([
            { $match: { workspaceId, createdAt: { $gte: since } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: tz } },
                    succeeded: { $sum: { $cond: [{ $in: ["$status", PAID] }, 1, 0] } },
                    failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
                    volumePaise: { $sum: { $cond: [{ $in: ["$status", PAID] }, { $subtract: ["$amountPaise", "$refundedPaise"] }, 0] } },
                },
            },
        ]),
        Payment.aggregate([
            { $match: { workspaceId, status: "failed", createdAt: { $gte: since } } },
            { $group: { _id: "$failureCode", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
        ]),
        Payment.countDocuments({ workspaceId, status: "failed", createdAt: { $gte: todayStart } }),
        Approval.countDocuments({ workspaceId, status: "pending" }),
        Payment.countDocuments({ workspaceId }),
        Payment.find({ workspaceId, status: "failed" }).select("-logs -notes").sort({ createdAt: -1 }).limit(5).populate("customerId", "name").lean(),
    ]);

    // One row per day, zero-filled, so the chart never has gaps
    const byDay = new Map(daily.map((d) => [d._id, d]));
    const trend = [];
    for (let i = 0; i < 30; i++) {
        const date = addDaysYmd(firstDay, i);
        const d = byDay.get(date);
        trend.push({ date, succeeded: d?.succeeded ?? 0, failed: d?.failed ?? 0, volumePaise: d?.volumePaise ?? 0 });
    }

    const succeeded = trend.reduce((s, d) => s + d.succeeded, 0);
    const failed = trend.reduce((s, d) => s + d.failed, 0);

    return {
        kpis: {
            volumePaise: trend.reduce((s, d) => s + d.volumePaise, 0),
            successRate: succeeded + failed === 0 ? 1 : succeeded / (succeeded + failed),
            failedToday,
            pendingApprovals,
            totalPayments,
        },
        trend,
        failureReasons: reasons.map((r) => ({ code: r._id, label: FAILURE_CODES[r._id]?.label ?? "Other", count: r.count })),
        recentFailures: recent.map(paymentToDto),
    };
}
