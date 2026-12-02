import { useEffect, useRef, useState } from "react";
import { CornerDownLeft, Loader2, SearchX, Sparkles } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useSession } from "@/features/auth/useSession.js";
import { setText } from "@/store/intentSlice.js";
import { closeCommand } from "@/store/uiSlice.js";
import { examplesFor } from "./examples.js";
import { useIntent } from "./IntentContext.jsx";
import { PlanPreview } from "./PlanPreview.jsx";
import { ProviderBadge } from "./ProviderBadge.jsx";
import { isFinal } from "./stepInfo.js";

/** What the bar shows when there is nothing to confirm: example sentences for what this role can do. */
function Examples({ onPick }) {
    const { can } = useSession();
    const examples = examplesFor(can);
    return (
        <div className="grid gap-3 p-4 sm:p-5" data-testid="examples">
            <p className="text-xs font-medium text-muted-foreground">Try saying</p>
            <ul className="flex flex-wrap gap-2">
                {examples.map((text) => (
                    <li key={text}>
                        <button
                            type="button"
                            onClick={() => onPick(text)}
                            className="rounded-full border border-border px-3.5 py-1.5 text-left text-sm transition-[transform,border-color] duration-200 hover:-translate-y-px hover:border-foreground/40"
                        >
                            {text}
                        </button>
                    </li>
                ))}
            </ul>
            <p className="text-xs text-muted-foreground">Dwim shows you the plan and checks your permissions before anything runs.</p>
        </div>
    );
}

function ErrorNote({ error, onRetry }) {
    return (
        <div role="alert" className="m-4 grid gap-2 rounded-xl bg-destructive/10 px-4 py-3 text-sm text-danger-ink sm:m-5" data-testid="intent-error">
            <p>{error.message}</p>
            {error.requestId ? <p className="font-mono text-xs opacity-80">Reference: {error.requestId}</p> : null}
            {error.retryable && onRetry ? (
                <Button size="sm" variant="outline" className="w-fit text-foreground" onClick={onRetry}>
                    Try again
                </Button>
            ) : null}
        </div>
    );
}

function Unsupported({ unsupported, onPick }) {
    return (
        <div className="grid gap-3 p-4 sm:p-5" data-testid="unsupported">
            <div className="flex items-start gap-3">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground">
                    <SearchX className="size-4" aria-hidden="true" />
                </span>
                <p className="text-sm">{unsupported.message || "I didn't understand that one."}</p>
            </div>
            {unsupported.examples?.length ? (
                <>
                    <p className="text-xs font-medium text-muted-foreground">Try one of these</p>
                    <ul className="flex flex-wrap gap-2">
                        {unsupported.examples.map((text) => (
                            <li key={text}>
                                <button type="button" onClick={() => onPick(text)} className="rounded-full border border-border px-3.5 py-1.5 text-left text-sm transition-[transform,border-color] duration-200 hover:-translate-y-px hover:border-foreground/40">
                                    {text}
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            ) : null}
        </div>
    );
}

/** The command palette: one input, then (never before the user has seen it) the plan. Running happens in the dock, not here. */
export function IntentDialog() {
    const dispatch = useDispatch();
    const intent = useIntent();
    const open = useSelector((s) => s.ui.commandOpen);
    const { text, run, planning, error, unsupported, driving } = useSelector((s) => s.intent);
    const inputRef = useRef(null);
    const [touched, setTouched] = useState(false);

    const previewing = run && (run.status === "planned" || run.status === "needs_clarification");
    const busyRun = driving || (run && run.status === "running");
    const tooLong = text.length > 500;

    useEffect(() => {
        if (open) setTouched(false);
    }, [open]);
    // Back to editing (after "Edit"): put the caret in the box.
    useEffect(() => {
        if (open && !previewing && !planning) inputRef.current?.focus();
    }, [open, previewing, planning]);

    function submit(e) {
        e?.preventDefault();
        setTouched(true);
        if (!text.trim() || tooLong || planning || busyRun || previewing) return; // Enter never re-plans or runs a plan that is on screen
        intent.submit(text);
    }
    function pick(example) {
        dispatch(setText(example));
        intent.submit(example);
    }

    return (
        <Dialog open={open} onOpenChange={(next) => !next && dispatch(closeCommand())}>
            <DialogContent
                showCloseButton={false}
                data-testid="intent-dialog"
                className="gap-0 overflow-hidden p-0 sm:top-[12%] sm:max-w-2xl sm:translate-y-0 max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-2xl"
            >
                <DialogTitle className="sr-only">Ask Dwim</DialogTitle>
                <DialogDescription className="sr-only">Type what you want done. You will see the plan and what your role allows before anything runs.</DialogDescription>

                <form onSubmit={submit} className="flex items-center gap-3 border-b border-border px-4 py-3.5 sm:px-5" role="search">
                    <Sparkles className="size-5 shrink-0 text-brand-ink" aria-hidden="true" />
                    <label htmlFor="intent-input" className="sr-only">
                        What do you want done?
                    </label>
                    <input
                        id="intent-input"
                        ref={inputRef}
                        value={text}
                        onChange={(e) => dispatch(setText(e.target.value))}
                        readOnly={!!previewing || planning || busyRun}
                        maxLength={600}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Tell Dwim what you want done…"
                        aria-invalid={touched && (tooLong || !text.trim())}
                        aria-describedby="intent-help"
                        className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground read-only:text-muted-foreground"
                    />
                    {planning ? (
                        <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Working out a plan" />
                    ) : previewing || busyRun ? null : (
                        <Button type="submit" size="sm" disabled={!text.trim() || tooLong}>
                            Plan it <CornerDownLeft />
                        </Button>
                    )}
                </form>

                <div className="max-h-[min(62vh,560px)] overflow-y-auto">
                    {busyRun ? (
                        <div className="grid gap-2 p-4 text-sm sm:p-5" data-testid="busy-note">
                            <p className="font-medium">Dwim is working on your last request.</p>
                            <p className="text-muted-foreground">Watch it in the corner. You can ask for something else when it finishes.</p>
                            <Button size="sm" variant="outline" className="w-fit" onClick={intent.close}>
                                Show me
                            </Button>
                        </div>
                    ) : planning ? (
                        <div className="grid gap-3 p-4 sm:p-5" aria-busy="true" data-testid="planning">
                            <p className="text-sm text-muted-foreground">Working out the steps and checking what your role allows…</p>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                                <div className="h-full w-1/3 animate-pulse rounded-full bg-brand" />
                            </div>
                        </div>
                    ) : previewing ? (
                        <PlanPreview run={run} error={error} />
                    ) : (
                        <>
                            {error ? <ErrorNote error={error} onRetry={() => intent.submit(text)} /> : null}
                            {unsupported ? <Unsupported unsupported={unsupported} onPick={pick} /> : !error ? <Examples onPick={pick} /> : null}
                        </>
                    )}
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-secondary/40 px-4 py-2.5 text-xs text-muted-foreground sm:px-5">
                    <p id="intent-help" className={tooLong ? "text-danger-ink" : undefined}>
                        {tooLong ? `${text.length}/500 characters: please shorten it.` : touched && !text.trim() ? "Type what you want done first." : "Enter to plan · Esc to close. Closing never stops a run."}
                    </p>
                    <ProviderBadge enabled={open} />
                </footer>
            </DialogContent>
        </Dialog>
    );
}
