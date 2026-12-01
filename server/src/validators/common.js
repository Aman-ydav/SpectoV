import { z } from "zod";
import mongoose from "mongoose";

/**
 * Shared Zod building blocks. The same rules are mirrored on the client
 * (client/src/lib/validators.js) for instant feedback, but the server is the authority.
 */

// Strict-ish email: trimmed, lower-cased, has "@", a real domain with a dot and 2+ letter TLD.
const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/;

export const emailSchema = z
    .string({ error: "Email is required" })
    .trim()
    .toLowerCase()
    .min(5, "Email is too short")
    .max(254, "Email is too long")
    .regex(EMAIL_RE, "Enter a valid email address, like name@company.com");

// 10+ chars, at least one letter and one number. Length beats complexity rules.
export const passwordSchema = z
    .string({ error: "Password is required" })
    .min(10, "Use at least 10 characters")
    .max(128, "Password is too long")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/\d/, "Include at least one number");

export const nameSchema = z
    .string({ error: "Name is required" })
    .trim()
    .min(2, "Name is too short")
    .max(60, "Name is too long")
    .regex(/^[\p{L}\p{M}' .-]+$/u, "Name has invalid characters");

export const objectIdSchema = z
    .string({ error: "Id is required" })
    .refine((v) => mongoose.isValidObjectId(v), "Invalid id");

export const paginationSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});
