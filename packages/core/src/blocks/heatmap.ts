import { escapeXml, formatNumber } from '../text.js';
import { FONT_STACKS, HEAT } from '../tokens.js';
import type { HeatmapDay, HeatmapLayer } from '../types.js';
import { safeIdPart, type BlockContext } from './context.js';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_TICKS: Array<{ row: number; label: string }> = [
  { row: 1, label: 'M' },
  { row: 3, label: 'W' },
  { row: 5, label: 'F' },
];

function emptyDay(index: number): HeatmapDay {
  return { date: `empty-${index}`, count: 0, level: 0 };
}

export function renderHeatmap(layer: HeatmapLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const weeks = props.weeks ?? 52;
  const totalCells = weeks * 7;
  let days = (props.days ?? []).slice(-totalCells);
  if (days.length < totalCells) {
    const pad = Array.from({ length: totalCells - days.length }, (_, index) => emptyDay(index));
    days = [...pad, ...days];
  }
  const id = `${prefix}-${safeIdPart(layer.id)}-heat`;
  const ramp = HEAT[theme.name === 'paper' ? 'paper' : 'dusk'];
  const cell = 12;
  const gap = 3;
  const gridWidth = weeks * (cell + gap) - gap;
  const side = Math.max(8, (layer.w - gridWidth) / 2);
  const x0 = side;
  const hasHeader = Boolean(props.eyebrow || props.meta);
  const y0 = hasHeader ? 58 : 28;
  const topY = 16;
  const parts: string[] = [];

  if (props.eyebrow) {
    parts.push(
      `<text x="${formatNumber(x0)}" y="${topY}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" font-weight="500" letter-spacing="1.4" fill="${escapeXml(theme.color('accent'))}">${escapeXml(props.eyebrow.toUpperCase())}</text>`,
    );
  }
  if (props.meta) {
    parts.push(
      `<text x="${formatNumber(layer.w - x0)}" y="${topY}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" letter-spacing="0.6" fill="${escapeXml(theme.color('muted'))}">${escapeXml(props.meta)}</text>`,
    );
  }
  if (hasHeader && gridWidth > 40) {
    // Printed plate rule between the header line and the calendar grid.
    parts.push(
      `<line x1="${formatNumber(x0)}" y1="36" x2="${formatNumber(x0 + gridWidth)}" y2="36" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1" opacity="0.6"/>`,
    );
  }

  const animate = !context.static;
  const cellClass = `${id}-cell`;
  if (animate) {
    context.addCss(
      `@keyframes ${id}-pop-kf { 0% { opacity: 0; transform: scale(0.82); } 100% { opacity: 1; transform: scale(1); } }\n.${cellClass} { transform-box: fill-box; transform-origin: center; animation: ${id}-pop-kf 0.5s ease-out both; }\n@media (prefers-reduced-motion: reduce) { .${cellClass} { animation: none !important; } }`,
    );
  }
  const activeColor = props.color ? theme.color(props.color) : undefined;
  let monthCursor = '';
  const monthLabels: Array<{ x: number; label: string }> = [];
  days.forEach((day, index) => {
    const col = Math.floor(index / 7);
    const row = index % 7;
    const x = x0 + col * (cell + gap);
    const y = y0 + row * (cell + gap);
    const level = Math.max(0, Math.min(5, Math.round(day.level)));
    const isEmpty = day.date.startsWith('empty-');
    const fill = isEmpty
      ? theme.color('surface')
      : activeColor && level > 0
        ? activeColor
        : ramp[level] ?? ramp[0];
    const opacity = isEmpty ? ' opacity="0.45"' : '';
    // Columns enter together like a week-by-week sweep across the year.
    const delay = animate ? ` style="animation-delay:${Math.min(0.78, col * 0.014).toFixed(3)}s"` : '';
    if (!isEmpty) {
      const date = new Date(`${day.date}T00:00:00Z`);
      const monthKey = Number.isNaN(date.getTime()) ? '' : `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
      const dayOfMonth = Number.isNaN(date.getTime()) ? 1 : date.getUTCDate();
      if (monthKey && monthKey !== monthCursor) {
        monthCursor = monthKey;
        if (dayOfMonth <= 7) {
          const label = MONTH_SHORT[date.getUTCMonth()] ?? '';
          const last = monthLabels[monthLabels.length - 1];
          if (label && (!last || x - last.x >= 30)) monthLabels.push({ x, label });
        }
      }
    }
    parts.push(
      `<rect${animate && !isEmpty ? ` class="${cellClass}"${delay}` : ''} x="${formatNumber(x)}" y="${formatNumber(y)}" width="${cell}" height="${cell}" rx="1" fill="${escapeXml(fill)}"${opacity}><title>${escapeXml(isEmpty ? '' : `${day.date}: ${day.count} contributions`)}</title></rect>`,
    );
  });

  // Minimal weekday axis along the left edge, like a printed annual calendar.
  if (x0 >= 28) {
    for (const tick of WEEKDAY_TICKS) {
      const y = y0 + tick.row * (cell + gap) + cell * 0.8;
      parts.push(
        `<text x="${formatNumber(x0 - 10)}" y="${formatNumber(y)}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="9.5" fill="${escapeXml(theme.color('muted'))}">${tick.label}</text>`,
      );
    }
  }

  const gridBottom = y0 + 7 * (cell + gap) - gap;
  const axisY = gridBottom + 7;
  if (props.showMonths !== false || props.showLegend !== false) {
    parts.push(
      `<line x1="${formatNumber(x0)}" y1="${formatNumber(axisY)}" x2="${formatNumber(x0 + gridWidth)}" y2="${formatNumber(axisY)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1"/>`,
    );
  }
  const labelY = axisY + 18;
  if (props.showMonths !== false) {
    for (const item of monthLabels) {
      parts.push(
        `<text x="${formatNumber(item.x)}" y="${formatNumber(labelY)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" fill="${escapeXml(theme.color('muted'))}">${escapeXml(item.label)}</text>`,
      );
    }
  }
  if (props.showLegend !== false) {
    const legendLevels = [0, 2, 4, 5];
    const swatch = 10;
    const gapSwatch = 3;
    const legendWidth = legendLevels.length * (swatch + gapSwatch) - gapSwatch;
    const moreWidth = 34;
    const lessWidth = 30;
    // Month labels and the legend both sit on the right edge of the grid.
    // Drop the legend to its own row whenever months are shown so the labels
    // never overlap, and keep them inline when months are hidden.
    const legendY = props.showMonths !== false ? labelY + 17 : labelY;
    const startX = Math.max(x0, layer.w - x0 - legendWidth - moreWidth - lessWidth - 8);
    parts.push(
      `<text x="${formatNumber(startX)}" y="${formatNumber(legendY)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" fill="${escapeXml(theme.color('muted'))}">Less</text>`,
    );
    legendLevels.forEach((level, index) => {
      parts.push(
        `<rect x="${formatNumber(startX + lessWidth + index * (swatch + gapSwatch))}" y="${formatNumber(legendY - 9)}" width="${swatch}" height="${swatch}" rx="1" fill="${escapeXml(activeColor && level > 0 ? activeColor : ramp[level] ?? ramp[0])}"/>`,
      );
    });
    parts.push(
      `<text x="${formatNumber(startX + lessWidth + legendWidth + 8)}" y="${formatNumber(legendY)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" fill="${escapeXml(theme.color('muted'))}">More</text>`,
    );
  }

  return parts.join('');
}
