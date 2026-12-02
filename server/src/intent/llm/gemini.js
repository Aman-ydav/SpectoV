import { env } from "../../config/env.js";
import { createOpenAiCompatible } from "./provider.js";

// Gemini through its OpenAI-compatible endpoint. Model id comes from GEMINI_MODEL.
export const createGemini = () =>
    createOpenAiCompatible({
        name: "gemini",
        baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
        apiKey: env.GEMINI_API_KEY,
        model: env.GEMINI_MODEL,
    });
