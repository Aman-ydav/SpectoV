import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";
import { requestId } from "./middlewares/requestId.js";
import { apiLimiter } from "./middlewares/rateLimiter.js";
import { csrfGuard } from "./middlewares/csrfGuard.js";
import { notFound, errorHandler } from "./middlewares/errorHandler.js";
import apiRoutes from "./routes/index.js";

const app = express();

// Render / Vercel sit behind a proxy: needed for correct client IPs (rate limiting) and secure cookies.
// The number of hops comes from the environment (see docs/13-DEPLOY.md): a wrong value would make every
// visitor share one IP and one rate-limit bucket.
app.set("trust proxy", env.TRUST_PROXY_HOPS);
app.disable("x-powered-by");

app.use(requestId);

app.use(
    cors({
        origin: (origin, callback) => {
            // No Origin header: same-origin proxy, curl, health checks
            if (!origin || env.clientOrigins.includes(origin)) return callback(null, true);
            return callback(new Error("Not allowed by CORS"));
        },
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Idempotency-Key"],
        exposedHeaders: ["X-Request-Id"],
    })
);

app.use(helmet());
app.use(compression());
if (env.NODE_ENV !== "test") app.use(morgan(env.isProd ? "combined" : "dev"));

// Small body limit: intents and form payloads are tiny; uploads go through multer, not JSON
app.use(express.json({ limit: "32kb" }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));
app.use(cookieParser());

app.use("/api/v1", apiLimiter, csrfGuard, apiRoutes);

app.use(notFound);
app.use(errorHandler);

export { app };
