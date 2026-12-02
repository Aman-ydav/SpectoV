import { WandSparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The mark for "ask Dwim" (the AI action) everywhere it appears: a wand in a small rounded saffron
 * tile. One construction and two sizes, so the trigger in the top bar, the buttons and the chips all
 * read as the same thing.   <AskIcon />  (18px)   <AskIcon size="md" />  (24px)
 */
export function AskIcon({ size = "sm", className }) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                "inline-grid shrink-0 place-items-center rounded-md bg-brand/15 text-brand-ink",
                size === "md" ? "size-6" : "size-[18px]",
                className
            )}
        >
            <WandSparkles className={size === "md" ? "size-3.5" : "size-3"} strokeWidth={2} />
        </span>
    );
}
