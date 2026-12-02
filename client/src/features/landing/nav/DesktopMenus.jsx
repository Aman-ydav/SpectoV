import { Suspense, lazy, useEffect } from "react";
import { NavMenu } from "@/components/ui/navbar-menu.jsx";
import { useTheme } from "@/components/theme/ThemeProvider.jsx";
import { MENUS } from "./navConfig.js";
import { goToSection } from "./navActions.js";

// The panel (and the pictures inside it) load the first time a menu opens; the idle prefetch below
// fetches them a moment after the page settles so the first hover doesn't wait.
const loadPanel = () => import("./NavPanel.jsx");
const NavPanel = lazy(loadPanel);

function PanelSkeleton() {
    return <div className="h-[310px] animate-pulse bg-secondary/40" aria-hidden="true" />;
}

/** How it works / Trust / FAQ as three expandable buttons (desktop). Used by both the header and the floating pill. */
export function DesktopMenus({ compact = false, forceClosed = false, gap = 12 }) {
    const { resolved } = useTheme();

    useEffect(() => {
        const t = setTimeout(loadPanel, 1800);
        return () => clearTimeout(t);
    }, []);

    return (
        <NavMenu
            menus={MENUS}
            compact={compact}
            forceClosed={forceClosed}
            gap={gap}
            onSelect={(menu) => goToSection(menu.hash)}
            renderPanel={(menu, { close }) => (
                <Suspense fallback={<PanelSkeleton />}>
                    <NavPanel
                        menu={menu}
                        theme={resolved}
                        onSelect={(m, item) => {
                            close();
                            goToSection(m.hash, item?.tab);
                        }}
                    />
                </Suspense>
            )}
        />
    );
}
