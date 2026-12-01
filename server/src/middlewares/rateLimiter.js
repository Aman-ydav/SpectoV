import rateLimit from "express-rate-limit";
import { ApiError } from "../utils/apiError.js";

const make = ({ windowMs, limit, message }) =>
    rateLimit({
        windowMs,
        limit,
        standardHeaders: "draft-8",
        legacyHeaders: false,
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

// Intent planning calls the LLM, which costs quota, so keep it tighter
export const intentLimiter = make({
    windowMs: 60 * 1000,
    limit: 20,
    message: "You're sending intents too fast, wait a moment",
});
