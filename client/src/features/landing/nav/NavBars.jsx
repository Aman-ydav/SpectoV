import { useId, useRef } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/ThemeToggle.jsx";
import { Wordmark } from "@/components/Wordmark.jsx";
import { cn } from "@/lib/utils";
import { DesktopMenus } from "./DesktopMenus.jsx";
import { MobileMenuButton, MobilePanel, useMobileMenu } from "./MobileMenu.jsx";
import { scrollTopIfHome } from "./navActions.js";

/** The logo. Clicking it while already on the landing page scrolls back to the top. */
function Logo({ className }) {
    return (
        <span onClick={scrollTopIfHome} className="inline-flex">
            <Wordmark className={className} />
        </span>
    );
}

/**
 * The header at the top of the page (scrolls away with the page).
 *   >= 768px:  logo | three menu buttons (centred) | theme, Sign in, Get started
 *   <  768px:  logo | theme, Get started, Menu button (the menus become one dropdown)
 */
export function StaticBar() {
    const rootRef = useRef(null);
    const panelId = useId();
    const { open, setOpen, buttonRef } = useMobileMenu(rootRef, { closeOnScroll: true });

    return (
        <header ref={rootRef} className="relative z-40 mx-auto w-full max-w-[1160px] px-5 py-4 md:py-5">
            <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
                <div className="justify-self-start">
                    <Logo />
                </div>
                <nav aria-label="Primary" className="hidden justify-self-center md:block">
                    <DesktopMenus />
                </nav>
                <div className="col-start-3 flex items-center justify-self-end gap-1.5">
                    <ThemeToggle />
                    <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                        <Link to="/login">Sign in</Link>
                    </Button>
                    <Button asChild size="sm">
                        <Link to="/signup">Get started</Link>
                    </Button>
                    <MobileMenuButton open={open} buttonRef={buttonRef} controls={panelId} onClick={() => setOpen((o) => !o)} />
                </div>
            </div>
            <MobilePanel open={open} id={panelId} onClose={() => setOpen(false)} className="absolute inset-x-3 top-full md:hidden" />
        </header>
    );
}

/**
 * The small bar that slides in when you scroll back up (Aceternity "floating navbar", see ui/floating-navbar.jsx).
 * Same pieces as the header, with the logo, and on small screens it is full width with taller touch targets.
 */
export function PillBar({ visible }) {
    const rootRef = useRef(null);
    const panelId = useId();
    const { open, setOpen, buttonRef } = useMobileMenu(rootRef, { forceClosed: !visible });

    return (
        <div ref={rootRef} className="relative w-full md:w-auto">
            <nav
                aria-label="Quick navigation"
                className={cn(
                    "flex h-14 w-full items-center gap-1 rounded-full border border-border bg-background/85 pl-5 pr-2 backdrop-blur-md md:h-auto md:w-auto md:py-1.5 md:pl-4",
                    visible && "pointer-events-auto"
                )}
            >
                <Logo className="text-lg" />
                <div className="ml-2 hidden md:block">
                    <DesktopMenus compact forceClosed={!visible} gap={18} />
                </div>
                <span className="mx-1 hidden h-5 w-px bg-border md:block" aria-hidden="true" />
                <div className="ml-auto flex items-center gap-1 md:ml-0">
                    <ThemeToggle className="size-9 md:size-8" />
                    <Button asChild size="sm" className="rounded-full">
                        <Link to="/signup">Get started</Link>
                    </Button>
                    <MobileMenuButton open={open} buttonRef={buttonRef} controls={panelId} onClick={() => setOpen((o) => !o)} />
                </div>
            </nav>
            <MobilePanel open={open} id={panelId} onClose={() => setOpen(false)} className="absolute inset-x-0 top-full mt-2 md:hidden" />
        </div>
    );
}
