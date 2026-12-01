import { Navigate, Outlet, useLocation } from "react-router-dom";
import { FullPageLoader } from "@/components/FullPageLoader.jsx";
import { ErrorState } from "@/components/states.jsx";
import { useSession } from "./useSession.js";

/** Only signed-in users pass; others go to /login and come back to where they were headed. */
export function RequireAuth() {
    const session = useSession();
    const location = useLocation();

    if (session.isLoading) return <FullPageLoader label="Checking your session" />;
    if (session.isSignedOut) return <Navigate to="/login" replace state={{ from: location }} />;
    if (session.error) {
        return (
            <div className="grid min-h-screen place-items-center px-6">
                <ErrorState error={session.error} onRetry={session.refetch} className="w-full max-w-md" />
            </div>
        );
    }
    return <Outlet />;
}

/** Login/signup are for signed-out users; signed-in users are sent to the app. */
export function PublicOnly() {
    const session = useSession();
    if (session.isLoading) return <FullPageLoader label="Checking your session" />;
    if (session.isSignedIn) return <Navigate to="/app" replace />;
    return <Outlet />;
}

/** Only allow in-app paths as post-login destinations (prevents open redirects). */
export function safeRedirectTarget(from) {
    const path = typeof from?.pathname === "string" ? from.pathname : "";
    if (!path.startsWith("/app")) return "/app";
    return `${path}${from.search ?? ""}`;
}
