import { escapeXml, estimateTextWidth, formatNumber, wrapText } from '../text.js';
import { contrastRatio, FONT_STACKS } from '../tokens.js';
import type { TileLayer } from '../types.js';
import { readableAccent, resolveColor, safeIdPart, type BlockContext } from './context.js';

function groupNumber(value: number | string, format: (value: number) => string): string {
  if (typeof value === 'string') return value;
  if (!Number.isInteger(value)) return format(value);
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function renderTile(layer: TileLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const variant = props.variant ?? 'solid';
  const radius = props.radius ?? 14;
  const compact = layer.h < 170 || layer.w < 220;
  const padding = compact ? 16 : 22;
  const accent = resolveColor(theme, props.color, 'accent');
  let fill = accent;
  let stroke = theme.color('border');
  if (variant === 'outline') {
    fill = 'none';
    stroke = theme.color('rule');
  } else if (variant === 'soft') {
    fill = theme.color('surface');
    stroke = theme.color('border');
  } else {
    // Solid tiles are flat poster fields: the edge matches the fill instead of
    // adding a second border tone around the canvas.
    stroke = accent;
  }
  const dark = contrastRatio(fill.startsWith('#') ? fill : '#0B0B12', '#0B0B12');
  const light = contrastRatio(fill.startsWith('#') ? fill : '#ECECF8', '#ECECF8');
  const onFill = variant === 'solid' ? (dark >= light ? '#0B0B12' : '#ECECF8') : theme.color('text');
  const strong = variant === 'solid' ? onFill : theme.color('text');
  const soft = variant === 'solid' ? onFill : theme.color('muted');
  const markColor = variant === 'solid' ? onFill : theme.color('accent');
  const ruleColor = variant === 'solid' ? onFill : theme.color('rule');
  const id = `${prefix}-${safeIdPart(layer.id)}-tile`;
  const parts: string[] = [];
  context.addDef(`<clipPath id="${id}-clip"><rect x="0" y="0" width="${formatNumber(layer.w)}" height="${formatNumber(layer.h)}" rx="${formatNumber(radius)}"/></clipPath>`);
  parts.push(
    `<rect x="0.5" y="0.5" width="${formatNumber(Math.max(0, layer.w - 1))}" height="${formatNumber(Math.max(0, layer.h - 1))}" rx="${formatNumber(radius)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="1"/>`,
  );

  const label = (props.label ?? '').trim();
  const suffix = props.suffix?.trim() ?? '';
  const blurb = props.blurb?.trim() ?? '';
  const rawValue = props.value ?? 0;
  const valueText = groupNumber(rawValue, formatNumber);
  const maxTextWidth = Math.max(20, layer.w - padding * 2);

  if (compact) {
    if (label) {
      let labelSize = 10.5;
      const upper = label.toUpperCase();
      const labelRoom = Math.max(20, maxTextWidth - (props.arrow !== false ? 16 : 0));
      const labelWidth = estimateTextWidth(upper, labelSize, 'mono') + upper.length * 0.12 * labelSize;
      if (labelWidth > labelRoom) labelSize = Math.max(8, labelSize * (labelRoom / labelWidth));
      parts.push(
        `<text x="${padding}" y="${formatNumber(padding + 8)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${formatNumber(labelSize)}" font-weight="500" letter-spacing="1.2" fill="${escapeXml(markColor)}">${escapeXml(upper)}</text>`,
      );
    }
    if (props.arrow !== false) {
      const arrow = 10;
      const ax = layer.w - padding - arrow;
      const ay = padding - 1;
      parts.push(
        `<path d="M 0 ${arrow} L ${arrow} 0 M 0 0 H ${arrow} V ${arrow}" transform="translate(${formatNumber(ax)} ${formatNumber(ay)})" fill="none" stroke="${escapeXml(markColor)}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
    let valueSize = Math.min(56, Math.max(28, layer.h * 0.32));
    let suffixSize = valueSize * 0.44;
    let total = estimateTextWidth(valueText, valueSize, 'display') + (suffix ? estimateTextWidth(suffix, suffixSize, 'display') + 4 : 0);
    if (total > maxTextWidth) {
      const scale = maxTextWidth / total;
      valueSize = Math.max(18, valueSize * scale);
      suffixSize = valueSize * 0.44;
      total = estimateTextWidth(valueText, valueSize, 'display') + (suffix ? estimateTextWidth(suffix, suffixSize, 'display') + 4 : 0);
    }
    const baseline = layer.h - padding - (blurb ? 20 : 2);
    parts.push(
      `<text x="${padding}" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(valueSize)}" font-weight="500" fill="${escapeXml(strong)}">${escapeXml(valueText)}</text>`,
    );
    if (suffix) {
      const valueWidth = estimateTextWidth(valueText, valueSize, 'display');
      parts.push(
        `<text x="${formatNumber(padding + valueWidth + 4)}" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(suffixSize)}" font-style="italic" fill="${escapeXml(variant === 'solid' ? strong : readableAccent(theme))}">${escapeXml(suffix)}</text>`,
      );
    }
    if (blurb) {
      const blurbSize = 12;
      const lines = wrapText(blurb, { maxWidth: maxTextWidth, fontSize: blurbSize, font: 'sans', maxLines: 1 });
      parts.push(
        `<text x="${padding}" y="${formatNumber(layer.h - padding + 1)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="${blurbSize}" fill="${escapeXml(soft)}">${escapeXml(lines[0] ?? '')}</text>`,
      );
    }
  } else {
    // Poster layout: index and arrow above, serif label, oversized serif value,
    // then a hairline and one or two lines of copy anchored to the bottom.
    const topBaseline = padding + 6;
    const index = props.index?.trim();
    if (index) {
      parts.push(
        `<text x="${padding}" y="${formatNumber(topBaseline)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" font-weight="500" letter-spacing="1.4" fill="${escapeXml(markColor)}">${escapeXml(index.toUpperCase())}</text>`,
      );
    }
    if (props.arrow !== false && layer.w >= padding * 2 + 36) {
      const arrow = 12;
      const ax = layer.w - padding - arrow;
      const ay = padding - 2;
      parts.push(
        `<path d="M 0 ${arrow} L ${arrow} 0 M 0 0 H ${arrow} V ${arrow}" transform="translate(${formatNumber(ax)} ${formatNumber(ay)})" fill="none" stroke="${escapeXml(markColor)}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
    if (label) {
      let labelSize = 26;
      const labelRoom = Math.max(20, maxTextWidth - (props.arrow !== false ? 20 : 0));
      const estimate = estimateTextWidth(label, labelSize, 'display');
      if (estimate > labelRoom) labelSize = Math.max(14, labelSize * (labelRoom / estimate));
      parts.push(
        `<text x="${padding}" y="${formatNumber(padding + 40)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(labelSize)}" font-weight="500" fill="${escapeXml(strong)}">${escapeXml(label)}</text>`,
      );
    }
    const ruleY = layer.h - padding - 38;
    let valueSize = Math.min(84, Math.max(36, layer.h * 0.38));
    let suffixSize = valueSize * 0.42;
    let total = estimateTextWidth(valueText, valueSize, 'display') + (suffix ? estimateTextWidth(suffix, suffixSize, 'display') + 4 : 0);
    if (total > maxTextWidth) {
      const scale = maxTextWidth / total;
      valueSize = Math.max(24, valueSize * scale);
      suffixSize = valueSize * 0.42;
      total = estimateTextWidth(valueText, valueSize, 'display') + (suffix ? estimateTextWidth(suffix, suffixSize, 'display') + 4 : 0);
    }
    const valueBaseline = blurb ? ruleY - 14 : layer.h - padding - 4;
    parts.push(
      `<text x="${padding}" y="${formatNumber(valueBaseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(valueSize)}" font-weight="500" fill="${escapeXml(strong)}">${escapeXml(valueText)}</text>`,
    );
    if (suffix) {
      const valueWidth = estimateTextWidth(valueText, valueSize, 'display');
      parts.push(
        `<text x="${formatNumber(padding + valueWidth + 4)}" y="${formatNumber(valueBaseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(suffixSize)}" font-style="italic" fill="${escapeXml(variant === 'solid' ? strong : readableAccent(theme))}">${escapeXml(suffix)}</text>`,
      );
    }
    if (blurb) {
      parts.push(
        `<line x1="${padding}" y1="${formatNumber(ruleY)}" x2="${formatNumber(layer.w - padding)}" y2="${formatNumber(ruleY)}" stroke="${escapeXml(ruleColor)}" stroke-width="1"${variant === 'solid' ? ' stroke-opacity="0.4"' : ''}/>`,
      );
      const blurbSize = 12.5;
      const lineHeight = 16.5;
      const lines = wrapText(blurb, { maxWidth: maxTextWidth, fontSize: blurbSize, font: 'sans', maxLines: 2 });
      for (let indexLine = 0; indexLine < lines.length; indexLine += 1) {
        parts.push(
          `<text x="${padding}" y="${formatNumber(ruleY + 18 + indexLine * lineHeight)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="${blurbSize}" fill="${escapeXml(soft)}">${escapeXml(lines[indexLine]!)}</text>`,
        );
      }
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
