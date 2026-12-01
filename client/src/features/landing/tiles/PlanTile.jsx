import { Avatar, Badge, Bar, Button, Check, Collapse, Icon, Roll, Row, Stage, States } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import "./plan.css";

// HERO tile (2x2): "See the plan before it runs."
// One card at every width (a portrait slot can't hold a bled window): the intent card
// on top, the Northwind Pay payments card under it, running off the bottom. The list is carried down as
// the card opens.
// Beats (≈13s): Cmd+K -> the card drops in -> the sentence is typed -> three plan rows open, each is
// checked against the role (Allowed / Allowed / Needs approval) -> the footer arrives -> the pointer
// presses "Run allowed steps" -> the two allowed rows turn to Done, the third stays; hold.
// Exit around the anchor: footer, rows (reverse), card leave; the list itself never changes.

const INTENT = "Refund Karan's ₹9,200 payment and Neha's ₹1,850 one";

const initial = { open: false, q: "", rows: 0, checked: 0, footer: false, run: false };
const poster = { open: true, q: INTENT, rows: 3, checked: 3, footer: true, run: true };

async function script(a) {
    await a.wait(1000);
    await a.key("cmd+k");
    await a.set({ open: true });
    await a.wait(650);
    await a.type("q", INTENT, { interval: 30 });
    await a.wait(450);
    // the plan: rows open one by one
    for (let i = 1; i <= 3; i++) {
        await a.set({ rows: i });
        await a.wait(280);
    }
    await a.wait(300);
    // each step is checked against the role
    for (let i = 1; i <= 3; i++) {
        await a.set({ checked: i });
        await a.wait(520);
    }
    await a.set({ footer: true });
    await a.wait(900);
    await a.click({ at: "run", x: 0.92, y: 0.7 });
    await a.set({ run: true });
    await a.move("rest");
    await a.wait(2800); // the payoff holds
    // exit around the anchor: the footer, the plan rows (last first), the card
    await a.set({ footer: false });
    await a.wait(220);
    for (let i = 2; i >= 0; i--) {
        await a.set({ rows: i });
        await a.wait(90);
    }
    await a.wait(200);
    await a.set({ open: false });
    await a.wait(750);
    await a.snap({ q: "", checked: 0, run: false }); // reset while the card is closed
    await a.wait(300);
}

// The payments behind: bars as filler, two real rows (the payments the sentence is about)
const filler = (n, seed) => Array.from({ length: n }, (_, i) => ({ w: 70 + (((i + seed) * 17) % 38), m: 36 + (((i + seed) * 11) % 14) }));
const KARAN = { name: "Karan Shah", amount: "₹9,200" };
const NEHA = { name: "Neha Rao", amount: "₹1,850" };
const LIST = [KARAN, NEHA, ...filler(9, 5)];
// Narrow: the card pushes the list so far down that a named row would be cut by the crop; only filler may bleed.
const LIST_FILLER = filler(11, 5);

function ListRow({ item }) {
    if (item.name) {
        return <Row pad={8} lead={<Avatar name={item.name} size={22} />} title={<span className="lt-plan-name">{item.name}</span>} meta={<span className="lt-plan-amt">{item.amount}</span>} />;
    }
    return <Row pad={8} lead={<Avatar plain size={22} />} title={<Bar w={item.w} h={7} tone={3} />} meta={<Bar w={item.m} h={7} tone={2} />} />;
}

function PlanRow({ open, label, sub, mark, badge }) {
    return (
        <Collapse open={open}>
            <Row pad={8} className="lt-plan-step" lead={mark} title={<span className="lt-plan-step-title">{label}</span>} subtitle={sub ? <span className="lt-plan-step-sub">{sub}</span> : undefined}>
                {badge}
            </Row>
        </Collapse>
    );
}

// The intent card: input, the plan, the footer. Identical in both layouts.
function IntentCard({ s }) {
    const step = (i) => s.checked > i;
    return (
        <div className="lt-plan-card">
            <div className="lt-plan-ask">
                <Icon name="search" size={16} />
                <span className="lt-plan-q">
                    {s.q || <span className="lt-plan-ph">What do you want to do?</span>}
                    <span className="lt-plan-caret" aria-hidden />
                </span>
            </div>

            <Collapse open={s.rows > 0}>
                <div className="lt-plan-plan">
                    <PlanRow
                        open={s.rows > 0}
                        label="Find both payments"
                        mark={<Check on={step(0)} pending={s.rows > 0 && !step(0)} size={18} />}
                        badge={
                            <Badge tone={step(0) ? "success" : "neutral"}>
                                <Roll variant="fade">{s.run ? "Done" : step(0) ? "Allowed" : "Checking"}</Roll>
                            </Badge>
                        }
                    />
                    <PlanRow
                        open={s.rows > 1}
                        label="Refund Neha Rao"
                        sub="₹1,850"
                        mark={<Check on={step(1)} pending={s.rows > 1 && !step(1)} size={18} />}
                        badge={
                            <Badge tone={step(1) ? "success" : "neutral"}>
                                <Roll variant="fade">{s.run ? "Done" : step(1) ? "Allowed" : "Checking"}</Roll>
                            </Badge>
                        }
                    />
                    <PlanRow
                        open={s.rows > 2}
                        label="Refund Karan Shah"
                        sub="₹9,200 · over ₹5,000"
                        mark={
                            <States
                                value={step(2) ? "wait" : "pend"}
                                align="center"
                                states={{
                                    pend: <Check on={false} pending={s.rows > 2} size={18} />,
                                    wait: (
                                        <span className="lt-plan-hold">
                                            <Icon name="clock" size={12} filled />
                                        </span>
                                    ),
                                }}
                            />
                        }
                        badge={
                            <Badge tone={step(2) ? "warning" : "neutral"}>
                                <Roll variant="fade">{step(2) ? "Needs approval" : "Checking"}</Roll>
                            </Badge>
                        }
                    />
                </div>
            </Collapse>

            <Collapse open={s.footer}>
                <div className="lt-plan-foot">
                    <Button size="medium" className="lt-plan-edit">
                        Edit
                    </Button>
                    <Button size="medium" variant="primary" className="lt-plan-run" data-target="run" data-cursor="pointer" icon={s.run ? <Icon name="check" size={14} /> : undefined}>
                        {s.run ? "Ran 2 of 3" : "Run allowed steps"}
                    </Button>
                </div>
            </Collapse>
        </div>
    );
}

export default function PlanTile({ width, height, theme, stacked }) {
    const g = stacked ? 14 : 28; // the one gutter, on the left, right and top
    const colW = width - 2 * g;
    // the sentence is ~405px at 16px: one line in a wide card, two in a narrow one
    const oneLine = colW - 16 * 2 - 26 >= 415;

    return (
        <Stage
            width={width}
            height={height}
            initial={initial}
            poster={poster}
            script={script}
            play="loop"
            keys="bottom-right"
            cursor={{ at: "rest", ripple: true }}
            className="lt-plan-root"
            {...stageLook(theme)}
        >
            {(s) => (
                <>
                    {/* one card, pinned to the top gutter and running off the bottom: the intent section on top, the payments under it */}
                    <div className="lt-plan-col" style={{ left: g, top: g, width: colW, height: height + 500, "--ask-min": oneLine ? "52px" : "76px" }}>
                        <Collapse open={s.open} reveal="drop">
                            <IntentCard s={s} />
                        </Collapse>
                        <div className="lt-plan-lhead">Payments</div>
                        <div className="lt-plan-list">
                            {(stacked ? LIST_FILLER : LIST).map((item, i) => (
                                <ListRow key={i} item={item} />
                            ))}
                        </div>
                    </div>
                    <span data-target="rest" className="lt-plan-rest" />
                </>
            )}
        </Stage>
    );
}