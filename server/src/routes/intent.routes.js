import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { intentLimiter, intentRunLimiter } from "../middlewares/rateLimiter.js";
import * as v from "../validators/intent.validators.js";
import * as c from "../controllers/intent.controller.js";

// verifyAuth is mounted per prefix in routes/index.js. Intents are open to every signed-in role: what a
// role may actually DO is decided per step by the validator, not by the route.
const router = Router();

router.get("/active", c.active); // before "/:id" so "active" isn't read as an id
router.get("/providers", c.providers);
router.get("/stats", c.stats);
router.get("/", validate({ query: v.runsQuery }), c.list);
router.post("/plan", intentLimiter, validate({ body: v.planBody }), c.plan);

router.get("/:id", validate({ params: v.runIdParams }), c.get);
router.post("/:id/clarify", intentRunLimiter, validate({ params: v.runIdParams, body: v.clarifyBody }), c.clarify);
router.post("/:id/run", intentRunLimiter, validate({ params: v.runIdParams, body: v.runBody }), c.run);
router.post("/:id/advance", intentRunLimiter, validate({ params: v.runIdParams }), c.advance);
router.post("/:id/steps/:n/report", intentRunLimiter, validate({ params: v.stepParams, body: v.reportBody }), c.report);
router.post("/:id/cancel", intentRunLimiter, validate({ params: v.runIdParams }), c.cancel);

export default router;
