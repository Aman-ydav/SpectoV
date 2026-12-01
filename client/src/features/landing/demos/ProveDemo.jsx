import { Badge, Check, Collapse, Icon, Roll, Row, Stage, Text, Window } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import { flatShadows } from "./northwind.jsx";
import "./prove.css";

/**
 * "Prove": it checks its own work.
 *
 * After each step the system reads the real screen back and compares it with what it expected. The
 * first check matches ("expected 5 failed, found 5"). The second does not: "Select all" selected
 * nothing ("expected 5 selected, found 0"). It says so, retries, reads again ("found 5"), and the
 * run ends with a receipt saved to Activity. No hash chain here: the audit tile owns that. ~11s loop.
 */

const NAMES = ["Tanvi Joshi", "Harsh Reddy", "Diya Menon", "Kabir Das", "Saanvi Pillai"];

// s1: 0 idle, 1 reading, 2 verified.  s2: 0 idle, 1 reading, 2 mismatch, 3 retrying, 4 verified.
const initial = { s1: 0, s2: 0, sel: 0, ring: false, receipt: false };
const POSTER = { s1: 2, s2: 4, sel: 5, ring: false, receipt: true };

async function script(a) {
    await a.wait(900);

    // 1. Filter: read the screen back and compare
    a.mark("filter");
    await a.set({ s1: 1 });
    await a.wait(900);
    await a.set({ s1: 2 });
    await a.wait(900);

    // 2. Select all: nothing happens (the first try fails), and it notices
    a.mark("select");
    await a.set({ s2: 1, ring: true });
    await a.wait(700);
    await a.set({ ring: false });
    await a.wait(500);
    a.mark("mismatch");
    await a.set({ s2: 2 }); // expected 5, found 0
    await a.wait(1700);

    // 3. It retries, and reads again
    a.mark("retry");
    await a.set({ s2: 3, ring: true });
    await a.wait(700);
    await a.set({ ring: false });
    for (let i = 1; i <= 5; i++) {
        await a.set({ sel: i });
        await a.wait(110);
    }
    await a.wait(300);
    a.mark("verified");
    await a.set({ s2: 4 });
    await a.wait(800);
    await a.set({ receipt: true });
    await a.wait(2800); // the payoff holds

    // Rewind in place, last change first (a quick reverse stagger)
    await a.set({ receipt: false });
    await a.wait(260);
    for (let i = 4; i >= 0; i--) {
        await a.set({ sel: i });
        await a.wait(60);
    }
    await a.set({ s2: 0 });
    await a.wait(260);
    await a.set({ s1: 0 });
    await a.wait(450);
}

// The text for each state of step 2's read-back
const READ2 = ["", "Reading the screen…", "Expected 5 selected · found 0", "Retrying · reading again…", "Expected 5 selected · found 5"];

export default function ProveDemo({ width, height, theme }) {
    const narrow = width < 600;
    const short = height < 360;
    const G = narrow ? 14 : 28;
    const bleedR = narrow ? 36 : 70;
    const bleedB = short ? -G : 70;
    const win = { left: G, top: G, width: width - G + bleedR, height: height - G + bleedB };
    const rightPad = bleedR + G + 6;

    const mismatch = (s) => s.s2 === 2;
    const badge2 = (s) => (s.s2 === 2 ? { tone: "danger", label: "Mismatch" } : s.s2 === 3 ? { tone: "warning", label: "Retrying" } : s.s2 === 4 ? { tone: "success", label: "Verified" } : { tone: "neutral", label: "Checking" });

    return (
        <Stage
            width={width}
            height={height}
            initial={initial}
            poster={POSTER}
            script={script}
            play="loop"
            tokens={flatShadows(theme)}
            {...stageLook(theme)}
            className="lp-prv"
        >
            {(s) => {
                const b2 = badge2(s);
                return (
                    <Window className="lp-prv-win" title="Payments" style={win}>
                        <div className="lp-prv-body" data-narrow={narrow || undefined} style={{ "--rpad": `${rightPad}px` }}>
                            {/* ── The screen it acts on: five failed payments, and the Select all it presses ── */}
                            <div className="lp-prv-screen">
                                <Text className="lp-prv-title">Failed payments</Text>
                                {narrow ? (
                                    <div className="lp-prv-dots" aria-hidden="true">
                                        {NAMES.map((n, i) => (
                                            <Check key={n} size={16} on={s.sel > i} />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="lp-prv-table">
                                        <div className="lp-prv-all" data-target="all">
                                            <Check size={16} on={s.sel === 5} />
                                            <Text className="lp-prv-all-label">Select all</Text>
                                        </div>
                                        {NAMES.map((n, i) => (
                                            <Row key={n} pad={7} lead={<Check size={16} on={s.sel > i} />} title={n} />
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* ── The read-back ── */}
                            <div className="lp-prv-panel">
                                <div className="lp-prv-step">
                                    <div className="lp-prv-step-head">
                                        <Check size={18} on={s.s1 === 2} pending={s.s1 === 1} />
                                        <Text className="lp-prv-step-title">Apply filter: Failed</Text>
                                    </div>
                                    <Text className="lp-prv-read" data-on={s.s1 > 0 || undefined}>
                                        <Roll variant="fade">{s.s1 === 2 ? "Expected 5 failed · found 5" : "Reading the screen…"}</Roll>
                                    </Text>
                                </div>

                                <div className="lp-prv-step">
                                    <div className="lp-prv-step-head">
                                        <Check size={18} on={s.s2 === 4} pending={s.s2 > 0 && s.s2 < 4} />
                                        <Text className="lp-prv-step-title">Select all failed</Text>
                                        <span className="lp-prv-badge">
                                            <Badge tone={b2.tone} dot>
                                                <Roll variant="fade">{b2.label}</Roll>
                                            </Badge>
                                        </span>
                                    </div>
                                    <Text className="lp-prv-read" data-on={s.s2 > 0 || undefined} data-bad={mismatch(s) || undefined}>
                                        <Roll variant="fade">{READ2[s.s2]}</Roll>
                                    </Text>
                                </div>

                                <Collapse open={s.receipt} reveal="drop">
                                    <div className="lp-prv-receipt">
                                        <Icon name="check" size={14} />
                                        <Text className="lp-prv-receipt-text">Receipt saved to Activity</Text>
                                    </div>
                                </Collapse>
                            </div>
                        </div>
                    </Window>
                );
            }}
        </Stage>
    );
}
