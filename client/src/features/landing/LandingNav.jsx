import { FloatingNav } from "@/components/ui/floating-navbar.jsx";
import { PillBar, StaticBar } from "./nav/NavBars.jsx";

/**
 * The landing page's navigation: the header at the top, plus the small floating bar that appears when you
 * scroll back up. Both carry the logo and the three expandable menus (see ./nav/).
 */
export function LandingNav() {
    return (
        <>
            <FloatingNav>{({ visible }) => <PillBar visible={visible} />}</FloatingNav>
            <StaticBar />
        </>
    );
}
