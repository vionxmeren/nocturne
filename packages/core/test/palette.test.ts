import { describe, expect, it } from 'vitest';
import { paletteFromPixels } from '../src/palette.js';
import { contrastChecksForTheme, contrastRatio, resolveTheme } from '../src/tokens.js';

function solid(r: number, g: number, b: number, a = 255, count = 64): number[] {
  return Array.from({ length: count }, () => [r, g, b, a]).flat();
}

describe('paletteFromPixels', () => {
  it('extracts deterministic Dusk and Paper tokens that pass AA contrast', () => {
    const pixels = solid(36, 92, 190);
    const first = paletteFromPixels(pixels);
    const second = paletteFromPixels(pixels);
    expect(first).toEqual(second);
    expect(first.swatches.length).toBeGreaterThan(0);
    expect(Object.keys(first.dusk).sort()).toEqual(['dusk', 'iris', 'lilac', 'orchid', 'plum']);
    expect(Object.keys(first.paper).sort()).toEqual(['cloud', 'iris-lt', 'line', 'violet']);
    expect(first.dusk.iris).toMatch(/^#[0-9A-F]{6}$/);
    expect(first.paper.violet).toMatch(/^#[0-9A-F]{6}$/);
    expect(contrastRatio(first.dusk.iris!, '#13131E')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(first.paper.violet!, '#ECECF8')).toBeGreaterThanOrEqual(4.5);
    expect(contrastChecksForTheme({ preset: 'dusk', tokens: first.dusk }).every((check) => check.passesAA)).toBe(true);
    expect(contrastChecksForTheme({ preset: 'paper', tokens: first.paper }).every((check) => check.passesAA)).toBe(true);
    const duskTheme = resolveTheme({ preset: 'dusk', tokens: first.dusk });
    expect(duskTheme.color('accent')).toBe(first.dusk.iris);
  });

  it('ignores transparent pixels, ranks swatches and falls back safely', () => {
    const pixels = [...solid(20, 40, 180, 255, 40), ...solid(230, 90, 40, 255, 10), ...solid(0, 0, 0, 0, 100)];
    const result = paletteFromPixels(pixels, { maxSwatches: 2 });
    expect(result.swatches).toHaveLength(2);
    expect(result.swatches[0]).toBe('#1428B4');
    const empty = paletteFromPixels(solid(0, 0, 0, 0));
    expect(empty.swatches).toContain('#8085C9');
    expect(empty.dusk.iris).toMatch(/^#/);
    expect(empty.paper.violet).toMatch(/^#/);
  });

  it('changes hue for different images and rejects malformed pixel data', () => {
    const blue = paletteFromPixels(solid(20, 60, 200));
    const orange = paletteFromPixels(solid(220, 110, 20));
    expect(blue.dusk.iris).not.toBe(orange.dusk.iris);
    expect(() => paletteFromPixels([])).toThrow(/multiple of 4/);
    expect(() => paletteFromPixels([1, 2, 3])).toThrow(/multiple of 4/);
  });
});
