import { Link } from "react-router-dom";
import { brand } from "@/config/brand.js";
import { cn } from "@/lib/utils";

// "dwim." in lowercase with a saffron full stop. Renders as a link unless `to` is null.
export function Wordmark({ to = "/", className }) {
    const inner = (
        <>
            {brand.wordmark}
            <span className="text-brand">.</span>
        </>
    );
    const cls = cn("text-xl font-semibold tracking-tight", className);
    if (to === null) return <span className={cls}>{inner}</span>;
    return (
        <Link to={to} className={cn(cls, "rounded-md")} aria-label={`${brand.name} home`}>
            {inner}
        </Link>
    );
}
