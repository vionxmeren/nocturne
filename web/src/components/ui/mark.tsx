import { MoonHaze } from '@keyline-icons/react';
import { cn } from '@/lib/utils';

/** Nocturne logo: the Keyline Icons Moon Haze glyph (MIT) in Dusk lilac. */
export function NocturneMark({ className }: { className?: string }) {
  return (
    <MoonHaze
      aria-hidden="true"
      strokeWidth={1.8}
      className={cn('size-6 shrink-0 text-[var(--nocturne-lilac)]', className)}
    />
  );
}
