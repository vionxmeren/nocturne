import { escapeXml, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { LanguageBarLayer } from '../types.js';
import { LANGUAGE_COLORS, safeIdPart, type BlockContext } from './context.js';

export function renderLanguageBar(layer: LanguageBarLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const raw = (props.languages ?? []).filter((item) => item.pct > 0);
  const parts: string[] = [];
  // Known languages reuse the repo-card dot colors. Unknown languages cycle
  // through four theme roles that stay distinct in both presets plus two
  // fixed accents, never repeating the Paper quiet/muted pair.
  const fallback = [
    theme.color('accent'),
    theme.color('accentBright'),
    theme.color('text'),
    theme.color('muted'),
    '#6FA3B8',
    '#8FA88A',
  ];
  const colorAt = (index: number) => {
    const name = raw[index]?.name ?? '';
    return LANGUAGE_COLORS[name] ?? fallback[index % fallback.length]!;
  };
  const id = `${prefix}-${safeIdPart(layer.id)}-lang`;
  const barY = props.eyebrow ? 28 : 2;
  const barHeight = 10;

  if (props.eyebrow) {
    parts.push(
      `<text x="0" y="12" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" font-weight="500" letter-spacing="1.4" fill="${escapeXml(theme.color('accent'))}">${escapeXml(props.eyebrow.toUpperCase())}</text>`,
    );
  }
  const total = raw.reduce((sum, item) => sum + item.pct, 0) || 1;
  context.addDef(`<clipPath id="${id}-clip"><rect x="0" y="${barY}" width="${formatNumber(layer.w)}" height="${barHeight}" rx="${barHeight / 2}"/></clipPath>`);
  parts.push(`<rect x="0" y="${barY}" width="${formatNumber(layer.w)}" height="${barHeight}" rx="${barHeight / 2}" fill="${escapeXml(theme.color('surface'))}"/>`);
  let cursor = 0;
  raw.forEach((item, index) => {
    const width = (item.pct / total) * layer.w;
    parts.push(
      `<rect x="${formatNumber(cursor)}" y="${barY}" width="${formatNumber(Math.max(1, width))}" height="${barHeight}" fill="${escapeXml(colorAt(index))}" clip-path="url(#${id}-clip)"/>`,
    );
    cursor += width;
  });

  if (props.showLegend !== false && raw.length > 0) {
    const columns = Math.max(1, Math.floor(layer.w / 190));
    const columnWidth = layer.w / columns;
    const rowHeight = 20;
    const startY = barY + barHeight + 22;
    raw.forEach((item, index) => {
      const col = Math.floor(index / Math.ceil(raw.length / columns));
      const row = index % Math.ceil(raw.length / columns);
      const x = col * columnWidth;
      const y = startY + row * rowHeight;
      parts.push(`<circle cx="${formatNumber(x + 4)}" cy="${formatNumber(y - 4)}" r="4" fill="${escapeXml(colorAt(index))}"/>`);
      parts.push(
        `<text x="${formatNumber(x + 14)}" y="${formatNumber(y)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="12" fill="${escapeXml(theme.color('text'))}">${escapeXml(item.name)}</text>`,
      );
      parts.push(
        `<text x="${formatNumber(x + columnWidth - 12)}" y="${formatNumber(y)}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="11" fill="${escapeXml(theme.color('muted'))}">${escapeXml(`${Math.round(item.pct)}%`)}</text>`,
      );
    });
  }
  return parts.join('');
}
