import { Router } from "express";
import healthRoutes from "./health.routes.js";
import authRoutes from "./auth.routes.js";
import dataRoutes from "./data.routes.js";
import { verifyAuth } from "../middlewares/auth.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);

// Everything below needs a signed-in user. Auth is attached per prefix (not blanket) so an
// unknown URL still gets a clean 404 instead of a 401.
const PROTECTED = ["/overview", "/payments", "/customers", "/reports", "/approvals", "/workspaces"];
router.use(PROTECTED, verifyAuth);
router.use("/", dataRoutes);
// M2: router.use("/intents", intentRoutes);  M3: router.use("/audit", auditRoutes);

export default router;
