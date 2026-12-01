import { Badge, Bar, Button, Chart, Check, Collapse, Icon, Roll, Row, Stage, Text, Window } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import { flatShadows } from "./northwind.jsx";
import "./do.css";

/**
 * "Do": it acts on the real screen, one verified step at a time.
 *
 * "Prepare last month's report" has already been sent. The left pane runs the plan: the dates resolve
 * (last month -> 1-30 Nov, in the workspace's own timezone), the summary is built, the CSV is
 * exported; each step turns from pending to a verified tick. The right pane is the Reports screen
 * loading in under it: a skeleton resolves into the title, the chart, then the file. ~12s loop.
 */

const SENTENCE = "Prepare last month's report";
const STEPS = [
    { title: "Resolve the dates", detail: "1 – 30 Nov · IST" },
    { title: "Build the summary", detail: "435 payments · ₹5.7L" },
    { title: "Export as CSV", detail: "payments-nov.csv" },
];
const BARS = [22, 30, 26, 40, 34, 46, 38, 52, 44, 36, 58, 48, 42, 60, 54, 46, 62, 56, 50, 66, 58, 52, 70, 62, 56, 72, 64, 58, 74, 68];

// step = how many steps are done (verified). `go` starts the first one.
const initial = { go: false, step: 0, done: false };
const POSTER = { go: true, step: 3, done: true };

async function script(a) {
    await a.wait(1000);
    a.mark("dates");
    await a.set({ go: true });
    await a.wait(1000);
    await a.set({ step: 1 }); // dates resolved, verified
    a.mark("build");
    await a.wait(1500);
    await a.set({ step: 2 }); // summary built, verified
    a.mark("export");
    await a.wait(1200);
    await a.set({ step: 3 }); // CSV exported, verified
    await a.wait(600);
    await a.set({ done: true });
    await a.wait(3000); // the payoff holds

    // Rewind in place, last change first (a quick reverse stagger)
    await a.set({ done: false });
    await a.wait(250);
    await a.set({ step: 2 });
    await a.wait(300);
    await a.set({ step: 1 });
    await a.wait(300);
    await a.set({ step: 0, go: false });
    await a.wait(500);
}

export default function DoDemo({ width, height, theme }) {
    const narrow = width < 600; // below this the steps become a strip above the report (single column)
    const short = height < 360;
    const G = narrow ? 14 : 28;
    const bleedR = narrow ? 36 : 70;
    const bleedB = short ? -G : 70; // a short stage keeps the window whole at the bottom
    const win = { left: G, top: G, width: width - G + bleedR, height: height - G + bleedB };
    // The chart fills the report card exactly: body width - run column - gap - card padding and border
    const rightPad = bleedR + G + 6;
    const chartW = narrow ? width - 12 - rightPad - 26 : width - 18 - rightPad - 206 - 20 - 34;
    const chartH = narrow ? 56 : 108;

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
            className="lp-do"
        >
            {(s) => {
                const resolved = s.step >= 1;
                const built = s.step >= 2;
                const exported = s.step >= 3;
                return (
                    <Window className="lp-do-win" title="Reports" style={win}>
                        <div className="lp-do-body" data-narrow={narrow || undefined} style={{ "--rpad": `${rightPad}px` }}>
                            {/* ── The run: sentence + three verified steps ── */}
                            <div className="lp-do-run">
                                <div className="lp-do-sentence">
                                    <Icon name="search" size={14} />
                                    <Text className="lp-do-sentence-text">{SENTENCE}</Text>
                                </div>

                                {narrow ? (
                                    <div className="lp-do-strip">
                                        {STEPS.map((st, i) => (
                                            <span key={st.title} className="lp-do-strip-step">
                                                <Check size={14} on={s.step > i} pending={s.go && s.step === i} />
                                                <Text className="lp-do-strip-label">{st.title.split(" ").slice(-1)[0]}</Text>
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="lp-do-steps">
                                        {STEPS.map((st, i) => (
                                            <Row
                                                key={st.title}
                                                pad={8}
                                                lead={<Check size={18} on={s.step > i} pending={s.go && s.step === i} />}
                                                title={st.title}
                                                subtitle={
                                                    <Text className="lp-do-step-detail" data-on={s.step > i || undefined}>
                                                        {st.detail}
                                                    </Text>
                                                }
                                            />
                                        ))}
                                    </div>
                                )}

                                <div className="lp-do-verified" data-on={s.done || undefined}>
                                    <Badge tone="success" dot>
                                        All verified
                                    </Badge>
                                </div>
                            </div>

                            {/* ── The Reports screen, loading in ── */}
                            <div className="lp-do-report">
                                <div className="lp-do-report-head">
                                    <div className="lp-do-report-titles">
                                        <span className="lp-do-skel" data-on={!resolved || undefined}>
                                            <Bar w={110} h={9} tone={3} />
                                            <Bar w={72} h={7} tone={2} />
                                        </span>
                                        <span className="lp-do-real" data-on={resolved || undefined}>
                                            <Text className="lp-do-report-title">Payments summary</Text>
                                            <Text className="lp-do-report-sub">1 – 30 Nov 2026</Text>
                                        </span>
                                    </div>
                                </div>

                                <div className="lp-do-chart">
                                    <span className="lp-do-skel lp-do-chart-skel" data-on={!built || undefined}>
                                        <Bar w="100%" h={chartH} r={8} tone={1} />
                                    </span>
                                    <span className="lp-do-real" data-on={built || undefined}>
                                        <Chart data={BARS} kind="bars" width={chartW} height={chartH} show={built} />
                                    </span>
                                </div>

                                <Collapse open={exported} reveal="drop">
                                    <div className="lp-do-file">
                                        <Icon name="file" size={16} />
                                        <Text className="lp-do-file-name">
                                            <Roll>{exported ? "payments-nov.csv" : ""}</Roll>
                                        </Text>
                                        <Button size="small" variant="secondary">
                                            Download
                                        </Button>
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
