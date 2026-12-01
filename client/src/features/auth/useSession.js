import { useMemo } from "react";
import { useGetMeQuery } from "@/store/api.js";

/**
 * The one place the client learns who is signed in: GET /auth/me (cookie session).
 * `can("payments:note")` checks permission strings from the server, never role names.
 * (UI gating is convenience only: the server enforces every permission.)
 */
export function useSession() {
    const query = useGetMeQuery();
    const me = query.data ?? null;

    const permissions = useMemo(() => new Set(me?.permissions ?? []), [me]);
    const can = useMemo(() => (permission) => permissions.has(permission), [permissions]);

    const isSignedOut = query.isError && query.error?.status === 401;

    return {
        me,
        user: me?.user ?? null,
        workspace: me?.workspace ?? null,
        role: me?.role ?? null,
        realRole: me?.realRole ?? null,
        limits: me?.limits ?? null,
        isLoading: query.isLoading,
        isSignedIn: !!me && !query.isError,
        isSignedOut,
        // network/server failure that is NOT "you are signed out"
        error: query.isError && !isSignedOut ? query.error : null,
        refetch: query.refetch,
        can,
    };
}
