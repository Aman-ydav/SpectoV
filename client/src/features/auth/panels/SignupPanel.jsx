import { Avatar, Badge, Bar, Camera, Card, Collapse, Divider, Icon, LockScreen, Notification, Phone, Roll, Row, Segmented, Stage, Text } from "@/stageshow";
import { stageLook } from "@/features/landing/stageLook.js";
import "./signup.css";

/**
 * Signup panel: "your workspace is ready in seconds", ~14.5s loop.
 *
 * Content only: the workspace (one control, one result, then a list that runs off the bottom) and a
 * phone straddling its right edge, present from the first frame. A cursor changes "View as":
 * Analyst (Refund ₹6,400 is Not allowed) -> Support (Needs approval; the phone buzzes with the
 * approval request, the camera pushes in on it) -> Admin (Allowed, and the request clears because
 * the admin acted). The loop ends in its starting state: Admin, Allowed, a quiet phone.
 *
 * Layout: device pair. The workspace is pinned top-left and runs off the bottom; the phone straddles
 * its right edge over the margin, never over the controls.
 */

const initial = {
    role: 2, // 0 Analyst, 1 Support, 2 Admin
    notif: false,
    focus: null, // camera rect or null
};

// Poster: the beat that tells the story on its own: Support asked, the admin's phone has the request
const POSTER = { role: 1, notif: true, focus: null };

const RESULT = [
    { tone: "danger", word: "Not allowed" },
    { tone: "warning", word: "Needs approval" },
    { tone: "success", word: "Allowed" },
];

async function script(a) {
    await a.wait(1200);

    // 1. The role control: the camera pushes in, the cursor picks Analyst
    a.mark("analyst");
    await a.set({ focus: a.rect("roles", { layout: true }) });
    await a.wait(1000);
    await a.move({ at: "role-0", x: 0.82, y: 0.7 });
    await a.wait(250);
    await a.click();
    await a.set({ role: 0 });
    await a.wait(1700);

    // 2. Support: over the limit, so it needs approval; the admin's phone gets the request
    a.mark("support");
    await a.move({ at: "role-1", x: 0.82, y: 0.7 });
    await a.wait(250);
    await a.click();
    await a.set({ role: 1 });
    await a.wait(1300);
    await a.move("rest");
    await a.set({ notif: true });
    await a.wait(750);
    a.mark("phone");
    await a.set({ focus: a.rect("notif", { layout: true }) });
    await a.wait(2400);

    // 3. Admin: allowed directly, and the request clears because it was handled
    a.mark("admin");
    await a.set({ focus: a.rect("roles", { layout: true }) });
    await a.wait(1000);
    await a.move({ at: "role-2", x: 0.82, y: 0.7 });
    await a.wait(250);
    await a.click();
    await a.set({ role: 2, notif: false });
    await a.wait(1500);

    // 4. Wide again: the starting picture holds a beat before the loop restarts
    a.mark("payoff");
    await a.move("rest");
    await a.set({ focus: null });
    await a.wait(2600);
}

const ROWS = [
    { name: 84, meta: 40 },
    { name: "priya" },
    { name: 96, meta: 36 },
    { name: 70, meta: 44 },
    { name: 88, meta: 38 },
    { name: 78, meta: 42 },
    { name: 92, meta: 36 },
];

const PHONE_WALLPAPER =
    "radial-gradient(120% 70% at 25% 0%, rgba(255, 255, 255, 0.16), transparent 65%), linear-gradient(172deg, #4b4641 0%, #2a2724 100%)";

export default function SignupPanel({ width, height, theme }) {
    const G = width < 560 ? 20 : 28;
    const PW = width < 560 ? 204 : 224; // the phone's width: a notification must read at true iOS size
    const OVER = 56; // how far the phone overlaps the card's right edge: over its margin, never its controls
    const phoneLeft = width - PW - G; // a full gutter from the right edge: its notification is never cut
    const cardW = phoneLeft + OVER - G;
    const innerW = cardW - 16 - (16 + OVER); // the card pads its right side past the phone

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
            className="ap-su"
        >
            {(s) => (
                <>
                    <Camera focus={s.focus} pad={26} duration={1000}>
                        <Card className="ap-su-card" pad="medium" style={{ left: G, top: G, width: cardW, height: height - G + 60, paddingRight: 16 + OVER }}>
                            <div className="ap-su-head">
                                <Text className="ap-su-title">Your workspace</Text>
                                <Text className="ap-su-count">412 payments</Text>
                            </div>

                            <div className="ap-su-roles" data-target="roles">
                                <div className="ap-su-viewas">
                                    <Text className="ap-su-label">View as</Text>
                                    <Segmented
                                        className="ap-su-seg"
                                        items={["Analyst", "Support", "Admin"]}
                                        value={s.role}
                                        targets={["role-0", "role-1", "role-2"]}
                                        style={{ width: innerW - 62 }}
                                    />
                                </div>
                                <div className="ap-su-result">
                                    <Text className="ap-su-action">Refund ₹6,400</Text>
                                    <Badge tone={RESULT[s.role].tone} dot>
                                        <Roll>{RESULT[s.role].word}</Roll>
                                    </Badge>
                                </div>
                            </div>

                            <Divider />

                            <div className="ap-su-list">
                                {ROWS.map((r, i) =>
                                    r.name === "priya" ? (
                                        <Row
                                            key="priya"
                                            className="ap-su-row"
                                            pad={8}
                                            lead={<Avatar name="Priya Nair" size={26} />}
                                            title={<Text className="ap-su-name">Priya Nair</Text>}
                                            meta={<Text className="ap-su-amount">₹4,800</Text>}
                                        >
                                            <Badge tone="danger">Failed</Badge>
                                        </Row>
                                    ) : (
                                        <Row
                                            key={i}
                                            className="ap-su-row"
                                            pad={8}
                                            lead={<Avatar plain size={26} />}
                                            title={<Bar w={r.name} h={7} tone={3} />}
                                            meta={<Bar w={r.meta} h={7} tone={3} />}
                                        >
                                            <Bar w={54} h={20} r={10} tone={1} />
                                        </Row>
                                    )
                                )}
                            </div>
                        </Card>

                        <Phone width={PW} frame="pro" dark wallpaper={PHONE_WALLPAPER} className="ap-su-phone" style={{ left: phoneLeft, top: Math.round(height * 0.2) }}>
                            <LockScreen size="satellite" stack="top">
                                <Collapse open={s.notif} reveal="drop" data-target="notif">
                                    <Notification
                                        icon={<Icon name="check" filled size={18} />}
                                        title="Approval needed"
                                        body="Support asks to refund ₹6,400"
                                    />
                                </Collapse>
                                <Notification icon={<Icon name="bell" filled size={18} />} title="Refund approved" body="₹1,850 for Neha Rao" time="2m ago" />
                            </LockScreen>
                        </Phone>
                    </Camera>
                    <span data-target="rest" className="ap-su-rest" />
                </>
            )}
        </Stage>
    );
}
