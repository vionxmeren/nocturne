import { useId, useMemo } from 'react';
import { renderCard, type CardDoc, type ThemeConfig, type ThemeName } from '@nocturne/core';
import { cn } from '@/lib/utils';

export type CardPreviewTheme = ThemeName | ThemeConfig;

/** The README card aspect shared by framed template previews and compact card rows. */
export const CARD_PREVIEW_ASPECT = '880 / 432';

export interface TemplateThumbProps {
  doc: CardDoc;
  data?: Record<string, unknown>;
  theme?: CardPreviewTheme;
  className?: string;
  animated?: boolean;
  /** "aspect" keeps the document ratio; "contain" frames the whole preview in the shared README card ratio. */
  fit?: 'aspect' | 'contain';
  /** Overrides the frame ratio for "contain" previews. */
  aspectRatio?: string;
  testId?: string;
}

export function previewThemeName(theme: CardPreviewTheme): ThemeName {
  return typeof theme === 'string' ? theme : (theme.preset ?? 'dusk');
}

/**
 * Live-rendered preview of a card document using the shared framed treatment
 * (rounded corners, hairline ring and soft shadow) that matches the stage
 * frame. Uses the same pure core renderer as the stage, so thumbnails can
 * never drift from the real output. Marked aria-hidden: the surrounding
 * control carries the accessible name.
 */
export function TemplateThumb({
  doc,
  data,
  theme = 'dusk',
  className,
  animated = false,
  fit = 'aspect',
  aspectRatio,
  testId,
}: TemplateThumbProps) {
  const instanceId = useId();
  const svg = useMemo(
    () =>
      renderCard(doc, {
        static: !animated,
        // Previews reuse the editor's loaded webfonts instead of embedding a
        // base64 font subset into every thumbnail.
        fonts: 'system',
        themeOverride: theme,
        dataOverride: data,
        // Keep rendered SVG ids unique per mounted preview so a card listed in
        // both the Cards rows and a template preview never collides.
        idSalt: `thumb-${doc.name}-${instanceId}`,
      }),
    [doc, data, theme, animated, instanceId],
  );
  return (
    <span
      aria-hidden="true"
      data-card-preview="true"
      data-fit={fit}
      data-preview-theme={previewThemeName(theme)}
      data-testid={testId}
      className={cn('n-card-preview pointer-events-none w-full', className)}
      style={{
        aspectRatio:
          fit === 'contain' ? (aspectRatio ?? CARD_PREVIEW_ASPECT) : `${doc.canvas.width} / ${doc.canvas.height}`,
      }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
