import { useState } from "react";
import { Outlet } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Wordmark } from "@/components/Wordmark.jsx";
import { cn } from "@/lib/utils";
import { toggleRail } from "@/store/uiSlice.js";
import { CommandStub } from "@/features/intent/CommandStub.jsx";
import { RailNav } from "./RailNav.jsx";
import { TopBar } from "./TopBar.jsx";

/** The signed-in shell: collapsible rail (desktop), sheet navigation (mobile), top bar, page outlet. */
export default function AppLayout() {
    const dispatch = useDispatch();
    const collapsed = useSelector((s) => s.ui.railCollapsed);
    const [mobileNav, setMobileNav] = useState(false);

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
                    className={cn(
                        "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-card px-3 py-4 transition-[width] duration-300 ease-out md:flex",
                        collapsed ? "w-[68px]" : "w-60"
                    )}
                >
                    <div className={cn("mb-6 flex h-8 items-center px-2", collapsed ? "justify-center" : "justify-between")}>
                        {collapsed ? <Wordmark to="/app" className="text-lg" /> : <Wordmark to="/app" />}
                    </div>
                    <RailNav collapsed={collapsed} />
                    <div className="mt-auto">
                        <Button
                            variant="ghost"
                            size={collapsed ? "icon" : "sm"}
                            className={cn("text-muted-foreground", collapsed ? "mx-auto" : "w-full justify-start")}
                            onClick={() => dispatch(toggleRail())}
                            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
                            aria-pressed={collapsed}
                        >
                            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                            {collapsed ? null : "Collapse"}
                        </Button>
                    </div>
                </aside>

                <div className="flex min-w-0 flex-1 flex-col">
                    <TopBar onOpenNav={() => setMobileNav(true)} />
                    <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 outline-none md:px-8 md:py-8">
                        <Outlet />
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

            <CommandStub />
        </TooltipProvider>
    );
}
