import { cn } from '@/lib/utils';

/** Hand-authored Nocturne ring mark used in the editor chrome until the brand phase. */
export function NocturneMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn('size-6 shrink-0', className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="12" cy="12" r="9.2" stroke="var(--nocturne-lilac)" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="5.4" stroke="var(--nocturne-iris)" strokeWidth="1.2" opacity="0.7" />
      <circle cx="12" cy="12" r="1.9" fill="var(--nocturne-lilac)" />
    </svg>
  );
}
