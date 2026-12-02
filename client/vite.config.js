import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: { "@": path.resolve(import.meta.dirname, "./src") },
    },
    server: {
        port: 5173,
        // Dev: the browser talks to /api on the Vite origin; Vite forwards to Express.
        // Production uses the same idea via a Vercel rewrite, so cookies stay first-party.
        // API_URL lets a second dev server (or a test stack) point at a different API port.
        proxy: { "/api": { target: process.env.API_URL || "http://localhost:8000", changeOrigin: true } },
    },
});
