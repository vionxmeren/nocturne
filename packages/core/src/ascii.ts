export interface PixelBuffer {
  width: number;
  height: number;
  data: ArrayLike<number>;
}

export interface AsciiOptions {
  cols?: number;
  rows?: number;
  ramp?: string;
  brightness?: number;
  contrast?: number;
  gamma?: number;
  invert?: boolean;
  dither?: boolean;
  crop?: { x: number; y: number; width: number; height: number };
}

export interface AsciiResult {
  text: string;
  lines: string[];
  cols: number;
  rows: number;
}

const DEFAULT_RAMP = ' .:-=+*#%@';

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function luminanceAt(buffer: PixelBuffer, x: number, y: number): number {
  const px = Math.min(buffer.width - 1, Math.max(0, x));
  const py = Math.min(buffer.height - 1, Math.max(0, y));
  const offset = (py * buffer.width + px) * 4;
  const r = Number(buffer.data[offset] ?? 0) / 255;
  const g = Number(buffer.data[offset + 1] ?? 0) / 255;
  const b = Number(buffer.data[offset + 2] ?? 0) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function convertPixelsToAscii(buffer: PixelBuffer, options: AsciiOptions = {}): AsciiResult {
  const ramp = options.ramp && options.ramp.length >= 2 ? options.ramp : DEFAULT_RAMP;
  if (!buffer || buffer.width <= 0 || buffer.height <= 0) return { text: '', lines: [], cols: 0, rows: 0 };
  const crop = options.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const cropX = Math.floor(clamp01(crop.x) * buffer.width);
  const cropY = Math.floor(clamp01(crop.y) * buffer.height);
  const cropW = Math.max(1, Math.min(buffer.width - cropX, Math.round(clamp01(crop.width) * buffer.width)));
  const cropH = Math.max(1, Math.min(buffer.height - cropY, Math.round(clamp01(crop.height) * buffer.height)));
  const cols = Math.max(1, Math.round(options.cols ?? 64));
  const rows = Math.max(1, Math.round(options.rows ?? (cols * cropH) / cropW * 0.5));
  const brightness = options.brightness ?? 1;
  const contrast = options.contrast ?? 1;
  const gamma = Math.max(0.05, options.gamma ?? 1);
  const invert = options.invert === true;
  const dither = options.dither === true;
  const values: number[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x0 = cropX + Math.floor((col / cols) * cropW);
      const x1 = Math.max(x0 + 1, cropX + Math.floor(((col + 1) / cols) * cropW));
      const y0 = cropY + Math.floor((row / rows) * cropH);
      const y1 = Math.max(y0 + 1, cropY + Math.floor(((row + 1) / rows) * cropH));
      let sum = 0;
      let count = 0;
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          sum += luminanceAt(buffer, x, y);
          count += 1;
        }
      }
      let value = count > 0 ? sum / count : 0;
      value = (value - 0.5) * contrast + 0.5;
      value = value * brightness;
      value = clamp01(value);
      value = value ** (1 / gamma);
      if (invert) value = 1 - value;
      values.push(value);
    }
  }

  const levels = ramp.length - 1;
  if (dither) {
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const index = row * cols + col;
        const old = values[index]!;
        const quantized = Math.round(old * levels) / levels;
        const error = old - quantized;
        values[index] = quantized;
        const spread = (dx: number, dy: number, weight: number): void => {
          const nx = col + dx;
          const ny = row + dy;
          if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) return;
          const target = ny * cols + nx;
          values[target] = values[target]! + error * weight;
        };
        spread(1, 0, 7 / 16);
        spread(-1, 1, 3 / 16);
        spread(0, 1, 5 / 16);
        spread(1, 1, 1 / 16);
      }
    }
  }

  const lines: string[] = [];
  for (let row = 0; row < rows; row += 1) {
    let line = '';
    for (let col = 0; col < cols; col += 1) {
      const value = values[row * cols + col]!;
      const index = Math.max(0, Math.min(levels, Math.round(value * levels)));
      line += ramp[index];
    }
    lines.push(line.replace(/\s+$/, ''));
  }
  return { text: lines.join('\n'), lines, cols, rows };
}
