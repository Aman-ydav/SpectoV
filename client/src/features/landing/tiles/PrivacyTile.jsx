import { Bar, Icon, Roll, Stage, States } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import "./privacy.css";

// COMPONENT tile (1x2, tall): the privacy gateway as ONE sectioned card, three equal sections.
//   You wrote   : a sentence with an email, a card number and a name (they get marked)
//   The AI saw  : the same sentence with placeholder tokens (what leaves our server)
//   You get     : the AI's answer comes back in tokens, and the real values are restored HERE
// Loop ≈ 11s. Sections 2 and 3 start as quiet placeholders; section 1 is the anchor and never leaves.
// The sections are equal height, so no change of text can move anything.

// k = which private value (the same three appear in all three sections)
// (a token never sits against punctuation, so every private value is followed by a plain word)
const WROTE = [
    { t: "Why did card " },
    { k: 1, t: "4111 1111 1111 1111" },
    { t: " fail for " },
    { k: 0, t: "rohan.gupta@example.com" },
    { t: " today? " },
    { k: 2, t: "Rohan Gupta" },
    { t: " called." },
];
const TOKEN = ["EMAIL_1", "CARD_1", "NAME_1"];
// The answer is laid out on fixed lines (br), so restoring values of a different width can never reflow it
const REPLY = [
    { t: "Card " },
    { k: 1, real: "•••• 1111" },
    { t: " has expired" },
    { br: true },
    { t: "Ask " },
    { k: 2, real: "Rohan Gupta" },
    { t: " for a new one" },
];

const initial = { mark: 0, saw: 0, saw_on: "idle", reply: "idle", restored: false };
const poster = { mark: 3, saw: WROTE.length, saw_on: "full", reply: "full", restored: true };

async function script(a) {
    await a.wait(900);
    // 1. the private parts are picked out, one by one
    for (let k = 1; k <= 3; k++) {
        await a.set({ mark: k });
        await a.wait(480);
    }
    await a.wait(300);
    // 2. what the AI sees: the same sentence, tokens in place of the private parts
    await a.set({ saw_on: "full" });
    for (let i = 1; i <= WROTE.length; i++) {
        a.put({ saw: i });
        await a.wait(170);
    }
    await a.wait(700);
    // 3. the answer arrives in tokens...
    await a.set({ reply: "full" });
    await a.wait(1100);
    // ...and the real values are put back here, on your side
    await a.set({ restored: true });
    await a.wait(2800); // the payoff holds
    // exit around the anchor: the answer, then the AI's copy, leave; the marks fade last
    await a.set({ reply: "idle" });
    await a.wait(260);
    await a.set({ saw_on: "idle" });
    await a.wait(260);
    await a.set({ mark: 0 });
    await a.wait(450);
    await a.snap({ saw: 0, restored: false }); // reset while hidden behind the placeholders
    await a.wait(500);
}

// Quiet bars in the footprint of the text that replaces them. Pixel widths: a shrink-wrapped
// States slot would collapse percentages.
function Placeholder({ lines, inner }) {
    return (
        <span className="lt-priv-bars">
            {lines.map((f, i) => (
                <Bar key={i} w={Math.round(inner * f)} h={7} r={3.5} tone={3} />
            ))}
        </span>
    );
}

export default function PrivacyTile({ width, height, theme, stacked }) {
    const g = stacked ? 14 : 20;
    const inner = width - 2 * g - (stacked ? 24 : 36); // a section's text column
    return (
        <Stage width={width} height={height} initial={initial} poster={poster} script={script} play="loop" className="lt-priv-root" {...stageLook(theme)}>
            {(s) => (
                <div className="lt-priv" data-stacked={stacked || undefined} style={{ "--g": `${g}px` }}>
                    {/* 1. what you wrote: the anchor, always there */}
                    <section className="lt-priv-sec">
                        <div className="lt-priv-label">You wrote</div>
                        <p className="lt-priv-text">
                            {WROTE.map((seg, i) =>
                                seg.k === undefined ? (
                                    <span key={i}>{seg.t}</span>
                                ) : (
                                    <span key={i} className="lt-priv-pii" data-on={s.mark > seg.k || undefined}>
                                        {seg.t}
                                    </span>
                                ),
                            )}
                        </p>
                    </section>

                    <div className="lt-priv-rule" data-on={s.mark === 3 || undefined}>
                        <span className="lt-priv-disc">
                            <Icon name="lock" size={12} filled />
                        </span>
                    </div>

                    {/* 2. what the AI saw */}
                    <section className="lt-priv-sec">
                        <div className="lt-priv-label">The AI saw</div>
                        <States
                            value={s.saw_on}
                            align="start"
                            className="lt-priv-states"
                            states={{
                                idle: <Placeholder inner={inner} lines={[0.96, 0.88, 0.62]} />,
                                full: (
                                    <p className="lt-priv-text">
                                        {WROTE.map((seg, i) => (
                                            <span key={i} className="lt-priv-seg" data-on={i < s.saw || undefined}>
                                                {seg.k === undefined ? seg.t : <span className="lt-priv-tok">{TOKEN[seg.k]}</span>}
                                            </span>
                                        ))}
                                    </p>
                                ),
                            }}
                        />
                    </section>

                    <div className="lt-priv-rule" data-on={s.reply === "full" || undefined}>
                        <span className="lt-priv-disc">
                            <Icon name="chevron-down" size={14} />
                        </span>
                    </div>

                    {/* 3. what you get back: tokens, then the real values */}
                    <section className="lt-priv-sec">
                        <div className="lt-priv-label">You get</div>
                        <States
                            value={s.reply}
                            align="start"
                            className="lt-priv-states"
                            states={{
                                idle: <Placeholder inner={inner} lines={[0.92, 0.58]} />,
                                full: (
                                    <div className="lt-priv-twin">
                                        <p className="lt-priv-text lt-priv-reply">
                                            {REPLY.map((seg, i) =>
                                                seg.br ? (
                                                    <br key={i} />
                                                ) : seg.k === undefined ? (
                                                    seg.t
                                                ) : (
                                                    <span key={i} className="lt-priv-tok" data-real={s.restored || undefined}>
                                                        <Roll align="start">{s.restored ? seg.real : TOKEN[seg.k]}</Roll>
                                                    </span>
                                                ),
                                            )}
                                        </p>
                                        {/* an invisible twin in the widest form (pills) holds the footprint, so the section never moves when the text changes */}
                                        <p className="lt-priv-text lt-priv-reply lt-priv-ghost" aria-hidden>
                                            {REPLY.map((seg, i) =>
                                                seg.br ? (
                                                    <br key={i} />
                                                ) : seg.k === undefined ? (
                                                    seg.t
                                                ) : (
                                                    <span key={i} className="lt-priv-tok">
                                                        {TOKEN[seg.k]}
                                                    </span>
                                                ),
                                            )}
                                        </p>
                                    </div>
                                ),
                            }}
                        />
                    </section>
                </div>
            )}
        </Stage>
    );
}
