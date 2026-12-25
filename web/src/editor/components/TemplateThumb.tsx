import { useMemo } from 'react';
import { renderCard, type CardDoc, type ThemeConfig, type ThemeName } from '@nocturne/core';
import { cn } from '@/lib/utils';

export interface TemplateThumbProps {
  doc: CardDoc;
  data?: Record<string, unknown>;
  theme?: ThemeName | ThemeConfig;
  className?: string;
  animated?: boolean;
}

/**
 * Small live-rendered preview of a card document. Uses the same pure core
 * renderer as the stage, so thumbnails can never drift from the real output.
 * Marked aria-hidden: the surrounding control carries the accessible name.
 */
export function TemplateThumb({ doc, data, theme = 'dusk', className, animated = false }: TemplateThumbProps) {
  const svg = useMemo(
    () =>
      renderCard(doc, {
        static: !animated,
        themeOverride: theme,
        dataOverride: data,
        idSalt: `thumb-${doc.name}`,
      }),
    [doc, data, theme, animated],
  );
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none w-full overflow-hidden rounded-lg border border-border bg-background [&_svg]:block [&_svg]:h-auto [&_svg]:w-full',
        className,
      )}
      style={{ aspectRatio: `${doc.canvas.width} / ${doc.canvas.height}` }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
