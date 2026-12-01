import { useMemo } from "react";
import { Avatar, Bar, Button, Collapse, Icon, Phone, Roll, Row, Stage } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import "./resume.css";

// ResumeTile: a task started on the laptop, picked up on the phone. The phone is the object (kit
// Phone, lit from the first frame, pinned a gutter from the left and cropped by the tile); the
// laptop is carried by one line of the card: "Started on laptop".
//
// Beats: the card waits with "Resume" → a touch taps it → steps 4 and 5 fill → "Done" and the card
// holds. The reset is the card folding away and a fresh one dropping in (a Collapse), so no frame
// is ever empty and nothing rewinds in view.
//
// Real strings: "Started on laptop", "Step 3 of 5", "Retry 4 failed payments", "Resume", "Done".

const initial = { step: 3, phase: "idle", shown: true };
const poster = { step: 5, phase: "done", shown: true };

// Where the finger rests between taps (back here at the end of every loop)
const rest = (width, height) => ({ x: Math.round(width * 0.78), y: height - 22 });

const makeScript = (width, height) => async (a) => {
    await a.wait(1500);
    a.mark("tap");
    await a.click({ at: "rsm-go", x: 0.86, y: 0.55 });
    await a.set({ phase: "running" });
    await a.wait(900);
    await a.set({ step: 4 });
    await a.wait(1150);
    await a.set({ step: 5 });
    await a.wait(1000);
    a.mark("done");
    await a.set({ phase: "done" });
    await a.wait(2800);
    // The card folds away and the finger lifts; the reset happens while the card is closed
    await a.set({ shown: false });
    a.move(rest(width, height));
    await a.wait(750);
    await a.snap({ step: 3, phase: "idle" });
    await a.set({ shown: true });
    await a.wait(1400);
};

export default function ResumeTile({ width, height, theme }) {
    // Stable identity per size, so a re-render never restarts the loop
    const script = useMemo(() => makeScript(width, height), [width, height]);
    const roomy = width >= 400;
    const phoneW = 340;
    const left = roomy ? Math.round((width - phoneW) / 2) : 18; // one gutter: top and left match
    const top = 18;
    const cardW = roomy ? 370 : 250;
    const dark = theme === "dark";

    return (
        <Stage
            width={width}
            height={height}
            {...stageLook(theme)}
            initial={initial}
            poster={poster}
            script={script}
            cursor={{ at: rest(width, height), style: "touch" }}
            play="loop"
            className="lt-rsm"
        >
            {(s) => (
                <Phone width={phoneW} frame="pro" dark={dark} className="lt-rsm-phone" style={{ position: "absolute", left, top }}>
                    <div className="lt-rsm-app" data-dark={dark || undefined}>
                        <Collapse open={s.shown} reveal="drop">
                            <div className="lt-rsm-card" style={{ width: cardW }} data-phase={s.phase}>
                                <div className="lt-rsm-meta">
                                    <span className="lt-rsm-from">
                                        <Icon name="clock" size={13} />
                                        <Roll variant="fade" align="start">{s.phase === "done" ? "Finished on phone" : "Started on laptop"}</Roll>
                                    </span>
                                    <span className="lt-rsm-step">
                                        <Roll variant="fade" align="end">{`Step ${s.step} of 5`}</Roll>
                                    </span>
                                </div>
                                <div className="lt-rsm-title">Retry 4 failed payments</div>
                                <div className="lt-rsm-segs" aria-hidden>
                                    {[1, 2, 3, 4, 5].map((n) => (
                                        <span key={n} className="lt-rsm-seg" data-on={n <= s.step || undefined} />
                                    ))}
                                </div>
                                <Button
                                    variant="primary"
                                    size="large"
                                    className="lt-rsm-btn"
                                    data-target="rsm-go"
                                    icon={s.phase === "done" ? <Icon name="check" size={14} stroke={2} /> : undefined}
                                >
                                    {s.phase === "done" ? "Done" : s.phase === "running" ? "Resuming" : "Resume"}
                                </Button>
                            </div>
                        </Collapse>
                        {/* The rest of the list: filler under the card, cut by the tile. It also keeps the screen a
                            complete app while the card is folded away between loops. */}
                        <div className="lt-rsm-list" style={{ width: cardW }} aria-hidden>
                            {[[96, 150], [72, 124], [108, 140]].map(([a, b], i) => (
                                <Row key={i} pad={8} lead={<Avatar plain size={34} />} title={<Bar w={a} h={8} tone={3} />} subtitle={<Bar w={b} h={7} tone={2} />} />
                            ))}
                        </div>
                    </div>
                </Phone>
            )}
        </Stage>
    );
}
