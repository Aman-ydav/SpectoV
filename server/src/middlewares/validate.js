import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * validate({ body, query, params }): runs Zod schemas on the request.
 * Parsed + sanitized values are placed on req.valid (Express 5 makes req.query read-only).
 * Unknown keys are stripped; a Zod failure becomes a 422 via the central error handler.
 *
 *   router.post("/signup", validate({ body: signupSchema }), signup);
 *   // in the controller: const { email, password } = req.valid.body;
 *
 * Because schemas demand strings/numbers, operator objects such as
 * { "email": { "$ne": null } } are rejected: that blocks NoSQL injection at the door.
 */
export const validate = (schemas) =>
    asyncHandler(async (req, _res, next) => {
        req.valid = {};
        for (const key of ["params", "query", "body"]) {
            if (schemas[key]) {
                req.valid[key] = await schemas[key].parseAsync(req[key] ?? {});
            }
        }
        next();
    });
