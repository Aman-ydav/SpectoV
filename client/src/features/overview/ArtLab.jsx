import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useTheme } from "@/components/theme/ThemeProvider.jsx";
import KpiArt from "./art/KpiArt.jsx";
import { ART } from "./art/artLook.js";

/**
 * DEV-ONLY lab (route /lab-dash, absent from production builds): renders one KPI corner picture on a
 * card-coloured square so it can be filmed with Stageshow's film.mjs.
 *   /lab-dash?id=volume|rate|failed|approvals&theme=light|dark
 * Select it with  --select '[data-lab]'
 */
export default function ArtLab() {
    const [q] = useSearchParams();
    const { setPreference } = useTheme();
    const theme = q.get("theme") === "dark" ? "dark" : "light";
    const id = q.get("id") ?? "volume";
    useEffect(() => setPreference(theme), [theme, setPreference]);

    return (
        <main className="min-h-screen bg-background p-6">
            <div data-lab className="overflow-hidden border border-border bg-card" style={{ width: ART.w + 2, height: ART.h + 2 }}>
                <KpiArt kind={id} theme={theme} rate={Number(q.get("rate")) || 0.984} />
            </div>
            <p className="mt-3 font-mono text-xs text-muted-foreground">
                {id} · {ART.w}x{ART.h} · {theme}
            </p>
        </main>
    );
}
