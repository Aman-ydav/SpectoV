import { useMemo } from "react";
import { Badge, Bar, Button, Camera, Chart, Check, Collapse, Field, Icon, Row, Stage, Text } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import { CAM, FEATHER, PAD, makeLook } from "./camera.js";
import "./do.css";

/**
 * "Do": it acts on the real screen, one verified step at a time.
 *
 * Content only, no window. A person types "Prepare last month's report" (the camera leans in on the
 * words). The run starts: the dates resolve (last month -> 1-30 Nov, in the workspace's own
 * timezone), the summary is built, the CSV is exported; each step turns from pending to a verified
 * tick while the camera follows it to the report building in beside it. The person presses
 * Download, the camera pulls out and "All verified" holds. ~13s loop.
 */

const SENTENCE = "Prepare last month's report";
const STEPS = [
    { title: "Resolve the dates", short: "Dates", detail: "1 – 30 Nov · IST" },
    { title: "Build the summary", short: "Summary", detail: "435 payments · ₹5.7L" },
    { title: "Export as CSV", short: "CSV", detail: "payments-nov.csv" },
];
const BARS = [22, 30, 26, 40, 34, 46, 38, 52, 44, 36, 58, 48, 42, 60, 54, 46, 62, 56, 50, 66, 58, 52, 70, 62, 56, 72, 64, 58, 74, 68];

// step = how many steps are done (verified). `go` starts the first one.
const initial = { typed: "", typing: false, go: false, step: 0, done: false, saved: false, focus: null };
const POSTER = { typed: SENTENCE, typing: false, go: true, step: 3, done: true, saved: true, focus: null };

function makeScript(W, H) {
    return async function script(a) {
        const look = makeLook(a, W, H);
        await a.wait(500);

        // 1. A person types the request; the camera leans in on the words
        a.mark("type");
        await a.move({ at: "field", x: 0.9, y: 0.55 });
        await a.wait(100);
        await a.click();
        await a.set({ typing: true, focus: look("field", 1.7, { ax: 0.3, dy: 22 }) });
        await a.wait(CAM + 50);
        await a.type("typed", SENTENCE, { interval: 42 });
        await a.wait(250);

        // 2. The system takes over: the cursor steps away, the camera moves to the run
        a.mark("dates");
        const away = a.move("rest");
        await a.set({ typing: false, go: true });
        await away;
        await a.set({ focus: look("steps", 1.55, { ax: 0.5, ay: 0.45 }) });
        await a.wait(650);
        await a.set({ step: 1 }); // dates resolved, verified
        await a.wait(900);

        // 3. The summary is built; the camera follows it to the report
        a.mark("build");
        await a.set({ step: 2, focus: look("chart", 1.5, { dy: -4 }) });
        await a.wait(CAM + 450);

        // 4. The CSV is exported, and the file arrives
        a.mark("export");
        await a.set({ step: 3 });
        await a.set({ focus: look("file", 1.7, { ax: 0.7 }) });
        await a.wait(CAM);

        // 5. A person presses Download; the button changes on itself
        a.mark("download");
        await a.click({ at: "dl", x: 0.86, y: 0.62 });
        await a.set({ saved: true });
        await a.wait(550);

        // 6. Pull out: everything verified, and it holds
        a.mark("payoff");
        await a.move("rest");
        await a.set({ focus: null, done: true });
        await a.wait(CAM + 1400);

        // Rewind in place, last change first (a quick reverse stagger)
        await a.set({ done: false, saved: false });
        await a.wait(250);
        await a.set({ step: 2 });
        await a.wait(260);
        await a.set({ step: 1 });
        await a.wait(260);
        await a.set({ step: 0, go: false, typed: "" });
        await a.wait(550);
    };
}

export default function DoDemo({ width, height, theme }) {
    const narrow = width < 560; // below this the steps become a strip above the report (single column)
    const short = height < 290;
    const side = narrow ? 16 : 36;
    const top = short ? 12 : narrow ? 20 : 40;
    const script = useMemo(() => makeScript(width, height), [width, height]);

    // The chart fills the report card exactly: the column, less the run column and the card's padding
    const colW = width - 2 * side;
    const cardW = narrow ? colW : colW - 190 - 20;
    const chartW = cardW - (narrow ? 0 : 21); // the report column, less its rule and padding
    const chartH = short ? 38 : narrow ? 54 : 96;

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
            className="lp-do"
        >
            {(s) => {
                const resolved = s.step >= 1;
                const built = s.step >= 2;
                const exported = s.step >= 3;
                return (
                    <>
                        <Camera focus={s.focus} pad={PAD} duration={CAM} feather={FEATHER}>
                            <div className="lp-do-col" data-narrow={narrow || undefined} data-short={short || undefined} style={{ padding: `${top}px ${side}px 0` }}>
                                <Field
                                    className="lp-do-ask"
                                    value={s.typed}
                                    placeholder="What do you want to do?"
                                    focused={s.typing}
                                    leading={<Icon name="search" size={15} />}
                                    box={{ "data-target": "field" }}
                                />

                                <div className="lp-do-body" data-narrow={narrow || undefined}>
                                    {/* ── The run: three verified steps ── */}
                                    <div className="lp-do-run" data-target="steps">
                                        {narrow ? (
                                            <div className="lp-do-strip">
                                                {STEPS.map((st, i) => (
                                                    <span key={st.title} className="lp-do-strip-step">
                                                        <Check size={15} on={s.step > i} pending={s.go && s.step === i} />
                                                        <Text className="lp-do-strip-label">{st.short}</Text>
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
                                        {!narrow ? (
                                            <div className="lp-do-verified" data-on={s.done || undefined}>
                                                <Badge tone="success" dot>
                                                    All verified
                                                </Badge>
                                            </div>
                                        ) : null}
                                    </div>

                                    {/* ── The Reports screen, loading in ── */}
                                    <div className="lp-do-report">
                                        <div className="lp-do-titles">
                                            <span className="lp-do-skel" data-on={!resolved || undefined}>
                                                <Bar w={110} h={9} tone={3} />
                                                <Bar w={72} h={7} tone={2} />
                                            </span>
                                            <span className="lp-do-real" data-on={resolved || undefined}>
                                                <Text className="lp-do-report-title">Payments summary</Text>
                                                <Text className="lp-do-report-sub">1 – 30 Nov 2026</Text>
                                            </span>
                                        </div>

                                        <div className="lp-do-chart" data-target="chart" style={{ height: chartH }}>
                                            <span className="lp-do-skel lp-do-chart-skel" data-on={!built || undefined}>
                                                <Bar w="100%" h={chartH} r={8} tone={1} />
                                            </span>
                                            <span className="lp-do-real" data-on={built || undefined}>
                                                <Chart data={BARS} kind="bars" width={chartW} height={chartH} show={built} />
                                            </span>
                                        </div>

                                        <Collapse open={exported} reveal="drop">
                                            <div className="lp-do-file" data-target="file">
                                                <Icon name="file" size={16} />
                                                <Text className="lp-do-file-name">payments-nov.csv</Text>
                                                <Button size="small" variant="secondary" icon={s.saved ? <Icon name="check" size={12} /> : undefined} data-target="dl">
                                                    {s.saved ? "Saved" : "Download"}
                                                </Button>
                                            </div>
                                        </Collapse>
                                    </div>
                                </div>
                            </div>
                        </Camera>
                        <span data-target="rest" className="lp-do-rest" />
                    </>
                );
            }}
        </Stage>
    );
}
