import { useEffect, useRef, useState } from "react";

/** Measures an element's content width (ResizeObserver) so a Stage can use the slot's native width. */
export function useWidth(initial = 0) {
    const ref = useRef(null);
    const [width, setWidth] = useState(initial);
    useEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const update = () => setWidth(Math.round(el.getBoundingClientRect().width));
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    return [ref, width];
}

/** true while the viewport matches a media query (e.g. the desktop grid). */
export function useMediaQuery(query) {
    const [matches, setMatches] = useState(() => (typeof window === "undefined" ? false : window.matchMedia(query).matches));
    useEffect(() => {
        const mq = window.matchMedia(query);
        const on = () => setMatches(mq.matches);
        on();
        mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, [query]);
    return matches;
}
