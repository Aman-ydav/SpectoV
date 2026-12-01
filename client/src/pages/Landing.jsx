import { Link } from "react-router-dom";
import { Field, Stage, Text, Window } from "@/stageshow";
import { Button } from "@/components/ui/button";
import { PublicFooter } from "@/components/PublicFooter.jsx";
import { Wordmark } from "@/components/Wordmark.jsx";
import { brand } from "@/config/brand.js";
import { usePageTitle } from "@/lib/usePageTitle.js";
import { useGetHealthQuery } from "@/store/api.js";

// Placeholder landing: proves tokens, store, API proxy and the vendored Stageshow kit all work.
// The real landing page (hero demo + trust bento) is built in M4 per docs/03-UI-UX.md.

const initial = { q: "" };
const poster = { q: "Find why Priya's payment failed" };

async function script(a) {
    await a.wait(600);
    await a.type("q", "Find why Priya's payment failed", { interval: 45 });
    await a.wait(2200);
}

function ApiStatus() {
    const { isSuccess, isError, isLoading } = useGetHealthQuery(undefined, { pollingInterval: 15000 });
    const label = isSuccess ? "API online" : isLoading ? "Checking API…" : isError ? "API offline" : "";
    const tone = isSuccess ? "bg-success" : isError ? "bg-destructive" : "bg-warning";
    return (
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className={`size-2 rounded-full ${tone}`} aria-hidden="true" />
            {label}
        </span>
    );
}

export default function Landing() {
    usePageTitle("");
    return (
        <div className="grid min-h-screen grid-rows-[1fr_auto]">
            <main className="mx-auto grid w-full max-w-5xl content-center gap-10 px-6 py-16">
                <header className="flex items-center justify-between gap-3">
                    <Wordmark to={null} />
                    <div className="flex items-center gap-2">
                        <ApiStatus />
                        <Button asChild variant="ghost" size="sm">
                            <Link to="/login">Sign in</Link>
                        </Button>
                        <Button asChild size="sm">
                            <Link to="/signup">Get started</Link>
                        </Button>
                    </div>
                </header>

                <section className="grid items-center gap-10 md:grid-cols-2">
                    <div className="grid gap-5">
                        <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight">{brand.tagline}</h1>
                        <p className="max-w-md text-lg text-muted-foreground">{brand.description}</p>
                        <p className="font-mono text-xs text-muted-foreground">Foundation build: product pages arrive milestone by milestone.</p>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-border">
                        <Stage width={520} height={300} initial={initial} poster={poster} script={script} play="loop">
                            {(s) => (
                                <Window url="app.dwim.dev">
                                    <div style={{ padding: 20, display: "grid", gap: 12 }}>
                                        <Text>What do you want to do?</Text>
                                        <Field label="Intent" value={s.q} focused />
                                    </div>
                                </Window>
                            )}
                        </Stage>
                    </div>
                </section>
            </main>
            <PublicFooter />
        </div>
    );
}
