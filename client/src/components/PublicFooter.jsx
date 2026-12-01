import { Link } from "react-router-dom";
import { brand } from "@/config/brand.js";
import { Wordmark } from "@/components/Wordmark.jsx";

const links = [
    { to: "/privacy", label: "Privacy" },
    { to: "/terms", label: "Terms" },
    { to: "/security", label: "Security" },
];

export function PublicFooter() {
    return (
        <footer className="border-t border-border">
            <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-6 py-8 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                    <Wordmark to={null} className="text-base" />
                    <span className="text-sm text-muted-foreground">{brand.tagline}</span>
                </div>
                <nav aria-label="Legal" className="flex items-center gap-5 text-sm">
                    {links.map((l) => (
                        <Link
                            key={l.to}
                            to={l.to}
                            className="text-muted-foreground transition-transform duration-200 hover:-translate-y-0.5 hover:text-foreground"
                        >
                            {l.label}
                        </Link>
                    ))}
                    <a
                        href={`mailto:${brand.contactEmail}`}
                        className="text-muted-foreground transition-transform duration-200 hover:-translate-y-0.5 hover:text-foreground"
                    >
                        Contact
                    </a>
                </nav>
            </div>
        </footer>
    );
}
