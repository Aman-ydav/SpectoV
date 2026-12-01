import { randomUUID } from "node:crypto";

// Gives every request an id: returned in X-Request-Id, in error bodies, and later
// stamped on audit-trail entries so one user action can be traced end to end.
export const requestId = (req, res, next) => {
    req.id = req.headers["x-request-id"]?.toString().slice(0, 64) || randomUUID();
    res.setHeader("X-Request-Id", req.id);
    next();
};
