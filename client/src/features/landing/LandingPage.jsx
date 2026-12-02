import { useEffect } from "react";
import { PublicFooter } from "@/components/PublicFooter.jsx";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { BentoGrid } from "./BentoGrid.jsx";
import { FaqSection } from "./FaqSection.jsx";
import { FinalCta } from "./FinalCta.jsx";
import { HeroSection } from "./HeroSection.jsx";
import { HowItWorks } from "./HowItWorks.jsx";
import { LandingNav } from "./LandingNav.jsx";
import { TrustStrip } from "./TrustStrip.jsx";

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
                <HowItWorks />
                <BentoGrid />
                <TrustStrip />
                <FaqSection />
                <FinalCta />
            </main>
            <PublicFooter />
        </div>
    );
}
