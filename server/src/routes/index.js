import { Router } from "express";
import healthRoutes from "./health.routes.js";
import authRoutes from "./auth.routes.js";
import dataRoutes from "./data.routes.js";
import intentRoutes from "./intent.routes.js";
import auditRoutes from "./audit.routes.js";
import evalRoutes from "./eval.routes.js";
import uploadRoutes from "./upload.routes.js";
import { verifyAuth } from "../middlewares/auth.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);

// Everything below needs a signed-in user. Auth is attached per prefix (not blanket) so an
// unknown URL still gets a clean 404 instead of a 401.
const PROTECTED = ["/overview", "/payments", "/customers", "/reports", "/approvals", "/workspaces", "/intents", "/audit", "/eval", "/uploads"];
router.use(PROTECTED, verifyAuth);
router.use("/intents", intentRoutes);
router.use("/audit", auditRoutes);
router.use("/eval", evalRoutes);
router.use("/uploads", uploadRoutes);
router.use("/", dataRoutes);

export default router;
