import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/apiResponse.js";
import * as intents from "../services/intent.service.js";

const ok = (res, data, message, status = 200) => res.status(status).json(new ApiResponse(status, data, message));

export const plan = asyncHandler(async (req, res) => {
    const result = await intents.planRun(req, req.valid.body);
    return result.run ? ok(res, result, "Plan ready", 201) : ok(res, result, "Not something I can do yet");
});

export const clarify = asyncHandler(async (req, res) => ok(res, { run: await intents.clarifyRun(req, req.valid.params.id, req.valid.body) }));
export const run = asyncHandler(async (req, res) => ok(res, { run: await intents.startRun(req, req.valid.params.id, req.valid.body) }));
export const advance = asyncHandler(async (req, res) => ok(res, { run: await intents.advance(req, req.valid.params.id) }));
export const report = asyncHandler(async (req, res) => ok(res, { run: await intents.reportStep(req, req.valid.params.id, req.valid.params.n, req.valid.body) }));
export const cancel = asyncHandler(async (req, res) => ok(res, { run: await intents.cancel(req, req.valid.params.id) }));

export const get = asyncHandler(async (req, res) => ok(res, await intents.getRun(req, req.valid.params.id)));
export const list = asyncHandler(async (req, res) => ok(res, await intents.listRuns(req, req.valid.query)));
export const active = asyncHandler(async (req, res) => ok(res, await intents.activeRun(req)));
export const providers = asyncHandler(async (_req, res) => ok(res, await intents.providers()));
export const stats = asyncHandler(async (req, res) => ok(res, await intents.intentStats(req)));
