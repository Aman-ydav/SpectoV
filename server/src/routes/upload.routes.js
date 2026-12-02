import { Router } from "express";
import { uploadLimiter } from "../middlewares/rateLimiter.js";
import * as upload from "../controllers/upload.controller.js";

const router = Router();

// POST /uploads/avatar-signature: a one-time signed ticket to upload the caller's own avatar to Cloudinary
router.post("/avatar-signature", uploadLimiter, upload.avatarSignature);

export default router;
