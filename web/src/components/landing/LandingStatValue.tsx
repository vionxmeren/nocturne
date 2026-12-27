import { animate, useInView, useReducedMotion } from 'motion/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EASE_OUT } from '@/components/beui/lib/ease';

export interface ParsedStatCount {
  target: number;
  digits: number;
  format: (value: number) => string;
}

/** Splits a count like "19" or "19+" into a numeric target and a suffix formatter. */
export function parseStatCount(value: string): ParsedStatCount | null {
  const match = /^(\d+)(.*)$/.exec(value);
  if (!match) return null;
  const target = Number(match[1]);
  const suffix = match[2] ?? '';
  if (!Number.isFinite(target)) return null;
  return {
    target,
    digits: match[1].length,
    format: (current) => `${Math.round(current)}${suffix}`,
  };
}

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface LandingStatValueProps {
  value: string;
  delay?: number;
  duration?: number;
}

/**
 * Renders the final stat value on the server and counts up from zero once the
 * value enters view. Reduced motion and non-numeric values stay static.
 * A hidden sizer reserves the widest digit width so intermediate values never
 * shift the layout, even when the display font lacks tabular figures.
 */
export function LandingStatValue({ value, delay = 0, duration = 1.2 }: LandingStatValueProps) {
  const reduce = useReducedMotion();
  const containerRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(containerRef, { once: true, amount: 0.4 });
  const [display, setDisplay] = useState(value);
  const [state, setState] = useState<'idle' | 'animating' | 'done'>('idle');
  const count = useMemo(() => parseStatCount(value), [value]);
  const sizer = count ? '0'.repeat(count.digits) : value;

  useClientLayoutEffect(() => {
    if (reduce || !count) {
      setDisplay(value);
      setState('done');
      return;
    }
    if (!inView) return;

    setDisplay(count.format(0));
    setState('animating');
    const controls = animate(0, count.target, {
      duration,
      delay,
      ease: EASE_OUT,
      onUpdate: (latest) => setDisplay(count.format(latest)),
      onComplete: () => {
        setDisplay(value);
        setState('done');
      },
    });
    return () => controls.stop();
  }, [count, delay, duration, inView, reduce, value]);

  return (
    <span
      ref={containerRef}
      className="n-display inline-grid text-3xl font-semibold tabular-nums text-foreground"
      data-stat-state={state}
      data-testid="landing-stat-value"
    >
      <span className="sr-only" data-testid="landing-stat-final">
        {value}
      </span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {sizer}
      </span>
      <span aria-hidden="true" className="col-start-1 row-start-1" data-testid="landing-stat-number">
        {display}
      </span>
    </span>
  );
}
