"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";

/** Silky luxury ease-out curve for gentle downward settling. */
export const HOME_REVEAL_EASE = [0.22, 1, 0.36, 1] as const;

export const HOME_VIEWPORT = {
  once: true,
  amount: "some" as const,
  margin: "0px 0px -32px 0px",
};

interface HomeRevealProps {
  children: ReactNode;
  className?: string;
  /** Vertical downward travel distance in px (starts at -distance and settles to 0). */
  distance?: number;
  delay?: number;
  duration?: number;
  /** Set true for above-the-fold elements (e.g., Hero) to animate on mount rather than scroll. */
  immediate?: boolean;
}

/**
 * Subtle top-to-bottom reveal wrapper for homepage content blocks.
 * Respects prefers-reduced-motion and uses GPU-accelerated transform + opacity only.
 */
export function HomeReveal({
  children,
  className,
  distance = 18,
  delay = 0,
  duration = 0.65,
  immediate = false,
}: HomeRevealProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const transition = {
    duration,
    delay,
    ease: HOME_REVEAL_EASE,
  };

  if (immediate) {
    return (
      <motion.div
        className={className}
        initial={{ opacity: 0, y: -distance }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: -distance }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={HOME_VIEWPORT}
      transition={transition}
    >
      {children}
    </motion.div>
  );
}

interface HomeStaggerProps {
  children: ReactNode;
  className?: string;
  staggerDelay?: number;
  delayChildren?: number;
  immediate?: boolean;
}

/**
 * Coordinates a soft sequential top-to-bottom entrance across child HomeStaggerItem elements.
 */
export function HomeStagger({
  children,
  className,
  staggerDelay = 0.08,
  delayChildren = 0.04,
  immediate = false,
}: HomeStaggerProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const containerVariants: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: staggerDelay,
        delayChildren,
      },
    },
  };

  if (immediate) {
    return (
      <motion.div
        className={className}
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={className}
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={HOME_VIEWPORT}
    >
      {children}
    </motion.div>
  );
}

interface HomeStaggerItemProps {
  children: ReactNode;
  className?: string;
  distance?: number;
  duration?: number;
}

export function HomeStaggerItem({
  children,
  className,
  distance = 16,
  duration = 0.6,
}: HomeStaggerItemProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: -distance },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration,
        ease: HOME_REVEAL_EASE,
      },
    },
  };

  return (
    <motion.div className={className} variants={itemVariants}>
      {children}
    </motion.div>
  );
}
