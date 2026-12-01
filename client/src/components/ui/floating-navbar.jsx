"use client";
// Adapted from Aceternity UI "Floating Navbar" (free component): appears when scrolling up past the
// top. Changes: routes via react-router, no shadows (house rule), theme tokens, our CTA.
import React, { useState } from "react";
import { motion, AnimatePresence, useScroll, useMotionValueEvent } from "motion/react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme/ThemeToggle.jsx";

export const FloatingNav = ({ navItems, className }) => {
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
                aria-hidden={!visible}
                className={cn("pointer-events-none fixed inset-x-0 top-4 z-50 mx-auto flex max-w-fit items-center justify-center", className)}
            >
                <nav
                    aria-label="Quick navigation"
                    className={cn(
                        "flex items-center justify-center gap-1 rounded-full border border-border bg-background/85 px-2 py-1.5 backdrop-blur-md",
                        visible && "pointer-events-auto"
                    )}
                >
                    {navItems.map((item) => (
                        <a
                            key={item.link}
                            href={item.link}
                            tabIndex={visible ? 0 : -1}
                            className="rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                            <span className="hidden sm:block">{item.name}</span>
                            <span className="block sm:hidden">{item.icon}</span>
                        </a>
                    ))}
                    <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
                    <ThemeToggle className="size-8" />
                    <Link
                        to="/signup"
                        tabIndex={visible ? 0 : -1}
                        className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-transform duration-200 hover:-translate-y-0.5"
                    >
                        Get started
                    </Link>
                </nav>
            </motion.div>
        </AnimatePresence>
    );
};
