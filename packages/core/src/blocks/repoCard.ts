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
  const stroke = variant === 'outline' ? theme.color('rule') : fill;
  const padding = 20;
  const parts: string[] = [];
  // Flat editorial catalog card: square panel, accent header rule, serif name,
  // readable description and a ruled footer with language and star hierarchy.
  parts.push(
    `<rect x="0.5" y="0.5" width="${formatNumber(Math.max(0, layer.w - 1))}" height="${formatNumber(Math.max(0, layer.h - 1))}" rx="0" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="1"/>`,
  );
  parts.push(`<rect x="0" y="0" width="${formatNumber(layer.w)}" height="3" fill="${escapeXml(accent)}"/>`);

  if (props.updated) {
    parts.push(
      `<text x="${formatNumber(layer.w - padding)}" y="18" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="9.5" letter-spacing="0.4" fill="${escapeXml(theme.color('muted'))}">${escapeXml(props.updated)}</text>`,
    );
  }

  const name = props.name?.trim() || 'repository';
  let nameSize = 25;
  const maxNameWidth = layer.w - padding * 2;
  const nameWidth = estimateTextWidth(name, nameSize, 'display');
  if (nameWidth > maxNameWidth) nameSize = Math.max(14, nameSize * (maxNameWidth / nameWidth));
  parts.push(
    `<text x="${padding}" y="48" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(nameSize)}" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(name)}</text>`,
  );

  const description = props.description?.trim();
  if (description) {
    const size = 13.5;
    const lineHeight = 19;
    const lines = wrapText(description, { maxWidth: layer.w - padding * 2, fontSize: size, font: 'sans', maxLines: 2 });
    for (let index = 0; index < lines.length; index += 1) {
      parts.push(
        `<text x="${padding}" y="${formatNumber(70 + index * lineHeight)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="${size}" fill="${escapeXml(theme.color('muted'))}">${escapeXml(lines[index]!)}</text>`,
      );
    }
  }

  const footerBaseline = layer.h - 20;
  parts.push(
    `<line x1="${padding}" y1="${formatNumber(layer.h - 42)}" x2="${formatNumber(layer.w - padding)}" y2="${formatNumber(layer.h - 42)}" stroke="${escapeXml(theme.color('rule'))}" stroke-width="1" opacity="0.7"/>`,
  );

  const language = props.language?.trim();
  const dotColor = languageColor(language, accent);
  if (language) {
    parts.push(`<rect x="${padding}" y="${formatNumber(footerBaseline - 9)}" width="8" height="8" rx="2" fill="${escapeXml(dotColor)}"/>`);
    parts.push(
      `<text x="${padding + 15}" y="${formatNumber(footerBaseline)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="12.5" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(language)}</text>`,
    );
  }

  const hasStars = props.stars !== undefined && String(props.stars) !== '';
  const hasForks = props.forks !== undefined && String(props.forks) !== '';
  if (hasStars) {
    const starsText = String(props.stars);
    const starSize = 19;
    const starWidth = estimateTextWidth(starsText, starSize, 'display');
    const numberX = layer.w - padding;
    parts.push(
      `<text x="${formatNumber(numberX)}" y="${formatNumber(footerBaseline + 1)}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${starSize}" font-weight="500" fill="${escapeXml(theme.color('text'))}">${escapeXml(starsText)}</text>`,
    );
    const starX = numberX - starWidth - 8;
    parts.push(
      `<text x="${formatNumber(starX)}" y="${formatNumber(footerBaseline)}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="12" fill="${escapeXml(accent)}">★</text>`,
    );
    if (hasForks) {
      const forksX = starX - 15;
      parts.push(
        `<text x="${formatNumber(forksX)}" y="${formatNumber(footerBaseline)}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" fill="${escapeXml(theme.color('muted'))}">${escapeXml(`${props.forks} forks`)}</text>`,
      );
    }
  } else if (hasForks) {
    parts.push(
      `<text x="${formatNumber(layer.w - padding)}" y="${formatNumber(footerBaseline)}" text-anchor="end" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10" fill="${escapeXml(theme.color('muted'))}">${escapeXml(`${props.forks} forks`)}</text>`,
    );
  }

  return parts.join('');
}
