import { z } from "zod";

/**
 * The shape an LLM must answer with. Anything else is rejected (one repair attempt, then the next
 * provider). The server later drops steps whose action isn't in the registry.
 *   { "summary": "...", "steps": [ { "action": "payments.refund", "args": { ... } } ] }
 *   { "unsupported": "why this can't be done" }
 */
export const planSchema = z
    .object({
        summary: z.string().trim().max(200).optional(),
        unsupported: z.string().trim().max(300).optional(),
        steps: z
            .array(z.object({ action: z.string().trim().min(1).max(60), args: z.record(z.string(), z.unknown()).default({}) }))
            .max(12)
            .default([]),
    })
    .refine((p) => p.steps.length > 0 || !!p.unsupported, { message: "Give either steps or unsupported" });

// Parses raw model text (it may arrive wrapped in a ```json fence) into a validated plan
export function parseModelPlan(text) {
    const cleaned = String(text ?? "")
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");
    let json;
    try {
        json = JSON.parse(cleaned);
    } catch {
        return { ok: false, error: "The reply was not valid JSON." };
    }
    const parsed = planSchema.safeParse(json);
    if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join(".") || "plan"}: ${i.message}`).join("; ").slice(0, 300) };
    return { ok: true, value: parsed.data };
}
