import { z } from "zod";
import { objectIdSchema, optionalQuery, ymdSchema } from "./common.js";

// Strips control characters, then checks the length: "empty" and "too long" both come back as 422
const intentText = z
    .string({ error: "Tell me what you'd like done" })
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(z.string().min(1, "Tell me what you'd like done").max(500, "Keep it under 500 characters"));

export const planBody = z.object({
    text: intentText,
    // Where the user is right now. Only used to skip steps that are already true on their screen.
    context: z
        .object({
            path: z.string().max(200).optional(),
            filters: z
                .object({
                    status: z.string().max(30).optional(),
                    q: z.string().max(80).optional(),
                    from: ymdSchema.optional(),
                    to: ymdSchema.optional(),
                })
                .optional(),
            openPaymentId: objectIdSchema.optional(),
        })
        .optional(),
});

export const runIdParams = z.object({ id: objectIdSchema });
export const stepParams = z.object({ id: objectIdSchema, n: z.coerce.number().int().min(0).max(30) });

export const clarifyBody = z.object({
    stepIndex: z.number({ error: "stepIndex is required" }).int().min(0).max(30),
    choiceId: z.string({ error: "choiceId is required" }).min(1).max(64),
});

export const runBody = z.object({ mode: z.enum(["all", "allowed"], { error: "mode must be all or allowed" }).default("all") });

export const reportBody = z.object({
    ok: z.boolean({ error: "ok must be true or false" }),
    observed: z.record(z.string(), z.unknown()).optional(),
    error: z.string().max(200).optional(),
});

export const runsQuery = z.object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const auditQuery = z.object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    runId: optionalQuery(objectIdSchema),
    type: optionalQuery(z.string().regex(/^[a-z]+\.[a-z_]+$/, "Not a known event type").max(40)),
});
