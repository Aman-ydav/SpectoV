import { z } from "zod";
import { emailSchema, nameSchema, passwordSchema } from "./common.js";

export const signupSchema = z.object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    acceptTerms: z.literal(true, { error: "You must accept the Terms and Privacy Policy" }),
});

// Login is deliberately lenient about format: strict rules here would reveal which emails exist
export const loginSchema = z.object({
    email: z.string({ error: "Email is required" }).trim().toLowerCase().min(1, "Email is required").max(254),
    password: z.string({ error: "Password is required" }).min(1, "Password is required").max(128),
});

export const googleSchema = z.object({
    credential: z.string({ error: "Missing Google credential" }).min(20).max(4096),
});

export const deleteAccountSchema = z.object({
    confirm: z.literal("DELETE MY ACCOUNT", { error: "Type DELETE MY ACCOUNT to confirm" }),
});
