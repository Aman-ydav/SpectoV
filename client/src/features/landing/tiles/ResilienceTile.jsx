import { Connector, Roll, Stage } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import "./resilience.css";

// ResilienceTile: the AI fallback chain as a collection of provider chips. A "Request" pill rides
// the top edge of the active chip. Groq answers "Rate limited", the pill hops to Gemini, which
// answers in 410 ms; OpenRouter and the built-in parser wait their turn. State changes happen on
// the chips themselves (the dot, the status word), never by swapping chips.
//
// Real strings: four provider names, their statuses, "Request".

const PROVIDERS = ["Groq", "Gemini", "OpenRouter", "Built-in parser"];

const initial = { g: "ready", m: "standby", hop: 0, pill: true, hot: false };
const poster = { g: "limited", m: "answered", hop: 1, pill: true, hot: true };

const STATUS = {
    0: { ready: "Ready", limited: "Rate limited" },
    1: { standby: "Standby", answered: "Answered · 410 ms" },
    2: { standby: "Standby" },
    3: { standby: "Last resort" },
};

async function script(a) {
    await a.wait(1300);
    a.mark("limited");
    await a.set({ g: "limited" });
    await a.wait(900);
    a.mark("hop");
    await a.set({ hop: 1, hot: true });
    await a.wait(1050);
    a.mark("answered");
    await a.set({ m: "answered" });
    await a.wait(2600);
    // The request is done: the pill leaves, then the chips settle back in order
    await a.set({ pill: false });
    await a.wait(420);
    await a.set({ m: "standby", hot: false });
    await a.wait(160);
    await a.set({ g: "ready" });
    await a.wait(320);
    await a.snap({ hop: 0 });
    await a.set({ pill: true });
    await a.wait(900);
}

export default function ResilienceTile({ width, height, theme }) {
    const wide = width >= 700;
    const gap = wide ? 36 : 10;
    const chipH = wide ? 78 : 44;
    const side = wide ? 40 : Math.max(20, (width - 420) / 2);
    const chipW = wide ? Math.min(236, (width - side * 2 - gap * 3) / 4) : Math.min(width - 48, 420);
    const left = wide ? side : (width - chipW) / 2;
    const top = wide ? (height - chipH) / 2 + 4 : (height - (chipH * 4 + gap * 3)) / 2;

    const chipBox = (i) => (wide ? { x: left + i * (chipW + gap), y: top } : { x: left, y: top + i * (chipH + gap) });
    const pillAt = (i) => {
        const c = chipBox(i);
        return wide ? { x: c.x + chipW / 2, y: c.y } : { x: c.x + 78, y: c.y };
    };

    return (
        <Stage width={width} height={height} {...stageLook(theme)} initial={initial} poster={poster} script={script} play="loop" className="lt-rsl">
            {(s) => {
                const state = [s.g, s.m, "standby", "standby"];
                const hotLine = (i) => i === 0 && s.hot;
                const p = pillAt(s.hop);

                return (
                    <div className="lt-rsl-root" data-wide={wide || undefined}>
                        {PROVIDERS.map((name, i) => {
                            const c = chipBox(i);
                            return (
                                <div
                                    key={name}
                                    className="lt-rsl-chip"
                                    data-state={state[i]}
                                    data-active={(i === s.hop && s.pill) || undefined}
                                    style={{ left: c.x, top: c.y, width: chipW, height: chipH }}
                                >
                                    <span className="lt-rsl-dot" aria-hidden />
                                    <span className="lt-rsl-text">
                                        <span className="lt-rsl-name">{name}</span>
                                        <span className="lt-rsl-status">
                                            <Roll variant="fade" align={wide ? "start" : "end"}>
                                                {STATUS[i][state[i]]}
                                            </Roll>
                                        </span>
                                    </span>
                                </div>
                            );
                        })}

                        {wide
                            ? PROVIDERS.slice(0, -1).map((_, i) => {
                                  const a = chipBox(i);
                                  const b = chipBox(i + 1);
                                  const y = a.y + chipH / 2;
                                  return <Connector key={i} from={{ x: a.x + chipW + 6, y }} to={{ x: b.x - 6, y }} route="straight" arrow show className={`lt-rsl-line${hotLine(i) ? " lt-rsl-line--hot" : ""}`} />;
                              })
                            : null}

                        <span className="lt-rsl-pill" data-on={s.pill || undefined} style={{ transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)` }}>
                            Request
                        </span>
                    </div>
                );
            }}
        </Stage>
    );
}
