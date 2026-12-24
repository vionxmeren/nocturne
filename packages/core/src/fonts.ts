import { EMBEDDED_FONTS } from './fontData.js';

export { EMBEDDED_FONTS };

const FRAUNCES_STACK = 'Fraunces,';
const INTER_STACK = 'Inter,';
const MONO_STACK = 'JetBrains Mono,';

export interface EmbeddedFontSelection {
  frauncesNormal?: boolean;
  frauncesItalic?: boolean;
  inter?: boolean;
  mono?: boolean;
}

/** Picks the embedded font faces referenced by already-rendered layer markup. */
export function selectEmbeddedFonts(markup: string): EmbeddedFontSelection {
  const usesFraunces = markup.includes(FRAUNCES_STACK);
  const usesInter = markup.includes(INTER_STACK);
  const usesMono = markup.includes(MONO_STACK);
  const usesItalic = usesFraunces && markup.includes('font-style="italic"');
  return {
    ...(usesFraunces ? { frauncesNormal: true } : {}),
    ...(usesItalic ? { frauncesItalic: true } : {}),
    ...(usesInter ? { inter: true } : {}),
    ...(usesMono ? { mono: true } : {}),
  };
}

/**
 * Builds the self-contained @font-face style sheet for embedded font mode.
 * Only faces referenced by the card markup are included, keeping SVGs small.
 */
export function embeddedFontStyles(markup: string): string {
  const selection = selectEmbeddedFonts(markup);
  const active = new Set<string>([
    ...(selection.frauncesNormal ? ['frauncesNormal'] : []),
    ...(selection.frauncesItalic ? ['frauncesItalic'] : []),
    ...(selection.inter ? ['interNormal'] : []),
    ...(selection.mono ? ['monoNormal'] : []),
  ]);
  if (active.size === 0) return '';
  return EMBEDDED_FONTS.filter((face) => active.has(face.id))
    .map(
      (face) =>
        `@font-face{font-family:'${face.family}';font-style:${face.style};font-weight:${face.weight};font-display:swap;src:url(data:font/woff2;base64,${face.base64}) format('woff2');}`,
    )
    .join('\n');
}
