import { Check } from "lucide-react";
import { brand } from "@/config/brand.js";
import { Wordmark } from "@/components/Wordmark.jsx";
import { ThemeToggle } from "@/components/theme/ThemeToggle.jsx";
import { PublicFooter } from "@/components/PublicFooter.jsx";

// A small static preview of "plan before it runs": tells the product story beside the form.
const PREVIEW_STEPS = [
    { label: "Open Payments and filter to failed", note: "Allowed" },
    { label: "Open Priya's payment, read the logs", note: "Allowed" },
    { label: "Refund ₹9,200", note: "Needs approval" },
];

function PlanPreview() {
    return (
        <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">You say</p>
            <p className="mt-1 text-lg font-medium leading-snug">"Find why Priya's payment failed, then refund it."</p>
            <div className="my-4 h-px bg-border" />
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Dwim plans</p>
            <ol className="mt-3 grid gap-2.5">
                {PREVIEW_STEPS.map((s, i) => (
                    <li key={s.label} className="flex items-start gap-3 text-sm">
                        <span
                            className={
                                i < 2
                                    ? "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success/15 text-success-ink"
                                    : "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-warning/20 text-warning-ink"
                            }
                            aria-hidden="true"
                        >
                            {i < 2 ? <Check className="size-3" /> : <span className="text-[10px] font-bold">!</span>}
                        </span>
                        <span className="flex-1">
                            {s.label}
                            <span className={i < 2 ? "ml-2 text-success-ink" : "ml-2 text-warning-ink"}>{s.note}</span>
                        </span>
                    </li>
                ))}
            </ol>
        </div>
    );
}

export function AuthLayout({ title, subtitle, children, footer }) {
    return (
        <div className="grid min-h-screen grid-rows-[1fr_auto] bg-background">
            <div className="grid lg:grid-cols-2">
                <main className="flex flex-col px-6 py-8 sm:px-10">
                    <div className="flex items-center justify-between">
                        <Wordmark />
                        <ThemeToggle />
                    </div>
                    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 py-10">
                        <header className="grid gap-1.5">
                            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
                            {subtitle ? <p className="text-muted-foreground">{subtitle}</p> : null}
                        </header>
                        {children}
                        {footer ? <div className="text-center text-sm text-muted-foreground">{footer}</div> : null}
                    </div>
                </main>
                <aside className="hidden flex-col justify-center gap-8 bg-secondary px-12 py-12 lg:flex" aria-hidden="true">
                    <div className="grid max-w-sm gap-2">
                        <p className="text-3xl font-semibold leading-tight tracking-tight">{brand.tagline}</p>
                        <p className="text-muted-foreground">{brand.description}</p>
                    </div>
                    <PlanPreview />
                </aside>
            </div>
            <PublicFooter />
        </div>
    );
}
