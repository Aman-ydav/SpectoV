import "dotenv/config";
import { z } from "zod";

/**
 * One validated source of truth for environment variables.
 * The server refuses to start (with a readable list) if a required one is missing,
 * instead of failing later in a random request.
 */
const emptyToUndefined = (v) => (v === "" ? undefined : v);
const optional = (schema) => z.preprocess(emptyToUndefined, schema.optional());

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().positive().default(8000),

    // Database
    MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),

    // Frontend origin(s) allowed by CORS, comma separated
    CLIENT_URL: z.string().min(1).default("http://localhost:5173"),

    // How many reverse proxies sit in front of the API. 1 = Render only; 2 = Vercel rewrite -> Render
    // (so rate limits see the visitor's real IP, not Vercel's). 0 = none (local dev).
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),

    // Auth
    ACCESS_TOKEN_SECRET: z.string().min(32, "ACCESS_TOKEN_SECRET must be at least 32 characters"),
    ACCESS_TOKEN_EXPIRY: z.string().default("15m"),
    REFRESH_TOKEN_SECRET: z.string().min(32, "REFRESH_TOKEN_SECRET must be at least 32 characters"),
    REFRESH_TOKEN_EXPIRY: z.string().default("7d"),
    GOOGLE_CLIENT_ID: optional(z.string()),
    GOOGLE_CLIENT_SECRET: optional(z.string()),

    // Cloudinary (avatars, exported reports)
    CLOUDINARY_CLOUD_NAME: optional(z.string()),
    CLOUDINARY_API_KEY: optional(z.string()),
    CLOUDINARY_API_SECRET: optional(z.string()),

    // LLM providers: all optional, the planner falls back down the chain
    GROQ_API_KEY: optional(z.string()),
    GROQ_MODEL: optional(z.string()),
    GEMINI_API_KEY: optional(z.string()),
    GEMINI_MODEL: optional(z.string()),
    OPENROUTER_API_KEY: optional(z.string()),
    OPENROUTER_MODEL: optional(z.string()),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    console.error(`\nInvalid environment configuration:\n${lines.join("\n")}\n`);
    console.error("Copy server/.env.example to server/.env and fill it in.\n");
    process.exit(1);
}

export const env = {
    ...parsed.data,
    isProd: parsed.data.NODE_ENV === "production",
    clientOrigins: parsed.data.CLIENT_URL.split(",").map((o) => o.trim()).filter(Boolean),
};
