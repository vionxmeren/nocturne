import { useEffect, useState } from 'react';

export const BREAKPOINTS = {
  phone: 768,
  desktop: 1024,
  wide: 1280,
} as const;

export type Breakpoint = 'phone' | 'tablet' | 'desktop';
export type ToolbarTier = 'phone' | 'tablet' | 'desktop' | 'wide';

export function toolbarTierForWidth(width: number): ToolbarTier {
  if (width < BREAKPOINTS.phone) return 'phone';
  if (width < BREAKPOINTS.desktop) return 'tablet';
  if (width < BREAKPOINTS.wide) return 'desktop';
  return 'wide';
}

export function useToolbarTier(): ToolbarTier {
  const [tier, setTier] = useState<ToolbarTier>(() =>
    typeof window === 'undefined' ? 'wide' : toolbarTierForWidth(window.innerWidth),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setTier(toolbarTierForWidth(window.innerWidth));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return tier;
}

export function breakpointForWidth(width: number): Breakpoint {
  if (width < BREAKPOINTS.phone) return 'phone';
  if (width < BREAKPOINTS.desktop) return 'tablet';
  return 'desktop';
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);

  return matches;
}

export function useBreakpoint(): Breakpoint {
  const [breakpoint, setBreakpoint] = useState<Breakpoint>(() =>
    typeof window === 'undefined' ? 'desktop' : breakpointForWidth(window.innerWidth),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const update = () => setBreakpoint(breakpointForWidth(window.innerWidth));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  return breakpoint;
}

export function useIsCoarsePointer(): boolean {
  return useMediaQuery('(pointer: coarse)');
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery('(prefers-reduced-motion: reduce)');
}
