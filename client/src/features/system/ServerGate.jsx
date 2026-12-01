import { useEffect, useRef, useState } from "react";
import { Outlet } from "react-router-dom";
import { useGetHealthQuery } from "@/store/api.js";
import { WakingServer } from "./WakingServer.jsx";

/**
 * Layout route for pages that need the API (/login, /signup, /app/*).
 * On first load it checks GET /health. If the server is asleep or the DB is warming up
 * (network error or 503), it shows the WakingServer screen and retries every 3 s.
 * Once healthy it renders the page and stays out of the way for the rest of the session
 * (mid-session failures are handled by each page's own error state).
 */
export function ServerGate() {
    const [ready, setReady] = useState(false);
    const attempts = useRef(0);
    const query = useGetHealthQuery(undefined, { pollingInterval: ready ? 0 : 3000, skipPollingIfUnfocused: false });

    useEffect(() => {
        if (query.isSuccess) setReady(true);
    }, [query.isSuccess]);

    // Count every finished attempt (success or failure) for the "attempt N" readout.
    useEffect(() => {
        if (query.isFetching) attempts.current += 1;
    }, [query.isFetching]);

    if (ready) return <Outlet />;
    return <WakingServer attempts={Math.max(attempts.current, 1)} checking={query.isLoading} onRetryNow={() => query.refetch()} />;
}
