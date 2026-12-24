import { describe, expect, it } from 'vitest';
import { convertPixelsToAscii, type PixelBuffer } from '../src/ascii.js';
import { createAsciiPortrait } from '../src/data/fixtures.js';

function pixelsFromRows(rows: number[][]): PixelBuffer {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const data: number[] = [];
  for (const row of rows) {
    for (const value of row) {
      data.push(value, value, value, 255);
    }
  }
  return { width, height, data };
}

describe('ASCII conversion', () => {
  it('maps luminance through the ramp', () => {
    const buffer = pixelsFromRows([
      [0, 255],
      [255, 0],
    ]);
    const result = convertPixelsToAscii(buffer, { cols: 2, rows: 2, ramp: ' .#' });
    expect(result.cols).toBe(2);
    expect(result.rows).toBe(2);
    expect(result.lines).toEqual([' #', '#']);
    expect(result.text).toBe(' #\n#');
  });

  it('supports invert, brightness and gamma', () => {
    const buffer = pixelsFromRows([[0, 255]]);
    const inverted = convertPixelsToAscii(buffer, { cols: 2, rows: 1, ramp: ' .#', invert: true });
    expect(inverted.lines[0]).toBe('#');
    const dark = convertPixelsToAscii(buffer, { cols: 2, rows: 1, ramp: ' .#', brightness: 0.5 });
    expect(dark.lines[0]).toBe(' .');
    const gamma = convertPixelsToAscii(pixelsFromRows([[200]]), { cols: 1, rows: 1, ramp: ' .#', gamma: 2 });
    expect(gamma.lines[0]).toBe('#');
  });

  it('crops normalized regions and applies dithering deterministically', () => {
    const buffer = pixelsFromRows([
      [0, 255, 0, 255],
      [255, 0, 255, 0],
    ]);
    const crop = convertPixelsToAscii(buffer, { cols: 2, rows: 1, ramp: ' #', crop: { x: 0, y: 0, width: 0.5, height: 1 } });
    expect(crop.lines[0]).toBe('##');
    const a = convertPixelsToAscii(pixelsFromRows([[10, 120, 200], [80, 160, 240]]), { cols: 6, rows: 3, ramp: ' .:-=+*#%@', dither: true });
    const b = convertPixelsToAscii(pixelsFromRows([[10, 120, 200], [80, 160, 240]]), { cols: 6, rows: 3, ramp: ' .:-=+*#%@', dither: true });
    expect(a.text).toBe(b.text);
    expect(a.lines).toHaveLength(3);
    expect(a.cols).toBe(6);
  });

  it('returns empty output for empty buffers', () => {
    expect(convertPixelsToAscii({ width: 0, height: 0, data: [] })).toEqual({ text: '', lines: [], cols: 0, rows: 0 });
  });

  it('generates a deterministic seeded portrait', () => {
    const portrait = createAsciiPortrait('ada');
    expect(portrait).toBe(createAsciiPortrait('ada'));
    expect(portrait.split('\n')).toHaveLength(24);
    expect(portrait).not.toBe(createAsciiPortrait('other'));
    expect(portrait.trim().length).toBeGreaterThan(50);
  });
});
