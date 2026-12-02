import { useMemo } from "react";
import { Badge, Bar, Camera, Check, Collapse, Icon, Roll, Row, Segmented, Stage, Text } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import { CAM, FEATHER, PAD, makeLook } from "./camera.js";
import "./prove.css";

/**
 * "Prove": it checks its own work.
 *
 * Content only, no window. Dwim presses the Failed filter on the real screen and reads the screen
 * back: "Expected 5 failed · found 5". Then it presses Select all, and nothing happens: it reads
 * "Expected 5 selected · found 0", says so, retries, and reads again: found 5. The run ends with a
 * receipt saved to Activity. The camera leans in on every press and every readout, then pulls out.
 * No hash chain here: the audit tile owns that. ~13s loop.
 */

// `ok` rows are succeeded payments: they leave when the Failed filter is on
const ROWS = [
    { n: "Meera Kapoor", ok: true },
    { n: "Tanvi Joshi" },
    { n: "Harsh Reddy" },
    { n: "Rahul Das", ok: true },
    { n: "Diya Menon" },
    { n: "Kabir Das" },
    { n: "Karan Shah", ok: true },
    { n: "Saanvi Pillai" },
];

// filt: 0 All, 1 Failed.  s1: 0 idle, 1 reading, 2 verified.
// s2: 0 idle, 1 reading, 2 mismatch, 3 retrying, 4 verified.  sel: failed rows ticked (0-5).
const initial = { filt: 0, s1: 0, s2: 0, sel: 0, receipt: false, focus: null };
const POSTER = { filt: 1, s1: 2, s2: 4, sel: 5, receipt: true, focus: null };

const READ1 = ["", "Reading the screen…", "Expected 5 failed · found 5"];
const READ2 = ["", "Reading the screen…", "Expected 5 selected · found 0", "Retrying · reading again…", "Expected 5 selected · found 5"];

function makeScript(W, H) {
    return async function script(a) {
        const look = makeLook(a, W, H);
        await a.wait(600);

        // 1. Dwim presses the Failed filter and reads the screen back
        a.mark("filter");
        await a.set({ focus: look("step1", 1.4, { ax: 0.2, ay: 0.3 }) });
        await a.wait(CAM + 50);
        await a.click({ at: "seg-1", x: 0.8, y: 0.62 });
        await a.set({ filt: 1, s1: 1 });
        await a.wait(750);
        await a.set({ s1: 2 }); // Expected 5 failed · found 5
        await a.wait(850);

        // 2. It presses Select all, and nothing happens: it reads the screen and notices
        a.mark("select");
        await a.set({ focus: look("step2", 1.45, { ax: 0.1, ay: 0.2 }) });
        await a.wait(CAM + 50);
        await a.click({ at: "all", x: 0.8, y: 0.6 });
        await a.set({ s2: 1 });
        await a.wait(650);
        a.mark("mismatch");
        await a.set({ s2: 2, focus: look("step2", 1.55, { ax: 0.5, ay: 0.75 }) }); // Expected 5 selected · found 0
        await a.wait(CAM + 600);

        // 3. It retries, and reads again
        a.mark("retry");
        await a.set({ s2: 3, focus: look("step2", 1.45, { ax: 0.1, ay: 0.2 }) });
        await a.wait(CAM + 50);
        await a.click({ at: "all", x: 0.8, y: 0.6 });
        for (let i = 1; i <= 5; i++) {
            await a.set({ sel: i });
            await a.wait(105);
        }
        await a.wait(300);
        a.mark("verified");
        await a.set({ s2: 4 }); // Expected 5 selected · found 5
        await a.wait(800);

        // 4. The receipt, and the whole picture holds
        a.mark("payoff");
        await a.move("rest");
        await a.set({ receipt: true, focus: null });
        await a.wait(CAM + 1300);

        // Rewind in place, last change first (a quick reverse stagger)
        await a.set({ receipt: false });
        await a.wait(260);
        for (let i = 4; i >= 0; i--) {
            await a.set({ sel: i });
            await a.wait(55);
        }
        await a.set({ s2: 0 });
        await a.wait(240);
        await a.set({ s1: 0 });
        await a.wait(240);
        await a.set({ filt: 0 });
        await a.wait(650);
    };
}

export default function ProveDemo({ width, height, theme }) {
    const wide = width >= 560;
    const mid = width >= 440 && !wide;
    const short = height < 290;
    const side = wide ? 36 : mid ? 24 : 14;
    const top = short ? 12 : wide ? 44 : 16;
    const leftW = wide ? 240 : mid ? 190 : 122;
    const okRows = wide ? 3 : mid ? 2 : 1;
    const script = useMemo(() => makeScript(width, height), [width, height]);

    const rows = (() => {
        let seenOk = 0;
        return ROWS.filter((r) => (r.ok ? ++seenOk <= okRows : true));
    })();
    let failedIndex = -1;

    const b2 = (s) => (s.s2 === 2 ? { tone: "danger", label: "Mismatch" } : s.s2 === 3 ? { tone: "warning", label: "Retrying" } : s.s2 === 4 ? { tone: "success", label: "Verified" } : { tone: "neutral", label: "Checking" });
    const b1 = (s) => (s.s1 === 2 ? { tone: "success", label: "Verified" } : { tone: "neutral", label: "Checking" });

    return (
        <Stage
            width={width}
            height={height}
            initial={initial}
            poster={POSTER}
            script={script}
            play="loop"
            cursor={{ at: "rest", style: "arrow", ripple: true }}
            {...stageLook(theme)}
            className="lp-prv"
        >
            {(s) => {
                const badge1 = b1(s);
                const badge2 = b2(s);
                return (
                    <>
                        <Camera focus={s.focus} pad={PAD} duration={CAM} feather={FEATHER}>
                            <div className="lp-prv-col" data-wide={wide || undefined} data-short={short || undefined} style={{ padding: `${top}px ${side}px 0`, gridTemplateColumns: `${leftW}px minmax(0, 1fr)` }}>
                                {/* ── The screen Dwim acts on ── */}
                                <div className="lp-prv-screen">
                                    <Segmented items={["All", "Failed"]} value={s.filt} targets={["seg-0", "seg-1"]} data-target="seg" />
                                    <div className="lp-prv-all" data-target="all" data-cursor="pointer">
                                        <Check size={wide ? 16 : 14} on={s.sel === 5} />
                                        <Text className="lp-prv-all-label">Select all</Text>
                                    </div>
                                    <div className="lp-prv-list">
                                        {rows.map((r) => {
                                            if (!r.ok) failedIndex += 1;
                                            const idx = failedIndex;
                                            return (
                                                <Collapse key={r.n} open={!(r.ok && s.filt === 1)}>
                                                    <Row
                                                        pad={wide ? 8 : 4}
                                                        lead={<Check size={wide ? 16 : 14} on={!r.ok && s.sel > idx} />}
                                                        title={r.n}
                                                        meta={wide ? <Bar w={34} h={7} tone={2} /> : undefined}
                                                    />
                                                </Collapse>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* ── The read-back ── */}
                                <div className="lp-prv-panel">
                                    <div className="lp-prv-step" data-target="step1">
                                        <div className="lp-prv-step-head">
                                            <Check size={18} on={s.s1 === 2} pending={s.s1 === 1} />
                                            <Text className="lp-prv-step-title">Apply filter: Failed</Text>
                                            <span className="lp-prv-badge">
                                                <Badge tone={badge1.tone} dot>
                                                    <Roll variant="fade">{badge1.label}</Roll>
                                                </Badge>
                                            </span>
                                        </div>
                                        <Text className="lp-prv-read" data-on={s.s1 > 0 || undefined}>
                                            <Roll variant="fade">{READ1[s.s1]}</Roll>
                                        </Text>
                                    </div>

                                    <div className="lp-prv-step" data-target="step2">
                                        <div className="lp-prv-step-head">
                                            <Check size={18} on={s.s2 === 4} pending={s.s2 > 0 && s.s2 < 4} />
                                            <Text className="lp-prv-step-title">Select all failed</Text>
                                            <span className="lp-prv-badge">
                                                <Badge tone={badge2.tone} dot>
                                                    <Roll variant="fade">{badge2.label}</Roll>
                                                </Badge>
                                            </span>
                                        </div>
                                        <Text className="lp-prv-read" data-on={s.s2 > 0 || undefined} data-bad={s.s2 === 2 || undefined}>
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
                        </Camera>
                        <span data-target="rest" className="lp-prv-rest" />
                    </>
                );
            }}
        </Stage>
    );
}
