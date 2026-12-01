import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand.js";
import { useTheme } from "@/components/theme/ThemeProvider.jsx";
import { DESKTOP_MIN, DEMO_SLOTS } from "./config.js";
import HeroDemo from "./demos/HeroDemo.jsx";
import { Reveal } from "./Reveal.jsx";
import { useMediaQuery, useWidth } from "./useMeasure.js";

export function HeroSection() {
    const { resolved } = useTheme();
    const desktop = useMediaQuery(`(min-width: ${DESKTOP_MIN}px)`);
    const [ref, width] = useWidth();
    const slot = DEMO_SLOTS.hero;
    const height = desktop ? slot.desktop.h : slot.stack.h;

    return (
        <section className="mx-auto grid w-full max-w-[1160px] items-center gap-10 px-5 pb-16 pt-6 lg:grid-cols-[minmax(0,1fr)_640px] lg:gap-12 lg:pb-24 lg:pt-12">
            <Reveal className="grid gap-6">
                <p className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                    <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
                    An intent layer for payments operations
                </p>
                <h1 className="text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">{brand.tagline}</h1>
                <p className="max-w-md text-lg leading-relaxed text-muted-foreground">{brand.description}</p>
                <div className="flex flex-wrap items-center gap-3">
                    <Button asChild size="lg">
                        <Link to="/signup">
                            Start free <ArrowRight />
                        </Link>
                    </Button>
                    <Button asChild size="lg" variant="outline">
                        <a href="#how">See how it works</a>
                    </Button>
                </div>
                <p className="text-sm text-muted-foreground">No card needed. You get a demo workspace with sample data.</p>
            </Reveal>

            <Reveal delay={0.1}>
                <div className="overflow-hidden rounded-3xl border border-border bg-card" aria-label="Animated demo: Dwim finds why a payment failed">
                    <div ref={ref} style={{ height }}>
                        {width > 0 ? <HeroDemo width={width} height={height} theme={resolved} stacked={!desktop} /> : null}
                    </div>
                </div>
            </Reveal>
        </section>
    );
}
