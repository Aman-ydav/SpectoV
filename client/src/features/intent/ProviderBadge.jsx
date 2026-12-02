import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useGetIntentProvidersQuery } from "@/store/api.js";

const NAMES = { groq: "Groq", gemini: "Gemini", openrouter: "OpenRouter" };
const STATE_WORDS = { ready: "ready", half_open: "checking again", open: "paused after errors", not_configured: "not set up" };

/**
 * A small status badge for the AI side of planning. The built-in parser always works, so the worst case is
 * "using the built-in parser", never "broken". Hover for the full provider list.
 */
export function ProviderBadge({ enabled }) {
    const { data, isError } = useGetIntentProvidersQuery(undefined, { skip: !enabled });
    if (!enabled || isError || !data) return null;

    const configured = data.providers.filter((p) => p.configured);
    const live = configured.find((p) => p.state === "ready" || p.state === "half_open");
    let label;
    let dot;
    if (live) {
        label = `AI: ${NAMES[live.name] ?? live.name} ready`;
        dot = "bg-success";
    } else if (configured.length) {
        label = "AI paused: using the built-in parser";
        dot = "bg-warning";
    } else {
        label = "Built-in parser";
        dot = "bg-muted-foreground";
    }

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <span className="inline-flex cursor-default items-center gap-1.5 text-xs text-muted-foreground" data-testid="provider-badge">
                    <span className={cn("size-1.5 rounded-full", dot)} aria-hidden="true" />
                    {label}
                </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs">
                <ul className="grid gap-1 text-xs">
                    {data.providers.map((p) => (
                        <li key={p.name} className="flex justify-between gap-4">
                            <span>{NAMES[p.name] ?? p.name}</span>
                            <span className="opacity-80">
                                {STATE_WORDS[p.state] ?? p.state}
                                {p.lastLatencyMs != null ? ` · ${p.lastLatencyMs} ms` : ""}
                            </span>
                        </li>
                    ))}
                    <li className="flex justify-between gap-4 border-t border-background/20 pt-1">
                        <span>Built-in parser</span>
                        <span className="opacity-80">always on</span>
                    </li>
                </ul>
            </TooltipContent>
        </Tooltip>
    );
}
