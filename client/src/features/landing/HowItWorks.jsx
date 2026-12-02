import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useTheme } from "@/components/theme/ThemeProvider.jsx";
import { cn } from "@/lib/utils";
import { DESKTOP_MIN, DEMO_SLOTS } from "./config.js";
import DoDemo from "./demos/DoDemo.jsx";
import ProveDemo from "./demos/ProveDemo.jsx";
import UnderstandDemo from "./demos/UnderstandDemo.jsx";
import { Reveal } from "./Reveal.jsx";
import { useMediaQuery, useWidth } from "./useMeasure.js";

const STEPS = [
    {
        id: "understand",
        label: "Understand",
        title: "Say it the way you'd say it to a colleague.",
        body: "Dwim works out what you're after. If something is unclear, like which of three payments you meant, it asks instead of guessing.",
        Demo: UnderstandDemo,
    },
    {
        id: "do",
        label: "Do",
        title: "It does the clicking, on your real screen.",
        body: "The page moves for you: it opens, filters and builds, one step at a time, and checks each one worked before the next.",
        Demo: DoDemo,
    },
    {
        id: "prove",
        label: "Prove",
        title: "Every step is checked, and you get a receipt.",
        body: "Dwim reads the screen and the data back to confirm each result, retries if something is off, and saves a trail you can review.",
        Demo: ProveDemo,
    },
];

const AUTO_MS = 15500; // a bit longer than the longest demo loop, so each story plays through once

/** Three steps with a mini animated demo each. Auto-advances; hover/focus or a click takes over. */
export function HowItWorks() {
    const { resolved } = useTheme();
    const reduced = useReducedMotion();
    const desktop = useMediaQuery(`(min-width: ${DESKTOP_MIN}px)`);
    const [active, setActive] = useState(0);
    const [held, setHeld] = useState(false);
    const [ref, width] = useWidth();
    const timer = useRef(null);

    // The navbar's menu can pick a tab: window.dispatchEvent(new CustomEvent("dwim:how-tab", { detail: "prove" }))
    useEffect(() => {
        const onPick = (e) => {
            const i = STEPS.findIndex((st) => st.id === e.detail);
            if (i >= 0) setActive(i);
        };
        window.addEventListener("dwim:how-tab", onPick);
        return () => window.removeEventListener("dwim:how-tab", onPick);
    }, []);

    useEffect(() => {
        if (held || reduced) return undefined;
        timer.current = setTimeout(() => setActive((a) => (a + 1) % STEPS.length), AUTO_MS);
        return () => clearTimeout(timer.current);
    }, [active, held, reduced]);

    const step = STEPS[active];
    const slot = DEMO_SLOTS[step.id];
    const height = desktop ? slot.desktop.h : slot.stack.h;

    return (
        <section id="how" className="mx-auto w-full max-w-[1160px] scroll-mt-20 px-5 py-16 lg:py-24">
            <Reveal className="grid max-w-2xl gap-3">
                <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Understand. Do. Prove.</h2>
                <p className="text-lg text-muted-foreground">Three things a chat box doesn't do, shown running.</p>
            </Reveal>

            <Reveal delay={0.05} className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_600px] lg:gap-10">
                <div
                    role="tablist"
                    aria-label="How Dwim works"
                    className="grid content-start gap-2"
                    onMouseEnter={() => setHeld(true)}
                    onMouseLeave={() => setHeld(false)}
                    onFocus={() => setHeld(true)}
                    onBlur={() => setHeld(false)}
                >
                    {STEPS.map((s, i) => {
                        const on = i === active;
                        return (
                            <button
                                key={s.id}
                                type="button"
                                role="tab"
                                id={`how-tab-${s.id}`}
                                aria-selected={on}
                                aria-controls="how-panel"
                                onClick={() => setActive(i)}
                                className={cn(
                                    "group relative grid gap-1.5 rounded-2xl border p-5 text-left transition-[transform,border-color,background-color] duration-300 hover:-translate-y-0.5",
                                    on ? "border-foreground/25 bg-card" : "border-transparent hover:bg-card/60"
                                )}
                            >
                                <span className="flex items-center gap-3">
                                    <span className={cn("grid size-7 place-items-center rounded-full border text-xs font-semibold tabular-nums transition-colors", on ? "border-brand bg-brand text-brand-foreground" : "border-border text-muted-foreground")}>
                                        {i + 1}
                                    </span>
                                    <span className="text-lg font-semibold tracking-tight">{s.label}</span>
                                </span>
                                <span className={cn("grid transition-[grid-template-rows,opacity] duration-300", on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                                    <span className="overflow-hidden">
                                        <span className="block pt-1 font-medium">{s.title}</span>
                                        <span className="mt-1.5 block text-[15px] leading-relaxed text-muted-foreground">{s.body}</span>
                                    </span>
                                </span>
                                {on && !reduced ? (
                                    <span className="absolute inset-x-5 bottom-0 h-0.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
                                        <motion.span
                                            key={`${active}-${held}`}
                                            className="block h-full origin-left bg-brand"
                                            initial={{ scaleX: 0 }}
                                            animate={{ scaleX: held ? 0 : 1 }}
                                            transition={{ duration: held ? 0 : AUTO_MS / 1000, ease: "linear" }}
                                        />
                                    </span>
                                ) : null}
                            </button>
                        );
                    })}
                </div>

                <div role="tabpanel" id="how-panel" aria-labelledby={`how-tab-${step.id}`} className="overflow-hidden">
                    <div ref={ref} style={{ height }} className="relative">
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div key={step.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="absolute inset-0">
                                {width > 0 ? <step.Demo width={width} height={height} theme={resolved} stacked={!desktop} /> : null}
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </div>
            </Reveal>
        </section>
    );
}
