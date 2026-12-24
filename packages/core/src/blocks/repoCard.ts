import { escapeXml, estimateTextWidth, formatNumber, wrapText } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { RepoCardLayer } from '../types.js';
import { languageColor, resolveColor, type BlockContext } from './context.js';

export function renderRepoCard(layer: RepoCardLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const variant = props.variant ?? 'soft';
  const accent = resolveColor(theme, props.color, 'accent');
  const fill = variant === 'outline' ? 'none' : theme.color('surface');
  const stroke = variant === 'outline' ? theme.color('rule') : theme.color('border');
  const padding = 24;
  const parts: string[] = [];
  parts.push(
    `<rect x="0.5" y="0.5" width="${formatNumber(Math.max(0, layer.w - 1))}" height="${formatNumber(Math.max(0, layer.h - 1))}" rx="14" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="1"/>`,
  );
  const language = props.language?.trim();
  const dotColor = languageColor(language, accent);
  let nameX = padding;
  if (language) {
    parts.push(`<rect x="${padding}" y="30" width="8" height="8" rx="2" fill="${escapeXml(dotColor)}"/>`);
    nameX = padding + 16;
  }
  const name = props.name?.trim() || 'repository';
  let nameSize = 18;
  const maxNameWidth = layer.w - nameX - padding;
  if (estimateTextWidth(name, nameSize, 'sans') > maxNameWidth) {
    nameSize = Math.max(12, nameSize * (maxNameWidth / estimateTextWidth(name, nameSize, 'sans')));
  }
  parts.push(
    `<text x="${formatNumber(nameX)}" y="39" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="${formatNumber(nameSize)}" font-weight="600" fill="${escapeXml(theme.color('text'))}">${escapeXml(name)}</text>`,
  );
  const description = props.description?.trim();
  if (description) {
    const size = 13.5;
    const lineHeight = 20;
    const lines = wrapText(description, { maxWidth: layer.w - padding * 2, fontSize: size, font: 'sans', maxLines: 3 });
    for (let index = 0; index < lines.length; index += 1) {
      parts.push(
        `<text x="${padding}" y="${formatNumber(66 + index * lineHeight)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="${size}" fill="${escapeXml(theme.color('muted'))}">${escapeXml(lines[index]!)}</text>`,
      );
    }
  }
  const footer: string[] = [];
  if (language) footer.push(language);
  if (props.stars !== undefined && String(props.stars) !== '') footer.push(`★ ${props.stars}`);
  if (props.forks !== undefined && String(props.forks) !== '') footer.push(`${props.forks} forks`);
  if (footer.length > 0) {
    parts.push(
      `<text x="${padding}" y="${formatNumber(layer.h - 22)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="11" fill="${escapeXml(theme.color('muted'))}">${escapeXml(footer.join('  ·  '))}</text>`,
    );
  }
  if (props.updated) {
    parts.push(
      `<text x="${formatNumber(layer.w - padding)}" y="${formatNumber(layer.h - 22)}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" fill="${escapeXml(theme.color('muted'))}">${escapeXml(props.updated)}</text>`,
    );
  }
  return parts.join('');
}
