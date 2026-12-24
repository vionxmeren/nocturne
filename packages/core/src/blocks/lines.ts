import { createPrng } from '../prng.js';
import { formatNumber } from '../text.js';
import type { LinesLayer } from '../types.js';
import { resolveColor, safeIdPart, type BlockContext } from './context.js';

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
    if (!context.static && context.loop) {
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
  } else {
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
  }

  const attrText = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
  return `<g clip-path="url(#${id}-clip)" opacity="${formatNumber(opacity)}"${attrText}>${shapes}</g>`;
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
