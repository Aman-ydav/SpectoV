import { Router } from "express";
import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/apiResponse.js";

const router = Router();

// Used by Render's health check and by the keep-warm ping. Also tells the client
// whether the DB is reachable so the UI can show a "warming up" state.
router.get(
    "/",
    asyncHandler(async (_req, res) => {
        const dbUp = mongoose.connection.readyState === 1;
        res.status(dbUp ? 200 : 503).json(
            new ApiResponse(
                dbUp ? 200 : 503,
                { status: dbUp ? "ok" : "degraded", db: dbUp, uptimeSec: Math.round(process.uptime()) },
                dbUp ? "Sankalp API is live" : "Database unavailable"
            )
        );
    })
);

export default router;
