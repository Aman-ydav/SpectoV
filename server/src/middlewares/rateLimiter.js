import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { ApiError } from "../utils/apiError.js";
import { env } from "../config/env.js";

const make = ({ windowMs, limit, message, perUser = false }) =>
    rateLimit({
        windowMs,
        limit,
        // Intent routes sit behind verifyAuth, so the signed-in user is the better key than a shared IP
        ...(perUser ? { keyGenerator: (req) => req.user?._id?.toString() ?? ipKeyGenerator(req.ip) } : {}),
        standardHeaders: "draft-8",
        legacyHeaders: false,
        skip: () => env.NODE_ENV === "test", // automated tests make many calls from one IP
        handler: (_req, _res, next) => next(new ApiError(429, message)),
    });

// General API traffic
export const apiLimiter = make({
    windowMs: 15 * 60 * 1000,
    limit: 600,
    message: "Too many requests, please slow down",
});

// Login / signup / OAuth: slows credential stuffing and brute force
export const authLimiter = make({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: "Too many attempts, try again in a few minutes",
});

// Intent planning can call an AI provider (quota!), so: 20 plans a minute per user
export const intentLimiter = make({
    windowMs: 60 * 1000,
    limit: 20,
    message: "You're sending intents too fast, wait a moment",
    perUser: true,
});

// The calls that drive a run (run, advance, report, clarify, cancel): a long run makes many, so a roomier limit
export const intentRunLimiter = make({
    windowMs: 60 * 1000,
    limit: 120,
    message: "Too many steps at once, wait a moment",
    perUser: true,
});

// Photo upload tickets: ten per ten minutes is plenty for a profile picture
export const uploadLimiter = make({
    windowMs: 10 * 60 * 1000,
    limit: 10,
    message: "Too many photo uploads, try again in a few minutes",
    perUser: true,
});

// The eval check runs ~50 intents through the engine: three a ten minutes is plenty
export const evalLimiter = make({
    windowMs: 10 * 60 * 1000,
    limit: 3,
    message: "The check was run a few times already, try again in a few minutes",
    perUser: true,
});
