"use client";
// Adapted from Aceternity UI "Floating Navbar" (free component). Keeps its behaviour: the bar is hidden at the
// very top and while scrolling down, and slides in when you scroll back up. Changes: it no longer owns its
// contents (the page passes them as a function, so the same bar can hold a logo, menus and buttons), it is
// full width on small screens, hidden bars are `inert` (no focus, no screen reader), no shadows (house rule).
import React, { useState } from "react";
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from "motion/react";
import { cn } from "@/lib/utils";

/** children: ({ visible }) => node. `visible` is true while the bar is on screen. */
export const FloatingNav = ({ children, className }) => {
    const { scrollYProgress } = useScroll();
    const [visible, setVisible] = useState(false);

    useMotionValueEvent(scrollYProgress, "change", (current) => {
        if (typeof current !== "number") return;
        const direction = current - (scrollYProgress.getPrevious() ?? 0);
        if (scrollYProgress.get() < 0.05) setVisible(false);
        else setVisible(direction < 0);
    });

    return (
        <AnimatePresence mode="wait">
            <motion.div
                initial={{ opacity: 1, y: -100 }}
                animate={{ y: visible ? 0 : -100, opacity: visible ? 1 : 0 }}
                transition={{ duration: 0.2 }}
                inert={!visible}
                className={cn("pointer-events-none fixed inset-x-3 top-3 z-50 flex items-center justify-center md:inset-x-0 md:top-4 md:mx-auto md:max-w-fit", className)}
            >
                {children({ visible })}
            </motion.div>
        </AnimatePresence>
    );
};
