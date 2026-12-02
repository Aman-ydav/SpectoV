import { Fragment } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand.js";
import { useTheme } from "@/components/theme/ThemeProvider.jsx";
import { DESKTOP_MIN, DEMO_SLOTS } from "./config.js";
import HeroDemo from "./demos/HeroDemo.jsx";
import { Reveal } from "./Reveal.jsx";
import { useMediaQuery, useWidth } from "./useMeasure.js";

const EASE = [0.22, 0.8, 0.24, 1];
const WORDS = brand.tagline.split(" "); // "Do", "what", "I", "mean.", "Safely."

// Short words (Do, I, a, to) stay glued to the word after them, so lines break as
// "Do what / I mean. / Safely." and never strand a lone "I" at the end of a line.
const GROUPS = (() => {
    const groups = [];
    let glue = false;
    for (const word of WORDS) {
        if (glue) groups[groups.length - 1].push(word);
        else groups.push([word]);
        glue = word.replace(/\W/g, "").length <= 2;
    }
    return groups;
})();

/** One word of the headline: rises out of a mask while its blur clears. */
function Word({ children, index, reduced }) {
    return (
        <span className="inline-block overflow-hidden pb-[0.12em] align-bottom [margin-bottom:-0.12em]">
            <motion.span
                className="inline-block"
                initial={reduced ? false : { y: "108%", opacity: 0, filter: "blur(10px)" }}
                animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                transition={{ duration: 0.85, delay: 0.1 + index * 0.1, ease: EASE }}
            >
                {children}
            </motion.span>
        </span>
    );
}

/** The last word gets a saffron stroke that draws itself underneath. */
function Underlined({ children, index, reduced }) {
    return (
        <span className="relative inline-block">
            <Word index={index} reduced={reduced}>
                {children}
            </Word>
            <svg
                viewBox="0 0 300 16"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-[0.1em] left-0 h-[0.16em] w-full overflow-visible"
            >
                <motion.path
                    d="M3 11 C 50 3, 105 14, 158 7 S 252 5, 297 9"
                    fill="none"
                    stroke="var(--brand)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                    initial={reduced ? false : { pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.8, delay: 0.1 + index * 0.1 + 0.65, ease: EASE }}
                />
            </svg>
        </span>
    );
}

function Rise({ delay, reduced, className, children }) {
    return (
        <motion.div
            className={className}
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay, ease: EASE }}
        >
            {children}
        </motion.div>
    );
}

export function HeroSection() {
    const { resolved } = useTheme();
    const reduced = useReducedMotion();
    const desktop = useMediaQuery(`(min-width: ${DESKTOP_MIN}px)`);
    const [ref, width] = useWidth();
    const slot = DEMO_SLOTS.hero;
    const height = desktop ? slot.desktop.h : slot.stack.h;
    const last = WORDS.length - 1;
    let index = -1;

    return (
        <section className="mx-auto grid w-full max-w-[1160px] grid-cols-1 items-center gap-10 px-5 pb-16 pt-6 lg:grid-cols-[minmax(380px,1fr)_minmax(0,640px)] lg:gap-12 lg:pb-24 lg:pt-12">
            {/* The column is a size container: the headline scales with its width (cqw), so it fills the column at every viewport without overflowing. */}
            <div className="grid min-w-0 gap-7 [container-type:inline-size]">
                <h1 className="text-[clamp(3.5rem,21cqw,6rem)] font-semibold leading-[0.98] tracking-[-0.045em]" aria-label={brand.tagline}>
                    <span aria-hidden="true">
                        {GROUPS.map((group, g) => (
                            <Fragment key={g}>
                                <span className="whitespace-nowrap">
                                    {group.map((w, k) => {
                                        index += 1;
                                        const i = index;
                                        return (
                                            <span key={`${w}-${i}`}>
                                                {i === last ? (
                                                    <Underlined index={i} reduced={reduced}>
                                                        {w}
                                                    </Underlined>
                                                ) : (
                                                    <Word index={i} reduced={reduced}>
                                                        {w}
                                                    </Word>
                                                )}
                                                {k < group.length - 1 ? " " : null}
                                            </span>
                                        );
                                    })}
                                </span>
                                {/* The space between groups sits OUTSIDE the nowrap spans: it is the only place a line may break. */}
                                {g < GROUPS.length - 1 ? " " : null}
                            </Fragment>
                        ))}
                    </span>
                </h1>
                <Rise delay={0.95} reduced={reduced}>
                    <p className="max-w-md text-lg leading-relaxed text-muted-foreground">{brand.description}</p>
                </Rise>
                <Rise delay={1.1} reduced={reduced} className="flex flex-wrap items-center gap-3">
                    <Button asChild size="lg" className="group">
                        <Link to="/signup">
                            Start free <ArrowRight className="transition-transform duration-200 group-hover:translate-x-1" />
                        </Link>
                    </Button>
                    <Button asChild size="lg" variant="ghost">
                        <Link to="/login">Sign in</Link>
                    </Button>
                </Rise>
                <Rise delay={1.2} reduced={reduced}>
                    <p className="text-sm text-muted-foreground">No card needed. You get a demo workspace with sample data.</p>
                </Rise>
            </div>

            <Reveal delay={0.15} className="min-w-0">
                <div ref={ref} style={{ height }} className="relative overflow-hidden" role="img" aria-label="Animated demo: Dwim finds why a payment failed">
                    {width > 0 ? <HeroDemo width={width} height={height} theme={resolved} stacked={!desktop} /> : null}
                </div>
            </Reveal>
        </section>
    );
}
