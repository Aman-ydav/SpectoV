import { BadgeCheck, EyeOff, KeyRound, ListChecks, MessageSquareText, MousePointerClick, ScrollText, Smartphone, Undo2 } from "lucide-react";

/**
 * What the three navbar menus contain.
 *
 *   - `items[].preview` says which animated piece shows on the right while that item is hovered/focused:
 *       { kind: "demo", id }  -> a "How it works" demo (features/landing/demos)
 *       { kind: "tile", id }  -> a trust bento tile (features/landing/tiles)
 *   - `tab` (How it works only) is sent to the section as the "dwim:how-tab" event so the right tab opens.
 *   - FAQ items carry their own answer text instead of a picture.
 *
 * NOTE: the four FAQ questions below are copied from FaqSection.jsx (it keeps its list private).
 * If the wording there changes, change it here too.
 */

export const HOW_TAB_EVENT = "dwim:how-tab";

export const MENUS = [
    {
        id: "how",
        label: "How it works",
        hash: "#how",
        cta: "See it step by step",
        items: [
            {
                id: "understand",
                title: "Understand",
                text: "Say it like you'd tell a colleague. If it's unclear, it asks.",
                icon: MessageSquareText,
                tab: "understand",
                preview: { kind: "demo", id: "understand" },
            },
            {
                id: "do",
                title: "Do",
                text: "It clicks through your real screen, one checked step at a time.",
                icon: MousePointerClick,
                tab: "do",
                preview: { kind: "demo", id: "do" },
            },
            {
                id: "prove",
                title: "Prove",
                text: "Each result is read back and confirmed, then saved as a receipt.",
                icon: BadgeCheck,
                tab: "prove",
                preview: { kind: "demo", id: "prove" },
            },
        ],
    },
    {
        id: "trust",
        label: "Trust",
        hash: "#trust",
        cta: "See the whole trust layer",
        items: [
            { id: "plan", title: "Plan preview", text: "See every step and its permission before anything runs.", icon: ListChecks, preview: { kind: "tile", id: "plan" } },
            { id: "perms", title: "Permissions", text: "Your role is the limit. Bigger asks go to a manager.", icon: KeyRound, preview: { kind: "tile", id: "perms" } },
            { id: "privacy", title: "Privacy", text: "Names and card numbers never reach the AI.", icon: EyeOff, preview: { kind: "tile", id: "privacy" } },
            { id: "rollback", title: "Rollback", text: "If a step fails, earlier ones are put back.", icon: Undo2, preview: { kind: "tile", id: "rollback" } },
            { id: "audit", title: "Audit trail", text: "A tamper-evident receipt for every step.", icon: ScrollText, preview: { kind: "tile", id: "audit" } },
            { id: "resume", title: "Resume", text: "Pick the task up again on any device.", icon: Smartphone, preview: { kind: "tile", id: "resume" } },
        ],
    },
    {
        id: "faq",
        label: "FAQ",
        hash: "#faq",
        cta: "See all questions",
        items: [
            { id: "chatbot", title: "Is this just a chatbot?", answer: "No. A chatbot answers in text. Dwim changes the real app: it opens the page, applies the filter, runs the action and then checks the result, and you watch it happen on your own screen." },
            { id: "misunderstand", title: "What if it misunderstands me?", answer: "You see the plan before anything runs. Unclear requests get a question instead of a guess, and risky steps need your confirmation or a manager's approval first." },
            { id: "allowed", title: "Can it do things I'm not allowed to do?", answer: "No. Every step is checked against your role on the server, regardless of what the AI suggested. If you can't do something yourself, Dwim can't do it for you." },
            { id: "data", title: "Who sees my data?", answer: "Names, emails and card numbers are replaced with placeholders before your request reaches an AI provider. The demo workspace uses fictional customers and payments." },
        ],
    },
];

/** Size of the picture slot on the right of a menu panel (px). Stage design size = this. */
export const PREVIEW_SIZE = { w: 340, h: 290 };
