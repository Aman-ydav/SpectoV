import { lazy, useEffect } from "react";
import { PublicFooter } from "@/components/PublicFooter.jsx";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { FaqSection } from "./FaqSection.jsx";
import { FinalCta } from "./FinalCta.jsx";
import { HeroSection } from "./HeroSection.jsx";
import { LandingNav } from "./LandingNav.jsx";
import { LazyOnView } from "./LazyOnView.jsx";
import { TrustStrip } from "./TrustStrip.jsx";

// The two heaviest sections (animated demos and tiles) load when they are about to be seen,
// so the first paint only needs the hero.
const HowItWorks = lazy(() => import("./HowItWorks.jsx").then((m) => ({ default: m.HowItWorks })));
const BentoGrid = lazy(() => import("./BentoGrid.jsx").then((m) => ({ default: m.BentoGrid })));

// Arriving from another page via "/#faq": scroll to that section once the page has laid out.
// (Animated tiles settle in over the first moments, so we nudge a few times.)
function useScrollToHashOnArrival() {
    useEffect(() => {
        const id = decodeURIComponent(window.location.hash.slice(1));
        if (!id) return undefined;
        const go = () => document.getElementById(id)?.scrollIntoView({ block: "start" });
        const timers = [60, 350, 900].map((ms) => setTimeout(go, ms));
        return () => timers.forEach(clearTimeout);
    }, []);
}

export default function LandingPage() {
    usePageTitle("");
    useScrollToHashOnArrival();
    return (
        <div className="min-h-screen bg-background">
            <LandingNav />
            <main>
                <HeroSection />
                <LazyOnView id="how" minHeight={760}>
                    <HowItWorks />
                </LazyOnView>
                <LazyOnView id="trust" minHeight={1500}>
                    <BentoGrid />
                </LazyOnView>
                <TrustStrip />
                <FaqSection />
                <FinalCta />
            </main>
            <PublicFooter />
        </div>
    );
}
