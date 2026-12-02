import { useEffect, useRef } from "react";
import "./intent.css";

/**
 * The action beacon: a saffron ring that appears IN PLACE on the thing the system is about to touch (it never travels like a cursor).
 * `el` is the target element. Its box is re-read every frame so the ring stays on it while the page scrolls or settles.
 */
export function Beacon({ el }) {
    const ref = useRef(null);

    useEffect(() => {
        const ring = ref.current;
        if (!ring || !el) return undefined;
        ring.style.borderRadius = getComputedStyle(el).borderRadius || "8px";
        let frame = 0;
        const place = () => {
            const r = el.getBoundingClientRect();
            ring.style.left = `${r.left - 4}px`;
            ring.style.top = `${r.top - 4}px`;
            ring.style.width = `${r.width + 8}px`;
            ring.style.height = `${r.height + 8}px`;
            frame = requestAnimationFrame(place);
        };
        place();
        return () => cancelAnimationFrame(frame);
    }, [el]);

    return <div ref={ref} className="intent-beacon" aria-hidden="true" />;
}
