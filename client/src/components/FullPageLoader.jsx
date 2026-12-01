import { Wordmark } from "@/components/Wordmark.jsx";

// Shown while the session is being resolved, so the screen is never blank.
export function FullPageLoader({ label = "Loading" }) {
    return (
        <div className="grid min-h-screen place-content-center justify-items-center gap-4" role="status" aria-live="polite">
            <Wordmark to={null} className="animate-pulse text-2xl" />
            <span className="sr-only">{label}</span>
        </div>
    );
}
