import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/Wordmark.jsx";

// Progress that "feels" right for a ~60 s cold start: fast at first, then easing toward 95%.
// It is an estimate, not a measurement, and we say so in the copy.
function estimateProgress(seconds) {
    return Math.min(95, 100 * (1 - Math.exp(-seconds / 28)));
}

/**
 * Designed state for "the free server is asleep". Never blank, never a raw error.
 * `attempts` and the auto-retry are owned by ServerGate; this component only presents them.
 */
export function WakingServer({ attempts, onRetryNow, checking }) {
    const [seconds, setSeconds] = useState(0);

    useEffect(() => {
        const id = setInterval(() => setSeconds((s) => s + 1), 1000);
        return () => clearInterval(id);
    }, []);

    const pct = Math.round(estimateProgress(seconds));

    return (
        <main className="grid min-h-screen place-content-center justify-items-center gap-6 px-6 text-center" role="status" aria-live="polite">
            <Wordmark to={null} className="text-3xl" />
            <div className="grid max-w-md gap-2">
                <h1 className="text-2xl font-semibold tracking-tight">{checking ? "Connecting…" : "Waking the server…"}</h1>
                <p className="text-muted-foreground">
                    This app runs on a free server that sleeps when idle. It can take about a minute to start. We'll keep trying automatically.
                </p>
            </div>

            <div className="grid w-full max-w-sm gap-2">
                <div
                    className="h-2 overflow-hidden rounded-full bg-secondary"
                    role="progressbar"
                    aria-label="Estimated start-up progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                >
                    <div className="h-full rounded-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: `${pct}%` }} />
                </div>
                <p className="flex justify-between font-mono text-xs text-muted-foreground tabular-nums">
                    <span>{seconds}s elapsed</span>
                    <span>retry every 3s · attempt {attempts}</span>
                </p>
            </div>

            <Button variant="outline" onClick={onRetryNow}>
                <RefreshCw /> Try now
            </Button>
        </main>
    );
}
