import { createPrng } from '../prng.js';
import { formatNumber } from '../text.js';
import type { CanvasPattern, LinesLayer } from '../types.js';
import { resolveColor, safeIdPart, type BlockContext } from './context.js';

export const CANVAS_PATTERNS: CanvasPattern[] = ['dot-grid', 'grain', 'staff', 'grid', 'diagonal', 'crosshatch', 'waves'];

/** Subtle backdrop opacity used for canvas patterns when patternOpacity is unset. */
export const CANVAS_PATTERN_DEFAULT_OPACITY: Record<CanvasPattern, number> = {
  'dot-grid': 0.22,
  grain: 0.28,
  staff: 0.18,
  grid: 0.16,
  diagonal: 0.16,
  crosshatch: 0.14,
  waves: 0.18,
};

export function renderLines(layer: LinesLayer, context: BlockContext): string {
  const variant = layer.props.variant ?? 'staff';
  const color = resolveColor(context.theme, layer.props.color, variant === 'staff' ? 'rule' : 'dot');
  const opacity = layer.props.opacity ?? (variant === 'staff' ? 0.55 : 0.6);
  const id = `${context.prefix}-${safeIdPart(layer.id)}-lines`;
  context.addDef(`<clipPath id="${id}-clip"><rect x="0" y="0" width="${formatNumber(layer.w)}" height="${formatNumber(layer.h)}"/></clipPath>`);
  const prng = createPrng(layer.props.seed ?? layer.id);
  const attrs: string[] = [];
  let shapes = '';

  if (variant === 'staff') {
    const count = layer.props.count ?? 5;
    const lines: string[] = [];
    for (let index = 1; index <= count; index += 1) {
      const y = (layer.h * index) / (count + 1);
      lines.push(`<line x1="0" y1="${formatNumber(y)}" x2="${formatNumber(layer.w)}" y2="${formatNumber(y)}" stroke="${escapeAttr(color)}" stroke-width="1"/>`);
    }
    shapes = lines.join('');
    if (!context.static) {
      const className = `${context.prefix}-${safeIdPart(layer.id)}-drift`;
      context.addCss(
        `@keyframes ${className}-kf { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(4px); } }\n.${className} { animation: ${className}-kf 14s ease-in-out 0s infinite both; }\n@media (prefers-reduced-motion: reduce) { .${className} { animation: none !important; } }`,
      );
      attrs.push(`class="${className}"`);
    }
  } else if (variant === 'dot-grid') {
    const count = Math.min(layer.props.count ?? 120, 240);
    const spacing = 16;
    const columns = Math.max(1, Math.floor(layer.w / spacing) + 1);
    const dots: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const jitterX = (prng() - 0.5) * 2.4;
      const jitterY = (prng() - 0.5) * 2.4;
      const radius = 0.9 + prng() * 0.9;
      const cx = Math.min(layer.w, Math.max(0, column * spacing + jitterX));
      const cy = Math.min(layer.h, Math.max(0, row * spacing + jitterY));
      dots.push(`<circle cx="${formatNumber(cx)}" cy="${formatNumber(cy)}" r="${formatNumber(radius)}" fill="${escapeAttr(color)}"/>`);
    }
    shapes = dots.join('');
  } else if (variant === 'grain') {
    const count = Math.min(layer.props.count ?? 140, 400);
    const dots: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const x = prng() * layer.w;
      const y = prng() * layer.h;
      const radius = 0.5 + prng() * 1.5;
      const alpha = 0.25 + prng() * 0.65;
      dots.push(`<circle cx="${formatNumber(x)}" cy="${formatNumber(y)}" r="${formatNumber(radius)}" fill="${escapeAttr(color)}" opacity="${formatNumber(alpha)}"/>`);
    }
    shapes = dots.join('');
  } else if (variant === 'grid') {
    const spacing = 24;
    const offsetX = prng() * spacing;
    const offsetY = prng() * spacing;
    const lines: string[] = [];
    for (let x = offsetX; x <= layer.w; x += spacing) {
      lines.push(`<line x1="${formatNumber(x)}" y1="0" x2="${formatNumber(x)}" y2="${formatNumber(layer.h)}" stroke="${escapeAttr(color)}" stroke-width="1"/>`);
    }
    for (let y = offsetY; y <= layer.h; y += spacing) {
      lines.push(`<line x1="0" y1="${formatNumber(y)}" x2="${formatNumber(layer.w)}" y2="${formatNumber(y)}" stroke="${escapeAttr(color)}" stroke-width="1"/>`);
    }
    shapes = lines.join('');
  } else if (variant === 'diagonal') {
    const spacing = 18;
    const phase = prng() * spacing;
    const lines: string[] = [];
    for (let c = -layer.h + phase; c <= layer.w; c += spacing) {
      lines.push(
        `<line x1="${formatNumber(c)}" y1="0" x2="${formatNumber(c + layer.h)}" y2="${formatNumber(layer.h)}" stroke="${escapeAttr(color)}" stroke-width="1"/>`,
      );
    }
    shapes = lines.join('');
  } else if (variant === 'crosshatch') {
    const spacing = 20;
    const phase = prng() * spacing;
    const lines: string[] = [];
    for (let c = -layer.h + phase; c <= layer.w; c += spacing) {
      lines.push(
        `<line x1="${formatNumber(c)}" y1="0" x2="${formatNumber(c + layer.h)}" y2="${formatNumber(layer.h)}" stroke="${escapeAttr(color)}" stroke-width="1"/>`,
      );
    }
    for (let c = phase; c <= layer.w + layer.h; c += spacing) {
      lines.push(
        `<line x1="${formatNumber(c)}" y1="0" x2="${formatNumber(c - layer.h)}" y2="${formatNumber(layer.h)}" stroke="${escapeAttr(color)}" stroke-width="1"/>`,
      );
    }
    shapes = lines.join('');
  } else if (variant === 'waves') {
    const spacing = 22;
    const amplitude = 3.2 + prng() * 1.8;
    const wavelength = 40 + prng() * 16;
    const phase = prng() * wavelength;
    const half = wavelength / 2;
    const waves: string[] = [];
    for (let baseY = spacing / 2; baseY <= layer.h + amplitude; baseY += spacing) {
      let d = `M${formatNumber(-phase - wavelength)} ${formatNumber(baseY)}`;
      let x = -phase - wavelength;
      let sign = 1;
      while (x < layer.w) {
        d += ` q${formatNumber(half / 2)} ${formatNumber(sign * amplitude)} ${formatNumber(half)} 0`;
        x += half;
        sign *= -1;
      }
      waves.push(`<path d="${d}" fill="none" stroke="${escapeAttr(color)}" stroke-width="1"/>`);
    }
    shapes = waves.join('');
  }

  const attrText = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
  return `<g clip-path="url(#${id}-clip)" opacity="${formatNumber(opacity)}"${attrText}>${shapes}</g>`;
}

/**
 * Renders a seamless, self-contained SVG pattern tile for the card canvas.
 * Returns a rect filled with the pattern; the caller places it inside the frame clip.
 * Seeded from the document identity so thumbnails, exports and static twins match.
 */
export function renderCanvasPattern(
  pattern: CanvasPattern,
  width: number,
  height: number,
  seed: string,
  opacity: number,
  context: BlockContext,
): string {
  const id = `${context.prefix}-__canvas-pattern`;
  const color = context.theme.color(pattern === 'staff' ? 'rule' : 'dot');
  const stroke = escapeAttr(color);
  const prng = createPrng(`canvas-pattern:${pattern}:${seed}`);
  let tile = '';

  if (pattern === 'staff') {
    const spacing = 56;
    const offset = prng() * spacing;
    tile = `<pattern id="${id}" width="8" height="${spacing}" patternUnits="userSpaceOnUse" patternTransform="translate(0 ${formatNumber(offset)})"><line x1="0" y1="0" x2="8" y2="0" stroke="${stroke}" stroke-width="1"/></pattern>`;
  } else if (pattern === 'dot-grid') {
    const cell = 16;
    const size = cell * 2;
    const centers = [
      [cell / 2, cell / 2],
      [cell * 1.5, cell / 2],
      [cell / 2, cell * 1.5],
      [cell * 1.5, cell * 1.5],
    ];
    const dots = centers
      .map(([cx, cy]) => {
        const jitterX = (prng() - 0.5) * 2;
        const jitterY = (prng() - 0.5) * 2;
        const radius = 1.1 + prng() * 0.8;
        return `<circle cx="${formatNumber(cx! + jitterX)}" cy="${formatNumber(cy! + jitterY)}" r="${formatNumber(radius)}" fill="${stroke}"/>`;
      })
      .join('');
    tile = `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">${dots}</pattern>`;
  } else if (pattern === 'grain') {
    const size = 64;
    const dots: string[] = [];
    for (let index = 0; index < 22; index += 1) {
      const radius = 0.5 + prng() * 1.3;
      const x = radius + prng() * (size - radius * 2);
      const y = radius + prng() * (size - radius * 2);
      const alpha = 0.25 + prng() * 0.65;
      dots.push(`<circle cx="${formatNumber(x)}" cy="${formatNumber(y)}" r="${formatNumber(radius)}" fill="${stroke}" opacity="${formatNumber(alpha)}"/>`);
    }
    tile = `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse">${dots.join('')}</pattern>`;
  } else if (pattern === 'grid') {
    const size = 28;
    const phase = prng() * size;
    tile = `<pattern id="${id}" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="translate(${formatNumber(phase)} ${formatNumber(phase)})"><path d="M ${size} 0 L 0 0 L 0 ${size}" fill="none" stroke="${stroke}" stroke-width="1"/></pattern>`;
  } else if (pattern === 'diagonal') {
    const phase = prng() * 16;
    tile = `<pattern id="${id}" width="12" height="16" patternUnits="userSpaceOnUse" patternTransform="translate(${formatNumber(phase)} ${formatNumber(phase)}) rotate(45)"><line x1="0" y1="0" x2="12" y2="0" stroke="${stroke}" stroke-width="1"/></pattern>`;
  } else if (pattern === 'crosshatch') {
    const phase = prng() * 14;
    tile = `<pattern id="${id}" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="translate(${formatNumber(phase)} ${formatNumber(phase)}) rotate(45)"><path d="M 0 0 H 14 M 0 0 V 14" fill="none" stroke="${stroke}" stroke-width="1"/></pattern>`;
  } else {
    const tileHeight = 22;
    const amplitude = 3 + prng() * 1.8;
    const wavelength = 44 + prng() * 16;
    const phase = prng() * wavelength;
    const mid = tileHeight / 2;
    tile = `<pattern id="${id}" width="${formatNumber(wavelength)}" height="${tileHeight}" patternUnits="userSpaceOnUse" x="${formatNumber(phase)}"><path d="M 0 ${mid} C ${formatNumber(wavelength * 0.25)} ${formatNumber(mid - amplitude * 1.33)} ${formatNumber(wavelength * 0.75)} ${formatNumber(mid + amplitude * 1.33)} ${formatNumber(wavelength)} ${mid}" fill="none" stroke="${stroke}" stroke-width="1"/></pattern>`;
  }

  context.addDef(tile);
  return `<rect x="0" y="0" width="${formatNumber(width)}" height="${formatNumber(height)}" fill="url(#${id})" opacity="${formatNumber(opacity)}"/>`;
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
