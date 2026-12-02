import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/apiResponse.js";
import { createAvatarSignature, updateAvatar } from "../services/cloudinary.service.js";

export const avatarSignature = asyncHandler(async (req, res) => {
    res.set("Cache-Control", "no-store");
    res.status(200).json(new ApiResponse(200, createAvatarSignature(req.user._id)));
});

export const setAvatar = asyncHandler(async (req, res) => {
    const user = await updateAvatar(req.user, req.valid.body);
    res.status(200).json(new ApiResponse(200, { user }, req.valid.body.remove ? "Photo removed" : "Photo updated"));
});
