import { Link, useLocation } from "react-router-dom";
import { Mail } from "lucide-react";
import { brand } from "@/config/brand.js";
import { GithubMark, LinkedinMark } from "@/components/BrandIcons.jsx";
import { Wordmark } from "@/components/Wordmark.jsx";
import { cn } from "@/lib/utils";
import { useInView } from "@/lib/useInView.js";
import { useReducedMotion } from "@/lib/useReducedMotion.js";

const linkClass =
    "inline-flex w-fit items-center gap-2 text-sm text-muted-foreground transition-[transform,color] duration-200 hover:translate-x-0.5 hover:text-foreground";

// Landing sections. On "/" a plain anchor scrolls; from any other page we go home first
// (LandingPage scrolls to the hash once it has mounted).
const SECTIONS = [
    { hash: "how", label: "How it works" },
    { hash: "trust", label: "Trust" },
    { hash: "faq", label: "FAQ" },
];

const LEGAL = [
    { to: "/privacy", label: "Privacy" },
    { to: "/terms", label: "Terms" },
    { to: "/security", label: "Security" },
];

function SectionLink({ hash, children }) {
    const { pathname } = useLocation();
    if (pathname === "/") {
        return (
            <a href={`#${hash}`} className={linkClass}>
                {children}
            </a>
        );
    }
    return (
        <Link to={`/#${hash}`} className={linkClass}>
            {children}
        </Link>
    );
}

function Column({ title, children }) {
    return (
        <nav aria-label={title} className="grid content-start gap-3">
            <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
            <ul className="grid gap-2.5">{children}</ul>
        </nav>
    );
}

function ExternalLink({ href, children }) {
    return (
        <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {children}
        </a>
    );
}

/** One huge "Dwim", clipped by the bottom edge of the page so ~85% of the letters show. */
function GiantWordmark() {
    const reduced = useReducedMotion();
    const [ref, seen] = useInView();
    const letters = Array.from(brand.name);
    const show = reduced || seen;
    return (
        <div ref={ref} aria-hidden="true" className="giant-wordmark mx-auto w-full max-w-[1400px] select-none px-3 sm:px-5">
            <div className="giant-wordmark__box">
                <span className="giant-wordmark__text">
                    {letters.map((ch, i) => (
                        <span
                            key={i}
                            className="inline-block"
                            style={{
                                transform: show ? "none" : "translateY(55%)",
                                opacity: show ? 1 : 0,
                                transition: reduced ? "none" : `transform 0.9s cubic-bezier(0.22, 0.8, 0.24, 1) ${i * 0.08}s, opacity 0.9s ease ${i * 0.08}s`,
                            }}
                        >
                            {ch}
                        </span>
                    ))}
                </span>
            </div>
        </div>
    );
}

/**
 * Site footer for the landing and legal pages.
 *  - default: link columns, a Connect column and the giant wordmark
 *  - compact: one slim row (used on sign-in / sign-up where a huge footer would crowd the form)
 */
export function PublicFooter({ compact = false }) {
    const year = new Date().getFullYear();

    if (compact) {
        return (
            <footer className="border-t border-border">
                <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-6 py-6 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <Wordmark to={null} className="text-base" />
                        <span className="text-sm text-muted-foreground">{brand.tagline}</span>
                    </div>
                    <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                        {LEGAL.map((l) => (
                            <Link key={l.to} to={l.to} className="text-muted-foreground transition-transform duration-200 hover:-translate-y-0.5 hover:text-foreground">
                                {l.label}
                            </Link>
                        ))}
                        <a href={`mailto:${brand.contactEmail}`} className="text-muted-foreground transition-transform duration-200 hover:-translate-y-0.5 hover:text-foreground">
                            Contact
                        </a>
                    </nav>
                </div>
            </footer>
        );
    }

    return (
        <footer className="relative mt-10 overflow-hidden border-t border-border">
            <div className="mx-auto grid w-full max-w-[1160px] gap-10 px-5 pb-12 pt-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-8">
                <div className="grid content-start gap-4 sm:col-span-2 lg:col-span-1">
                    <Wordmark to={null} className="text-2xl" />
                    <p className="max-w-xs text-[15px] leading-relaxed text-muted-foreground">
                        {brand.tagline} Say what you need; Dwim plans it, checks you're allowed, does it and proves it worked.
                    </p>
                </div>

                <Column title="Product">
                    {SECTIONS.map((s) => (
                        <li key={s.hash}>
                            <SectionLink hash={s.hash}>{s.label}</SectionLink>
                        </li>
                    ))}
                </Column>

                <Column title="Legal">
                    {LEGAL.map((l) => (
                        <li key={l.to}>
                            <Link to={l.to} className={linkClass}>
                                {l.label}
                            </Link>
                        </li>
                    ))}
                </Column>

                <Column title="Connect">
                    <li>
                        <ExternalLink href={brand.social.github}>
                            <GithubMark className="size-4" /> GitHub
                        </ExternalLink>
                    </li>
                    <li>
                        <ExternalLink href={brand.social.linkedin}>
                            <LinkedinMark className="size-4" /> LinkedIn
                        </ExternalLink>
                    </li>
                    <li>
                        <a href={`mailto:${brand.contactEmail}`} className={cn(linkClass)}>
                            <Mail className="size-4" /> Email
                        </a>
                    </li>
                </Column>
            </div>

            <div className="mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-5 text-xs text-muted-foreground">
                <span>
                    © {year} {brand.name}. Demo workspaces use fictional data.
                </span>
                <span>Version {brand.legalVersion} of our terms and privacy notice</span>
            </div>

            <GiantWordmark />
        </footer>
    );
}
