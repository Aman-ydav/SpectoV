import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/apiResponse.js";
import * as ws from "../services/workspace.service.js";

export const members = asyncHandler(async (req, res) => {
    const items = await ws.listMembers(req.workspace._id, req.user._id);
    res.status(200).json(new ApiResponse(200, { items }));
});

export const updateMember = asyncHandler(async (req, res) => {
    const data = await ws.changeMemberRole(req.workspace._id, req.valid.params.userId, req.valid.body.role);
    res.status(200).json(new ApiResponse(200, data, "Role updated"));
});

export const viewAs = asyncHandler(async (req, res) => {
    await ws.setViewAs(req, req.valid.body.role);
    res.status(200).json(new ApiResponse(200, ws.buildMe(req), "View updated"));
});

export const chaos = asyncHandler(async (req, res) => {
    const chaos = await ws.setChaos(req.workspace, req.valid.body.enabled);
    res.status(200).json(new ApiResponse(200, { chaos }, chaos.enabled ? "Chaos mode on" : "Chaos mode off"));
});
