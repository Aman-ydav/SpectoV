import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
    plugins: [react(), tailwindcss()],
    build: {
        rolldownOptions: {
            output: {
                // Stable vendor chunks: libraries change rarely, so returning visitors re-use them, and the
                // animation library only loads on pages that actually animate (landing).
                codeSplitting: {
                    groups: [
                        { name: "vendor-react", test: /node_modules[\/](react|react-dom|scheduler)[\/]/, priority: 40 },
                        { name: "vendor-router", test: /node_modules[\/](react-router|react-router-dom|@remix-run)[\/]/, priority: 30 },
                        { name: "vendor-redux", test: /node_modules[\/](@reduxjs|redux|react-redux|immer|reselect|redux-thunk)[\/]/, priority: 30 },
                        { name: "vendor-motion", test: /node_modules[\/](motion|framer-motion|motion-dom|motion-utils)[\/]/, priority: 30 },
                    ],
                },
            },
        },
    },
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
