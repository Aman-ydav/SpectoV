import { Suspense, useEffect, useState } from "react";
import { Link, Outlet } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableSkeleton } from "@/components/states.jsx";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Wordmark } from "@/components/Wordmark.jsx";
import { brand } from "@/config/brand.js";
import { cn } from "@/lib/utils";
import { IntentBar } from "@/features/intent/IntentBar.jsx";
import { RailNav } from "./RailNav.jsx";
import { TopBar } from "./TopBar.jsx";
import { useRail } from "./useRail.js";

const isTyping = (el) => el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);

/** The signed-in shell: collapsible rail (desktop), sheet navigation (mobile), top bar, page outlet. */
export default function AppLayout() {
    const { collapsed, toggle } = useRail();
    const [mobileNav, setMobileNav] = useState(false);

    // "[" collapses / expands the rail (not while typing, not with a modifier key)
    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== "[" || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
            e.preventDefault();
            toggle();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [toggle]);

    const label = collapsed ? "Expand sidebar" : "Collapse sidebar";

    return (
        <TooltipProvider delayDuration={150}>
            <a
                href="#main"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
            >
                Skip to content
            </a>

            <div className="flex min-h-screen bg-background">
                <aside
                    id="app-rail"
                    data-collapsed={collapsed || undefined}
                    className={cn(
                        "sticky top-0 hidden h-screen shrink-0 flex-col overflow-hidden border-r border-border bg-card px-3 py-4 transition-[width] duration-300 ease-out md:flex",
                        collapsed ? "w-[68px]" : "w-60"
                    )}
                >
                    <div className={cn("mb-6 flex items-center", collapsed ? "flex-col gap-2" : "h-9 justify-between pl-2")}>
                        {collapsed ? (
                            <Link to="/app" aria-label={`${brand.name} home`} className="rounded-md text-lg font-semibold tracking-tight">
                                {brand.wordmark.charAt(0)}
                                <span className="text-brand">.</span>
                            </Link>
                        ) : (
                            <Wordmark to="/app" />
                        )}
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-9 text-muted-foreground transition-transform duration-200 hover:text-foreground active:scale-95"
                                    onClick={toggle}
                                    aria-label={label}
                                    aria-expanded={!collapsed}
                                    aria-controls="app-rail"
                                >
                                    {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                                {label} <kbd className="ml-1 rounded border border-border px-1 font-mono text-[11px]">[</kbd>
                            </TooltipContent>
                        </Tooltip>
                    </div>
                    <RailNav collapsed={collapsed} />
                </aside>

                <div className="flex min-w-0 flex-1 flex-col">
                    <TopBar onOpenNav={() => setMobileNav(true)} />
                    <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none md:px-8 md:py-8">
                        <Suspense fallback={<TableSkeleton rows={5} cols={4} />}>
                            <Outlet />
                        </Suspense>
                    </main>
                </div>
            </div>

            <Sheet open={mobileNav} onOpenChange={setMobileNav}>
                <SheetContent side="left" className="w-72 px-3 py-4">
                    <SheetHeader className="px-2 pb-2">
                        <SheetTitle>
                            <Wordmark to={null} />
                        </SheetTitle>
                        <SheetDescription className="sr-only">Main navigation</SheetDescription>
                    </SheetHeader>
                    <RailNav onNavigate={() => setMobileNav(false)} />
                </SheetContent>
            </Sheet>

            <IntentBar />
        </TooltipProvider>
    );
}
