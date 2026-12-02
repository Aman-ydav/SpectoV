import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { TILE_SLOTS } from "../config.js";
import { PREVIEW_SIZE } from "./navConfig.js";
import { NavPreview } from "./NavPreview.jsx";

/**
 * The inside of one desktop menu panel: a list on the left, and on the right a picture (or, for the FAQ,
 * the answer) that follows whichever item is hovered or focused.
 *
 * `activeId` follows the pointer at once (the highlighted row), while `shownId` trails it by a moment, so
 * sweeping the pointer down the list doesn't start and stop a Stageshow animation for every row it crosses.
 */
export default function NavPanel({ menu, theme, onSelect }) {
    const reduced = useReducedMotion();
    const [activeId, setActiveId] = useState(menu.items[0].id);
    const [shownId, setShownId] = useState(menu.items[0].id);

    useEffect(() => {
        const t = setTimeout(() => setShownId(activeId), reduced ? 0 : 70);
        return () => clearTimeout(t);
    }, [activeId, reduced]);

    const shown = menu.items.find((i) => i.id === shownId) ?? menu.items[0];
    // Each tile is shown at the height it was designed for (its single-column height), so the picture frame
    // resizes smoothly from item to item, centred beside the list. The panel's own height follows the list.
    const boxHeight = shown.preview?.kind === "tile" ? TILE_SLOTS[shown.preview.id].stack.h : PREVIEW_SIZE.h;
    const isFaq = menu.id === "faq";

    return (
        <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-4 p-4">
            <ul className="grid content-start gap-1" aria-label={menu.label}>
                {menu.items.map((item) => {
                    const Icon = item.icon;
                    const on = item.id === activeId;
                    return (
                        <li key={item.id}>
                            <a
                                href={menu.hash}
                                data-nav-item
                                data-active={on}
                                aria-current={on ? "true" : undefined}
                                onClick={(e) => {
                                    e.preventDefault();
                                    onSelect(menu, item);
                                }}
                                onPointerEnter={() => setActiveId(item.id)}
                                onFocus={() => setActiveId(item.id)}
                                className="group flex items-start gap-3 rounded-xl p-2.5 transition-[background-color,transform] duration-200 hover:translate-x-0.5 data-[active=true]:bg-secondary"
                            >
                                {Icon ? (
                                    <span
                                        className={cn(
                                            "grid size-8 shrink-0 place-items-center rounded-lg transition-colors duration-200",
                                            on ? "bg-brand text-brand-foreground" : "bg-secondary text-foreground"
                                        )}
                                    >
                                        <Icon className="size-4" aria-hidden="true" />
                                    </span>
                                ) : null}
                                <span className="grid gap-0.5">
                                    <span className="text-sm font-semibold leading-snug">{item.title}</span>
                                    {item.text ? <span className="text-[13px] leading-snug text-muted-foreground">{item.text}</span> : null}
                                </span>
                            </a>
                        </li>
                    );
                })}
                <li>
                    <a
                        href={menu.hash}
                        data-nav-item
                        onClick={(e) => {
                            e.preventDefault();
                            onSelect(menu, null);
                        }}
                        className="group mt-1 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-brand-ink"
                    >
                        {menu.cta}
                        <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </a>
                </li>
            </ul>

            <motion.div
                className="relative self-center overflow-hidden rounded-xl border border-border bg-background"
                style={{ width: PREVIEW_SIZE.w }}
                initial={false}
                animate={{ height: boxHeight }}
                transition={{ duration: reduced ? 0 : 0.25, ease: [0.22, 0.8, 0.24, 1] }}
            >
                <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                        key={shown.id}
                        className="absolute inset-0"
                        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                        transition={{ duration: reduced ? 0 : 0.16 }}
                    >
                        {isFaq ? (
                            <div className="grid h-full content-start gap-2 p-5">
                                <p className="text-sm font-semibold leading-snug">{shown.title}</p>
                                <p className="text-[15px] leading-relaxed text-muted-foreground">{shown.answer}</p>
                            </div>
                        ) : (
                            <NavPreview preview={shown.preview} width={PREVIEW_SIZE.w - 2} height={boxHeight - 2} theme={theme} />
                        )}
                    </motion.div>
                </AnimatePresence>
            </motion.div>
        </div>
    );
}
