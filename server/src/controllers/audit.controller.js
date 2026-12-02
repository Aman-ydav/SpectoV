import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/apiResponse.js";
import * as audit from "../services/audit.service.js";

const ok = (res, data, message, status = 200) => res.status(status).json(new ApiResponse(status, data, message));

// Audit data is sensitive and must never be served from a cache
export const list = asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    ok(res, await audit.listAudit(req.workspace, req.valid.query));
});

export const summary = asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    ok(res, await audit.auditSummary(req.workspace));
});

export const verify = asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    ok(res, await audit.verifyAudit(req.workspace));
});

export const exportCsv = asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.attachment("audit-trail.csv").type("text/csv; charset=utf-8").send(`﻿${await audit.auditCsv(req.workspace)}`);
});
