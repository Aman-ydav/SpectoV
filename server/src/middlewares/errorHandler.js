import { ZodError } from "zod";
import { ApiError } from "../utils/apiError.js";
import { env } from "../config/env.js";

/**
 * Central error handling. Every error in the app ends up here, so every failure
 * has the same JSON shape: { success:false, message, errors, requestId }.
 * normalizeError() converts library errors into an ApiError with a safe message.
 */

const prettyField = (key) => key.replace(/([A-Z])/g, " $1").toLowerCase();

function normalizeError(err) {
    if (err instanceof ApiError) return err;

    // Zod: request validation (see middlewares/validate.js)
    if (err instanceof ZodError) {
        // One message per field (the first rule that failed): forms show a single clear error
        const seen = new Set();
        const errors = [];
        for (const i of err.issues) {
            const field = i.path.join(".") || "body";
            if (seen.has(field)) continue;
            seen.add(field);
            errors.push({ field, message: i.message });
        }
        return new ApiError(422, errors[0]?.message ?? "Validation failed", errors);
    }

    // Mongo: duplicate key, e.g. a second account with the same email
    if (err?.code === 11000) {
        const field = Object.keys(err.keyPattern ?? err.keyValue ?? {})[0] ?? "value";
        return new ApiError(409, `That ${prettyField(field)} is already in use`, [
            { field, message: "Already exists" },
        ]);
    }

    // Mongoose: schema validation, bad ObjectId
    if (err?.name === "ValidationError" && err.errors) {
        const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
        return new ApiError(422, errors[0]?.message ?? "Validation failed", errors);
    }
    if (err?.name === "CastError") {
        return new ApiError(400, `Invalid ${err.path ?? "id"}`);
    }

    // JWT
    if (err?.name === "TokenExpiredError") return new ApiError(401, "Session expired, please sign in again");
    if (err?.name === "JsonWebTokenError" || err?.name === "NotBeforeError") {
        return new ApiError(401, "Invalid session, please sign in again");
    }

    // Body parser: malformed JSON, payload too large
    if (err?.type === "entity.parse.failed") return new ApiError(400, "Malformed JSON body");
    if (err?.type === "entity.too.large") return new ApiError(413, "Request body is too large");

    // CORS
    if (err?.message === "Not allowed by CORS") return new ApiError(403, "Origin not allowed");

    // Multer (file uploads)
    if (err?.name === "MulterError") {
        const tooBig = err.code === "LIMIT_FILE_SIZE";
        return new ApiError(tooBig ? 413 : 400, tooBig ? "File is too large" : err.message);
    }

    // Anything else is a bug: never leak internals in production
    return new ApiError(500, env.isProd ? "Something went wrong on our side" : err?.message ?? "Server error");
}

export const notFound = (req, _res, next) => {
    next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, _next) => {
    const apiError = normalizeError(err);

    if (apiError.statusCode >= 500) {
        console.error(`[error] ${req.method} ${req.originalUrl} (${req.id})`, err);
    }

    res.status(apiError.statusCode).json({
        success: false,
        message: apiError.message,
        errors: apiError.errors,
        ...(apiError.code ? { code: apiError.code } : {}), // e.g. NEEDS_CLARIFICATION: lets a client react without parsing text
        requestId: req.id,
        ...(env.isProd ? {} : { stack: apiError.stack }),
    });
};
