import { env } from "../../config/env.js";
import { createOpenAiCompatible } from "./provider.js";

// Model id comes from GROQ_MODEL (never hard-coded: free-tier model lists change often)
export const createGroq = () =>
    createOpenAiCompatible({ name: "groq", baseUrl: "https://api.groq.com/openai/v1", apiKey: env.GROQ_API_KEY, model: env.GROQ_MODEL });
