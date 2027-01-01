"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { NAV_SECTIONS } from "@/lib/constants";

type NavigationProps = {
  activeIndex: number;
  onNavigate: (id: string) => void;
};

export function Navigation({ activeIndex, onNavigate }: NavigationProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const hide = activeIndex === 0;

  return (
    <>
    <motion.nav
      initial={false}
      animate={{ opacity: hide ? 0 : 1 }}
      transition={{ duration: 0.25 }}
      className="fixed right-0.5 lg:right-3 top-1/2 -translate-y-1/2 z-50 hidden md:flex flex-col"
      style={{ pointerEvents: hide ? "none" : "auto" }}
      aria-label="Section navigation"
      aria-hidden={hide}
    >
      {NAV_SECTIONS.map((section, i) => (
        <button
          key={section.id}
          type="button"
          onClick={() => onNavigate(section.id)}
          onMouseEnter={() => setHoveredIndex(i)}
          onMouseLeave={() => setHoveredIndex(null)}
          onFocus={() => setHoveredIndex(i)}
          onBlur={() => setHoveredIndex(null)}
          className="relative flex h-11 w-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ember"
          aria-label={section.label}
          aria-current={activeIndex === i || undefined}
          tabIndex={hide ? -1 : undefined}
        >
          <AnimatePresence>
            {hoveredIndex === i && (
              <motion.span
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 8 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-none absolute right-full rounded-sm bg-black/80 px-2.5 py-1 text-base whitespace-nowrap"
              >
                {section.label}
              </motion.span>
            )}
          </AnimatePresence>
          <span
            className={`block rounded-full transition-all duration-300 ${
              activeIndex === i ? "h-3 w-3 bg-ember" : "h-2 w-2 bg-white/55"
            }`}
          />
        </button>
      ))}
    </motion.nav>
    <motion.nav
      initial={false}
      animate={{ opacity: hide ? 0 : 1 }}
      transition={{ duration: 0.25 }}
      style={{ pointerEvents: hide ? "none" : "auto" }}
      className="fixed bottom-0 left-0 right-0 z-50 md:hidden flex justify-around px-2 pb-[env(safe-area-inset-bottom)] border-t border-hairline bg-black"
      aria-label="Section navigation (mobile)"
      aria-hidden={hide}
    >
      {NAV_SECTIONS.map((section, i) => (
        <button
          key={section.id}
          type="button"
          onClick={() => onNavigate(section.id)}
          className={`min-h-14 px-3 text-base transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ember ${
            activeIndex === i ? "font-semibold text-ember" : "text-rose"
          }`}
          aria-current={activeIndex === i || undefined}
          tabIndex={hide ? -1 : undefined}
        >
          {section.label}
        </button>
      ))}
    </motion.nav>
    </>
  );
}
