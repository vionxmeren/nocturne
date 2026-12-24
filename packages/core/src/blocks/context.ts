import type { ResolvedTheme } from '../tokens.js';

export interface BlockContext {
  prefix: string;
  theme: ResolvedTheme;
  static: boolean;
  loop: boolean;
  useCurrentColor: boolean;
  addDef(markup: string): void;
  addCss(css: string): void;
}

export function safeIdPart(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^-+|-+$/g, '') || 'layer';
}

export function resolveColor(theme: ResolvedTheme, value: string | undefined, fallbackRole: string): string {
  return value ? theme.color(value) : theme.color(fallbackRole);
}
