import { engineConfig, sleep } from "../config.js";
import { Breaker } from "./breaker.js";

/**
 * AI provider layer. Every provider is just { name, isConfigured(), call({ messages, timeoutMs }) → text }.
 * The real ones all speak the OpenAI-compatible chat endpoint (Groq, Gemini, OpenRouter), so one small
 * fetch client serves them all. The chain tries them in order, each behind its own circuit breaker.
 *
 * Nothing here ever logs a key, a prompt or a reply. Errors are reduced to short codes.
 */
export class ProviderError extends Error {
    constructor(code, { retryable = false, status = null } = {}) {
        super(code);
        this.code = code;
        this.retryable = retryable;
        this.status = status;
    }
}

/** One OpenAI-compatible provider. It counts as "configured" only with BOTH a key and a model id. */
export function createOpenAiCompatible({ name, baseUrl, apiKey, model, extraHeaders = {} }) {
    return {
        name,
        isConfigured: () => !!apiKey && !!model,
        async call({ messages, timeoutMs }) {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), timeoutMs);
            try {
                const res = await fetch(`${baseUrl}/chat/completions`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}`, ...extraHeaders },
                    body: JSON.stringify({ model, messages, temperature: 0, max_tokens: 900, response_format: { type: "json_object" } }),
                    signal: ctrl.signal,
                });
                if (!res.ok) throw new ProviderError(res.status === 429 ? "rate_limited" : `http_${res.status}`, { status: res.status, retryable: res.status >= 500 });
                const json = await res.json();
                const content = json?.choices?.[0]?.message?.content;
                if (!content) throw new ProviderError("empty_response", { retryable: true });
                return content;
            } catch (err) {
                if (err instanceof ProviderError) throw err;
                if (err?.name === "AbortError") throw new ProviderError("timeout", { retryable: true });
                throw new ProviderError("network_error", { retryable: true });
            } finally {
                clearTimeout(timer);
            }
        },
    };
}

// ── the chain ────────────────────────────────────────────────
let providers = null; // built lazily from env; tests replace it with fakes via setProviders()
const breakers = new Map(); // provider name → Breaker

const breakerOf = (name) => {
    if (!breakers.has(name)) breakers.set(name, new Breaker());
    return breakers.get(name);
};

export async function getProviders() {
    if (!providers) {
        const [{ createGroq }, { createGemini }, { createOpenRouter }] = await Promise.all([import("./groq.js"), import("./gemini.js"), import("./openrouter.js")]);
        providers = [createGroq(), createGemini(), createOpenRouter()]; // the order IS the fallback order
    }
    return providers;
}

export function setProviders(list) {
    providers = list;
    breakers.clear();
}

export function resetProviders() {
    providers = null;
    breakers.clear();
}

export async function anyConfigured() {
    return (await getProviders()).some((p) => p.isConfigured());
}

// One try, plus one jittered retry when the failure looks temporary (timeout, 5xx, network)
async function callWithRetry(provider, messages) {
    try {
        return await provider.call({ messages, timeoutMs: engineConfig.llmTimeoutMs });
    } catch (err) {
        if (!err?.retryable) throw err;
        await sleep(engineConfig.llmRetryDelayMs * (0.5 + Math.random()));
        return provider.call({ messages, timeoutMs: engineConfig.llmTimeoutMs });
    }
}

/**
 * Walks the providers. `parse(text)` must return { ok:true, value } or { ok:false, error }.
 * On unusable output the SAME provider gets one repair attempt (told what was wrong); after that
 * it counts as a failure and the next provider is tried. Returns { provider, value, latencyMs } or null.
 */
export async function runChain({ system, user, parse }) {
    const messages = [
        { role: "system", content: system },
        { role: "user", content: user },
    ];
    for (const provider of await getProviders()) {
        if (!provider.isConfigured()) continue;
        const breaker = breakerOf(provider.name);
        if (!breaker.canRequest()) continue;

        const started = engineConfig.now();
        try {
            let text = await callWithRetry(provider, messages);
            let parsed = parse(text);
            if (!parsed.ok) {
                text = await callWithRetry(provider, [
                    ...messages,
                    { role: "assistant", content: String(text).slice(0, 2000) },
                    { role: "user", content: `That reply was not usable: ${parsed.error} Reply again with corrected JSON only.` },
                ]);
                parsed = parse(text);
                if (!parsed.ok) throw new ProviderError("invalid_output");
            }
            const latencyMs = Math.max(0, engineConfig.now() - started);
            breaker.success(latencyMs);
            return { provider: provider.name, value: parsed.value, latencyMs };
        } catch (err) {
            breaker.failure(err?.code ?? "error");
        }
    }
    return null;
}

/** For GET /intents/providers: state per provider, never a secret. */
export async function providerStatus() {
    return (await getProviders()).map((p) => {
        const b = breakerOf(p.name);
        return {
            name: p.name,
            configured: p.isConfigured(),
            state: p.isConfigured() ? b.state : "not_configured",
            lastError: b.lastError,
            lastLatencyMs: b.lastLatencyMs,
        };
    });
}
