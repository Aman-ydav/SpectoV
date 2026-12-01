import { Lightbulb, SearchX } from "lucide-react";

// "Why did it fail, and what now?" for failed payments (data comes from the server: rootCause).
export function RootCauseCard({ rootCause }) {
    if (!rootCause) return null;
    return (
        <section aria-labelledby="rc-title" className="grid gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
            <div className="flex items-start gap-3">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-destructive/12 text-danger-ink">
                    <SearchX className="size-4" aria-hidden="true" />
                </span>
                <div className="grid gap-1">
                    <p className="text-xs font-medium uppercase tracking-wider text-danger-ink">Root cause</p>
                    <h3 id="rc-title" className="font-medium leading-snug">
                        {rootCause.title}
                    </h3>
                    <p className="text-sm text-muted-foreground">{rootCause.explanation}</p>
                </div>
            </div>
            {rootCause.suggestion ? (
                <p className="flex items-start gap-2 rounded-xl bg-card px-3 py-2.5 text-sm">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden="true" />
                    <span>
                        <span className="font-medium">What to do: </span>
                        {rootCause.suggestion}
                    </span>
                </p>
            ) : null}
        </section>
    );
}
