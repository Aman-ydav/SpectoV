import { Link } from "react-router-dom";
import { ArrowUpRight, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { Reveal } from "./Reveal.jsx";

const FACTS = [
    { Icon: KeyRound, title: "Sessions in httpOnly cookies", body: "Your sign-in never touches page scripts or browser storage, and refresh tokens rotate on every use." },
    { Icon: ShieldCheck, title: "Roles enforced on the server", body: "Every step is re-checked against your role, whatever the AI suggested. Saying it never skips the rules." },
    { Icon: EyeOff, title: "Personal details masked", body: "Names, emails and card numbers are replaced with placeholders before text reaches an AI provider." },
];

export function TrustStrip() {
    return (
        <section id="security" className="mx-auto w-full max-w-[1160px] scroll-mt-20 px-5 py-16">
            <div className="grid gap-8 rounded-3xl border border-border bg-secondary p-8 lg:grid-cols-[minmax(0,320px)_1fr] lg:gap-12 lg:p-12">
                <Reveal className="grid content-start gap-3">
                    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Built like a payments tool, because it is one.</h2>
                    <Link to="/security" className="group inline-flex w-fit items-center gap-1 text-sm font-medium underline-offset-4 hover:underline">
                        How we protect your data <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </Link>
                </Reveal>
                <ul className="grid gap-6 sm:grid-cols-3">
                    {FACTS.map(({ Icon, title, body }, i) => (
                        <Reveal key={title} delay={i * 0.07} as="li" className="grid content-start gap-2">
                            <span className="grid size-9 place-items-center rounded-xl bg-card text-foreground" aria-hidden="true">
                                <Icon className="size-[18px]" />
                            </span>
                            <h3 className="font-semibold tracking-tight">{title}</h3>
                            <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
                        </Reveal>
                    ))}
                </ul>
            </div>
        </section>
    );
}
