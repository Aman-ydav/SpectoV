import { Badge, Check, Connector, Icon, Roll, Stage, States } from "@/stageshow";
import { stageLook } from "../stageLook.js";
import "./audit.css";

// AuditTile: a hash chain of four entries. Someone edits #43; the verify sweep ticks #41 and #42,
// fails on #43, and the link into #44 turns red. The edit is reverted, the sweep runs again and the
// chain is intact. The tamper is the only thing that happens to the data; it is undone by the
// story itself (a seen cause), not rewound.
//
// Real strings: four entry labels, three badge states, one edited amount. Hashes are identifiers.

const BLOCKS = [
    { n: 41, label: "Asked", hash: "9f3a…c21" },
    { n: 42, label: "Plan checked", hash: "c07e…5b8" },
    { n: 43, label: "Refund ₹2,300", hash: "4b9e…d07" },
    { n: 44, label: "Verified", hash: "a2d1…f36" },
];

// The tamper changes a digit, so the edited line is the same width as the original
const EDITED = { label: "Refund ₹9,300", hash: "e51c…7a9" };

const OK4 = ["ok", "ok", "ok", "ok"];
const NONE4 = ["none", "none", "none", "none"];

const initial = { edit: false, marks: OK4, status: "ok" };
const poster = initial;

async function script(a) {
    await a.wait(1100);
    a.mark("edit");
    await a.set({ edit: true });
    await a.wait(900);
    // verify again from the start
    a.mark("verify");
    await a.set({ marks: NONE4, status: "check" });
    await a.wait(450);
    await a.set({ marks: ["ok", "none", "none", "none"] });
    await a.wait(380);
    await a.set({ marks: ["ok", "ok", "none", "none"] });
    await a.wait(380);
    await a.set({ marks: ["ok", "ok", "bad", "none"], status: "bad" });
    await a.wait(2100);
    // the edit is reverted, then verified again
    a.mark("revert");
    await a.set({ edit: false, marks: NONE4, status: "check" });
    await a.wait(900);
    await a.set({ marks: ["ok", "none", "none", "none"] });
    await a.wait(300);
    await a.set({ marks: ["ok", "ok", "none", "none"] });
    await a.wait(300);
    await a.set({ marks: ["ok", "ok", "ok", "none"] });
    await a.wait(300);
    a.mark("payoff");
    await a.set({ marks: OK4, status: "ok" });
    await a.wait(2000);
}

function BlockMark({ state }) {
    return (
        <States
            value={state}
            align="end"
            className="lt-aud-mark"
            states={{
                none: <span className="lt-aud-slot" />,
                ok: <Check on size={16} />,
                bad: (
                    <span className="lt-aud-disc">
                        <Icon name="close" size={10} stroke={2.4} />
                    </span>
                ),
            }}
        />
    );
}

function Status({ status, align }) {
    return (
        <States
            value={status}
            align={align}
            className="lt-aud-status"
            states={{
                ok: (
                    <Badge tone="success" icon={<Icon name="check" size={12} />}>
                        Chain intact
                    </Badge>
                ),
                check: (
                    <Badge tone="neutral" icon={<Icon name="clock" size={12} />}>
                        Checking
                    </Badge>
                ),
                bad: (
                    <Badge tone="danger" icon={<Icon name="close" size={12} />}>
                        Chain broken at #43
                    </Badge>
                ),
            }}
        />
    );
}

export default function AuditTile({ width, height, theme }) {
    const wide = width >= 480;

    return (
        <Stage width={width} height={height} {...stageLook(theme)} initial={initial} poster={poster} script={script} play="loop" className="lt-aud">
            {(s, rect) => {
                const broken = s.status === "bad";
                const view = (b, i) => {
                    const hot = i === 2 && s.edit;
                    return {
                        label: hot ? EDITED.label : b.label,
                        hash: hot ? EDITED.hash : b.hash,
                    };
                };

                // Connectors: block i → block i+1 (horizontal when wide, down the left rail when narrow)
                const links = BLOCKS.slice(0, -1).map((_, i) => {
                    const from = rect(wide ? `ab-${i}` : `an-${i}`);
                    const to = rect(wide ? `ab-${i + 1}` : `an-${i + 1}`);
                    if (!from || !to) return null;
                    const bad = broken && i === 2;
                    const a = wide ? { x: from.x + from.width, y: from.y + from.height / 2 } : { x: from.x + from.width / 2, y: from.y + from.height + 2 };
                    const b = wide ? { x: to.x, y: to.y + to.height / 2 } : { x: to.x + to.width / 2, y: to.y - 2 };
                    return <Connector key={i} from={a} to={b} route="straight" dots="none" show className={`lt-aud-link${bad ? " lt-aud-link--bad" : ""}`} />;
                });

                return (
                    <div className="lt-aud-root" data-wide={wide || undefined}>
                        {wide ? (
                            <div className="lt-aud-chain">
                                {BLOCKS.map((b, i) => {
                                    const v = view(b, i);
                                    return (
                                        <div key={b.n} className="lt-aud-block" data-target={`ab-${i}`} data-bad={(broken && i === 2) || undefined} data-edit={(s.edit && i === 2) || undefined}>
                                            <div className="lt-aud-top">
                                                <span className="lt-aud-n">#{b.n}</span>
                                                <BlockMark state={s.marks[i]} />
                                            </div>
                                            <div className="lt-aud-label">
                                                {i === 2 ? <Roll align="start">{v.label}</Roll> : v.label}
                                            </div>
                                            <div className="lt-aud-hash">
                                                {i === 2 ? <Roll align="start">{v.hash}</Roll> : v.hash}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <ol className="lt-aud-rows">
                                {BLOCKS.map((b, i) => {
                                    const v = view(b, i);
                                    return (
                                        <li key={b.n} className="lt-aud-rowitem" data-bad={(broken && i === 2) || undefined} data-edit={(s.edit && i === 2) || undefined}>
                                            <span className="lt-aud-node" data-target={`an-${i}`} />
                                            <span className="lt-aud-n">#{b.n}</span>
                                            <span className="lt-aud-label">{i === 2 ? <Roll align="start">{v.label}</Roll> : v.label}</span>
                                            <span className="lt-aud-hash">{i === 2 ? <Roll align="end">{v.hash}</Roll> : v.hash}</span>
                                            <BlockMark state={s.marks[i]} />
                                        </li>
                                    );
                                })}
                            </ol>
                        )}
                        <div className="lt-aud-badge">
                            <Status status={s.status} align="start" />
                        </div>
                        {links}
                    </div>
                );
            }}
        </Stage>
    );
}
