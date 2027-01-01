import { escapeXml, estimateTextWidth, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { StatsPanelLayer } from '../types.js';
import { readableAccent, resolveColor, type BlockContext } from './context.js';

function groupValue(value: number | string | undefined): string {
  if (value === undefined) return '-';
  if (typeof value === 'string') return value;
  if (!Number.isInteger(value)) return formatNumber(value);
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function renderStatsPanel(layer: StatsPanelLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const accent = resolveColor(theme, props.color, 'accent');
  // The plate is drawn on an 880 x 196 grid and scales down for smaller layers.
  const sx = layer.w / 880;
  const sy = layer.h / 196;
  const s = Math.min(1, sx, sy);
  const px = 44 * sx;
  const right = layer.w - px;
  const parts: string[] = [];

  if (props.eyebrow) {
    parts.push(
      `<text x="${formatNumber(px)}" y="${formatNumber(40 * sy)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${formatNumber(Math.max(8.5, 10.5 * s))}" font-weight="500" letter-spacing="1.4" fill="${escapeXml(accent)}">${escapeXml(props.eyebrow.toUpperCase())}</text>`,
    );
  }

  // One dominant serif total, sized to fit the left zone without touching the columns.
  const totalText = groupValue(props.total);
  const leftZoneWidth = 300 * sx;
  let totalSize = Math.max(28, 92 * s);
  const totalWidth = estimateTextWidth(totalText, totalSize, 'display');
  if (totalWidth > leftZoneWidth) totalSize = Math.max(20, totalSize * (leftZoneWidth / totalWidth));
  parts.push(
    `<text x="${formatNumber(px)}" y="${formatNumber(134 * sy)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(totalSize)}" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(totalText)}</text>`,
  );
  if (props.title) {
    parts.push(
      `<text x="${formatNumber(px)}" y="${formatNumber(166 * sy)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(Math.max(12, 21 * s))}" font-style="italic" fill="${escapeXml(accent)}">${escapeXml(props.title)}</text>`,
    );
  }

  // Hairline stat columns: no panel, no nested boxes.
  const colTop = 30 * sy;
  const colBottom = 146 * sy;
  parts.push(
    `<line x1="${formatNumber(368 * sx)}" y1="${formatNumber(colTop)}" x2="${formatNumber(368 * sx)}" y2="${formatNumber(colBottom)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1"/>`,
    `<line x1="${formatNumber(540 * sx)}" y1="${formatNumber(colTop)}" x2="${formatNumber(540 * sx)}" y2="${formatNumber(colBottom)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1"/>`,
    `<line x1="${formatNumber(688 * sx)}" y1="${formatNumber(colTop)}" x2="${formatNumber(688 * sx)}" y2="${formatNumber(colBottom)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1"/>`,
  );
  const columns: Array<{ label: string; value: number | string | undefined; x: number; suffix?: string }> = [
    { label: 'Current streak', value: props.streak, x: 392, suffix: 'd' },
    { label: 'Active days', value: props.activeDays, x: 562 },
    { label: 'Best day', value: props.bestDay, x: 710 },
  ];
  const labelSize = Math.max(8, 10 * s);
  const valueSize = Math.max(20, 44 * s);
  for (const column of columns) {
    const x = column.x * sx;
    parts.push(
      `<text x="${formatNumber(x)}" y="${formatNumber(44 * sy)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${formatNumber(labelSize)}" font-weight="500" letter-spacing="1.1" fill="${escapeXml(theme.color('muted'))}">${escapeXml(column.label.toUpperCase())}</text>`,
    );
    const valueText = groupValue(column.value);
    const baseline = 114 * sy;
    parts.push(
      `<text x="${formatNumber(x)}" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(valueSize)}" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(valueText)}</text>`,
    );
    if (column.suffix) {
      const valueWidth = estimateTextWidth(valueText, valueSize, 'display');
      parts.push(
        `<text x="${formatNumber(x + valueWidth + 3)}" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(valueSize * 0.42)}" font-style="italic" fill="${escapeXml(readableAccent(theme))}">${escapeXml(column.suffix)}</text>`,
      );
    }
  }

  // Hairline base that separates the summary from the charts below when the layer is tall enough.
  parts.push(
    `<line x1="${formatNumber(px)}" y1="${formatNumber(layer.h - 10 * sy)}" x2="${formatNumber(right)}" y2="${formatNumber(layer.h - 10 * sy)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1" opacity="0.75"/>`,
  );

  // Optional monthly strip for tall generic layers; templates pair a separate sparkline instead.
  const monthly = props.monthly ?? [];
  if (monthly.length > 0 && layer.h >= 236) {
    const values = monthly.map((item) => Number(item.total ?? item.value ?? 0));
    const maxValue = Math.max(1, ...values);
    const maxIndex = values.indexOf(maxValue);
    const stripTop = 212 * sy;
    const stripBottom = layer.h - 18 * sy;
    const stripHeight = Math.max(10, stripBottom - stripTop);
    const startX = px;
    const width = right - px;
    const column = width / values.length;
    const barWidth = Math.min(18, Math.max(4, column * 0.36));
    const bright = readableAccent(theme);
    values.forEach((value, index) => {
      const height = value <= 0 ? 0 : Math.max(2, (value / maxValue) * stripHeight);
      if (height <= 0) return;
      const x = startX + index * column + column / 2 - barWidth / 2;
      parts.push(
        `<rect x="${formatNumber(x)}" y="${formatNumber(stripBottom - height)}" width="${formatNumber(barWidth)}" height="${formatNumber(height)}" fill="${escapeXml(index === maxIndex ? bright : accent)}"${index === maxIndex ? '' : ' opacity="0.72"'}/>`,
      );
    });
  }
  return parts.join('');
}
