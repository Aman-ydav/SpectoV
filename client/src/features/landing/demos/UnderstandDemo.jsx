import { useMemo } from "react";
import { Avatar, Badge, Bar, Camera, Check, Collapse, Field, Icon, Roll, Row, Stage, Text } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import { CAM, FEATHER, PAD, makeLook, makeLookBetween } from "./camera.js";
import "./understand.css";

/**
 * "Understand": it asks instead of guessing.
 *
 * Content only, no window. A person clicks the bar and types "Refund Arjun's payment" (the camera
 * leans in on the words), it is read as an action and a person and noticed to be ambiguous (three
 * payments match), so it asks with the three real candidates. The camera pushes in on the options,
 * the cursor picks the ₹5,600 one, and the plan row confirms it. The camera then pulls out to the
 * whole picture, which is also the poster. ~12.5s loop.
 */

const INTENT = "Refund Arjun's payment";
const OPTIONS = [
    { amount: "₹1,200", when: "3 days ago" },
    { amount: "₹2,450", when: "2 days ago" },
    { amount: "₹5,600", when: "Yesterday" },
];

const initial = { typed: "", typing: false, hints: true, chips: 0, ask: false, picked: -1, plan: false, focus: null };
const POSTER = { ...initial, typed: INTENT, hints: false, chips: 3, ask: true, picked: 2, plan: true };

// Idle suggestions under the empty bar: filler that gives the opening frame a full screen
const HINTS = [
    { w: 118, m: 34 },
    { w: 150, m: 28 },
    { w: 96, m: 40 },
];

function makeScript(W, H) {
    return async function script(a) {
        const look = makeLook(a, W, H);
        const between = makeLookBetween(a, W, H);
        await a.wait(500);

        // 1. A person clicks the bar and types the sentence; the camera leans in on the words
        a.mark("type");
        await a.move({ at: "field", x: 0.9, y: 0.55 });
        await a.wait(100);
        await a.click();
        await a.set({ typing: true, focus: look("field", 1.7, { ax: 0.3, dy: 26 }) });
        await a.wait(CAM + 50);
        await a.type("typed", INTENT, { interval: 48 });
        await a.wait(300);
        await a.set({ typing: false, hints: false });

        // 2. It reads the sentence: an action, a person, and a problem
        a.mark("read");
        await a.set({ chips: 1, focus: between("field", "chips", 1.5, { ax: 0.32 }) });
        await a.wait(520);
        await a.set({ chips: 2 });
        await a.wait(300);
        await a.set({ chips: 3 });
        await a.wait(650);

        // 3. ...and asks instead of guessing; the camera follows to the options
        a.mark("ask");
        await a.set({ ask: true });
        await a.set({ focus: look("options", 1.5, { ax: 0.72, dy: -26 }) });
        await a.wait(CAM + 150);

        // 4. A person picks the ₹5,600 payment
        a.mark("pick");
        await a.move({ at: "opt-2", x: 0.78, y: 0.7 });
        await a.wait(100);
        await a.click();
        await a.set({ picked: 2 });
        await a.wait(650);

        // 5. The plan row confirms which payment
        a.mark("plan");
        await a.set({ plan: true });
        await a.set({ focus: look("plan", 1.55, { ax: 0.2, dy: -34 }) });
        await a.wait(CAM + 150);

        // 6. Pull out: the whole picture is the payoff, and it holds
        a.mark("payoff");
        await a.move("rest");
        await a.set({ focus: null });
        await a.wait(CAM + 1500);

        // Exit around the anchor: the plan, then the question and chips; the bar clears itself
        await a.set({ plan: false });
        await a.wait(260);
        await a.set({ ask: false, chips: 0, typed: "", picked: -1 });
        await a.wait(380);
        await a.set({ hints: true });
        await a.wait(600);
    };
}

export default function UnderstandDemo({ width, height, theme }) {
    const narrow = width < 480;
    const short = height < 290;
    const side = narrow ? 16 : 36;
    const top = short ? 12 : narrow ? 22 : 46;
    const script = useMemo(() => makeScript(width, height), [width, height]);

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
            className="lp-und"
        >
            {(s) => (
                <>
                    <Camera focus={s.focus} pad={PAD} duration={CAM} feather={FEATHER}>
                        <div className="lp-und-col" data-narrow={narrow || undefined} data-short={short || undefined} style={{ padding: `${top}px ${side}px 0` }}>
                            <Field
                                className="lp-und-ask"
                                value={s.typed}
                                placeholder="What do you want to do?"
                                focused={s.typing}
                                leading={<Icon name="search" size={15} />}
                                box={{ "data-target": "field" }}
                            />

                            {/* Idle: a few quiet suggestions, until the sentence starts */}
                            <Collapse open={s.hints}>
                                <div className="lp-und-hints" aria-hidden="true">
                                    {HINTS.slice(0, short ? 2 : 3).map((h, i) => (
                                        <Row key={i} pad={8} lead={<Avatar plain size={20} />} title={<Bar w={h.w} h={7} tone={3} />} meta={<Bar w={h.m} h={7} tone={2} />} />
                                    ))}
                                </div>
                            </Collapse>

                            {/* How it read the sentence */}
                            <Collapse open={s.chips > 0}>
                                <div className="lp-und-chips" data-target="chips">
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
                            <Collapse open={s.ask}>
                                <div className="lp-und-ask-block">
                                    <Text className="lp-und-q">Which one did you mean?</Text>
                                    <div className="lp-und-options" data-target="options">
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
                                <div className="lp-und-plan" data-target="plan">
                                    <Check on size={18} />
                                    <Text className="lp-und-plan-text">
                                        <Roll>{s.plan ? "Refund ₹5,600 · yesterday" : ""}</Roll>
                                    </Text>
                                    <Badge tone="success">Allowed</Badge>
                                </div>
                            </Collapse>
                        </div>
                    </Camera>
                    <span data-target="rest" className="lp-und-rest" />
                </>
            )}
        </Stage>
    );
}
