// Vendored from beUI (https://beui.dev/components/motion/scroll-reveal), MIT. Source slug: scroll-reveal. Registry version: 2026-12-24. See components/beui/MANIFEST.md.
"use client";
// beui.dev/components/motion/scroll-animation/scroll-reveal

import { motion, useInView, useReducedMotion } from "motion/react";
import { type ReactNode, type RefObject, useRef } from "react";

import { EASE_OUT } from "@/components/beui/lib/ease";
import { cn } from "@/components/beui/lib/utils";

export interface ScrollRevealProps {
  children: ReactNode;
  /** Slide distance in px before reveal. */
  y?: number;
  /** Enter blur in px (kept â¤ 10 per motion conventions). */
  blur?: number;
  /** Reveal duration in seconds. */
  duration?: number;
  /** Wait before the reveal starts, in seconds. Default: 0 */
  delay?: number;
  /** Reveal only once (default) or every time it enters view. */
  once?: boolean;
  /** Portion of the element that must be visible to trigger. */
  amount?: "some" | "all" | number;
  /** Scroll root for contained scroll areas. Defaults to the viewport. */
  root?: RefObject<Element | null>;
  /** Classes merged onto the wrapper element. */
  className?: string;
}

export function ScrollReveal({
  children,
  y = 16,
  blur = 8,
  duration = 0.6,
  delay = 0,
  once = true,
  amount = 0.3,
  root,
  className,
}: ScrollRevealProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { root, once, amount });

  // Reduced motion renders the resting state with no fade or travel. Full
  // motion starts offset and blurred, then reveals once in view.
  const shown = { opacity: 1, y: 0, filter: "blur(0px)" };
  const hidden = reduce ? shown : { opacity: 0, y, filter: `blur(${blur}px)` };
  const transition = reduce ? { duration: 0, delay: 0 } : { duration, ease: EASE_OUT, delay };

  return (
    <motion.div
      ref={ref}
      initial={hidden}
      animate={inView ? shown : hidden}
      transition={transition}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}
