import { RotateCw } from "lucide-react";
import { Avatar, Bar, Icon, Roll, Stage } from "@/stageshow";
import { artLook } from "./artLook.js";
import "./art.css";

// FAILED TODAY: a failed payment is retried and goes through. The card keeps its place: the amount rolls,
// the status rolls, the tile turns (cross, spinning arrow, tick). Two payments, ending where it began.

const initial = { amt: 4800, st: "failed" };
const LABEL = { failed: "Failed", retrying: "Retrying", paid: "Paid" };

async function script(a) {
    await a.wait(1200);
    await a.set({ st: "retrying" });
    await a.wait(1150);
    await a.set({ st: "paid" });
    await a.wait(1700);
    await a.set({ amt: 7400, st: "failed" }); // the next payment
    await a.wait(1500);
    await a.set({ st: "retrying" });
    await a.wait(1150);
    await a.set({ st: "paid" });
    await a.wait(1500);
    await a.set({ amt: 4800, st: "failed" });
    await a.wait(600);
}

const rupees = (n) => `₹${n.toLocaleString("en-IN")}`;

export default function FailedArt({ width, height, theme }) {
    return (
        <Stage width={width} height={height} {...artLook(theme)} initial={initial} poster={{ amt: 4800, st: "paid" }} script={script} play="loop" className="ov-art ov-fail">
            {(s) => (
                <>
                    <div className="ov-card ov-fail-card" data-st={s.st}>
                        <span className="ov-fail-tile">
                            <span className="ov-fail-glyph" data-for="failed">
                                <Icon name="close" size={16} stroke={2} />
                            </span>
                            <span className="ov-fail-glyph ov-fail-spin" data-for="retrying">
                                <RotateCw size={16} strokeWidth={2} absoluteStrokeWidth />
                            </span>
                            <span className="ov-fail-glyph" data-for="paid">
                                <Icon name="check" size={16} stroke={2} />
                            </span>
                        </span>
                        <span className="ov-fail-text">
                            <span className="ov-fail-amount">
                                <Roll variant="fade" align="start">
                                    {rupees(s.amt)}
                                </Roll>
                            </span>
                            <span className="ov-fail-status">
                                <Roll variant="fade" align="start">
                                    {LABEL[s.st]}
                                </Roll>
                            </span>
                        </span>
                    </div>
                    {/* the rest of the list, cut by the card's edge */}
                    <div className="ov-fail-rest" aria-hidden="true">
                        <Avatar plain size={18} />
                        <Bar w={44} h={7} tone={3} />
                    </div>
                </>
            )}
        </Stage>
    );
}
