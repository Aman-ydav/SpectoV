import { env } from "./config/env.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { app } from "./app.js";

async function main() {
    await connectDB();

    const server = app.listen(env.PORT, () => {
        console.info(`[server] Sankalp API listening on :${env.PORT} (${env.NODE_ENV})`);
    });

    // Render sends SIGTERM on deploy/restart: finish in-flight requests, then close the DB
    const shutdown = async (signal) => {
        console.info(`[server] ${signal} received, shutting down`);
        server.close(async () => {
            await disconnectDB();
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 10_000).unref();
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => console.error("[server] Unhandled rejection:", reason));

main().catch((err) => {
    console.error("[server] Failed to start:", err.message);
    process.exit(1);
});
