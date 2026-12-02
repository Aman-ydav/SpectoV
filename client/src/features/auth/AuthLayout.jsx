import { Suspense, lazy } from "react";
import { Wordmark } from "@/components/Wordmark.jsx";
import { ThemeToggle } from "@/components/theme/ThemeToggle.jsx";
import { PublicFooter } from "@/components/PublicFooter.jsx";
import { useTheme } from "@/components/theme/ThemeProvider.jsx";
import { DESKTOP_MIN } from "@/features/landing/config.js";
import { useMediaQuery } from "@/features/landing/useMeasure.js";
import { usePaneSize } from "./panels/usePaneSize.js";

// The animated panels load after the form has painted, and only on screens wide enough to show them.
const PANELS = {
    login: lazy(() => import("./panels/LoginPanel.jsx")),
    signup: lazy(() => import("./panels/SignupPanel.jsx")),
};

// Copy beside the picture (never inside it): one short headline and one plain sentence.
const PANEL_COPY = {
    login: {
        title: "Pick up where you left off.",
        body: "Say what you need in plain words. Dwim checks you're allowed, does it, and proves it worked.",
    },
    signup: {
        title: "Your workspace is ready in seconds.",
        body: "Sample payments are already inside. Switch roles and see what each one is allowed to do.",
    },
};

const PANE_MIN_H = 360; // the pictures need this much room
const PANE_MAX_H = 560;

/** The quiet right half: a sentence, then an animated product picture that bleeds off the pane's edges. */
function Pane({ panel }) {
    const { resolved } = useTheme();
    const [ref, { w, h }] = usePaneSize();
    const Panel = PANELS[panel] ?? PANELS.login;
    const copy = PANEL_COPY[panel] ?? PANEL_COPY.login;
    const height = Math.min(PANE_MAX_H, Math.max(PANE_MIN_H, h));

    return (
        <aside className="hidden flex-col overflow-hidden bg-secondary lg:flex">
            <div className="grid max-w-md gap-2 px-12 pb-6 pt-14">
                <p className="text-balance text-3xl font-semibold leading-tight tracking-tight">{copy.title}</p>
                <p className="text-muted-foreground">{copy.body}</p>
            </div>
            <div className="relative min-h-[360px] flex-1" aria-hidden="true">
                <div ref={ref} className="absolute inset-0">
                    {w > 0 ? (
                        <Suspense fallback={null}>
                            <Panel width={w} height={height} theme={resolved} />
                        </Suspense>
                    ) : null}
                </div>
            </div>
        </aside>
    );
}

export function AuthLayout({ title, subtitle, children, footer, panel = "login" }) {
    const desktop = useMediaQuery(`(min-width: ${DESKTOP_MIN}px)`);

    return (
        <div className="grid min-h-screen grid-rows-[1fr_auto] bg-background">
            <div className="grid lg:grid-cols-2">
                <main className="flex flex-col px-6 py-5 sm:px-10">
                    <div className="flex items-center justify-between">
                        <Wordmark />
                        <ThemeToggle />
                    </div>
                    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 py-5">
                        <header className="grid gap-1.5">
                            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
                            {subtitle ? <p className="text-muted-foreground">{subtitle}</p> : null}
                        </header>
                        {children}
                        {footer ? <div className="text-center text-sm text-muted-foreground">{footer}</div> : null}
                    </div>
                </main>
                {desktop ? <Pane panel={panel} /> : null}
            </div>
            <PublicFooter compact />
        </div>
    );
}
