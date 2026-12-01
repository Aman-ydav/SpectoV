import { z } from "zod";
import { PAYMENT_STATUSES, REPORT_TYPES, ROLES } from "../constants.js";
import { objectIdSchema, optionalQuery, paginationShape, ymdSchema } from "./common.js";

export const idParams = z.object({ id: objectIdSchema });

export const paymentsQuery = z.object({
    ...paginationShape,
    status: optionalQuery(z.enum(PAYMENT_STATUSES, { error: "Unknown status" })),
    q: optionalQuery(z.string().trim().min(1).max(80)),
    from: optionalQuery(ymdSchema),
    to: optionalQuery(ymdSchema),
    minAmountPaise: optionalQuery(z.coerce.number().int().min(0).max(1_000_000_000)),
    maxAmountPaise: optionalQuery(z.coerce.number().int().min(0).max(1_000_000_000)),
    customerId: optionalQuery(objectIdSchema),
    sort: z.enum(["createdAt", "amountPaise"]).default("createdAt"),
    order: z.enum(["asc", "desc"]).default("desc"),
});

export const noteBody = z.object({
    text: z.string({ error: "Note is required" }).trim().min(1, "Note can't be empty").max(500, "Keep notes under 500 characters"),
});

export const customersQuery = z.object({ ...paginationShape, q: optionalQuery(z.string().trim().min(1).max(80)) });

export const reportsQuery = z.object({ ...paginationShape });
export const createReportBody = z.object({
    type: z.enum(REPORT_TYPES, { error: "Unknown report type" }),
    from: ymdSchema,
    to: ymdSchema,
});

export const approvalsQuery = z.object({
    ...paginationShape,
    status: optionalQuery(z.enum(["pending", "approved", "rejected"])),
});
export const decideBody = z.object({
    decision: z.enum(["approved", "rejected"], { error: "Decision must be approved or rejected" }),
    reason: z.string().trim().max(200, "Keep the reason under 200 characters").optional().default(""),
});

export const memberParams = z.object({ userId: objectIdSchema });
export const roleBody = z.object({ role: z.enum(ROLES, { error: "Unknown role" }) });
export const viewAsBody = z.object({ role: z.enum(ROLES).nullable() });
export const chaosBody = z.object({ enabled: z.boolean({ error: "enabled must be true or false" }) });
