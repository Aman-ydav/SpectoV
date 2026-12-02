import { engineConfig } from "../config.js";

/**
 * Circuit breaker for one AI provider. After `breakerThreshold` failures in a row it OPENS: calls are
 * skipped (no waiting on a provider that is down) for `breakerOpenMs`. Then ONE trial call is allowed
 * (half-open): success closes it again, failure re-opens it.
 */
export class Breaker {
    constructor() {
        this.failures = 0;
        this.openedAt = null;
        this.lastError = null;
        this.lastLatencyMs = null;
    }

    get state() {
        if (this.openedAt === null) return "ready";
        return engineConfig.now() - this.openedAt >= engineConfig.breakerOpenMs ? "half_open" : "open";
    }

    canRequest() {
        return this.state !== "open";
    }

    success(latencyMs) {
        this.failures = 0;
        this.openedAt = null;
        this.lastLatencyMs = latencyMs;
    }

    failure(code) {
        this.failures += 1;
        this.lastError = code;
        if (this.state === "half_open" || this.failures >= engineConfig.breakerThreshold) this.openedAt = engineConfig.now();
    }
}
