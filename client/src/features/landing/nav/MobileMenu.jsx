import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MENUS } from "./navConfig.js";
import { goToSection } from "./navActions.js";

/**
 * Open/close state for the small-screen menu. It closes when you tap outside it, press Esc, leave the page,
 * rotate/resize to a wide screen, scroll (static header only) or when the bar that owns it hides (floating pill).
 * `rootRef` = the element that contains both the Menu button and the panel.
 */
export function useMobileMenu(rootRef, { forceClosed = false, closeOnScroll = false } = {}) {
    const [open, setOpen] = useState(false);
    const buttonRef = useRef(null);
    const { pathname } = useLocation();

    useEffect(() => {
        if (forceClosed) setOpen(false);
    }, [forceClosed]);
    useEffect(() => {
        setOpen(false);
    }, [pathname]);

    useEffect(() => {
        if (!open) return undefined;
        const close = () => setOpen(false);
        const onPointerDown = (e) => {
            if (!rootRef.current?.contains(e.target)) close();
        };
        const onKeyDown = (e) => {
            if (e.key !== "Escape") return;
            close();
            buttonRef.current?.focus();
        };
        const wide = window.matchMedia("(min-width: 768px)");
        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        wide.addEventListener("change", close);
        if (closeOnScroll) window.addEventListener("scroll", close, { passive: true });
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
            wide.removeEventListener("change", close);
            window.removeEventListener("scroll", close);
        };
    }, [open, closeOnScroll, rootRef]);

    return { open, setOpen, buttonRef };
}

/** The "Menu" button shown below 768px (hamburger that turns into a cross). */
export function MobileMenuButton({ open, onClick, buttonRef, controls, className }) {
    return (
        <Button
            ref={buttonRef}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls={open ? controls : undefined}
            onClick={onClick}
            className={cn("relative size-9 md:hidden", className)}
        >
            <Menu className={cn("absolute size-5 transition-all duration-300", open ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100")} />
            <X className={cn("absolute size-5 transition-all duration-300", open ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0")} />
        </Button>
    );
}

function Section({ menu, expanded, onToggle, onPick }) {
    const uid = useId();
    return (
        <div className="border-b border-border last:border-b-0">
            <button
                type="button"
                aria-expanded={expanded}
                aria-controls={`${uid}-list`}
                onClick={onToggle}
                className="flex min-h-12 w-full items-center justify-between rounded-lg px-3 text-left text-base font-medium"
            >
                {menu.label}
                <ChevronDown aria-hidden="true" className={cn("size-4 text-muted-foreground transition-transform duration-300", expanded && "rotate-180")} />
            </button>
            <div id={`${uid}-list`} className={cn("grid transition-[grid-template-rows,opacity] duration-300", expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                <ul className="min-h-0 overflow-hidden" inert={!expanded}>
                    {menu.items.map((item) => (
                        <li key={item.id}>
                            <a
                                href={menu.hash}
                                onClick={(e) => {
                                    e.preventDefault();
                                    onPick(menu, item);
                                }}
                                className="grid gap-0.5 rounded-lg px-3 py-2.5 transition-colors hover:bg-secondary"
                            >
                                <span className="text-[15px] font-medium leading-snug">{item.title}</span>
                                {item.text ? <span className="text-sm leading-snug text-muted-foreground">{item.text}</span> : null}
                            </a>
                        </li>
                    ))}
                    <li className="pb-2">
                        <a
                            href={menu.hash}
                            onClick={(e) => {
                                e.preventDefault();
                                onPick(menu, null);
                            }}
                            className="block rounded-lg px-3 py-2 text-sm font-medium text-brand-ink"
                        >
                            {menu.cta}
                        </a>
                    </li>
                </ul>
            </div>
        </div>
    );
}

/** The dropdown under the bar on small screens: the three sections as expandable lists, then Sign in / Get started. */
export function MobilePanel({ open, id, onClose, className }) {
    const reduced = useReducedMotion();
    const [expanded, setExpanded] = useState(null);

    // start collapsed every time it opens
    useEffect(() => {
        if (!open) setExpanded(null);
    }, [open]);

    const pick = (menu, item) => {
        onClose();
        goToSection(menu.hash, item?.tab);
    };

    return (
        <AnimatePresence>
            {open ? (
                <motion.div
                    id={id}
                    role="region"
                    aria-label="Menu"
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                    transition={{ duration: reduced ? 0 : 0.2, ease: [0.22, 0.8, 0.24, 1] }}
                    style={{ transformOrigin: "top right" }}
                    className={cn("pointer-events-auto z-50 flex max-h-[calc(100dvh-6.5rem)] flex-col rounded-2xl border border-border bg-card p-2 text-card-foreground", className)}
                >
                    {/* the sections scroll if they are long; Sign in / Get started stay pinned at the bottom */}
                    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                        {MENUS.map((menu) => (
                            <Section key={menu.id} menu={menu} expanded={expanded === menu.id} onToggle={() => setExpanded((cur) => (cur === menu.id ? null : menu.id))} onPick={pick} />
                        ))}
                    </div>
                    <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-border p-2 pt-3">
                        <Button asChild variant="outline" size="lg" onClick={onClose}>
                            <Link to="/login">Sign in</Link>
                        </Button>
                        <Button asChild size="lg" onClick={onClose}>
                            <Link to="/signup">Get started</Link>
                        </Button>
                    </div>
                </motion.div>
            ) : null}
        </AnimatePresence>
    );
}
