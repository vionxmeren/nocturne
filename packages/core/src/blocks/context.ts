import type { CountUpCompilation } from '../timeline.js';
import { contrastRatio, type ResolvedTheme } from '../tokens.js';

export interface BlockContext {
  prefix: string;
  theme: ResolvedTheme;
  static: boolean;
  loop: boolean;
  duration: number;
  useCurrentColor: boolean;
  assets?: Record<string, string>;
  countUp?: CountUpCompilation;
  addDef(markup: string): void;
  addCss(css: string): void;
}

export function safeIdPart(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^-+|-+$/g, '') || 'layer';
}

export function resolveColor(theme: ResolvedTheme, value: string | undefined, fallbackRole: string): string {
  return value ? theme.color(value) : theme.color(fallbackRole);
}

/** Accent ink for small secondary text: accentBright when it passes AA on the card, else accent. */
export function readableAccent(theme: ResolvedTheme): string {
  const bright = theme.color('accentBright');
  return contrastRatio(bright, theme.color('card')) >= 4.5 ? bright : theme.color('accent');
}

export const LANGUAGE_COLORS: Record<string, string> = {
  TypeScript: '#7A82D6',
  JavaScript: '#C7B46A',
  Python: '#8E90B8',
  Rust: '#B08070',
  Go: '#6FA3B8',
  Shell: '#8FA88A',
  HTML: '#C08472',
  CSS: '#7F86C9',
  Java: '#B08A63',
  'C++': '#A578B5',
  C: '#8C93A8',
  Ruby: '#B36C7A',
  PHP: '#8A87C2',
  Swift: '#C28B6B',
  Kotlin: '#8C86C9',
  Other: '#8085C9',
};

export function languageColor(language: string | undefined, fallback: string): string {
  if (!language) return fallback;
  return LANGUAGE_COLORS[language] ?? fallback;
}
