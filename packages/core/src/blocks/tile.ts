import { escapeXml, estimateTextWidth, formatNumber, wrapText } from '../text.js';
import { contrastRatio, FONT_STACKS } from '../tokens.js';
import type { TileLayer } from '../types.js';
import { resolveColor, safeIdPart, type BlockContext } from './context.js';

function groupNumber(value: number | string): string {
  if (typeof value === 'string') return value;
  if (!Number.isInteger(value)) return formatNumber(value);
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function renderTile(layer: TileLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const variant = props.variant ?? 'solid';
  const radius = props.radius ?? 14;
  const padding = 24;
  const accent = resolveColor(theme, props.color, 'accent');
  let fill = accent;
  let stroke = theme.color('border');
  if (variant === 'outline') {
    fill = 'none';
    stroke = theme.color('rule');
  } else if (variant === 'soft') {
    fill = theme.color('surface');
    stroke = theme.color('border');
  }
  const dark = contrastRatio(fill.startsWith('#') ? fill : '#0B0B12', '#0B0B12');
  const light = contrastRatio(fill.startsWith('#') ? fill : '#ECECF8', '#ECECF8');
  const onFill = variant === 'solid' ? (dark >= light ? '#0B0B12' : '#ECECF8') : theme.color('text');
  const quiet = variant === 'solid' ? onFill : theme.color('muted');
  const labelColor = variant === 'solid' ? onFill : theme.color('accent');
  const id = `${prefix}-${safeIdPart(layer.id)}-tile`;
  const parts: string[] = [];
  context.addDef(`<clipPath id="${id}-clip"><rect x="0" y="0" width="${formatNumber(layer.w)}" height="${formatNumber(layer.h)}" rx="${formatNumber(radius)}"/></clipPath>`);
  parts.push(
    `<rect x="0.5" y="0.5" width="${formatNumber(Math.max(0, layer.w - 1))}" height="${formatNumber(Math.max(0, layer.h - 1))}" rx="${formatNumber(radius)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="1"/>`,
  );

  const label = (props.label ?? '').trim();
  if (label) {
    parts.push(
      `<text x="${padding}" y="${padding + 14}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="11" font-weight="500" letter-spacing="1.3" fill="${escapeXml(labelColor)}">${escapeXml(label.toUpperCase())}</text>`,
    );
  }
  if (props.arrow !== false) {
    parts.push(
      `<path d="M 0 10 L 10 0 M 0 0 H 10 V 10" transform="translate(${formatNumber(layer.w - padding - 10)} ${formatNumber(padding + 8)})" fill="none" stroke="${escapeXml(labelColor)}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  }
  const value = props.value ?? 0;
  const valueSize = Math.min(56, Math.max(34, layer.h * 0.26));
  const baseline = layer.h * 0.64;
  const valueText = groupNumber(value);
  parts.push(
    `<text x="${padding}" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(valueSize)}" font-weight="500" fill="${escapeXml(onFill)}">${escapeXml(valueText)}</text>`,
  );
  const suffix = props.suffix?.trim();
  if (suffix) {
    const valueWidth = estimateTextWidth(valueText, valueSize, 'display');
    parts.push(
      `<text x="${formatNumber(padding + valueWidth + 4)}" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(valueSize * 0.46)}" font-style="italic" fill="${escapeXml(variant === 'solid' ? onFill : theme.color('accentBright'))}">${escapeXml(suffix)}</text>`,
    );
  }
  const blurb = props.blurb?.trim();
  if (blurb) {
    const blurbSize = 13;
    const lineHeight = 18.5;
    const maxLines = Math.max(1, Math.floor((layer.h - baseline - 14) / lineHeight));
    const lines = wrapText(blurb, { maxWidth: layer.w - padding * 2, fontSize: blurbSize, font: 'sans', maxLines: Math.min(3, maxLines) });
    for (let index = 0; index < lines.length; index += 1) {
      parts.push(
        `<text x="${padding}" y="${formatNumber(baseline + 22 + index * lineHeight)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="${blurbSize}" fill="${escapeXml(quiet)}">${escapeXml(lines[index]!)}</text>`,
      );
    }
  }

  if (variant === 'solid' && !context.static) {
    const sheenClass = `${id}-sheen`;
    const sweepId = `${id}-sweep`;
    const sheenX = 0;
    const sheenWidth = Math.max(0, Math.min(110, layer.w - 1));
    const skewDeg = 18;
    const margin = 12;
    const overhang = layer.h * Math.tan((skewDeg * Math.PI) / 180);
    // Keep the sweeping highlight inside the tile bounds so it does not skew
    // the layer bounding box used as the scale origin during entrance motion.
    // Account for the skew overhang and a margin on both sides so the sheen is
    // completely outside the clipped tile at both ends of its sweep.
    const startX = -margin - (sheenX + sheenWidth + overhang);
    const endX = layer.w + margin - (sheenX - overhang);
    const duration = Math.max(0.1, context.duration);
    // The sheen is an ambient effect, so it loops independently of timeline.loop.
    const iterations = 'infinite';
    context.addDef(
      `<linearGradient id="${sweepId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.28"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>`,
    );
    context.addCss(
      `@keyframes ${sheenClass}-kf { 0% { transform: translateX(${formatNumber(startX)}px) skewX(-${skewDeg}deg); } 100% { transform: translateX(${formatNumber(endX)}px) skewX(-${skewDeg}deg); } }\n.${sheenClass} { animation: ${sheenClass}-kf ${formatNumber(duration)}s linear 0s ${iterations} both; }\n@media (prefers-reduced-motion: reduce) { .${sheenClass} { display: none; } }`,
    );
    parts.push(
      `<g clip-path="url(#${id}-clip)"><rect class="${sheenClass}" x="${sheenX}" y="0" width="${formatNumber(sheenWidth)}" height="${formatNumber(layer.h)}" fill="url(#${sweepId})"/></g>`,
    );
  }

  return parts.join('');
}
