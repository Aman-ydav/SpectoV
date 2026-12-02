import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTheme } from "./ThemeProvider.jsx";

/**
 * One button, no menu: it flips between light and dark. The icon turns over as the theme changes,
 * and the page itself reveals the new theme as a circle growing out of this button.
 */
export function ThemeToggle({ className, variant = "ghost" }) {
    const { resolved, toggle } = useTheme();
    const dark = resolved === "dark";

    return (
        <Button
            type="button"
            variant={variant}
            size="icon"
            className={cn("relative overflow-hidden", className)}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            aria-pressed={dark}
            onClick={(e) => toggle(e.currentTarget)}
        >
            <Sun
                className={cn(
                    "absolute size-4 transition-all duration-500 ease-[cubic-bezier(0.34,1.4,0.5,1)]",
                    dark ? "-rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"
                )}
            />
            <Moon
                className={cn(
                    "absolute size-4 transition-all duration-500 ease-[cubic-bezier(0.34,1.4,0.5,1)]",
                    dark ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-0 opacity-0"
                )}
            />
        </Button>
    );
}
