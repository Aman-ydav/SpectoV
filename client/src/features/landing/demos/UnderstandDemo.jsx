import { Avatar, Badge, Bar, Card, Check, Collapse, Field, Icon, Roll, Row, Stage, Text, Window } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import { flatShadows } from "./northwind.jsx";
import "./understand.css";

/**
 * "Understand": it asks instead of guessing.
 *
 * "Refund Arjun's payment" is typed into a card floating over a dimmed payments list. It is read as
 * an action (Refund) and a person (Arjun Mehta), and it notices the sentence is ambiguous: three
 * payments match. So it asks, with the three real candidates side by side. The pointer picks the
 * ₹5,600 one, the others step back, and the plan row confirms it. The card grows with its content, so
 * the stage is never an empty sheet. ~11s loop.
 */

const INTENT = "Refund Arjun's payment";
const OPTIONS = [
    { amount: "₹1,200", when: "3 days ago" },
    { amount: "₹2,450", when: "2 days ago" },
    { amount: "₹5,600", when: "Yesterday" },
];

const initial = { typed: "", typing: false, chips: 0, ask: false, picked: -1, plan: false };
const POSTER = { ...initial, typed: INTENT, chips: 3, ask: true, picked: 2, plan: true };

async function script(a) {
    await a.set({ typing: true });
    await a.type("typed", INTENT, { interval: 50 });
    await a.set({ typing: false });
    await a.wait(400);

    // It reads the sentence: an action, a person, and a problem
    a.mark("read");
    await a.set({ chips: 1 });
    await a.wait(280);
    await a.set({ chips: 2 });
    await a.wait(280);
    await a.set({ chips: 3 });
    await a.wait(600);

    // ...and asks, instead of guessing
    a.mark("ask");
    await a.set({ ask: true });
    await a.wait(1600);

    // A person picks the ₹5,600 payment
    a.mark("pick");
    await a.move({ at: "opt-2", x: 0.7, y: 0.6 });
    await a.wait(350);
    await a.click();
    await a.set({ picked: 2 });
    await a.wait(900);
    await a.set({ plan: true });
    await a.wait(3000); // the payoff holds

    // Exit around the anchor: the plan, then the question and chips; the sentence clears while hidden
    await a.move("rest");
    await a.set({ plan: false });
    await a.wait(260);
    await a.set({ ask: false, chips: 0 });
    await a.wait(650);
    await a.snap({ typed: "", picked: -1 });
}

// The payments list behind the card: filler (the card is what the story is about)
const LIST = Array.from({ length: 8 }, (_, i) => ({ w: 64 + ((i * 17) % 40), m: 36 + ((i * 11) % 16) }));

export default function UnderstandDemo({ width, height, theme }) {
    const narrow = width < 480;
    // A short stage cannot hold chips + question + plan at once: read -> ask -> plan, one after the other
    const short = height < 360;
    const chipsOpen = (s) => s.chips > 0 && !(short && s.ask);
    const askOpen = (s) => s.ask && !(short && s.plan);
    const G = narrow ? 14 : 28; // the one gutter on the window's top and left; it runs off the right and bottom
    const winW = width - G + (narrow ? 40 : 70);
    const winH = height - G + (narrow ? 40 : 70);
    const cardLeft = G + (narrow ? 8 : 26);
    const cardW = width - cardLeft - G;

    return (
        <Stage
            width={width}
            height={height}
            initial={initial}
            poster={POSTER}
            script={script}
            play="loop"
            cursor={{ at: "rest" }}
            tokens={flatShadows(theme)}
            {...stageLook(theme)}
            className="lp-und"
        >
            {(s) => (
                <>
                    <Window className="lp-und-win" receded style={{ left: G, top: G, width: winW, height: winH }}>
                        <div className="lp-und-list" aria-hidden="true">
                            {LIST.slice(0, short ? 6 : 8).map((r, i) => (
                                <Row key={i} pad={8} lead={<Avatar plain size={22} />} title={<Bar w={r.w} h={7} tone={3} />} meta={<Bar w={r.m} h={7} tone={2} />} />
                            ))}
                        </div>
                    </Window>

                    <Card className="lp-und-card" data-narrow={narrow || undefined} pad="medium" style={{ left: cardLeft, top: narrow ? 42 : 52, width: cardW }}>
                        <Field
                            className="lp-und-ask"
                            value={s.typed}
                            placeholder="What do you want to do?"
                            focused={s.typing}
                            leading={<Icon name="search" size={15} />}
                        />

                        {/* How it read the sentence */}
                        <Collapse open={chipsOpen(s)}>
                            <div className="lp-und-chips">
                                <Text className="lp-und-readas-label">Read as</Text>
                                <Collapse open={s.chips > 0} reveal="drop">
                                    <Badge tone="accent">Refund</Badge>
                                </Collapse>
                                <Collapse open={s.chips > 1} reveal="drop">
                                    <Badge tone="neutral">Arjun Mehta</Badge>
                                </Collapse>
                                <Collapse open={s.chips > 2} reveal="drop">
                                    <Badge tone="warning" dot>
                                        3 payments match
                                    </Badge>
                                </Collapse>
                            </div>
                        </Collapse>

                        {/* The question, with the three candidates side by side */}
                        <Collapse open={askOpen(s)}>
                            <div className="lp-und-ask-block">
                                <Text className="lp-und-q">Which one did you mean?</Text>
                                <div className="lp-und-options">
                                    {OPTIONS.map((o, i) => (
                                        <div
                                            key={o.amount}
                                            className="lp-und-opt"
                                            data-target={`opt-${i}`}
                                            data-picked={s.picked === i || undefined}
                                            data-dim={(s.picked >= 0 && s.picked !== i) || undefined}
                                        >
                                            <span className="lp-und-opt-top">
                                                <Text className="lp-und-amount">{o.amount}</Text>
                                                <Check on={s.picked === i} size={16} />
                                            </span>
                                            <Text className="lp-und-when">{o.when}</Text>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </Collapse>

                        {/* The plan, once it knows which payment */}
                        <Collapse open={s.plan} reveal="drop">
                            <div className="lp-und-plan">
                                <Check on size={18} />
                                <Text className="lp-und-plan-text">
                                    <Roll>{s.plan ? "Refund ₹5,600 · yesterday" : ""}</Roll>
                                </Text>
                                <Badge tone="success">Allowed</Badge>
                            </div>
                        </Collapse>
                    </Card>
                    <span data-target="rest" className="lp-und-rest" />
                </>
            )}
        </Stage>
    );
}
