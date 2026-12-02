"use client";
// Adapted from Aceternity UI "Navbar Menu" (free component). What it keeps: hover a top-level item and a
// panel springs open under the bar, then glides to the next item instead of closing and reopening.
// What we changed:
//   - one shared panel (not one per item) that slides under whichever trigger is active, clamped to the screen
//   - keyboard + screen reader support: buttons with aria-expanded/aria-controls, Arrow keys, Tab into the
//     panel, Esc closes and gives focus back, click outside / Tab away / scroll / route change close it
//   - hover opens for a mouse only; touch and keyboard use click/Enter (so a tap never gets stuck open)
//   - no shadows (house rule), theme tokens instead of hard-coded colours
// The component knows nothing about what is inside a panel: the page passes `renderPanel`.
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

const SPRING = { type: "spring", stiffness: 380, damping: 32, mass: 0.7 };
const CLOSE_DELAY_MS = 160; // lets the pointer cross the small gap between a trigger and its panel

/**
 * @param menus        [{ id, label }] one trigger button per entry
 * @param renderPanel  (menu, { close }) => node, the content of the panel for that menu
 * @param onSelect     (menu) => void, called when a trigger is clicked while its panel was opened by hover
 *                     (so "How it works" is both a menu and a link to its section)
 * @param forceClosed  true while the bar itself is hidden (the floating pill), closes any open panel
 * @param closeOnScroll  close when the page scrolls (the static header stays behind as you scroll)
 * @param panelWidth   preferred panel width in px (shrinks to fit narrow screens, always 12px from the edges)
 * @param gap          space between the bar and the panel in px
 */
export function NavMenu({ menus, renderPanel, onSelect, forceClosed = false, closeOnScroll = true, panelWidth = 680, gap = 12, compact = false, className }) {
    const reduced = useReducedMotion();
    const uid = useId();
    const panelId = `${uid}-panel`;
    const rootRef = useRef(null);
    const panelRef = useRef(null);
    const triggerRefs = useRef({});
    const closeTimer = useRef(null);
    const openedBy = useRef("click"); // "hover" | "click" | "key"
    const [open, setOpen] = useState(null); // null, or { id, left, width, origin }
    const { pathname } = useLocation();

    // Where the panel goes for a given trigger: centred under it, but never within 12px of the screen edge.
    const place = useCallback(
        (id) => {
            const root = rootRef.current;
            const trigger = triggerRefs.current[id];
            if (!root || !trigger) return null;
            const rootBox = root.getBoundingClientRect();
            const box = trigger.getBoundingClientRect();
            const width = Math.min(panelWidth, window.innerWidth - 24);
            const centre = box.left + box.width / 2;
            const left = Math.max(12, Math.min(centre - width / 2, window.innerWidth - 12 - width));
            return { id, width, left: left - rootBox.left, origin: centre - left };
        },
        [panelWidth]
    );

    const clearTimer = () => clearTimeout(closeTimer.current);
    const openMenu = (id, by) => {
        clearTimer();
        openedBy.current = by;
        setOpen(place(id));
    };
    const closeNow = useCallback(() => {
        clearTimeout(closeTimer.current);
        setOpen(null);
    }, []);
    const closeSoon = () => {
        clearTimer();
        closeTimer.current = setTimeout(() => setOpen(null), CLOSE_DELAY_MS);
    };
    const focusFirstItem = () => {
        let tries = 0;
        const attempt = () => {
            const first = panelRef.current?.querySelector("[data-nav-item]");
            if (first) first.focus();
            else if (tries++ < 8) requestAnimationFrame(attempt);
        };
        requestAnimationFrame(attempt);
    };

    // Close from outside the component: bar hidden, route changed, page scrolled, clicked elsewhere, window resized.
    useEffect(() => {
        if (forceClosed) closeNow();
    }, [forceClosed, closeNow]);
    useEffect(() => {
        closeNow();
    }, [pathname, closeNow]);
    useEffect(() => () => clearTimeout(closeTimer.current), []);
    useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = (e) => {
            if (!rootRef.current?.contains(e.target)) closeNow();
        };
        const onResize = () => setOpen((current) => (current ? place(current.id) : current));
        document.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("resize", onResize);
        if (closeOnScroll) window.addEventListener("scroll", closeNow, { passive: true });
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            window.removeEventListener("resize", onResize);
            window.removeEventListener("scroll", closeNow);
        };
    }, [open, closeOnScroll, closeNow, place]);

    const mouseOnly = (fn) => (e) => {
        if (e.pointerType === "mouse") fn();
    };

    const onTriggerClick = (menu, e) => {
        if (open?.id !== menu.id) return openMenu(menu.id, e.detail === 0 ? "key" : "click");
        // Already open. A real click on a trigger that hover opened = "take me there"; otherwise it's a toggle.
        if (e.detail > 0 && openedBy.current === "hover") {
            closeNow();
            onSelect?.(menu);
        } else {
            closeNow();
        }
    };

    const onTriggerKeyDown = (menu, index, e) => {
        const move = (delta) => {
            const next = menus[(index + delta + menus.length) % menus.length];
            triggerRefs.current[next.id]?.focus();
            if (open) openMenu(next.id, "key");
        };
        if (e.key === "ArrowRight") {
            e.preventDefault();
            move(1);
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            move(-1);
        } else if (e.key === "ArrowDown") {
            e.preventDefault();
            openMenu(menu.id, "key");
            focusFirstItem();
        } else if (e.key === "Tab" && !e.shiftKey && open?.id === menu.id) {
            e.preventDefault(); // Tab goes into the open panel instead of skipping past it
            focusFirstItem();
        }
    };

    // Keys inside the panel: Arrow/Home/End walk the items, Shift+Tab on the first item returns to the trigger.
    const onRootKeyDown = (e) => {
        if (!open) return;
        if (e.key === "Escape") {
            e.preventDefault();
            triggerRefs.current[open.id]?.focus();
            closeNow();
            return;
        }
        if (!panelRef.current?.contains(e.target)) return;
        const items = [...panelRef.current.querySelectorAll("[data-nav-item]")];
        const at = items.indexOf(document.activeElement);
        if (e.key === "ArrowDown") {
            e.preventDefault();
            items[(at + 1) % items.length]?.focus();
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            items[(at - 1 + items.length) % items.length]?.focus();
        } else if (e.key === "Home") {
            e.preventDefault();
            items[0]?.focus();
        } else if (e.key === "End") {
            e.preventDefault();
            items[items.length - 1]?.focus();
        } else if (e.key === "Tab" && e.shiftKey && at === 0) {
            e.preventDefault();
            triggerRefs.current[open.id]?.focus();
        }
    };

    // Tabbing out of the whole menu closes it. (A null relatedTarget is a click on plain text: ignore it.)
    const onRootBlur = (e) => {
        if (e.relatedTarget && !rootRef.current?.contains(e.relatedTarget)) closeNow();
    };

    const menu = open ? menus.find((m) => m.id === open.id) : null;
    const enter = reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 };
    const exit = reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 };

    return (
        <div
            ref={rootRef}
            className={cn("relative flex items-center gap-1", className)}
            onPointerEnter={mouseOnly(clearTimer)}
            onPointerLeave={mouseOnly(closeSoon)}
            onKeyDown={onRootKeyDown}
            onBlur={onRootBlur}
        >
            {menus.map((m, index) => {
                const isOpen = open?.id === m.id;
                return (
                    <button
                        key={m.id}
                        ref={(el) => {
                            triggerRefs.current[m.id] = el;
                        }}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? panelId : undefined}
                        data-state={isOpen ? "open" : "closed"}
                        onPointerEnter={mouseOnly(() => openMenu(m.id, "hover"))}
                        onClick={(e) => onTriggerClick(m, e)}
                        onKeyDown={(e) => onTriggerKeyDown(m, index, e)}
                        className={cn(
                            "group inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-sm font-medium text-muted-foreground transition-[color,background-color,transform] duration-200 hover:-translate-y-px hover:bg-secondary hover:text-foreground data-[state=open]:bg-secondary data-[state=open]:text-foreground",
                            compact && "px-3"
                        )}
                    >
                        {m.label}
                        <ChevronDown aria-hidden="true" className="size-3.5 transition-transform duration-300 group-data-[state=open]:rotate-180" />
                    </button>
                );
            })}

            <AnimatePresence>
                {open && menu ? (
                    <motion.div
                        key="panel"
                        id={panelId}
                        role="region"
                        aria-label={menu.label}
                        initial={{ ...enter, left: open.left }}
                        animate={{ opacity: 1, y: 0, scale: 1, left: open.left }}
                        exit={exit}
                        transition={reduced ? { duration: 0 } : SPRING}
                        style={{ width: open.width, paddingTop: gap, transformOrigin: `${open.origin}px 0px` }}
                        className="absolute top-full z-50"
                    >
                        {/* the padding above is a transparent bridge so the pointer can cross the gap without closing the panel */}
                        <motion.div ref={panelRef} layout="size" transition={reduced ? { duration: 0 } : SPRING} className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground">
                            <AnimatePresence mode="wait" initial={false}>
                                <motion.div
                                    key={menu.id}
                                    initial={reduced ? { opacity: 0 } : { opacity: 0, x: 10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={reduced ? { opacity: 0 } : { opacity: 0, x: -10 }}
                                    transition={{ duration: reduced ? 0 : 0.14 }}
                                >
                                    {renderPanel(menu, { close: closeNow })}
                                </motion.div>
                            </AnimatePresence>
                        </motion.div>
                    </motion.div>
                ) : null}
            </AnimatePresence>
        </div>
    );
}
