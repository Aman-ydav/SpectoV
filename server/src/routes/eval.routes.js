import { Router } from "express";
import { requirePermission as can } from "../middlewares/auth.js";
import { evalLimiter } from "../middlewares/rateLimiter.js";
import * as c from "../controllers/eval.controller.js";

const router = Router();

// Anyone signed in may read the scorecard; running it (about 50 intents through the engine) is admin-only and throttled
router.get("/latest", c.latest);
router.post("/run", can("audit:read"), evalLimiter, c.run);

export default router;
