import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { safeFileName } from "../utils/csv.js";
import * as payments from "../services/payment.service.js";
import * as customers from "../services/customer.service.js";
import * as reports from "../services/report.service.js";
import * as approvals from "../services/approval.service.js";
import { getOverview } from "../services/overview.service.js";

const ok = (res, data, message, status = 200) => res.status(status).json(new ApiResponse(status, data, message));

export const overview = asyncHandler(async (req, res) => ok(res, await getOverview(req.workspace)));

export const listPayments = asyncHandler(async (req, res) => ok(res, await payments.listPayments(req.workspace, req.valid.query)));
export const getPayment = asyncHandler(async (req, res) => ok(res, await payments.getPaymentDetail(req.workspace._id, req.valid.params.id)));
export const addNote = asyncHandler(async (req, res) =>
    ok(res, { note: await payments.addNote(req.workspace._id, req.valid.params.id, req.user, req.valid.body.text) }, "Note added", 201)
);

export const listCustomers = asyncHandler(async (req, res) => ok(res, await customers.listCustomers(req.workspace._id, req.valid.query)));
export const getCustomer = asyncHandler(async (req, res) => ok(res, await customers.getCustomer(req.workspace._id, req.valid.params.id)));

export const listReports = asyncHandler(async (req, res) => ok(res, await reports.listReports(req.workspace._id, req.valid.query)));
export const createReport = asyncHandler(async (req, res) => {
    const { type, from, to } = req.valid.body;
    reports.assertReportRange(req.workspace, from, to);
    const report = await reports.generateReport({ workspace: req.workspace, type, from, to, user: req.user });
    ok(res, { report: reports.reportToDto(report) }, "Report ready", 201);
});
export const downloadReport = asyncHandler(async (req, res) => {
    const report = await reports.getReportCsv(req.workspace._id, req.valid.params.id);
    res.set("Cache-Control", "no-store");
    res.attachment(`${safeFileName(report.title)}.csv`).type("text/csv; charset=utf-8").send(`﻿${report.csv}`); // BOM: Excel reads UTF-8
});

export const listApprovals = asyncHandler(async (req, res) => ok(res, await approvals.listApprovals(req, req.valid.query)));
export const decideApproval = asyncHandler(async (req, res) =>
    ok(res, { approval: await approvals.decideApproval(req, req.valid.params.id, req.valid.body) }, `Request ${req.valid.body.decision}`)
);
