import { Link } from "react-router-dom";
import { BookOpen, HelpCircle, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FloatingNav } from "@/components/ui/floating-navbar.jsx";
import { ThemeToggle } from "@/components/theme/ThemeToggle.jsx";
import { Wordmark } from "@/components/Wordmark.jsx";

export const NAV_ITEMS = [
    { name: "How it works", link: "#how", icon: <BookOpen className="size-4" /> },
    { name: "Trust", link: "#trust", icon: <ShieldCheck className="size-4" /> },
    { name: "FAQ", link: "#faq", icon: <HelpCircle className="size-4" /> },
];

/** Static top bar, plus Aceternity's floating pill that slides in when you scroll back up. */
export function LandingNav() {
    return (
        <>
            <FloatingNav navItems={NAV_ITEMS} />
            <header className="mx-auto flex w-full max-w-[1160px] items-center justify-between gap-3 px-5 py-5">
                <Wordmark />
                <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
                    {NAV_ITEMS.map((item) => (
                        <a key={item.link} href={item.link} className="rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
                            {item.name}
                        </a>
                    ))}
                </nav>
                <div className="flex items-center gap-1.5">
                    <ThemeToggle />
                    <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                        <Link to="/login">Sign in</Link>
                    </Button>
                    <Button asChild size="sm">
                        <Link to="/signup">Get started</Link>
                    </Button>
                </div>
            </header>
        </>
    );
}
