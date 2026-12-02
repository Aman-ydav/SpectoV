import { z } from "zod";
import { Report } from "../../models/report.model.js";
import { REPORT_TYPES } from "../../constants.js";
import { assertReportRange, generateReport } from "../../services/report.service.js";
import { ymdSchema } from "../../validators/common.js";
import { fmtRange, rangeSchema } from "./shared.js";

const type = z.enum(REPORT_TYPES);
const argsSchema = z.object({ type, from: ymdSchema, to: ymdSchema });
const inputSchema = z.object({ type, from: ymdSchema.optional(), to: ymdSchema.optional(), range: rangeSchema.optional() });
const LABEL = { payments_summary: "payments summary", failed_payments: "failed payments report" };

export default {
    name: "reports.create",
    description: "Build a CSV report for a date range: a payments_summary (per-day totals) or the list of failed_payments.",
    kind: "server",
    risk: "write",
    gateway: false,
    manualClicks: 6,
    permission: "reports:create",
    deny: "create reports",
    usesRange: true,
    inputSchema,
    argsSchema,
    title: (a) => `Build the ${LABEL[a.type] ?? "report"} for ${a.from && a.to ? fmtRange(a.from, a.to) : "the chosen dates"}`,
    audit: (a) => `Create ${a.type} report ${a.from ?? ""} to ${a.to ?? ""}`.trim(),

    async precheck(ctx, args) {
        try {
            assertReportRange(ctx.workspace, args.from, args.to, ctx.now);
            return { ok: true };
        } catch (err) {
            return { ok: false, reason: err.message };
        }
    },

    async execute(ctx, args) {
        const report = await generateReport({ workspace: ctx.workspace, type: args.type, from: args.from, to: args.to, user: ctx.user });
        return { report: { id: report._id.toString(), title: report.title, rowCount: report.rowCount }, _undo: { reportId: report._id.toString() } };
    },

    async verify(ctx, _args, result) {
        const r = await Report.findOne({ _id: result.report.id, workspaceId: ctx.workspace._id }).select("rowCount").lean();
        const ok = !!r && r.rowCount === result.report.rowCount;
        return { ok, expected: `Report saved (${result.report.rowCount} rows)`, found: r ? `Report saved (${r.rowCount} rows)` : "Report not found" };
    },

    async compensate(ctx, _args, result) {
        await Report.deleteOne({ _id: result._undo.reportId, workspaceId: ctx.workspace._id });
    },
};
