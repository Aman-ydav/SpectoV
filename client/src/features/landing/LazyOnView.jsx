import { Suspense } from "react";
import { useInView } from "@/lib/useInView.js";

/**
 * Loads a below-the-fold section's code only when it is about to be seen. The placeholder keeps the
 * section's id (so #how, #trust and #faq links still land) and a minimum height (so nothing jumps).
 * `forceId` loads it right away when the page was opened at that anchor.
 */
export function LazyOnView({ id, minHeight, children }) {
    const [ref, seen] = useInView({ rootMargin: "250px 0px" });
    const wanted = typeof window !== "undefined" && window.location.hash === `#${id}`;
    const ready = seen || wanted;
    return (
        <div ref={ref} id={ready ? undefined : id} style={ready ? undefined : { minHeight }}>
            {ready ? <Suspense fallback={<div style={{ minHeight }} id={id} />}>{children}</Suspense> : null}
        </div>
    );
}
