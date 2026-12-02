import { Avatar, Badge, Bar, Button, Camera, Card, Check, Collapse, Field, Icon, Roll, Row, Spinner, Stage, Text } from "@/stageshow";
import { stageLook } from "@/features/landing/stageLook.js";
import "./login.css";

/**
 * Login panel: "pick up where you left off", ~13.5s loop.
 *
 * Content only (no window, sidebar or top bar): a payments list with the command card floating over
 * it. A cursor clicks the command line and types "Retry Priya's failed payment" (the camera pushes
 * in on the line), Enter shows the plan, the camera glides to it and the cursor presses Run. Each
 * step goes pending -> verified, then the camera glides to Priya's row, whose status rolls from
 * Failed to Succeeded while a receipt lands beside it. The camera releases to the wide shot and
 * holds the payoff (also the poster).
 *
 * Reset: Esc closes the bar (the seen cause): the text clears, the plan and the receipt leave while
 * the camera is on the command line. The list state is put back while the row is out of frame.
 *
 * Layout: pinned, bottom bleed. The list is centred, inset from the sides, running off the bottom.
 */

const INTENT = "Retry Priya's failed payment";

const initial = {
    typed: "",
    typing: false,
    plan: false,
    step: 0, // 0 idle, 1 first step running, 2 first done, 3 second running, 4 both done
    run: 0, // button: 0 "Run 2 steps", 1 running, 2 done
    row: false, // Priya's row selected
    fixed: false, // Priya's payment is now succeeded
    receipt: false,
    focus: null, // camera rect or null
};

const POSTER = { ...initial, typed: INTENT, plan: true, step: 4, run: 2, row: true, fixed: true, receipt: true };

async function script(a) {
    await a.wait(1100);

    // 1. Ask: the camera pushes in on the line being typed, then the cursor arrives
    a.mark("ask");
    await a.set({ focus: a.rect("zone", { layout: true }) });
    await a.wait(1000);
    await a.move({ at: "field", x: 0.93, y: 0.5 });
    await a.wait(250);
    await a.click();
    await a.set({ typing: true });
    await a.type("typed", INTENT, { interval: 46 });
    await a.wait(380);
    await a.key("enter");
    await a.set({ typing: false, plan: true });
    await a.wait(1000);

    // 2. The plan: camera on the whole card, then Run
    a.mark("plan");
    await a.set({ focus: a.rect("cmd", { layout: true }) });
    await a.wait(1500);
    await a.move({ at: "run", x: 0.93, y: 0.82 });
    await a.wait(300);
    await a.click();
    await a.set({ run: 1 });
    await a.wait(300);
    await a.set({ step: 1 });
    await a.wait(900);
    await a.set({ step: 2, row: true });
    await a.wait(650);
    await a.set({ step: 3 });
    await a.wait(900);
    await a.set({ step: 4, run: 2 });
    await a.wait(700);

    // 3. The payoff on the real row: Failed becomes Succeeded, a receipt lands beside it
    a.mark("row");
    await a.move("rest");
    await a.set({ focus: a.rect("pzone", { layout: true }) });
    await a.wait(1200);
    await a.set({ fixed: true });
    await a.wait(650);
    await a.set({ receipt: true });
    await a.wait(1500);

    // 4. Back to the wide shot; the payoff holds
    a.mark("payoff");
    await a.set({ focus: null });
    await a.wait(3400);

    // 5. Reset with a seen cause: Esc closes the bar. The row is put back while it is out of frame.
    a.mark("close");
    await a.key("esc");
    await a.set({ focus: a.rect("zone", { layout: true }), typed: "", plan: false, receipt: false });
    await a.wait(1100);
    await a.snap({ step: 0, run: 0, row: false, fixed: false });
    await a.set({ focus: null });
    await a.wait(1100);
}

// The list under the card: the story touches one row; the rest is filler
const ROWS = Array.from({ length: 10 }, (_, i) => ({ name: 70 + ((i * 23) % 44), meta: 36 + ((i * 13) % 18) }));
const PRIYA_AT = 5;
const HEAD = 36; // list header height
const ROW_H = 49; // every list row

export default function LoginPanel({ width, height, theme }) {
    const G = width < 560 ? 20 : 28;
    const listW = Math.min(width - G * 2 - 24, 440);
    const left = Math.round((width - listW) / 2);
    const cmdW = listW - 28;
    const recW = width < 520 ? 138 : 156;
    // The receipt straddles the list's right edge; it never leaves the stage
    const rowTop = G + HEAD + PRIYA_AT * ROW_H;
    const recLeft = Math.min(left + listW - Math.round(recW * 0.42), width - recW - 12);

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
            className="ap-lg"
        >
            {(s) => (
                <>
                    <Camera focus={s.focus} pad={26} duration={1000}>
                        <div className="ap-lg-list" style={{ left, top: G, width: listW, height: height - G + 60 }}>
                            <div className="ap-lg-head" style={{ height: HEAD }}>
                                <Bar w={78} h={8} tone={3} />
                                <Bar w={44} h={8} tone={2} />
                            </div>
                            {ROWS.map((r, i) =>
                                i === PRIYA_AT ? (
                                    <Row
                                        key="priya"
                                        className="ap-lg-row"
                                        style={{ height: ROW_H }}
                                        data-target="priya"
                                        pad={7}
                                        selected={s.row}
                                        lead={<Avatar name="Priya Nair" size={28} />}
                                        title={<Text className="ap-lg-name">Priya Nair</Text>}
                                        subtitle={
                                            <Text className="ap-lg-sub">
                                                <Roll>{s.fixed ? "Paid on retry" : "Insufficient balance"}</Roll>
                                            </Text>
                                        }
                                        meta={<Text className="ap-lg-amount">₹4,800</Text>}
                                    >
                                        <Badge className="ap-lg-status" tone={s.fixed ? "success" : "danger"}>
                                            <Roll>{s.fixed ? "Succeeded" : "Failed"}</Roll>
                                        </Badge>
                                    </Row>
                                ) : (
                                    <Row
                                        key={i}
                                        className="ap-lg-row"
                                        style={{ height: ROW_H }}
                                        pad={7}
                                        lead={<Avatar plain size={28} />}
                                        title={<Bar w={r.name} h={7} tone={3} />}
                                        subtitle={<Bar w={r.name - 24} h={6} tone={2} />}
                                        meta={<Bar w={r.meta} h={7} tone={3} />}
                                    >
                                        <Bar w={58} h={20} r={10} tone={1} />
                                    </Row>
                                )
                            )}
                        </div>

                        <Card className="ap-lg-cmd" data-target="cmd" pad="medium" style={{ left: left + 14, top: G + 12, width: cmdW }}>
                            <div className="ap-lg-fieldwrap">
                                <Field
                                    className="ap-lg-field"
                                    value={s.typed}
                                    placeholder="Ask Dwim to do something"
                                    focused={s.typing}
                                    leading={<Icon name="search" size={15} />}
                                    box={{ "data-target": "field" }}
                                />
                                <span className="ap-lg-zone" data-target="zone" aria-hidden="true" />
                            </div>
                            <Collapse open={s.plan} reveal="drop">
                                <div className="ap-lg-plan">
                                    <div className="ap-lg-step">
                                        <Check on={s.step >= 2} pending={s.step === 1} size={18} />
                                        <Text className="ap-lg-steptext">Open Priya's failed payment</Text>
                                        <Badge tone={s.step >= 2 ? "success" : "neutral"}>
                                            <Roll>{s.step >= 2 ? "Verified" : "Allowed"}</Roll>
                                        </Badge>
                                    </div>
                                    <div className="ap-lg-step">
                                        <Check on={s.step >= 4} pending={s.step === 3} size={18} />
                                        <Text className="ap-lg-steptext">Retry the ₹4,800 payment</Text>
                                        <Badge tone={s.step >= 4 ? "success" : "neutral"}>
                                            <Roll>{s.step >= 4 ? "Verified" : "Allowed"}</Roll>
                                        </Badge>
                                    </div>
                                    <div className="ap-lg-foot">
                                        <Button
                                            variant="primary"
                                            size="medium"
                                            data-target="run"
                                            icon={s.run === 1 ? <Spinner size={13} /> : s.run === 2 ? <Icon name="check" size={13} stroke={2} /> : undefined}
                                        >
                                            {s.run === 0 ? "Run 2 steps" : s.run === 1 ? "Running" : "Done"}
                                        </Button>
                                    </div>
                                </div>
                            </Collapse>
                        </Card>

                        <span className="ap-lg-pzone" data-target="pzone" aria-hidden="true" style={{ left, top: rowTop - 6, width: listW, height: ROW_H + 8 + 58 + 12 }} />
                        <div className="ap-lg-receipt" style={{ left: recLeft, top: rowTop + ROW_H + 8, width: recW }}>
                            <Collapse open={s.receipt} reveal="drop">
                                <Card pad="small" className="ap-lg-receipt-card">
                                    <Check on size={18} />
                                    <span className="ap-lg-receipt-text">
                                        <Text className="ap-lg-receipt-title">Receipt saved</Text>
                                        <Text className="ap-lg-receipt-sub">2 steps verified</Text>
                                    </span>
                                </Card>
                            </Collapse>
                        </div>
                    </Camera>
                    <span data-target="rest" className="ap-lg-rest" />
                </>
            )}
        </Stage>
    );
}
