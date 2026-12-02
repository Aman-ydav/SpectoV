import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { requirePermission as can } from "../middlewares/auth.js";
import * as v from "../validators/intent.validators.js";
import * as c from "../controllers/audit.controller.js";

const router = Router();

router.get("/", can("audit:read"), validate({ query: v.auditQuery }), c.list);
router.get("/summary", can("audit:read"), c.summary);
router.get("/verify", can("audit:read"), c.verify);
router.get("/export.csv", can("audit:read"), c.exportCsv);

export default router;
