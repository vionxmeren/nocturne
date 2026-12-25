import { contrastRatio, parseHexColor, type TokenMap } from './tokens.js';

interface Hsl {
  h: number;
  s: number;
  l: number;
}

export interface PaletteResult {
  dusk: TokenMap;
  paper: TokenMap;
  swatches: string[];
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

function ensureContrast(hex: string, background: string, direction: 'lighten' | 'darken', minimum = 4.6): string {
  let current = hex;
  for (let step = 0; step < 50; step += 1) {
    if (contrastRatio(current, background) >= minimum) return current;
    const hsl = hexToHsl(current);
    hsl.l = Math.min(96, Math.max(4, hsl.l + (direction === 'lighten' ? 2 : -2)));
    current = hslToHex(hsl);
  }
  return current;
}

/**
 * Deterministic, local palette extraction from RGBA pixel data.
 * Dusk and Paper text and background tokens stay fixed so contrast holds;
 * surfaces and accents inherit the image hue and pass WCAG AA on their cards.
 */
export function paletteFromPixels(pixels: ArrayLike<number>, options: { maxSwatches?: number } = {}): PaletteResult {
  if (!pixels || pixels.length === 0 || pixels.length % 4 !== 0) {
    throw new Error('RGBA pixels must be a non-empty multiple of 4');
  }
  const total = pixels.length / 4;
  const stride = Math.max(1, Math.floor(total / 256));
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  for (let index = 0; index < total; index += stride) {
    const offset = index * 4;
    const r = Number(pixels[offset] ?? 0);
    const g = Number(pixels[offset + 1] ?? 0);
    const b = Number(pixels[offset + 2] ?? 0);
    const a = Number(pixels[offset + 3] ?? 255);
    if (![r, g, b, a].every(Number.isFinite) || a < 128) continue;
    const key = ((Math.round(r) >> 4) << 8) | ((Math.round(g) >> 4) << 4) | (Math.round(b) >> 4);
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
    bucket.count += 1;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }

  const ranked = [...buckets.values()]
    .map((bucket) => ({
      count: bucket.count,
      hex: hslToHex(
        rgbToHsl(bucket.r / bucket.count, bucket.g / bucket.count, bucket.b / bucket.count),
      ),
    }))
    .sort((a, b) => b.count - a.count || a.hex.localeCompare(b.hex));
  const maxSwatches = Math.max(1, Math.min(8, options.maxSwatches ?? 6));
  const swatches = ranked.slice(0, maxSwatches).map((entry) => entry.hex);
  if (swatches.length === 0) {
    swatches.push('#8085C9', '#A9ADE0', '#4C51A0', '#ECECF8');
  }

  let weight = 0;
  let hueX = 0;
  let hueY = 0;
  for (const entry of ranked) {
    const hsl = hexToHsl(entry.hex);
    if (hsl.s < 12 || hsl.l < 8 || hsl.l > 92) continue;
    const w = entry.count * (hsl.s / 100);
    const radians = (hsl.h * Math.PI) / 180;
    hueX += Math.cos(radians) * w;
    hueY += Math.sin(radians) * w;
    weight += w;
  }
  const hue = weight > 0 ? ((Math.atan2(hueY, hueX) * 180) / Math.PI + 360) % 360 : 245;

  const duskIris = ensureContrast(hslToHex({ h: hue, s: 58, l: 62 }), '#13131E', 'lighten');
  const duskIrisHsl = hexToHsl(duskIris);
  const dusk: TokenMap = {
    dusk: hslToHex({ h: hue + 14, s: 20, l: 15 }),
    plum: hslToHex({ h: hue + 9, s: 26, l: 21 }),
    orchid: hslToHex({ h: hue, s: 36, l: 34 }),
    iris: duskIris,
    lilac: hslToHex({ h: duskIrisHsl.h + 4, s: 60, l: 80 }),
  };

  const paperViolet = ensureContrast(hslToHex({ h: hue, s: 56, l: 44 }), '#ECECF8', 'darken');
  const paperVioletHsl = hexToHsl(paperViolet);
  const paper: TokenMap = {
    cloud: hslToHex({ h: hue + 8, s: 34, l: 90 }),
    line: hslToHex({ h: hue + 6, s: 36, l: 80 }),
    violet: paperViolet,
    'iris-lt': hslToHex({ h: paperVioletHsl.h + 4, s: 48, l: 55 }),
  };

  return { dusk, paper, swatches };
}
