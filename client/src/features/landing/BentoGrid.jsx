import { useTheme } from "@/components/theme/ThemeProvider.jsx";
import { cn } from "@/lib/utils";
import { DESKTOP_MIN, TILE_COPY, TILE_SLOTS } from "./config.js";
import AuditTile from "./tiles/AuditTile.jsx";
import ClicksTile from "./tiles/ClicksTile.jsx";
import PermsTile from "./tiles/PermsTile.jsx";
import PlanTile from "./tiles/PlanTile.jsx";
import PrivacyTile from "./tiles/PrivacyTile.jsx";
import ResilienceTile from "./tiles/ResilienceTile.jsx";
import ResumeTile from "./tiles/ResumeTile.jsx";
import RollbackTile from "./tiles/RollbackTile.jsx";
import { Reveal } from "./Reveal.jsx";
import { useMediaQuery, useWidth } from "./useMeasure.js";

/**
 * The trust bento (docs/11-LANDING-STORY.md). 4 columns x 3 rows + a full-width strip on desktop:
 *
 *   [ PLAN  (hero 2x2) ][ clicks ][ perms    ]
 *   [                  ][ privacy ][ rollback ]
 *   [ AUDIT (2x1)      ][ (1x2)   ][ resume   ]
 *   [ RESILIENCE (4x1 strip)                  ]
 *
 * One Stage per tile at its measured native width; tile copy sits outside the picture; one
 * frame (radius, border, copy position) for every tile. Below 1024px it stacks in one column.
 * Hover lifts the tile (no shadows).
 */
const SPECS = [
    { id: "plan", Component: PlanTile, place: "lg:col-start-1 lg:col-span-2 lg:row-start-1 lg:row-span-2" },
    { id: "clicks", Component: ClicksTile, place: "lg:col-start-3 lg:row-start-1" },
    { id: "perms", Component: PermsTile, place: "lg:col-start-4 lg:row-start-1" },
    { id: "privacy", Component: PrivacyTile, place: "lg:col-start-3 lg:row-start-2 lg:row-span-2" },
    { id: "rollback", Component: RollbackTile, place: "lg:col-start-4 lg:row-start-2" },
    { id: "audit", Component: AuditTile, place: "lg:col-start-1 lg:col-span-2 lg:row-start-3" },
    { id: "resume", Component: ResumeTile, place: "lg:col-start-4 lg:row-start-3" },
    { id: "resilience", Component: ResilienceTile, place: "lg:col-span-4 lg:row-start-4" },
];

function Tile({ spec, theme, desktop, index }) {
    const [ref, width] = useWidth();
    const slot = TILE_SLOTS[spec.id];
    const copy = TILE_COPY[spec.id];
    const height = desktop ? slot.desktop.h : slot.stack.h;

    return (
        <Reveal className={cn("min-w-0", spec.place)} delay={Math.min(index, 4) * 0.06}>
            <article
                className="grid h-full grid-rows-[auto_1fr] overflow-hidden rounded-3xl border border-border bg-card transition-transform duration-300 ease-out hover:-translate-y-1 lg:grid-rows-[auto_88px]"
                aria-labelledby={`tile-${spec.id}-title`}
            >
                <div ref={ref} style={{ height }} className="relative overflow-hidden">
                    {width > 0 ? <spec.Component width={width} height={height} theme={theme} stacked={!desktop} /> : null}
                </div>
                <div className="px-6 pb-5 pt-4 lg:overflow-hidden lg:pb-0">
                    <h3 id={`tile-${spec.id}-title`} className="text-[17px] font-semibold leading-snug tracking-tight">
                        {copy.title}
                    </h3>
                    <p className="mt-1 text-sm leading-snug text-muted-foreground">{copy.body}</p>
                </div>
            </article>
        </Reveal>
    );
}

export function BentoGrid() {
    const { resolved } = useTheme();
    const desktop = useMediaQuery(`(min-width: ${DESKTOP_MIN}px)`);

    return (
        <section id="trust" className="mx-auto w-full max-w-[1160px] scroll-mt-20 px-5 py-16 lg:py-24">
            <Reveal className="grid max-w-2xl gap-3">
                <p className="text-sm font-medium text-brand-ink">The trust layer</p>
                <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">A chat box can talk. This can be trusted to act.</h2>
                <p className="text-lg text-muted-foreground">Wiring a prompt to a few buttons is easy. Letting it act safely is the hard part, and it's the part we built.</p>
            </Reveal>

            <div className="mx-auto mt-10 grid max-w-[560px] gap-4 lg:max-w-none lg:grid-cols-4 lg:grid-rows-[320px_320px_320px_264px]">
                {SPECS.map((spec, i) => (
                    <Tile key={spec.id} spec={spec} theme={resolved} desktop={desktop} index={i} />
                ))}
            </div>
        </section>
    );
}
