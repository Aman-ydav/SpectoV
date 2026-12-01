import { Badge, Check, Connector, Icon, Stage, States } from "@/stageshow";
import { Undo2 } from "lucide-react";
import { stageLook } from "../stageLook.js";
import "./rollback.css";

// RollbackTile: a three-step run fails on its last step, then the earlier steps are undone.
// One diagram: a chain of marks down the left, an undo arrow looping back up the right.
//
// Real strings: the three steps, the two undo results, and the closing pill.
// Beats: 1 steps tick down the chain, 2 the last one fails, 3 the arrow runs back up and each row
// rolls to its undo result, 4 "Back to how it was" lands and holds, then the story leaves in
// a reverse stagger so the frame returns to its opening picture.

const initial = { a: "idle", b: "idle", c: "idle", l1: false, l2: false, undo: false, pill: false };
const poster = { a: "undone", b: "undone", c: "failed", l1: true, l2: true, undo: true, pill: true };

async function script(a) {
    await a.wait(800);
    a.mark("run");
    await a.set({ a: "pending" });
    await a.wait(560);
    await a.set({ a: "done" });
    await a.set({ l1: true });
    await a.wait(700);
    await a.set({ b: "pending" });
    await a.wait(560);
    await a.set({ b: "done" });
    await a.set({ l2: true });
    await a.wait(700);
    await a.set({ c: "pending" });
    await a.wait(720);
    a.mark("fail");
    await a.set({ c: "failed" });
    await a.wait(850);
    a.mark("undo");
    await a.set({ undo: true });
    await a.wait(420);
    await a.set({ b: "undone" });
    await a.wait(430);
    await a.set({ a: "undone" });
    await a.wait(650);
    a.mark("payoff");
    await a.set({ pill: true });
    await a.wait(2100);
    // Leave in one reverse stagger: pill, then the undo arrow and the chain, then the rows
    await a.set({ pill: false });
    await a.wait(260);
    await a.set({ undo: false, l2: false, c: "idle" });
    await a.wait(110);
    await a.set({ l1: false, b: "idle" });
    await a.wait(110);
    await a.set({ a: "idle" });
    await a.wait(420);
}

function Mark({ state, size }) {
    return (
        <States
            value={state}
            align="center"
            className="lt-roll-mark"
            states={{
                idle: <Check on={false} size={size} />,
                pending: <Check on={false} pending size={size} />,
                done: <Check on size={size} />,
                failed: (
                    <span className="lt-roll-disc lt-roll-disc--fail" style={{ width: size, height: size }}>
                        <Icon name="close" size={size - 8} stroke={2.2} />
                    </span>
                ),
                undone: (
                    <span className="lt-roll-disc lt-roll-disc--undo" style={{ width: size, height: size }}>
                        <Undo2 size={size - 8} strokeWidth={2.2} absoluteStrokeWidth aria-hidden />
                    </span>
                ),
            }}
        />
    );
}

export default function RollbackTile({ width, height, theme }) {
    const roomy = width >= 420;
    const size = roomy ? 22 : 20;
    const inner = Math.min(width - 40, roomy ? 360 : 340);
    const left = (width - inner) / 2;

    return (
        <Stage width={width} height={height} {...stageLook(theme)} initial={initial} poster={poster} script={script} play="loop" className="lt-roll">
            {(s, rect) => {
                const ma = rect("rm-a");
                const mb = rect("rm-b");
                const mc = rect("rm-c");
                const down = (from, to) => ({ x: from.x + from.width / 2, y: from.y + from.height + 3 });
                const up = (to) => ({ x: to.x + to.width / 2, y: to.y - 3 });
                // The undo rail: out of the last row, up the right side, back into the first row
                const xr = left + inner - 7;
                const x0 = xr - 16;
                const r = 9;
                const y1 = ma ? ma.y + ma.height / 2 : 0;
                const y3 = mc ? mc.y + mc.height / 2 : 0;
                const rail = `M${x0} ${y3}H${xr - r}Q${xr} ${y3} ${xr} ${y3 - r}V${y1 + r}Q${xr} ${y1} ${xr - r} ${y1}H${x0}`;
                const head = `M${x0 + 6} ${y1 - 4}L${x0} ${y1}L${x0 + 6} ${y1 + 4}`;

                return (
                    <div className="lt-roll-root" data-roomy={roomy || undefined}>
                        <div className="lt-roll-inner" style={{ width: inner, ["--lt-roll-mark"]: `${size}px` }}>
                            <ol className="lt-roll-list">
                                <li className="lt-roll-row" data-state={s.a}>
                                    <span data-target="rm-a" className="lt-roll-markbox"><Mark state={s.a} size={size} /></span>
                                    <span className="lt-roll-label">
                                        <States value={s.a === "undone" ? "undone" : "ran"} align="start" states={{ ran: "Refund Kavya's ₹1,250", undone: "Refund reversed" }} />
                                    </span>
                                </li>
                                <li className="lt-roll-row" data-state={s.b}>
                                    <span data-target="rm-b" className="lt-roll-markbox"><Mark state={s.b} size={size} /></span>
                                    <span className="lt-roll-label">
                                        <States value={s.b === "undone" ? "undone" : "ran"} align="start" states={{ ran: "Add a note", undone: "Note removed" }} />
                                    </span>
                                </li>
                                <li className="lt-roll-row" data-state={s.c}>
                                    <span data-target="rm-c" className="lt-roll-markbox"><Mark state={s.c} size={size} /></span>
                                    <span className="lt-roll-label">Notify customer</span>
                                </li>
                            </ol>
                            <div className="lt-roll-pill" data-on={s.pill || undefined}>
                                <Badge tone="success" icon={<Icon name="check" size={12} />}>
                                    Back to how it was
                                </Badge>
                            </div>
                        </div>

                        <svg className="lt-roll-undo" width={width} height={height} data-on={s.undo || undefined} aria-hidden>
                            {ma && mc ? (
                                <>
                                    <path className="lt-roll-undo__line" d={rail} pathLength={1} />
                                    <path className="lt-roll-undo__head" d={head} />
                                </>
                            ) : null}
                        </svg>

                        {ma && mb ? <Connector from={down(ma)} to={up(mb)} route="straight" dots="none" show={s.l1} className="lt-roll-link" /> : null}
                        {mb && mc ? <Connector from={down(mb)} to={up(mc)} route="straight" dots="none" show={s.l2} className="lt-roll-link" /> : null}
                    </div>
                );
            }}
        </Stage>
    );
}
