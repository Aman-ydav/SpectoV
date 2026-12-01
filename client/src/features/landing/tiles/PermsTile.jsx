import { Badge, Roll, Segmented, Stage } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import "./perms.css";

// COMPONENT tile: one control at real size, no window chrome. "Refund ₹6,400" asked as three roles;
// the selector walks Analyst -> Support -> Admin and the result badge changes on its own pill.
// Loop ≈ 9s, ends back on Analyst (the click that resets it is the visible cause).
// The card fills the picture with one gutter on every side (bento: one frame, one gutter).

const ROLES = ["Analyst", "Support", "Admin"];
const RESULT = [
    { tone: "danger", text: "Not allowed" },
    { tone: "warning", text: "Needs approval" },
    { tone: "success", text: "Allowed" },
];

const initial = { role: 0 };
const poster = { role: 1 }; // the interesting one: over the limit, so it asks

async function script(a) {
    await a.wait(900);
    await a.click({ at: "support", x: 0.86, y: 0.72 }); // aim beside the word, never over it
    await a.set({ role: 1 });
    await a.wait(2100);
    await a.click({ at: "admin", x: 0.86, y: 0.72 });
    await a.set({ role: 2 });
    await a.wait(2100);
    await a.click({ at: "analyst", x: 0.86, y: 0.72 });
    await a.set({ role: 0 });
    await a.move("rest");
    await a.wait(1500);
}

export default function PermsTile({ width, height, theme, stacked }) {
    const gutter = stacked ? 18 : 24;
    return (
        <Stage
            width={width}
            height={height}
            initial={initial}
            poster={poster}
            script={script}
            play="loop"
            cursor={{ at: "rest", style: "arrow", ripple: true }}
            className="lt-perm-root"
            {...stageLook(theme)}
        >
            {(s) => {
                const r = RESULT[s.role];
                return (
                    <>
                        <div className="lt-perm-card" style={{ "--g": `${gutter}px` }}>
                            <div className="lt-perm-head">
                                <span className="lt-perm-title">Refund ₹6,400</span>
                                <span className="lt-perm-limit">limit ₹5,000</span>
                            </div>
                            <Segmented className="lt-perm-seg" items={ROLES} value={s.role} targets={["analyst", "support", "admin"]} cursor="pointer" />
                            <div className="lt-perm-result">
                                <Badge tone={r.tone} dot className="lt-perm-badge">
                                    <Roll variant="fade">{r.text}</Roll>
                                </Badge>
                            </div>
                        </div>
                        <span data-target="rest" className="lt-perm-rest" />
                    </>
                );
            }}
        </Stage>
    );
}
