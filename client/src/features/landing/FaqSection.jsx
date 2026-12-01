import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Reveal } from "./Reveal.jsx";

const FAQS = [
    { q: "Is this just a chatbot?", a: "No. A chatbot answers in text. Dwim changes the real app: it opens the page, applies the filter, runs the action and then checks the result, and you watch it happen on your own screen." },
    { q: "What if it misunderstands me?", a: "You see the plan before anything runs. Unclear requests get a question instead of a guess, and risky steps need your confirmation or a manager's approval first." },
    { q: "Can it do things I'm not allowed to do?", a: "No. Every step is checked against your role on the server, regardless of what the AI suggested. If you can't do something yourself, Dwim can't do it for you." },
    { q: "Who sees my data?", a: "Names, emails and card numbers are replaced with placeholders before your request reaches an AI provider. The demo workspace uses fictional customers and payments." },
    { q: "What happens if an AI provider is down?", a: "It tries the next provider, and a built-in parser covers common requests with no AI at all, so you're never stuck waiting on someone else's outage." },
    { q: "Can I delete my data?", a: "Yes. In Settings you can download everything we hold about you, or permanently delete your account and workspace." },
];

export function FaqSection() {
    return (
        <section id="faq" className="mx-auto w-full max-w-3xl scroll-mt-20 px-5 py-16 lg:py-24">
            <Reveal className="grid gap-3 text-center">
                <p className="text-sm font-medium text-brand-ink">Questions</p>
                <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Fair things to ask</h2>
            </Reveal>
            <Reveal delay={0.05} className="mt-8">
                <Accordion type="single" collapsible className="w-full">
                    {FAQS.map((f, i) => (
                        <AccordionItem key={f.q} value={`faq-${i}`}>
                            <AccordionTrigger className="text-left text-base font-medium">{f.q}</AccordionTrigger>
                            <AccordionContent className="text-[15px] leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
                        </AccordionItem>
                    ))}
                </Accordion>
            </Reveal>
        </section>
    );
}
