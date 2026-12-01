import { motion, useReducedMotion } from "motion/react";

/** Fades and lifts its children in once as they scroll into view (instant under reduced motion). */
export function Reveal({ children, className, delay = 0, as: Tag = "div" }) {
    const reduced = useReducedMotion();
    const MotionTag = motion[Tag] ?? motion.div;
    return (
        <MotionTag
            className={className}
            initial={reduced ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "0px 0px -8% 0px" }}
            transition={{ duration: 0.55, delay, ease: [0.22, 0.8, 0.24, 1] }}
        >
            {children}
        </MotionTag>
    );
}
