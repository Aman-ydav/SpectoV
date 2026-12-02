import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useTheme } from "@/components/theme/ThemeProvider.jsx";
import { DEMO_SLOTS, TILE_SLOTS } from "./config.js";
import AuditTile from "./tiles/AuditTile.jsx";
import ClicksTile from "./tiles/ClicksTile.jsx";
import PermsTile from "./tiles/PermsTile.jsx";
import PlanTile from "./tiles/PlanTile.jsx";
import PrivacyTile from "./tiles/PrivacyTile.jsx";
import ResilienceTile from "./tiles/ResilienceTile.jsx";
import ResumeTile from "./tiles/ResumeTile.jsx";
import RollbackTile from "./tiles/RollbackTile.jsx";
import DoDemo from "./demos/DoDemo.jsx";
import HeroDemo from "./demos/HeroDemo.jsx";
import ProveDemo from "./demos/ProveDemo.jsx";
import UnderstandDemo from "./demos/UnderstandDemo.jsx";
import { AUTH_LAB } from "@/features/auth/panels/lab.js"; // the login/signup panels (dev lab only)

export const REGISTRY = {
    plan: PlanTile, clicks: ClicksTile, perms: PermsTile, privacy: PrivacyTile,
    rollback: RollbackTile, audit: AuditTile, resume: ResumeTile, resilience: ResilienceTile,
    hero: HeroDemo, understand: UnderstandDemo, do: DoDemo, prove: ProveDemo,
};

/**
 * DEV-ONLY lab (route /lab, absent from production builds): renders one tile or demo at an exact
 * size and theme so it can be filmed with Stageshow's film.mjs and inspected in isolation.
 *
 *   /lab?id=plan&mode=desktop&theme=dark          (slot size from config.js)
 *   /lab?id=clicks&mode=stack&w=330&theme=light   (single-column width 330)
 *   /lab?id=audit&w=550&h=230                     (explicit size)
 * Select the picture with  --select '[data-lab]'
 */
export default function TileLab() {
    const [q] = useSearchParams();
    const { setPreference } = useTheme();
    const id = q.get("id") ?? "plan";
    const mode = q.get("mode") === "stack" ? "stack" : "desktop";
    const theme = q.get("theme") === "dark" ? "dark" : "light";
    useEffect(() => setPreference(theme), [theme, setPreference]);

    const Comp = REGISTRY[id] ?? AUTH_LAB[id]?.Comp;
    const slot = TILE_SLOTS[id] ?? DEMO_SLOTS[id] ?? AUTH_LAB[id]?.slot;
    if (!Comp || !slot) return <p className="p-6 text-sm">Unknown id "{id}". Try: {Object.keys(REGISTRY).join(", ")}</p>;

    const w = Number(q.get("w")) || (mode === "desktop" ? slot.desktop.w : 358);
    const h = Number(q.get("h")) || (mode === "desktop" ? slot.desktop.h : slot.stack.h);

    return (
        <main className="min-h-screen bg-background p-6">
            <div data-lab className={`overflow-hidden rounded-3xl border border-border ${AUTH_LAB[id] ? "bg-secondary" : "bg-card"}`} style={{ width: w + 2, height: h + 2 }}>
                <Comp width={w} height={h} theme={theme} stacked={mode === "stack"} />
            </div>
            <p className="mt-3 font-mono text-xs text-muted-foreground">
                {id} · {mode} · {w}x{h} · {theme}
            </p>
        </main>
    );
}
