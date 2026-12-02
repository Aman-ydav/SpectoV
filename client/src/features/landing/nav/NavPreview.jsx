import { lazy, Suspense } from "react";

// The animated pieces shown on the right of a menu panel. They are the same components the page uses
// further down (demos and trust tiles), each given the picture size of the panel's slot. They are loaded
// the first time a panel opens and unmounted when it closes, so nothing animates while the menu is shut.
const PIECES = {
    "demo:understand": lazy(() => import("../demos/UnderstandDemo.jsx")),
    "demo:do": lazy(() => import("../demos/DoDemo.jsx")),
    "demo:prove": lazy(() => import("../demos/ProveDemo.jsx")),
    "tile:plan": lazy(() => import("../tiles/PlanTile.jsx")),
    "tile:perms": lazy(() => import("../tiles/PermsTile.jsx")),
    "tile:privacy": lazy(() => import("../tiles/PrivacyTile.jsx")),
    "tile:rollback": lazy(() => import("../tiles/RollbackTile.jsx")),
    "tile:audit": lazy(() => import("../tiles/AuditTile.jsx")),
    "tile:resume": lazy(() => import("../tiles/ResumeTile.jsx")),
};

export function NavPreview({ preview, width, height, theme }) {
    const Piece = PIECES[`${preview.kind}:${preview.id}`];
    if (!Piece) return null;
    return (
        <Suspense fallback={<div className="size-full animate-pulse bg-secondary/60" aria-hidden="true" />}>
            <Piece width={width} height={height} theme={theme} stacked />
        </Suspense>
    );
}
