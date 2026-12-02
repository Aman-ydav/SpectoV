import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

/**
 * One API layer for the whole client (RTK Query). Contract: docs/10-M1-CONTRACT.md.
 *
 * - Requests go to /api/v1 on the SAME origin (Vite proxy in dev, Vercel rewrite in prod), so the
 *   httpOnly auth cookies are first-party and `credentials: "include"` carries them.
 * - No token is ever read, stored or sent by JavaScript. The browser handles cookies.
 * - Success bodies are unwrapped from the server's ApiResponse ({ data }).
 * - Every failure is normalised to { status, message, errors, requestId }.
 * - A 401 triggers ONE silent POST /auth/refresh (single-flight: concurrent 401s share it),
 *   then the original request is retried once. If refresh fails we do not loop: the session is
 *   treated as signed out (the `me` query stays 401 and RequireAuth redirects to /login).
 */
const rawBaseQuery = fetchBaseQuery({
    baseUrl: "/api/v1",
    credentials: "include",
    prepareHeaders: (headers) => {
        headers.set("X-Requested-With", "dwim-web"); // checked by the server's CSRF guard
        return headers;
    },
});

// These endpoints answer 401 for reasons refreshing cannot fix (wrong password, no session yet).
const NO_REFRESH = new Set(["/auth/login", "/auth/signup", "/auth/google", "/auth/refresh"]);
const urlOf = (args) => (typeof args === "string" ? args : args.url);

let refreshInFlight = null;
function refreshSession(api, extraOptions) {
    if (!refreshInFlight) {
        refreshInFlight = rawBaseQuery({ url: "/auth/refresh", method: "POST" }, api, extraOptions)
            .then((r) => !r.error)
            .catch(() => false)
            .finally(() => {
                refreshInFlight = null;
            });
    }
    return refreshInFlight;
}

const baseQuery = async (args, api, extraOptions) => {
    let result = await rawBaseQuery(args, api, extraOptions);

    if (result.error?.status === 401 && !NO_REFRESH.has(urlOf(args))) {
        const refreshed = await refreshSession(api, extraOptions);
        if (refreshed) {
            result = await rawBaseQuery(args, api, extraOptions);
        } else if (urlOf(args) !== "/auth/me") {
            // Session is gone mid-use: clear cached data; `me` refetches, gets 401, and the guard signs us out.
            api.dispatch(apiSlice.util.resetApiState());
        }
    }

    if (result.error) {
        const body = typeof result.error.data === "object" && result.error.data ? result.error.data : null;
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

// RTK Query also fires invalidatesTags when a mutation FAILS. That made a wrong password refetch `me` and remount the form,
// so every invalidation goes through this helper and only runs on success.
const onSuccess = (tags) => (_result, error) => (error ? [] : tags);

const ALL_DATA_TAGS = ["Payments", "Customers", "Reports", "Approvals", "Overview", "Members"];

const apiSlice = createApi({
    reducerPath: "api",
    baseQuery,
    tagTypes: ["Me", ...ALL_DATA_TAGS, "Audit", "Run", "Eval"],
    endpoints: (builder) => ({
        // â”€â”€ health (no auth)
        getHealth: builder.query({ query: () => "/health" }),

        // â”€â”€ auth
        getMe: builder.query({ query: () => "/auth/me", providesTags: ["Me"] }),
        signup: builder.mutation({
            query: (body) => ({ url: "/auth/signup", method: "POST", body }),
            invalidatesTags: onSuccess(["Me"]),
        }),
        login: builder.mutation({
            query: (body) => ({ url: "/auth/login", method: "POST", body }),
            invalidatesTags: onSuccess(["Me"]),
        }),
        googleSignIn: builder.mutation({
            query: (credential) => ({ url: "/auth/google", method: "POST", body: { credential } }),
            invalidatesTags: onSuccess(["Me"]),
        }),
        logout: builder.mutation({
            query: () => ({ url: "/auth/logout", method: "POST" }),
            async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
                try {
                    await queryFulfilled;
                } finally {
                    dispatch(apiSlice.util.resetApiState());
                }
            },
        }),
        logoutAll: builder.mutation({
            query: () => ({ url: "/auth/logout-all", method: "POST" }),
            async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
                try {
                    await queryFulfilled;
                } finally {
                    dispatch(apiSlice.util.resetApiState());
                }
            },
        }),
        deleteAccount: builder.mutation({
            query: (body) => ({ url: "/auth/me", method: "DELETE", body }),
            async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
                try {
                    await queryFulfilled;
                    dispatch(apiSlice.util.resetApiState());
                } catch {
                    /* the dialog shows the error */
                }
            },
        }),

        // â”€â”€ workspace
        // profile photo: a signed ticket for the browser's direct upload to Cloudinary, then save the version it returned
        getAvatarSignature: builder.mutation({ query: () => ({ url: "/uploads/avatar-signature", method: "POST" }) }),
        setAvatar: builder.mutation({
            query: (body) => ({ url: "/auth/me/avatar", method: "PATCH", body }),
            invalidatesTags: onSuccess(["Me"]),
        }),

        getMembers: builder.query({ query: () => "/workspaces/current/members", providesTags: ["Members"] }),
        updateMemberRole: builder.mutation({
            query: ({ userId, role }) => ({ url: `/workspaces/current/members/${userId}`, method: "PATCH", body: { role } }),
            invalidatesTags: onSuccess(["Members", "Me"]),
        }),
        viewAs: builder.mutation({
            query: (role) => ({ url: "/workspaces/current/view-as", method: "POST", body: { role } }),
            // Permissions change, so everything role-dependent is refetched.
            invalidatesTags: onSuccess(["Me", ...ALL_DATA_TAGS]),
        }),
        setChaos: builder.mutation({
            query: (enabled) => ({ url: "/workspaces/current/chaos", method: "PATCH", body: { enabled } }),
            invalidatesTags: onSuccess(["Me"]),
        }),

        // â”€â”€ data
        getOverview: builder.query({ query: () => "/overview", providesTags: ["Overview"] }),
        getPayments: builder.query({
            query: (params) => ({ url: "/payments", params }),
            providesTags: ["Payments"],
        }),
        getPayment: builder.query({
            query: (id) => `/payments/${id}`,
            providesTags: (_r, _e, id) => [{ type: "Payments", id }],
        }),
        addPaymentNote: builder.mutation({
            query: ({ id, text }) => ({ url: `/payments/${id}/notes`, method: "POST", body: { text } }),
            invalidatesTags: (_r, error, { id }) => (error ? [] : [{ type: "Payments", id }]),
        }),
        getCustomers: builder.query({
            query: (params) => ({ url: "/customers", params }),
            providesTags: ["Customers"],
        }),
        getCustomer: builder.query({
            query: (id) => `/customers/${id}`,
            providesTags: (_r, _e, id) => [{ type: "Customers", id }],
        }),
        getReports: builder.query({
            query: (params) => ({ url: "/reports", params }),
            providesTags: ["Reports"],
        }),
        createReport: builder.mutation({
            query: (body) => ({ url: "/reports", method: "POST", body }),
            invalidatesTags: onSuccess(["Reports"]),
        }),
        getApprovals: builder.query({
            query: (params) => ({ url: "/approvals", params }),
            providesTags: ["Approvals"],
        }),
        decideApproval: builder.mutation({
            query: ({ id, decision, reason }) => ({ url: `/approvals/${id}/decide`, method: "POST", body: { decision, reason } }),
            invalidatesTags: onSuccess(["Approvals", "Overview", "Payments", "Run", "Audit"]),
        }),

        // intent engine (docs/12-M2-CONTRACT.md). The run itself lives in the intent slice; these are the calls.
        // No tag invalidation here: the runner refreshes data lists itself after a step that wrote something.
        planIntent: builder.mutation({
            query: (body) => ({ url: "/intents/plan", method: "POST", body }),
        }),
        clarifyIntent: builder.mutation({
            query: ({ id, stepIndex, choiceId }) => ({ url: `/intents/${id}/clarify`, method: "POST", body: { stepIndex, choiceId } }),
        }),
        runIntent: builder.mutation({
            query: ({ id, mode }) => ({ url: `/intents/${id}/run`, method: "POST", body: { mode } }),
        }),
        advanceIntent: builder.mutation({
            query: (id) => ({ url: `/intents/${id}/advance`, method: "POST" }),
        }),
        reportIntentStep: builder.mutation({
            query: ({ id, n, ok, observed, error }) => ({ url: `/intents/${id}/steps/${n}/report`, method: "POST", body: { ok, observed, error } }),
        }),
        cancelIntent: builder.mutation({
            query: (id) => ({ url: `/intents/${id}/cancel`, method: "POST" }),
        }),
        getIntent: builder.query({
            query: (id) => `/intents/${id}`, // { run, receipt:[auditEvent] }
            providesTags: (_r, _e, id) => [{ type: "Run", id }],
        }),
        getIntents: builder.query({
            query: (params) => ({ url: "/intents", params }),
            providesTags: ["Run"],
        }),
        getActiveIntent: builder.query({
            query: () => "/intents/active", // { run | null }: drives the resume banner
            providesTags: [{ type: "Run", id: "ACTIVE" }],
        }),
        getIntentStats: builder.query({
            query: () => "/intents/stats", // { scope, runs, clicks:{manual,dwim,saved}, last7, topActions }
            providesTags: ["Run"],
        }),
        getIntentProviders: builder.query({
            query: () => "/intents/providers",
        }),

        // audit trail (admin)
        getAudit: builder.query({
            query: (params) => ({ url: "/audit", params }),
            providesTags: ["Audit"],
        }),
        verifyAudit: builder.query({
            query: () => "/audit/verify",
            providesTags: ["Audit"],
        }),
        getAuditSummary: builder.query({
            query: () => "/audit/summary", // { count, headHash, firstTs, lastTs }
            providesTags: ["Audit"],
        }),

        // the eval check (docs/04 §6): "N of M intents handled correctly"
        getEvalLatest: builder.query({
            query: () => "/eval/latest", // { run | null, running }; run.cases only for admins
            providesTags: ["Eval"],
        }),
        runEval: builder.mutation({
            query: () => ({ url: "/eval/run", method: "POST" }),
            invalidatesTags: ["Eval"],
        }),
    }),
});

export const api = apiSlice;

// Plain links for file downloads: same-origin GETs, the browser attaches the cookies.
export const exportMyDataUrl = "/api/v1/auth/me/export";
export const reportDownloadUrl = (id) => `/api/v1/reports/${id}/download`;
export const auditExportUrl = "/api/v1/audit/export.csv";

export const {
    useGetHealthQuery,
    useGetMeQuery,
    useGetAvatarSignatureMutation,
    useSetAvatarMutation,
    useSignupMutation,
    useLoginMutation,
    useGoogleSignInMutation,
    useLogoutMutation,
    useLogoutAllMutation,
    useDeleteAccountMutation,
    useGetMembersQuery,
    useUpdateMemberRoleMutation,
    useViewAsMutation,
    useSetChaosMutation,
    useGetOverviewQuery,
    useGetPaymentsQuery,
    useGetPaymentQuery,
    useAddPaymentNoteMutation,
    useGetCustomersQuery,
    useGetCustomerQuery,
    useGetReportsQuery,
    useCreateReportMutation,
    useGetApprovalsQuery,
    useDecideApprovalMutation,
    usePlanIntentMutation,
    useClarifyIntentMutation,
    useRunIntentMutation,
    useAdvanceIntentMutation,
    useReportIntentStepMutation,
    useCancelIntentMutation,
    useGetIntentQuery,
    useGetIntentsQuery,
    useGetActiveIntentQuery,
    useGetIntentProvidersQuery,
    useGetAuditQuery,
    useVerifyAuditQuery,
    useLazyVerifyAuditQuery,
    useGetAuditSummaryQuery,
    useGetIntentStatsQuery,
    useGetEvalLatestQuery,
    useRunEvalMutation,
} = apiSlice;
