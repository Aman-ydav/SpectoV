import { ShieldCheck } from "lucide-react";
import { Icon, Roll, Stage } from "@/stageshow";
import { artLook } from "./artLook.js";
import "./art.css";

// PENDING APPROVALS: a stack of refund requests waiting for an admin. The front one is approved (tile
// turns to a tick), slides out to the right, and the next one steps forward while a fresh one arrives
// behind it. A cycle of four requests, so the loop ends on the stack it began with.

const AMOUNTS = ["₹9,200", "₹6,400", "₹8,000", "₹5,800"];
const amount = (j) => AMOUNTS[((j % AMOUNTS.length) + AMOUNTS.length) % AMOUNTS.length];

// A deck: each card sits 8px lower and 6px further in than the one in front, so only a strip of the
// cards behind shows. Position p: 0 = front, -1 = leaving to the right, 2 = arriving behind the deck.
const place = (p) => {
    if (p < 0) return { transform: "translate(170px, 16px)", opacity: 0, zIndex: 0 };
    return { transform: `translate(${p * 4}px, ${16 + p * 8}px)`, opacity: p > 1 ? 0 : 1, zIndex: 10 - p };
};

const initial = { k: 0, ok: false };

async function script(a) {
    await a.wait(1200);
    for (let i = 1; i <= 4; i++) {
        await a.set({ ok: true }); // the front request is approved...
        await a.wait(850);
        await a.set({ k: i, ok: false }); // ...and leaves; the next steps forward
        await a.wait(1050);
    }
    await a.snap({ k: 0, ok: false });
    await a.wait(120);
}

export default function ApprovalsArt({ width, height, theme }) {
    return (
        <Stage width={width} height={height} {...artLook(theme)} initial={initial} poster={initial} script={script} play="loop" className="ov-art ov-appr">
            {(s) => (
                <>
                    {[-1, 0, 1, 2].map((p) => {
                        const j = s.k + p; // request number; p = position (0 = front)
                        const front = p === 0;
                        const approved = front && s.ok;
                        return (
                            <div key={j} className="ov-card ov-appr-card" data-ok={approved || undefined} style={place(p)}>
                                <span className="ov-appr-tile">
                                    <span className="ov-appr-glyph" data-for="wait">
                                        <ShieldCheck size={16} strokeWidth={1.75} absoluteStrokeWidth />
                                    </span>
                                    <span className="ov-appr-glyph" data-for="ok">
                                        <Icon name="check" size={16} stroke={2} />
                                    </span>
                                </span>
                                <span className="ov-appr-text">
                                    <span className="ov-appr-amount">{amount(j)}</span>
                                    <span className="ov-appr-status">
                                        <Roll variant="fade" align="start">
                                            {approved ? "Approved" : "Waiting"}
                                        </Roll>
                                    </span>
                                </span>
                            </div>
                        );
                    })}
                </>
            )}
        </Stage>
    );
}
