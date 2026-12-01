import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "./Reveal.jsx";

export function FinalCta() {
    return (
        <section className="mx-auto w-full max-w-[1160px] px-5 pb-20 pt-6">
            <Reveal className="grid justify-items-center gap-5 rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground">
                <h2 className="max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">Say what you need. Watch it get done.</h2>
                <p className="max-w-md text-primary-foreground/70">Open a demo workspace in seconds. Try a request as an admin, then as a viewer, and see the same sentence behave differently.</p>
                <div className="flex flex-wrap justify-center gap-3">
                    <Button asChild size="lg" className="bg-brand text-brand-foreground hover:bg-brand/90">
                        <Link to="/signup">
                            Start free <ArrowRight />
                        </Link>
                    </Button>
                    <Button asChild size="lg" variant="ghost" className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
                        <Link to="/login">Sign in</Link>
                    </Button>
                </div>
            </Reveal>
        </section>
    );
}
