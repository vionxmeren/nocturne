import { createPrng } from './prng.js';
import { contrastRatio, parseHexColor, type TokenMap } from './tokens.js';
import type { ThemeName } from './types.js';

interface Hsl {
  h: number;
  s: number;
  l: number;
}

function rgbToHsl(r: number, g: number, b: number): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { h: 0, s: 0, l: l * 100 };
  const s = delta / (1 - Math.abs(2 * l - 1));
  let h: number;
  if (max === rn) h = ((gn - bn) / delta) % 6;
  else if (max === gn) h = (bn - rn) / delta + 2;
  else h = (rn - gn) / delta + 4;
  h *= 60;
  if (h < 0) h += 360;
  return { h, s: s * 100, l: l * 100 };
}

function hexToHsl(hex: string): Hsl {
  const [r, g, b] = parseHexColor(hex) ?? [0, 0, 0];
  return rgbToHsl(r, g, b);
}

function hslToHex({ h, s, l }: Hsl): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.min(100, Math.max(0, s)) / 100;
  const light = Math.min(100, Math.max(0, l)) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hue < 60) [rp, gp, bp] = [c, x, 0];
  else if (hue < 120) [rp, gp, bp] = [x, c, 0];
  else if (hue < 180) [rp, gp, bp] = [0, c, x];
  else if (hue < 240) [rp, gp, bp] = [0, x, c];
  else if (hue < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  const channel = (value: number) =>
    Math.round((value + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(rp)}${channel(gp)}${channel(bp)}`.toUpperCase();
}

function shiftHsl(base: Hsl, rng: () => number, ranges: { hue: number; sat: number; light: number }): Hsl {
  return {
    h: base.h + (rng() * 2 - 1) * ranges.hue,
    s: Math.min(100, Math.max(0, base.s + (rng() * 2 - 1) * ranges.sat)),
    l: Math.min(100, Math.max(0, base.l + (rng() * 2 - 1) * ranges.light)),
  };
}

function ensureContrast(hex: string, background: string, direction: 'lighten' | 'darken', minimum = 4.6): string {
  let current = hex;
  for (let step = 0; step < 40; step += 1) {
    if (contrastRatio(current, background) >= minimum) return current;
    const hsl = hexToHsl(current);
    hsl.l = Math.min(96, Math.max(4, hsl.l + (direction === 'lighten' ? 2 : -2)));
    current = hslToHex(hsl);
  }
  return current;
}

/**
 * Deterministic palette variant for a theme. Only accent and surface tokens
 * move; text, background and muted tokens stay fixed so contrast holds. The
 * accent is nudged until it passes WCAG AA on the card surface.
 */
export function remixThemeVariant(theme: ThemeName, seed: number): TokenMap {
  const rng = createPrng(`nocturne-remix-theme:${theme}:${seed}`);

  if (theme === 'dusk') {
    const ink = '#13131E';
    const irisBase = hexToHsl('#8085C9');
    let iris = shiftHsl(irisBase, rng, { hue: 42, sat: 16, light: 7 });
    iris.l = Math.min(82, Math.max(58, iris.l));
    iris.s = Math.min(78, Math.max(42, iris.s));
    let irisHex = hslToHex(iris);
    irisHex = ensureContrast(irisHex, ink, 'lighten');

    const irisHsl = hexToHsl(irisHex);
    const lilac = {
      h: irisHsl.h + (rng() * 2 - 1) * 7,
      s: Math.min(88, Math.max(48, irisHsl.s - 4 + rng() * 8)),
      l: Math.min(88, Math.max(74, irisHsl.l + 12 + rng() * 5)),
    };
    const orchid = {
      h: irisHsl.h + (rng() * 2 - 1) * 8,
      s: Math.min(48, Math.max(28, irisHsl.s - 22 + rng() * 10)),
      l: Math.min(42, Math.max(30, 35 + rng() * 7)),
    };
    const dusk = { h: irisHsl.h + (rng() * 2 - 1) * 16, s: 18 + rng() * 12, l: 15 + rng() * 3 };
    const plum = { h: irisHsl.h + (rng() * 2 - 1) * 14, s: 24 + rng() * 12, l: 20 + rng() * 4 };

    return {
      dusk: hslToHex(dusk),
      plum: hslToHex(plum),
      orchid: hslToHex(orchid),
      iris: irisHex,
      lilac: hslToHex(lilac),
    };
  }

  const paperBg = '#ECECF8';
  const violetBase = hexToHsl('#4C51A0');
  let violet = shiftHsl(violetBase, rng, { hue: 34, sat: 16, light: 6 });
  violet.l = Math.min(48, Math.max(34, violet.l));
  violet.s = Math.min(72, Math.max(44, violet.s));
  let violetHex = hslToHex(violet);
  violetHex = ensureContrast(violetHex, paperBg, 'darken');
  const violetHsl = hexToHsl(violetHex);

  const irisLt = {
    h: violetHsl.h + (rng() * 2 - 1) * 6,
    s: Math.min(78, Math.max(46, violetHsl.s + 4 + rng() * 6)),
    l: Math.min(56, Math.max(44, violetHsl.l + 8 + rng() * 4)),
  };
  const coolHue = 240 + (rng() * 2 - 1) * 10;
  const cloud = { h: coolHue, s: 36 + rng() * 12, l: 89 + rng() * 3 };
  const line = { h: coolHue + (rng() * 2 - 1) * 6, s: 36 + rng() * 12, l: 78 + rng() * 4 };

  return {
    cloud: hslToHex(cloud),
    line: hslToHex(line),
    violet: violetHex,
    'iris-lt': hslToHex(irisLt),
  };
}
