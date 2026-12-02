import { useLayoutEffect, useRef, useState } from "react";

/**
 * Measures an element's content box (width and height in px) and keeps it current on resize.
 * The auth panels use it so their Stage gets the real slot as its design size (Stageshow rule 12).
 * Returns [ref, { w, h }]; w and h are 0 until the first measurement.
 */
export function usePaneSize() {
    const ref = useRef(null);
    const [size, setSize] = useState({ w: 0, h: 0 });

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el) return undefined;
        const read = () => {
            const w = Math.round(el.clientWidth);
            const h = Math.round(el.clientHeight);
            setSize((was) => (was.w === w && was.h === h ? was : { w, h }));
        };
        read();
        const ro = new ResizeObserver(read);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    return [ref, size];
}
