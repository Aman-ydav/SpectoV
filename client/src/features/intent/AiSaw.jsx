import { useId, useState } from "react";
import { ChevronDown, EyeOff, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const PROVIDER_NAMES = { local: "the built-in parser", groq: "Groq", gemini: "Gemini", openrouter: "OpenRouter" };
const KIND_NAMES = { email: "email", card: "card number", phone: "phone number", name: "name" };

/**
 * "What the AI saw": proof that private details never leave the server. Either nothing was sent anywhere
 * (the built-in parser handled it), or the exact masked sentence that was sent, with the placeholders listed.
 */
export function AiSaw({ run }) {
    const [open, setOpen] = useState(false);
    const panelId = useId();
    const privacy = run.privacy ?? { sentToAi: false, aiSaw: null, tokens: [] };

    return (
        <section className="rounded-xl border border-border">
            <button
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors hover:bg-secondary/60"
            >
                <span className="flex items-center gap-2">
                    <EyeOff className="size-4 text-muted-foreground" aria-hidden="true" />
                    What the AI saw
                </span>
                <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden="true" />
            </button>
            {open ? (
                <div id={panelId} className="grid gap-3 border-t border-border px-3.5 py-3 text-sm">
                    {privacy.sentToAi ? (
                        <>
                            <p className="text-muted-foreground">This is exactly what was sent to {PROVIDER_NAMES[run.provider] ?? run.provider}. Names, emails, phone numbers and card numbers are swapped for placeholders first.</p>
                            <p className="rounded-lg bg-secondary px-3 py-2 font-mono text-[13px] leading-relaxed break-words" data-testid="ai-saw-text">
                                {privacy.aiSaw}
                            </p>
                            {privacy.tokens?.length ? (
                                <ul className="flex flex-wrap gap-1.5" aria-label="Hidden details">
                                    {privacy.tokens.map((t) => (
                                        <li key={t.token} className="rounded-full bg-secondary px-2.5 py-1 text-xs">
                                            <span className="font-mono">{t.token}</span> <span className="text-muted-foreground">· {KIND_NAMES[t.kind] ?? t.kind}</span>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </>
                    ) : (
                        <p className="flex items-start gap-2 text-muted-foreground">
                            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success-ink" aria-hidden="true" />
                            <span>
                                Handled on this server, nothing was sent to an AI provider.
                                {run.latencyMs != null ? ` Understood in ${run.latencyMs} ms by ${PROVIDER_NAMES[run.provider] ?? "this server"}.` : ""}
                            </span>
                        </p>
                    )}
                </div>
            ) : null}
        </section>
    );
}
