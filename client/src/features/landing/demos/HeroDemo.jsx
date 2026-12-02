import { Avatar, Badge, Camera, Chart, Check, Collapse, Field, Icon, Kbd, Roll, Row, Segmented, Stage, Tabs, Text } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import "./hero.css";

/**
 * Hero: the whole product in one ~14 second story, told on the screen's own content (no window,
 * no sidebar, no frame: just the part of the app where things happen).
 *
 * A cursor does what Dwim does. It clicks the intent bar and "Find why Priya's payment failed" is
 * typed; then the camera follows each action: the Failed chip, Priya's row, the Logs tab, the root
 * cause. The camera glides from shot to shot and never lets go of the story: it pushes in on the
 * bar, tightens on the chips, pans down to the row, widens for the sheet, closes on the cause, and
 * finishes on the wide payoff (which is also the reduced-motion poster). The plan strip below
 * ticks one verified step per action, outside the camera so it never moves.
 *
 * The cursor only moves once the view has settled, and holds still while the view moves.
 */

const INTENT = "Find why Priya's payment failed";
const PLAN = ["Opening Payments", "Filtering to Failed", "Opening Priya's payment", "Reading the logs"];
const DONE = "4 steps · all verified";

const initial = {
    typed: "",
    typing: false,
    submitted: false,
    view: "overview", // overview | payments
    filter: 0, // 0 All, 1 Failed
    detail: false,
    tab: 0, // 0 Overview, 1 Logs
    steps: 0,
    focus: null, // the camera's shot (a rect in stage px) or null for the wide shot
};

const POSTER = { ...initial, typed: INTENT, submitted: true, view: "payments", filter: 1, detail: true, tab: 1, steps: 4 };

// `paid` rows collapse when the Failed filter is on: seven failed ones remain, enough to fill the list
const ROWS = [
    { id: "meera", name: "Meera Kapoor", amount: "₹2,300", paid: true },
    { id: "ananya", name: "Ananya Iyer", amount: "₹7,400" },
    { id: "rahul", name: "Rahul Das", amount: "₹4,150", paid: true },
    { id: "vikram", name: "Vikram Singh", amount: "₹3,200" },
    { id: "karan", name: "Karan Shah", amount: "₹9,200", paid: true },
    { id: "priya", name: "Priya Nair", amount: "₹4,800" },
    { id: "neha", name: "Neha Rao", amount: "₹1,850", paid: true },
    { id: "isha", name: "Isha Verma", amount: "₹640" },
    { id: "dev", name: "Dev Malhotra", amount: "₹2,150" },
    { id: "sana", name: "Sana Qureshi", amount: "₹3,900" },
    { id: "rohit", name: "Rohit Menon", amount: "₹5,300" },
];
const FAILED_BEFORE_PRIYA = 2; // Ananya and Vikram: Priya is the third failed row

const TREND = [34, 41, 38, 52, 47, 58, 44, 61, 55, 49, 63, 70, 58, 66, 72];

const R = (a, name) => a.rect(name, { layout: true });
const shot = (r, pad) => ({ x: r.x - pad.l, y: r.y - pad.t, width: r.width + pad.l + pad.r, height: r.height + pad.t + pad.b });

async function script(a) {
    await a.wait(450);

    // 1. Ask. The camera pushes in on the bar first; the cursor travels once the view has settled.
    a.mark("ask");
    const bar = R(a, "bar");
    await a.set({ focus: { x: bar.x, y: bar.y, width: Math.min(bar.width, 340), height: bar.height + 150 } });
    await a.wait(700);
    await a.move({ at: "bar", x: 0.34, y: 0.5 });
    await a.click();
    await a.set({ typing: true });
    await a.type("typed", INTENT, { interval: 38 });
    await a.wait(380);
    await a.set({ typing: false, submitted: true }); // sent

    // 2. Payments opens, and the camera tightens on the Failed chip
    a.mark("filter");
    await a.wait(260);
    await a.set({ view: "payments", steps: 1 });
    const chips = R(a, "chips");
    await a.set({ focus: shot(chips, { l: 6, t: 34, r: 150, b: 56 }) });
    await a.wait(720);
    await a.move({ at: "seg-failed", x: 0.78, y: 0.62 });
    await a.click();
    await a.set({ filter: 1, steps: 2 });

    // 3. Priya's row: the camera pans down to it while the paid rows close up beneath the chips
    a.mark("row");
    const list = R(a, "list");
    const rowH = R(a, "row-priya").height;
    const rowY = list.y + FAILED_BEFORE_PRIYA * rowH;
    await a.set({ focus: { x: list.x, y: rowY - rowH * 1.1, width: 350, height: rowH * 3.2 } });
    await a.wait(760);
    await a.move({ at: "row-priya", x: 0.5, y: 0.55 });
    await a.click();
    await a.set({ detail: true, steps: 3 });

    // 4. The sheet slides in; the camera widens to take it whole, then the cursor goes to Logs
    a.mark("logs");
    const sheet = R(a, "sheet");
    const head = R(a, "sheet-head");
    await a.set({ focus: { x: head.x - 14, y: sheet.y, width: head.width + 14, height: 178 } });
    await a.wait(740);
    await a.move({ at: "tab-logs", x: 0.72, y: 0.6 });
    await a.click();
    await a.set({ tab: 1, steps: 4 });

    // 5. Close on the root cause
    a.mark("cause");
    const cause = R(a, "cause");
    await a.set({ focus: shot(cause, { l: 16, t: 44, r: 0, b: 14 }) });
    await a.wait(1500);

    // 6. Back to the wide shot: the payoff holds
    a.mark("payoff");
    await a.set({ focus: null });
    await a.wait(900);
    a.move("rest"); // once the view has settled
    await a.wait(1500);

    // Rewind in place, last change first, so the loop returns to its opening frame
    await a.set({ detail: false });
    await a.wait(560);
    await a.set({ tab: 0, filter: 0 });
    await a.wait(420);
    await a.set({ view: "overview", steps: 0, submitted: false });
    await a.wait(320);
    await a.snap({ typed: "" });
    await a.wait(260);
}

export default function HeroDemo({ width, height, theme }) {
    const narrow = width < 480;
    const G = narrow ? 14 : 24; // the one gutter: top, left, right
    const barH = narrow ? 40 : 46;
    const PT = G + barH + (narrow ? 14 : 16); // where the page content starts under the bar
    const sheetW = narrow ? width - G * 2 : Math.min(300, Math.round(width * 0.47));
    const chartTop = PT + 28 + (narrow ? 62 : 70) + 16;
    const planBottom = narrow ? 12 : 16;
    const vars = { "--G": `${G}px`, "--bar-h": `${barH}px`, "--PT": `${PT}px`, "--sheet-w": `${sheetW}px`, "--plan-bottom": `${planBottom}px` };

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
            className="lp-nw lp-hero"
        >
            {(s) => (
                <div className="lp-hero-root" data-narrow={narrow || undefined} style={vars}>
                    <Camera focus={s.focus} max={2} pad={narrow ? 18 : 28} feather={narrow ? 14 : 20} duration={820}>
                        {/* The intent bar, where the real product puts it */}
                        <div className="lp-hero-bar" data-target="bar" data-cursor="ibeam">
                            <Field
                                className="lp-hero-pill"
                                value={s.typed}
                                placeholder="What do you want to do?"
                                focused={s.typing}
                                leading={<Icon name="search" size={14} />}
                                trailing={
                                    narrow ? undefined : (
                                        <span className="lp-hero-trail" data-on={!s.submitted || undefined}>
                                            <Kbd keys={["Ctrl", "K"]} />
                                        </span>
                                    )
                                }
                            />
                        </div>

                        {/* ── Overview: the opening frame ── */}
                        <section className="lp-hero-view ss-fade-b" data-on={s.view === "overview" || undefined} aria-hidden="true">
                            <Text className="lp-hero-title">Overview</Text>
                            <div className="lp-hero-kpis">
                                {[
                                    ["Volume", "₹5.7L"],
                                    ["Success rate", "87.6%"],
                                    ["Failed today", "5"],
                                ]
                                    .slice(0, narrow ? 2 : 3)
                                    .map(([l, v]) => (
                                        <div key={l} className="lp-hero-kpi">
                                            <Text className="lp-hero-kpi-label">{l}</Text>
                                            <Text className="lp-hero-kpi-value">{v}</Text>
                                        </div>
                                    ))}
                            </div>
                            <div className="lp-hero-chart">
                                <Chart data={TREND} width={width - G * 2} height={Math.max(110, height - chartTop - planBottom - 36)} area dot />
                            </div>
                        </section>

                        {/* ── Payments ── */}
                        <section className="lp-hero-view ss-fade-b" data-on={s.view === "payments" || undefined} aria-hidden="true">
                            <Text className="lp-hero-title">Payments</Text>
                            <div className="lp-hero-chips" data-target="chips">
                                <Segmented className="lp-hero-seg" items={["All", "Failed"]} value={s.filter} targets={[undefined, "seg-failed"]} />
                            </div>
                            <div className="lp-hero-list" data-target="list">
                                {ROWS.map((r) => {
                                    const row = (
                                        <Row
                                            pad={8}
                                            selected={r.id === "priya" && s.detail}
                                            data-target={r.id === "priya" ? "row-priya" : undefined}
                                            lead={<Avatar name={r.name} size={26} />}
                                            title={<Text className="lp-hero-name">{r.name}</Text>}
                                            meta={<Text className="lp-hero-amount">{r.amount}</Text>}
                                        >
                                            <Badge tone={r.paid ? "success" : "danger"} dot>
                                                {r.paid ? "Paid" : "Failed"}
                                            </Badge>
                                        </Row>
                                    );
                                    return r.paid ? (
                                        <Collapse key={r.id} open={s.filter === 0}>
                                            {row}
                                        </Collapse>
                                    ) : (
                                        <div key={r.id}>{row}</div>
                                    );
                                })}
                            </div>
                        </section>

                        {/* ── The payment sheet: slides over the list, like the real app's ── */}
                        <div className="lp-hero-sheet-slot" data-target="sheet">
                            <aside className="lp-hero-sheet" data-open={s.detail || undefined} aria-hidden="true">
                                <div className="lp-hero-d-head" data-target="sheet-head">
                                    <Avatar name="Priya Nair" size={28} />
                                    <Text className="lp-hero-d-name">Priya Nair</Text>
                                    {narrow ? <Text className="lp-hero-d-amount">₹4,800</Text> : null}
                                    <Badge tone="danger" dot>
                                        Failed
                                    </Badge>
                                </div>
                                {narrow ? null : <div className="lp-hero-amount-big">₹4,800</div>}
                                <Tabs className="lp-hero-tabs" items={["Overview", "Logs"]} value={s.tab} targets={[undefined, "tab-logs"]} />
                                <div className="lp-hero-panes">
                                    <div className="lp-hero-pane" data-on={s.tab === 0 || undefined}>
                                        {[
                                            ["Card", "•••• 9415"],
                                            ["Reference", "PAY-48213"],
                                            ["Placed", "Today, 10:42"],
                                        ].map(([k, v]) => (
                                            <div key={k} className="lp-hero-kv">
                                                <Text className="lp-hero-faint">{k}</Text>
                                                <Text className="lp-hero-ink">{v}</Text>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="lp-hero-pane" data-on={s.tab === 1 || undefined}>
                                        <div className="lp-hero-log">
                                            <span className="lp-hero-ts">10:42:01</span>
                                            <Text className="lp-hero-logline">Sent to the bank</Text>
                                            <span className="lp-hero-ts">10:42:03</span>
                                            <Text className="lp-hero-logline">Bank declined</Text>
                                        </div>
                                        <div className="lp-hero-cause" data-target="cause">
                                            <Text className="lp-hero-cause-label">Root cause</Text>
                                            <Text className="lp-hero-cause-text" wrap>
                                                The customer&apos;s account had too little balance.
                                            </Text>
                                        </div>
                                    </div>
                                </div>
                            </aside>
                        </div>
                    </Camera>

                    {/* The plan strip stays put while the camera moves: one verified step per action */}
                    <div className="lp-hero-plan" data-on={s.submitted || undefined} data-done={s.steps >= 4 || undefined}>
                        <span className="lp-hero-plan-checks">
                            {[0, 1, 2, 3].map((i) => (
                                <Check key={i} size={14} on={s.steps > i} pending={s.submitted && s.steps === i} />
                            ))}
                        </span>
                        <Roll variant="fade" className="lp-hero-plan-label">
                            {s.steps >= 4 ? DONE : PLAN[s.steps]}
                        </Roll>
                    </div>

                    {/* The cursor's resting place: outside the camera, in stage pixels */}
                    <span data-target="rest" className="lp-hero-rest" />
                </div>
            )}
        </Stage>
    );
}
