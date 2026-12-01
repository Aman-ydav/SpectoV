import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

/**
 * One API layer for the whole client (RTK Query).
 *
 * - Requests go to /api/v1 on the SAME origin (Vite proxy in dev, Vercel rewrite in prod),
 *   so the httpOnly auth cookies are first-party and `credentials: "include"` carries them.
 * - No token is ever read, stored or sent by JavaScript. The browser handles cookies.
 * - Success bodies are unwrapped from the server's ApiResponse ({ data }).
 * - Every failure is normalised to { status, message, errors, requestId }, so UI code
 *   never has to guess the error shape. (M1 adds a one-time silent refresh on 401.)
 */
const rawBaseQuery = fetchBaseQuery({
    baseUrl: "/api/v1",
    credentials: "include",
    prepareHeaders: (headers) => {
        headers.set("X-Requested-With", "dwim-web"); // checked by the server's CSRF guard
        return headers;
    },
});

const baseQuery = async (args, api, extraOptions) => {
    const result = await rawBaseQuery(args, api, extraOptions);

    if (result.error) {
        const body = typeof result.error.data === "object" ? result.error.data : null;
        return {
            error: {
                status: result.error.status,
                message: body?.message ?? "We couldn't reach the server. Check your connection and try again.",
                errors: body?.errors ?? [],
                requestId: body?.requestId,
            },
        };
    }
    return { data: result.data?.data ?? result.data };
};

export const api = createApi({
    reducerPath: "api",
    baseQuery,
    tagTypes: ["Me", "Payments", "Customers", "Reports", "Approvals", "Audit", "Run"],
    endpoints: (builder) => ({
        getHealth: builder.query({ query: () => "/health" }),
    }),
});

export const { useGetHealthQuery } = api;
