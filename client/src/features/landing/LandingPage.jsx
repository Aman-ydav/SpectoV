import { PublicFooter } from "@/components/PublicFooter.jsx";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { BentoGrid } from "./BentoGrid.jsx";
import { FaqSection } from "./FaqSection.jsx";
import { FinalCta } from "./FinalCta.jsx";
import { HeroSection } from "./HeroSection.jsx";
import { HowItWorks } from "./HowItWorks.jsx";
import { LandingNav } from "./LandingNav.jsx";
import { TrustStrip } from "./TrustStrip.jsx";

export default function LandingPage() {
    usePageTitle("");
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
