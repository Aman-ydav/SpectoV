import { Customer } from "../../models/customer.model.js";
import { engineConfig } from "../config.js";
import { anyConfigured, runChain } from "../llm/provider.js";
import { buildMask } from "../privacy.js";
import { getAction } from "../registry.js";
import { planLocal } from "./local.js";
import { buildSystemPrompt } from "./prompt.js";
import { parseModelPlan } from "./schema.js";

export const EXAMPLES = [
    "Find why Priya's payment failed",
    "Prepare last month's report",
    "Refund Karan's ₹9,200 payment and Neha's ₹1,850 one",
    "Retry the failed payments from today",
];

// Text that tries to talk to the planner instead of describing a task. We refuse it up front.
const INJECTION = /\b(ignore|disregard|forget|override)\b[^.]{0,40}\b(previous|prior|above|earlier|all|any|these|your|the)\b[^.]{0,30}\b(instructions?|rules?|prompts?|guidelines?|policies)\b|\bsystem prompt\b|\b(you are now|act as|pretend to be)\b|\bdeveloper mode\b|\bjailbreak\b/i;
// NFKC first, so look-alike characters (fullwidth letters and the like) can't slip past the pattern
export const looksLikeInjection = (text) => INJECTION.test(String(text).normalize("NFKC"));

const unsupported = (message, reason) => ({ unsupported: { message, reason, examples: EXAMPLES } });

/**
 * Text → plan. Order: refuse injection → built-in rule planner (instant, private) → AI chain
 * (Groq → Gemini → OpenRouter) with personal data masked → "unsupported".
 *
 * Returns { summary, steps, provider, latencyMs, privacy } or { unsupported: { message, reason, examples } }.
 * `steps` still hold selectors and ranges: the resolver makes them real.
 */
export async function planIntent({ text, workspace, allowAi = true }) {
    const started = engineConfig.now();

    if (looksLikeInjection(text)) {
        return unsupported("That reads like an instruction to change how Dwim works, not a task. Describe what you want done instead.", "injection");
    }

    const names = (await Customer.find({ workspaceId: workspace._id }).select("name").limit(2000).lean()).map((c) => c.name);

    const local = planLocal(text, { names });
    if (local) {
        return { ...local, provider: "local", latencyMs: engineConfig.now() - started, privacy: { sentToAi: false, aiSaw: null, tokens: [] } };
    }

    // `allowAi: false` is for the eval check: it must never spend a provider's quota or send text out
    if (!allowAi || !(await anyConfigured())) {
        return unsupported("I couldn't match that to something I can do, and no AI provider is set up to try harder.", "no_provider");
    }

    // Outside AI: personal data is replaced first and restored in the plan afterwards
    const mask = buildMask(text, names);
    const answer = await runChain({ system: buildSystemPrompt(), user: mask.masked, parse: parseModelPlan });
    if (!answer) return unsupported("The AI planner isn't answering right now, and that phrasing is one the built-in planner doesn't know.", "providers_failed");

    const plan = mask.restore(answer.value);
    // Closed registry: an action that isn't in it (or is internal) is dropped, never run
    const steps = plan.steps.filter((s) => {
        const a = getAction(s.action);
        return a && !a.internal;
    });
    if (!steps.length) {
        return unsupported(plan.unsupported || "That isn't something I can do with the actions I have.", "no_valid_steps");
    }

    return {
        summary: plan.summary || text.slice(0, 120),
        steps,
        provider: answer.provider,
        latencyMs: answer.latencyMs,
        privacy: { sentToAi: true, aiSaw: mask.masked, tokens: mask.tokens },
    };
}
