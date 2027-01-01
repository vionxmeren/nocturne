import { escapeXml, estimateTextWidth, formatNumber } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { LanguageBarLayer } from '../types.js';
import { LANGUAGE_COLORS, type BlockContext } from './context.js';

export function renderLanguageBar(layer: LanguageBarLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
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

  // Strong serif title instead of a small mono eyebrow.
  if (props.eyebrow) {
    let titleSize = 28;
    const maxTitleWidth = layer.w * 0.62;
    const estimate = estimateTextWidth(props.eyebrow, titleSize, 'display');
    if (estimate > maxTitleWidth) titleSize = Math.max(16, titleSize * (maxTitleWidth / estimate));
    parts.push(
      `<text x="0" y="42" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(titleSize)}" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(props.eyebrow)}</text>`,
    );
  }
  if (raw.length === 0) return parts.join('');

  const total = raw.reduce((sum, item) => sum + item.pct, 0) || 1;
  const barY = 58;
  const barHeight = 14;
  const gap = 3;
  const starts: number[] = [];
  const shares: number[] = [];
  let cursor = 0;
  raw.forEach((item, index) => {
    const share = (item.pct / total) * layer.w;
    starts.push(cursor);
    shares.push(share);
    // Flat printed segments separated by a card-colored gap for clear rhythm.
    const width = Math.max(1, share - (index < raw.length - 1 ? gap : 0));
    parts.push(
      `<rect x="${formatNumber(cursor)}" y="${barY}" width="${formatNumber(width)}" height="${barHeight}" fill="${escapeXml(colorAt(index))}"/>`,
    );
    cursor += share;
  });

  const ruleY = 84;
  parts.push(`<line x1="0" y1="${ruleY}" x2="${formatNumber(layer.w)}" y2="${ruleY}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1"/>`);
  starts.slice(1).forEach((x) => {
    parts.push(`<line x1="${formatNumber(x)}" y1="${ruleY}" x2="${formatNumber(x)}" y2="${ruleY + 7}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1"/>`);
  });

  if (props.showLegend !== false) {
    // When every segment is wide enough, place each legend entry directly under
    // its segment start so the data line reads like a printed chart. Otherwise
    // fall back to an even grid for many or very small languages.
    const aligned = raw.length <= 6 && shares.every((share) => share >= 132);
    const columns = aligned ? raw.length : Math.max(1, Math.min(raw.length, Math.floor(layer.w / 170)));
    const columnWidth = layer.w / columns;
    raw.forEach((item, index) => {
      const col = aligned ? index : index % columns;
      const row = aligned ? 0 : Math.floor(index / columns);
      const x = aligned ? starts[index]! + (index === 0 ? 0 : gap) : col * columnWidth;
      const yTop = 98 + row * 48;
      parts.push(
        `<text x="${formatNumber(x)}" y="${formatNumber(yTop + 22)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="24" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(`${Math.round(item.pct)}%`)}</text>`,
      );
      parts.push(`<rect x="${formatNumber(x)}" y="${formatNumber(yTop + 31)}" width="9" height="9" rx="2" fill="${escapeXml(colorAt(index))}"/>`);
      parts.push(
        `<text x="${formatNumber(x + 15)}" y="${formatNumber(yTop + 40)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="12.5" fill="${escapeXml(theme.color('muted'))}">${escapeXml(item.name)}</text>`,
      );
    });
  }
  return parts.join('');
}
