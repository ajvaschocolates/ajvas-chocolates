"use client";

import { motion, useScroll, useSpring, useReducedMotion } from "framer-motion";

/**
 * Ultra-lightweight, GPU-composited reading progress indicator at the top of storefront pages.
 * Uses Framer Motion's MotionValue bound directly to scaleX (zero React re-renders on scroll).
 */
export function ScrollProgressBar() {
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  if (prefersReducedMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      className="no-print fixed top-0 left-0 right-0 z-[110] h-[2px] origin-left bg-gradient-to-r from-[#fb0b88] via-[#f472b6] to-[#c99d52] pointer-events-none"
      style={{ scaleX }}
    />
  );
}
