import { env } from "../../config/env.js";
import { createOpenAiCompatible } from "./provider.js";

// OpenRouter: the last AI provider before the built-in parser. Model id comes from OPENROUTER_MODEL.
export const createOpenRouter = () =>
    createOpenAiCompatible({
        name: "openrouter",
        baseUrl: "https://openrouter.ai/api/v1",
        apiKey: env.OPENROUTER_API_KEY,
        model: env.OPENROUTER_MODEL,
        extraHeaders: { "X-Title": "Dwim" },
    });
