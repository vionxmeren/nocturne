import type { ThemeConfig, ThemeName } from './types.js';

export const DUSK = {
  void: '#0B0B12',
  ink: '#13131E',
  dusk: '#1B1B2D',
  plum: '#262644',
  orchid: '#474A7C',
  iris: '#8085C9',
  lilac: '#A9ADE0',
  mist: '#DDDDF5',
  fog: '#8E90B8',
} as const;

export const PAPER = {
  paper: '#ECECF8',
  cloud: '#DFDFF0',
  line: '#C6C7E2',
  graphite: '#1A1A29',
  haze: '#5C5E87',
  violet: '#4C51A0',
  'iris-lt': '#666BBD',
  lilac: '#A9ADE0',
} as const;

export const HEAT = {
  dusk: ['#1E1E32', '#2E2F58', '#474A86', '#666BB4', '#8E92D8', '#C3C5F2'],
  paper: ['#DADBF0', '#BFC2E8', '#9EA2DA', '#7A7FC4', '#5A5FB0', '#3F4390'],
} as const;

export const THEME_PRESETS = {
  dusk: DUSK,
  paper: PAPER,
} as const;

export type TokenMap = Record<string, string>;

export interface ResolvedTheme {
  name: ThemeName | 'custom';
  tokens: TokenMap;
  color(role: string): string;
  font(kind: 'display' | 'sans' | 'mono'): string;
}

const ROLE_ALIASES: Record<ThemeName, Record<string, string>> = {
  dusk: {
    bg: 'void',
    card: 'ink',
    surface: 'dusk',
    surfaceRaised: 'plum',
    text: 'mist',
    muted: 'fog',
    quiet: 'orchid',
    accent: 'iris',
    accentBright: 'lilac',
    border: 'plum',
    rule: 'orchid',
    dot: 'iris',
  },
  paper: {
    bg: 'paper',
    card: 'paper',
    surface: 'cloud',
    surfaceRaised: 'cloud',
    text: 'graphite',
    muted: 'haze',
    quiet: 'haze',
    accent: 'violet',
    accentBright: 'iris-lt',
    border: 'line',
    rule: 'line',
    dot: 'violet',
  },
};

export const FONT_STACKS = {
  display: "Fraunces, Georgia, 'Times New Roman', serif",
  sans: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
  mono: "JetBrains Mono, ui-monospace, 'SFMono-Regular', Menlo, monospace",
} as const;

export function isThemeName(value: unknown): value is ThemeName {
  return value === 'dusk' || value === 'paper';
}

export function resolveTheme(config?: ThemeConfig | ThemeName): ResolvedTheme {
  let preset: ThemeName = 'dusk';
  let overrides: TokenMap = {};
  if (isThemeName(config)) {
    preset = config;
  } else if (config) {
    if (isThemeName(config.preset)) preset = config.preset;
    overrides = config.tokens ?? {};
  }
  const tokens: TokenMap = { ...THEME_PRESETS[preset], ...overrides };
  const aliases = ROLE_ALIASES[preset];
  const color = (role: string): string => {
    if (/^(?:#|rgb\(|rgba\(|hsl\(|hsla\(|currentColor$|none$|transparent$|url\()/.test(role)) return role;
    if (role in tokens) return tokens[role] as string;
    if (role in aliases) {
      const target = aliases[role] as string;
      if (target in tokens) return tokens[target] as string;
      if (target in THEME_PRESETS[preset]) return THEME_PRESETS[preset][target as keyof (typeof THEME_PRESETS)[ThemeName]];
    }
    if (role in THEME_PRESETS[preset]) {
      return THEME_PRESETS[preset][role as keyof (typeof THEME_PRESETS)[ThemeName]];
    }
    // `onAccent` resolves to whichever of the two card grounds reads better on
    // the active accent fill, so text and art placed on an accent field keep AA
    // contrast in Dusk, Paper and custom themes.
    if (role === 'onAccent') {
      const fill = color('accent');
      return contrastRatio(fill, DUSK.void) >= contrastRatio(fill, PAPER.paper) ? DUSK.void : PAPER.paper;
    }
    return tokens.text ?? (preset === 'dusk' ? DUSK.mist : PAPER.graphite);
  };
  return {
    name: Object.keys(overrides).length > 0 ? 'custom' : preset,
    tokens,
    color,
    font(kind): string {
      return FONT_STACKS[kind];
    },
  };
}

function channelToLinear(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function parseHexColor(hex: string): [number, number, number] | null {
  const value = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(value)) {
    return [value[0]!, value[1]!, value[2]!].map((c) => parseInt(c + c, 16)) as [number, number, number];
  }
  if (/^[0-9a-fA-F]{6}$/.test(value)) {
    return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16)) as [number, number, number];
  }
  return null;
}

export function relativeLuminance(hex: string): number {
  const rgb = parseHexColor(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map(channelToLinear) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface ContrastCheck {
  foreground: string;
  background: string;
  ratio: number;
  passesAA: boolean;
}

export function contrastChecksForTheme(config?: ThemeConfig | ThemeName): ContrastCheck[] {
  const theme = resolveTheme(config);
  const check = (foreground: string, background: string): ContrastCheck => {
    const ratio = contrastRatio(theme.color(foreground), theme.color(background));
    return { foreground, background, ratio, passesAA: ratio >= 4.5 };
  };
  return [check('text', 'card'), check('muted', 'card'), check('accent', 'card')];
}

export function themeContrastChecks(theme: ThemeName): ContrastCheck[] {
  return contrastChecksForTheme(theme);
}
