import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/apiResponse.js";
import * as evalService from "../services/eval.service.js";

const ok = (res, data, message, status = 200) => res.status(status).json(new ApiResponse(status, data, message));

export const run = asyncHandler(async (req, res) => ok(res, await evalService.runCheck(req), "Check finished"));

export const latest = asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    ok(res, await evalService.latestCheck(req));
});
