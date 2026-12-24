import { FONT_STACKS } from '../tokens.js';
import { escapeXml, formatNumber, wrapText } from '../text.js';
import type { TextLayer } from '../types.js';
import { resolveColor, type BlockContext } from './context.js';

const VARIANT_DEFAULTS = {
  heading: { size: 44, weight: 500, lineHeight: 1.12, font: 'display' as const },
  body: { size: 16, weight: 400, lineHeight: 1.5, font: 'sans' as const },
  mono: { size: 13, weight: 500, lineHeight: 1.4, font: 'mono' as const },
};

export function renderText(layer: TextLayer, context: BlockContext): string {
  const { props } = layer;
  const variant = props.variant ?? 'body';
  const defaults = VARIANT_DEFAULTS[variant];
  const size = props.size ?? defaults.size;
  const lineHeight = (props.lineHeight ?? defaults.lineHeight) * size;
  const weight = props.weight ?? defaults.weight;
  const font = defaults.font;
  const color = context.useCurrentColor ? 'currentColor' : resolveColor(context.theme, props.color, variant === 'mono' ? 'muted' : 'text');
  const align = props.align ?? 'start';
  const anchor = align === 'middle' ? 'middle' : align === 'end' ? 'end' : 'start';
  const x = align === 'middle' ? layer.w / 2 : align === 'end' ? layer.w : 0;
  const italic = props.italic ? ' font-style="italic"' : '';
  const lines = wrapText(props.text, {
    maxWidth: layer.w,
    fontSize: size,
    font,
    ...(props.maxLines ? { maxLines: props.maxLines } : {}),
  });
  const spacing = variant === 'mono' ? ' letter-spacing="0.08em"' : '';
  const tspans = lines
    .map((line, index) => {
      const baseline = size * 0.82 + index * lineHeight;
      return `<tspan x="${formatNumber(x)}" y="${formatNumber(baseline)}">${escapeXml(line)}</tspan>`;
    })
    .join('');
  return `<text font-family="${escapeXml(FONT_STACKS[font])}" font-size="${formatNumber(size)}" font-weight="${weight}" fill="${escapeXml(color)}" text-anchor="${anchor}"${italic}${spacing}>${tspans}</text>`;
}
