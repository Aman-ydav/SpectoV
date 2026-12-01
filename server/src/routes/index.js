import { Router } from "express";
import healthRoutes from "./health.routes.js";

const router = Router();

router.use("/health", healthRoutes);
// Feature routers are mounted here as they are built:
// router.use("/auth", authRoutes);
// router.use("/intents", intentRoutes);
// router.use("/payments", paymentRoutes);

export default router;
