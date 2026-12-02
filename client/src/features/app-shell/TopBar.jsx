import { Menu } from "lucide-react";
import { useDispatch } from "react-redux";
import { AskIcon } from "@/components/AskIcon.jsx";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/StatusBadge.jsx";
import { ThemeToggle } from "@/components/theme/ThemeToggle.jsx";
import { openCommand } from "@/store/uiSlice.js";
import { useSession } from "@/features/auth/useSession.js";
import { UserMenu } from "./UserMenu.jsx";
import { ViewAsMenu } from "./ViewAsMenu.jsx";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);

export function TopBar({ onOpenNav }) {
    const dispatch = useDispatch();
    const { workspace, role } = useSession();

    return (
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur md:px-8">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={onOpenNav} aria-label="Open navigation">
                <Menu />
            </Button>

            <div className="hidden min-w-0 items-center gap-2 md:flex">
                <span className="truncate text-sm font-medium">{workspace?.name}</span>
                {role ? <RoleBadge role={role} /> : null}
            </div>

            <button
                type="button"
                onClick={() => dispatch(openCommand())}
                className="group mx-auto flex h-10 min-w-0 max-w-md flex-1 items-center gap-2.5 rounded-full border border-border bg-card pl-2.5 pr-3.5 text-sm text-muted-foreground transition-[transform,border-color] duration-200 hover:-translate-y-px hover:border-foreground/40"
                aria-label="Open the intent bar: what do you want to do?"
            >
                <AskIcon size="md" />
                <span className="flex-1 truncate text-left">Ask Dwim: what do you want to do?</span>
                <kbd className="hidden rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] sm:inline">
                    {isMac ? "⌘ K" : "Ctrl K"}
                </kbd>
            </button>

            <div className="flex shrink-0 items-center gap-2">
                {role ? <RoleBadge role={role} className="hidden sm:inline-flex md:hidden" /> : null}
                <ViewAsMenu />
                <ThemeToggle />
                <UserMenu />
            </div>
        </header>
    );
}
