import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { verifyAuth } from "../middlewares/auth.js";
import { authLimiter } from "../middlewares/rateLimiter.js";
import { deleteAccountSchema, googleSchema, loginSchema, signupSchema } from "../validators/auth.validators.js";
import { avatarSchema } from "../validators/upload.validators.js";
import * as auth from "../controllers/auth.controller.js";
import * as upload from "../controllers/upload.controller.js";

const router = Router();

// Public (rate-limited hard: credential stuffing target)
router.post("/signup", authLimiter, validate({ body: signupSchema }), auth.signup);
router.post("/login", authLimiter, validate({ body: loginSchema }), auth.login);
router.post("/google", authLimiter, validate({ body: googleSchema }), auth.google);
router.post("/refresh", auth.refresh); // authenticated by the refresh cookie itself
router.post("/logout", auth.logout);

// Signed-in
router.get("/me", verifyAuth, auth.me);
router.get("/me/export", verifyAuth, auth.exportData);
router.post("/logout-all", verifyAuth, auth.logoutAll);
router.patch("/me/avatar", verifyAuth, validate({ body: avatarSchema }), upload.setAvatar);
router.delete("/me", verifyAuth, validate({ body: deleteAccountSchema }), auth.remove);

export default router;
