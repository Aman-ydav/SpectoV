import { Router } from "express";
import { validate } from "../middlewares/validate.js";
import { requirePermission as can } from "../middlewares/auth.js";
import * as v from "../validators/data.validators.js";
import * as c from "../controllers/data.controller.js";
import * as w from "../controllers/workspace.controller.js";

// verifyAuth is mounted per prefix in routes/index.js; each route here names the permission it needs.
const router = Router();

router.get("/overview", can("overview:read"), c.overview);

router.get("/payments", can("payments:read"), validate({ query: v.paymentsQuery }), c.listPayments);
router.get("/payments/:id", can("payments:read"), validate({ params: v.idParams }), c.getPayment);
router.post("/payments/:id/notes", can("payments:note"), validate({ params: v.idParams, body: v.noteBody }), c.addNote);

router.get("/customers", can("customers:read"), validate({ query: v.customersQuery }), c.listCustomers);
router.get("/customers/:id", can("customers:read"), validate({ params: v.idParams }), c.getCustomer);

router.get("/reports", can("reports:read"), validate({ query: v.reportsQuery }), c.listReports);
router.post("/reports", can("reports:create"), validate({ body: v.createReportBody }), c.createReport);
router.get("/reports/:id/download", can("reports:read"), validate({ params: v.idParams }), c.downloadReport);

router.get("/approvals", can("approvals:read"), validate({ query: v.approvalsQuery }), c.listApprovals);
router.post("/approvals/:id/decide", can("approvals:decide"), validate({ params: v.idParams, body: v.decideBody }), c.decideApproval);

router.get("/workspaces/current/members", can("team:manage"), w.members);
router.patch("/workspaces/current/members/:userId", can("team:manage"), validate({ params: v.memberParams, body: v.roleBody }), w.updateMember);
router.post("/workspaces/current/view-as", validate({ body: v.viewAsBody }), w.viewAs);
router.patch("/workspaces/current/chaos", can("workspace:chaos"), validate({ body: v.chaosBody }), w.chaos);

export default router;
