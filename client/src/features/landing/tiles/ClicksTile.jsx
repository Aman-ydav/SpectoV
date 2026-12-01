import { Count, Icon, Roll, Stage } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import "./clicks.css";

// STAT tile: "5 → 1". Five small step chips (what you click by hand to find why a payment failed:
// Payments, search, the Failed filter, open the row, the Logs tab) fold into one "Ask" chip while the
// figure counts 5 → 1. Loop ≈ 8s.
// The loop seam: the finished frame dissolves into a pristine twin that is always on stage (layer B),
// then layer A is reset unseen under it. No blank frame, no data rewinding in view.

const STEPS = ["card", "search", "close", "external", "file"]; // Payments, Search, Failed, Open, Logs

const G0 = { n: 5, lit: 0, folded: false };
const initial = { L: 0, g: G0 };
const poster = { L: 0, g: { n: 1, lit: 5, folded: true } };

async function script(a) {
    await a.wait(900);
    for (let i = 1; i <= STEPS.length; i++) {
        await a.set((s) => ({ g: { ...s.g, lit: i } }));
        await a.wait(170);
    }
    await a.wait(450);
    a.put((s) => ({ g: { ...s.g, folded: true, n: 1 } })); // the chips converge while the figure rolls 5 -> 1
    await a.wait(3900); // roll + the payoff holds
    await a.set({ L: 1 }); // dissolve into the pristine twin
    await a.wait(750);
    await a.snap({ L: 0, g: G0 }); // identical frame: the reset is unseen
    await a.wait(300);
}

function Group({ g, num, off, layer }) {
    return (
        <div className="lt-clk" data-layer={layer} data-off={off || undefined} data-folded={g.folded || undefined} style={{ "--num": `${num}px` }}>
            <div className="lt-clk-chips" aria-hidden>
                {STEPS.map((name, i) => (
                    <span key={name} className="lt-clk-chip" data-lit={g.lit > i || undefined} data-tone={name === "close" ? "danger" : undefined} style={{ "--i": i }}>
                        <Icon name={name} size={16} />
                    </span>
                ))}
                <span className="lt-clk-ask">
                    <Icon name="send" size={14} filled />
                    Ask
                </span>
            </div>
            <div className="lt-clk-figure">
                <Count value={g.n} duration={900} className="lt-clk-num" />
                <span className="lt-clk-unit">
                    <Roll variant="fade">{g.folded ? "sentence" : "steps"}</Roll>
                </span>
            </div>
        </div>
    );
}

export default function ClicksTile({ width, height, theme }) {
    const num = Math.round(Math.min(118, height * 0.5));
    return (
        <Stage width={width} height={height} initial={initial} poster={poster} script={script} play="loop" className="lt-clk-root" {...stageLook(theme)}>
            {(s) => (
                <>
                    <Group g={s.g} num={num} off={s.L === 1} layer="a" />
                    <Group g={G0} num={num} off={s.L === 0} layer="b" />
                </>
            )}
        </Stage>
    );
}
