import { Badge, Chart, Check, Collapse, Field, Icon, Kbd, Meter, Row, Segmented, Stage, Tabs, Text, Window, box, inset } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import { SideNav, flatShadows } from "./northwind.jsx";
import "./hero.css";

/**
 * Hero: the whole product in one 12-second story.
 *
 * "Find why Priya's payment failed" is typed into the intent bar. The app behind it then moves BY
 * ITSELF: Payments opens, the Failed filter selects, Priya's row opens, the Logs tab shows the root
 * cause. Each step lands with a saffron ring on the thing it touches (the product's "action beacon":
 * it appears in place on each target, it never travels) and the bar ticks one verified step.
 * No pointer: the system is the actor. The poster is the payoff frame.
 *
 * Layout: corner bleed (window inset one gutter top and left, runs off right and bottom). The intent
 * bar sits in the app's own top bar, where the real product puts it.
 */

const INTENT = "Find why Priya's payment failed";

const initial = {
    typed: "",
    typing: false,
    submitted: false,
    view: "overview", // overview | payments
    filter: 0, // 0 All, 1 Failed
    detail: false,
    tab: 0, // 0 Overview, 1 Logs
    steps: 0,
    beacon: null, // nav | filter | row | tab
};

const POSTER = { ...initial, typed: INTENT, submitted: true, view: "payments", filter: 1, detail: true, tab: 1, steps: 4 };

// `paid` rows collapse when the Failed filter is on
const ROWS = [
    { id: "meera", name: "Meera Kapoor", amount: "₹2,300", paid: true },
    { id: "ananya", name: "Ananya Iyer", amount: "₹7,400" },
    { id: "rahul", name: "Rahul Das", amount: "₹4,150", paid: true },
    { id: "vikram", name: "Vikram Singh", amount: "₹3,200" },
    { id: "karan", name: "Karan Shah", amount: "₹9,200", paid: true },
    { id: "priya", name: "Priya Nair", amount: "₹4,800" },
    { id: "isha", name: "Isha Verma", amount: "₹640" },
];

const TREND = [34, 41, 38, 52, 47, 58, 44, 61, 55, 49, 63, 70, 58, 66, 72];

async function script(a) {
    await a.wait(900);

    // 1. Say it
    await a.set({ typing: true });
    await a.type("typed", INTENT, { interval: 46 });
    await a.wait(500);
    await a.set({ typing: false, submitted: true });
    await a.wait(500);

    // 2. The app moves: Payments
    a.mark("nav");
    await a.set({ beacon: "nav" });
    await a.wait(450);
    await a.set({ view: "payments", steps: 1, beacon: null });
    await a.wait(750);

    // 3. Filter to Failed
    a.mark("filter");
    await a.set({ beacon: "filter" });
    await a.wait(450);
    await a.set({ filter: 1, steps: 2, beacon: null });
    await a.wait(1000);

    // 4. Open Priya's payment
    a.mark("row");
    await a.set({ beacon: "row" });
    await a.wait(450);
    await a.set({ detail: true, steps: 3, beacon: null });
    await a.wait(1100);

    // 5. Read the logs: the root cause
    a.mark("logs");
    await a.set({ beacon: "tab" });
    await a.wait(450);
    await a.set({ tab: 1, steps: 4, beacon: null });
    await a.wait(2800); // the payoff holds

    // Rewind in place, last change first (a quick reverse stagger), so the loop returns to its opening frame
    await a.set({ detail: false });
    await a.wait(700);
    await a.set({ tab: 0, filter: 0 });
    await a.wait(450);
    await a.set({ view: "overview", steps: 0, submitted: false });
    await a.wait(300);
    await a.snap({ typed: "" });
    await a.wait(400);
}

export default function HeroDemo({ width, height, theme }) {
    // Three layouts from one component: wide (sidebar with labels), rail (icon sidebar), and when even
    // the rail leaves too little room the detail panel replaces the list instead of sitting beside it.
    const rail = width < 600;
    const G = rail ? 12 : 28; // the one gutter: top, left, and before the stage's right edge
    const padL = rail ? 12 : 16;
    const sideW = rail ? 46 : 150;
    const bleedR = rail ? 36 : 70;
    const short = height < 380; // a short stage: the window stays whole at the bottom (bleeds right only) so the payoff is never cut
    const bleedB = short ? -G : rail ? 40 : 70;
    const contentW = width - G - sideW - padL - G;
    const overlay = contentW < 400; // below this the detail panel cannot sit beside the list
    const win = { left: G, top: G, width: width - G + bleedR, height: height - G + bleedB };

    return (
        <Stage width={width} height={height} initial={initial} poster={POSTER} script={script} play="loop" tokens={flatShadows(theme)} {...stageLook(theme)} className="lp-nw lp-hero">
            {(s, rect) => (
                <>
                    <Window className="lp-hero-win" style={win} sidebarWidth={sideW} sidebar={<SideNav active={s.view} narrow={rail} />}>
                        <div
                            className="lp-hero-main"
                            data-swap={overlay || undefined}
                            data-tight={overlay || undefined}
                            data-short={short || undefined}
                            style={{ "--rpad": `${bleedR + G + 6}px`, "--padl": `${padL}px`, "--top": overlay ? "64px" : short ? "60px" : "68px" }}
                        >
                            {/* The intent bar lives in the app's top bar, as in the real product */}
                            <Field
                                className="lp-hero-pill"
                                value={s.typed}
                                placeholder="What do you want to do?"
                                focused={s.typing}
                                leading={overlay ? undefined : <Icon name="search" size={14} />}
                                trailing={
                                    overlay ? (
                                        <span className="lp-hero-trail">
                                            <span className="lp-hero-trail-layer" data-on={s.submitted || undefined}>
                                                <Check size={16} on={s.steps === 4} pending={s.submitted && s.steps < 4} />
                                            </span>
                                        </span>
                                    ) : (
                                        <span className="lp-hero-trail">
                                            <span className="lp-hero-trail-layer" data-on={!s.submitted || undefined}>
                                                <Kbd keys={["Ctrl", "K"]} />
                                            </span>
                                            <span className="lp-hero-trail-layer" data-on={s.submitted || undefined}>
                                                {[0, 1, 2, 3].map((i) => (
                                                    <Check key={i} size={14} on={s.steps > i} pending={s.submitted && s.steps === i} />
                                                ))}
                                                <Text className="lp-hero-verified" data-on={s.steps === 4 || undefined}>
                                                    verified
                                                </Text>
                                            </span>
                                        </span>
                                    )
                                }                            />

                            {overlay ? <Meter className="lp-hero-meter" value={s.submitted ? s.steps / 4 : 0} tone={s.steps === 4 ? "success" : "accent"} /> : null}

                            {/* ── Overview (the opening frame) ── */}
                            <section className="lp-hero-view" data-on={s.view === "overview" || undefined} aria-hidden="true">
                                <Text className="lp-hero-title">Overview</Text>
                                <div className="lp-hero-kpis">
                                    {[
                                        ["Volume", "₹5.7L"],
                                        ["Success rate", "87.6%"],
                                        ["Failed today", "5"],
                                    ].map(([label, value]) => (
                                        <div key={label} className="lp-hero-kpi">
                                            <Text className="lp-hero-kpi-label">{label}</Text>
                                            <Text className="lp-hero-kpi-value">{value}</Text>
                                        </div>
                                    ))}
                                </div>
                                <div className="lp-hero-chart">
                                    <Chart data={TREND} width={contentW} height={overlay ? 84 : short ? 96 : 150} area dot />
                                </div>
                            </section>

                            {/* ── Payments ── */}
                            <section className="lp-hero-view" data-on={s.view === "payments" || undefined} aria-hidden="true">
                                <div className="lp-hero-head">
                                    <Text className="lp-hero-title">Payments</Text>
                                    <Segmented className="lp-hero-seg" items={["All", "Failed"]} value={s.filter} targets={[undefined, "seg-failed"]} />
                                </div>
                                <div className="lp-hero-split" data-detail={s.detail || undefined}>
                                    <div className="lp-hero-list">
                                        {(overlay ? ROWS.filter((r) => ["meera", "ananya", "vikram", "priya"].includes(r.id)) : short ? ROWS.filter((r) => r.id !== "karan" && r.id !== "isha") : ROWS).map((r) => {
                                            const row = (
                                                <Row
                                                    pad={8}
                                                    selected={r.id === "priya" && s.detail}
                                                    data-target={r.id === "priya" ? "row-priya" : undefined}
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

                                    <aside className="lp-hero-detail" aria-hidden="true">
                                        <div className="lp-hero-detail-in">
                                            <div className="lp-hero-d-head">
                                                <Text className="lp-hero-d-name">Priya Nair</Text>
                                                <Badge tone="danger" dot>
                                                    Failed
                                                </Badge>
                                            </div>
                                            <Tabs className="lp-hero-tabs" items={["Overview", "Logs"]} value={s.tab} targets={[undefined, "tab-logs"]} />
                                            <div className="lp-hero-panes">
                                                <div className="lp-hero-pane" data-on={s.tab === 0 || undefined}>
                                                    <div className="lp-hero-amount-big">₹4,800</div>
                                                    <div className="lp-hero-kv">
                                                        <Text className="lp-hero-faint">Card</Text>
                                                        <Text className="lp-hero-ink">•••• 9415</Text>
                                                    </div>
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
                                        </div>
                                    </aside>
                                </div>
                            </section>
                        </div>
                    </Window>

                    {/* Beacons: a ring that lands on whatever the system is acting on */}
                    <span className="lp-hero-beacon" data-on={s.beacon === "nav" || undefined} style={box(inset(rect("nav-payments"), -2))} />
                    <span className="lp-hero-beacon" data-on={s.beacon === "filter" || undefined} style={box(inset(rect("seg-failed"), -2))} />
                    <span className="lp-hero-beacon" data-on={s.beacon === "row" || undefined} style={box(inset(rect("row-priya"), -1))} />
                    <span className="lp-hero-beacon" data-on={s.beacon === "tab" || undefined} style={box(inset(rect("tab-logs"), -4))} />
                </>
            )}
        </Stage>
    );
}
