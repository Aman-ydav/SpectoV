import { useEffect, useRef, useState } from "react";

/**
 * True once the element has scrolled into view (and stays true). Used for one-shot entrance effects
 * and for loading below-the-fold code only when it is about to be seen.
 */
export function useInView({ rootMargin = "0px 0px -5% 0px" } = {}) {
    const ref = useRef(null);
    const [seen, setSeen] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el || seen) return undefined;
        if (typeof IntersectionObserver === "undefined") {
            setSeen(true);
            return undefined;
        }
        const io = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) {
                    setSeen(true);
                    io.disconnect();
                }
            },
            { rootMargin }
        );
        io.observe(el);
        return () => io.disconnect();
    }, [rootMargin, seen]);

    return [ref, seen];
}
