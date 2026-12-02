/**
 * Tunable knobs of the intent engine in ONE mutable object, so tests can set the delays to 0
 * and move the clock instead of sleeping. Production never changes these.
 */
export const engineConfig = {
    retryDelaysMs: [400, 1200], // wait before the 2nd and 3rd attempt of a failing server step
    gatewayDelayMs: 250, // how long the simulated payment gateway "thinks"
    staleClaimMs: 30_000, // a step stuck in "running" longer than this may be picked up again
    uiMaxAttempts: 2, // a UI step may be re-performed once if its read-back doesn't match
    llmTimeoutMs: 6_000,
    llmRetryDelayMs: 250, // base of the jittered wait before the one provider retry
    breakerThreshold: 3, // consecutive failures that open a provider's circuit
    breakerOpenMs: 60_000,
    maxBulk: 10, // "retry all failed payments" is capped at this many steps
    searchWindowDays: 90, // how far back "Priya's payment" looks
    maxSteps: 12,
    now: () => Date.now(), // the clock the breaker and the leases use
};

export const sleep = (ms) => new Promise((resolve) => (ms > 0 ? setTimeout(resolve, ms) : setImmediate(resolve)));
