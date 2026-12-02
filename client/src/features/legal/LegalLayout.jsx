import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { brand } from "@/config/brand.js";
import { PublicFooter } from "@/components/PublicFooter.jsx";
import { Wordmark } from "@/components/Wordmark.jsx";
import { ThemeToggle } from "@/components/theme/ThemeToggle.jsx";
import { usePageTitle } from "@/lib/usePageTitle.js";

/** Shared page for Privacy, Terms and Security: title, version/effective date, readable column. */
export function LegalLayout({ title, summary, children }) {
    usePageTitle(title);
    useEffect(() => {
        window.scrollTo({ top: 0 });
    }, []);
    return (
        <div className="grid min-h-screen grid-rows-[auto_1fr_auto] bg-background">
            <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-6 py-6">
                <Wordmark />
                <div className="flex items-center gap-3">
                    <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-transform duration-200 hover:-translate-x-0.5 hover:text-foreground">
                        <ArrowLeft className="size-4" /> Back
                    </Link>
                    <ThemeToggle />
                </div>
            </header>
            <main className="mx-auto w-full max-w-3xl px-6 pb-16 pt-4">
                <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    Version {brand.legalVersion} · Effective {brand.legalEffective}
                </p>
                {summary ? <p className="mt-6 rounded-2xl border border-border bg-secondary p-4 text-[15px] leading-relaxed">{summary}</p> : null}
                <div className="mt-8 grid gap-8">{children}</div>
            </main>
            <PublicFooter />
        </div>
    );
}

export function LegalSection({ title, children }) {
    return (
        <section className="grid gap-3">
            <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
            <div className="grid gap-3 text-[15px] leading-relaxed text-muted-foreground [&_li]:ml-5 [&_li]:list-disc [&_strong]:font-medium [&_strong]:text-foreground [&_ul]:grid [&_ul]:gap-1.5">
                {children}
            </div>
        </section>
    );
}

export function ContactLine() {
    return (
        <a href={`mailto:${brand.contactEmail}`} className="font-medium text-foreground underline underline-offset-4">
            {brand.contactEmail}
        </a>
    );
}
