import { escapeXml, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { StatsPanelLayer } from '../types.js';
import { shortMonthLabel } from './barChart.js';
import { resolveColor, safeIdPart, type BlockContext } from './context.js';

function groupValue(value: number | string | undefined): string {
  if (value === undefined) return '-';
  if (typeof value === 'string') return value;
  if (!Number.isInteger(value)) return formatNumber(value);
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function renderStatsPanel(layer: StatsPanelLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const accent = resolveColor(theme, props.color, 'accent');
  const padding = 28;
  const parts: string[] = [];
  const id = `${prefix}-${safeIdPart(layer.id)}-stats`;
  parts.push(
    `<rect x="0.5" y="0.5" width="${formatNumber(Math.max(0, layer.w - 1))}" height="${formatNumber(Math.max(0, layer.h - 1))}" rx="14" fill="${escapeXml(theme.color('surface'))}" stroke="${escapeXml(theme.color('border'))}" stroke-width="1"/>`,
  );
  let cursorY = padding;
  if (props.eyebrow) {
    parts.push(
      `<text x="${padding}" y="${formatNumber(cursorY + 10)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" font-weight="500" letter-spacing="1.4" fill="${escapeXml(theme.color('accent'))}">${escapeXml(props.eyebrow.toUpperCase())}</text>`,
    );
    cursorY += 20;
  }
  if (props.title) {
    parts.push(
      `<text x="${padding}" y="${formatNumber(cursorY + 26)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="26" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(props.title)}</text>`,
    );
    cursorY += 42;
  }
  const stats: Array<{ label: string; value: number | string | undefined; suffix?: string }> = [
    { label: 'Current streak', value: props.streak, suffix: 'd' },
    { label: 'Contributions', value: props.total },
    { label: 'Active days', value: props.activeDays },
    { label: 'Best day', value: props.bestDay },
  ];
  const statsY = cursorY + 22;
  const colWidth = (layer.w - padding * 2) / stats.length;
  stats.forEach((stat, index) => {
    const x = padding + index * colWidth;
    parts.push(
      `<text x="${formatNumber(x)}" y="${formatNumber(statsY)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="30" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(groupValue(stat.value))}${stat.suffix ? `<tspan font-size="16" font-style="italic" fill="${escapeXml(theme.color('accentBright'))}">${escapeXml(stat.suffix)}</tspan>` : ''}</text>`,
    );
    parts.push(
      `<text x="${formatNumber(x)}" y="${formatNumber(statsY + 20)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="9.5" letter-spacing="0.9" fill="${escapeXml(theme.color('muted'))}">${escapeXml(stat.label.toUpperCase())}</text>`,
    );
  });

  const monthly = props.monthly ?? [];
  if (monthly.length > 0) {
    const chartTop = statsY + 44;
    const chartBottom = layer.h - padding - 14;
    const chartHeight = Math.max(10, chartBottom - chartTop);
    const values = monthly.map((item) => Number(item.total ?? item.value ?? 0));
    const maxValue = Math.max(1, ...values);
    const column = (layer.w - padding * 2) / values.length;
    const barWidth = Math.min(22, Math.max(4, column * 0.5));
    const animate = !context.static;
    if (animate) {
      const cls = `${id}-grow`;
      context.addCss(
        `@keyframes ${id}-grow-kf { from { transform: scaleY(0); } to { transform: scaleY(1); } }\n.${cls} { transform-box: fill-box; transform-origin: bottom; animation: ${id}-grow-kf 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) both; }\n@media (prefers-reduced-motion: reduce) { .${cls} { animation: none !important; } }`,
      );
    }
    const maxIndex = values.indexOf(maxValue);
    monthly.forEach((item, index) => {
      const cx = padding + index * column + column / 2;
      const height = values[index]! <= 0 ? 2 : Math.max(2, (values[index]! / maxValue) * chartHeight);
      const fill = index === maxIndex ? theme.color('accentBright') : accent;
      const delay = ` style="animation-delay:${(index * 0.04).toFixed(2)}s"`;
      parts.push(
        `<rect${animate ? ` class="${id}-grow"${delay}` : ''} x="${formatNumber(cx - barWidth / 2)}" y="${formatNumber(chartBottom - height)}" width="${formatNumber(barWidth)}" height="${formatNumber(height)}" rx="3" fill="${escapeXml(fill)}" opacity="${index === maxIndex ? 1 : 0.75}"/>`,
      );
      if (index % 2 === 0) {
        const label = shortMonthLabel(item.month ?? item.label);
        parts.push(
          `<text x="${formatNumber(cx)}" y="${formatNumber(chartBottom + 12)}" text-anchor="middle" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="8.5" fill="${escapeXml(theme.color('muted'))}">${escapeXml(label)}</text>`,
        );
      }
    });
  }
  return parts.join('');
}
