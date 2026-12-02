import { Avatar, Icon, Stage } from "@/stageshow";
import { artLook } from "./artLook.js";
import "./art.css";

// VOLUME: money arriving. Payment rows drop in at the top of a short list; the oldest slides off the
// bottom of the card. Four payments in a cycle of four, so the loop ends on the very picture it began with
// (the counter snaps back to 0 while the two states look identical).

const PAY = [
    { name: "Meera Kapoor", amount: "₹2,300" },
    { name: "Rahul Das", amount: "₹4,150" },
    { name: "Isha Verma", amount: "₹640" },
    { name: "Vikram Singh", amount: "₹3,200" },
];
const pay = (j) => PAY[((j % PAY.length) + PAY.length) % PAY.length];

const PITCH = 38;
const TOP = 16;

const initial = { k: 0 };

async function script(a) {
    await a.wait(1300);
    for (let i = 1; i <= 4; i++) {
        await a.set({ k: i });
        await a.wait(1750);
    }
    await a.snap({ k: 0 });
    await a.wait(120);
}

export default function VolumeArt({ width, height, theme }) {
    return (
        <Stage width={width} height={height} {...artLook(theme)} initial={initial} poster={initial} script={script} play="loop" className="ov-art ov-vol">
            {(s) => (
                <>
                    {[-3, -2, -1, 0, 1].map((d) => {
                        const j = s.k + d; // arrival number
                        const p = s.k - j; // 0 = newest
                        const shown = p >= 0 && p <= 1;
                        const row = pay(j);
                        return (
                            <div key={j} className="ov-card ov-vol-row" style={{ transform: `translateY(${TOP + p * PITCH}px)`, opacity: shown ? 1 : 0 }}>
                                <Avatar name={row.name} size={20} />
                                <span className="ov-vol-amount">{row.amount}</span>
                            </div>
                        );
                    })}
                </>
            )}
        </Stage>
    );
}
