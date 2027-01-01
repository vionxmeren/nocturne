import { escapeXml, estimateTextWidth, formatNumber, wrapText } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { IdentityLayer } from '../types.js';
import { safeIdPart, type BlockContext } from './context.js';

export function renderIdentity(layer: IdentityLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const first = props.first.trim();
  const last = props.last?.trim();
  const eyebrow = props.eyebrow?.trim();
  const bio = props.bio?.trim();
  const handle = props.handle?.trim();
  const website = props.website?.trim();
  const stacked = props.layout === 'stacked' && Boolean(last);
  const nameTop = eyebrow ? 34 : 4;

  let nameSize = props.size ?? (stacked ? 112 : 60);
  if (stacked && last) {
    const widest = Math.max(estimateTextWidth(first, nameSize, 'display'), estimateTextWidth(last, nameSize, 'display'));
    if (widest > layer.w) nameSize = Math.max(26, nameSize * (layer.w / widest));
  } else {
    const estimate = estimateTextWidth(last ? `${first}  ${last}` : first, nameSize, 'display');
    if (estimate > layer.w) nameSize = Math.max(26, nameSize * (layer.w / estimate));
  }
  const baseline = nameTop + nameSize * 0.84;
  const lastBaseline = stacked ? baseline + nameSize * 0.88 : baseline;
  const lastX = stacked ? 0 : estimateTextWidth(`${first}  `, nameSize, 'display') + nameSize * 0.18;
  const nameColor = context.useCurrentColor ? 'currentColor' : theme.color('text');
  const parts: string[] = [];

  if (eyebrow) {
    let dotClass = '';
    if (!context.static) {
      dotClass = `${prefix}-${safeIdPart(layer.id)}-live`;
      context.addCss(
        `@keyframes ${dotClass}-kf { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }\n.${dotClass} { animation: ${dotClass}-kf 2.8s ease-in-out 0s infinite both; }\n@media (prefers-reduced-motion: reduce) { .${dotClass} { animation: none !important; opacity: 1; } }`,
      );
    }
    const classAttr = dotClass ? ` class="${dotClass}"` : '';
    parts.push(`<circle cx="4" cy="10" r="3" fill="${escapeXml(theme.color('accent'))}"${classAttr}/>`);
    parts.push(
      `<text x="15" y="14" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" font-weight="500" letter-spacing="1.6" fill="${escapeXml(theme.color('muted'))}">${escapeXml(eyebrow.toUpperCase())}</text>`,
    );
  }

  const gradientId = `${prefix}-${safeIdPart(layer.id)}-name-grad`;
  const clipId = `${prefix}-${safeIdPart(layer.id)}-name-clip`;
  const usesGradient = Boolean(last) && !context.useCurrentColor;
  if (usesGradient) {
    const gradientAttrs = stacked
      ? ` gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${formatNumber(Math.max(1, estimateTextWidth(last ?? '', nameSize, 'display')))}" y2="0"`
      : ' x1="0" y1="0" x2="1" y2="0"';
    context.addDef(
      `<linearGradient id="${gradientId}"${gradientAttrs}><stop offset="0" stop-color="${escapeXml(theme.color('accentBright'))}"/><stop offset="0.55" stop-color="${escapeXml(theme.color('text'))}"/><stop offset="1" stop-color="${escapeXml(theme.color('accentBright'))}"/></linearGradient>`,
    );
  }
  const lastFill = usesGradient ? `url(#${gradientId})` : context.useCurrentColor ? 'currentColor' : theme.color('accentBright');
  const lastTspan = last
    ? stacked
      ? `<tspan x="0" y="${formatNumber(lastBaseline)}" font-style="italic" fill="${escapeXml(lastFill)}">${escapeXml(last)}</tspan>`
      : `<tspan dx="${formatNumber(nameSize * 0.18)}" font-style="italic" fill="${escapeXml(lastFill)}">${escapeXml(last)}</tspan>`
    : '';
  const nameSpans = `<tspan${stacked ? ` x="0" y="${formatNumber(baseline)}"` : ''}>${escapeXml(first)}</tspan>${lastTspan}`;
  const nameText = `<text x="0" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(nameSize)}" font-weight="500" fill="${escapeXml(nameColor)}">${nameSpans}</text>`;
  parts.push(nameText);

  if (last && !context.static && usesGradient) {
    const lastWidth = estimateTextWidth(last, nameSize, 'display');
    const barWidth = Math.max(22, nameSize * 0.34);
    const sweepId = `${prefix}-${safeIdPart(layer.id)}-sheen-grad`;
    const sheenClass = `${prefix}-${safeIdPart(layer.id)}-sheen`;
    const travel = lastWidth + barWidth * 2;
    context.addDef(
      `<linearGradient id="${sweepId}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${escapeXml(theme.color('accentBright'))}" stop-opacity="0"/><stop offset="0.5" stop-color="${escapeXml(theme.color('mist'))}" stop-opacity="0.85"/><stop offset="1" stop-color="${escapeXml(theme.color('accentBright'))}" stop-opacity="0"/></linearGradient>`,
    );
    context.addDef(
      `<clipPath id="${clipId}"><text x="0" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(nameSize)}" font-weight="500">${nameSpans.replace(/ fill="[^"]*"/g, '')}</text></clipPath>`,
    );
    context.addCss(
      `@keyframes ${sheenClass}-kf { 0% { transform: translateX(0px); } 60%, 100% { transform: translateX(${formatNumber(travel)}px); } }\n.${sheenClass} { animation: ${sheenClass}-kf 4.2s ease-in-out 0.9s infinite both; }\n@media (prefers-reduced-motion: reduce) { .${sheenClass} { animation: none !important; visibility: hidden; } }`,
    );
    parts.push(
      `<g clip-path="url(#${clipId})"><rect class="${sheenClass}" x="${formatNumber(lastX - barWidth)}" y="${formatNumber(stacked ? baseline - nameSize * 0.95 : nameTop)}" width="${formatNumber(barWidth)}" height="${formatNumber(nameSize * (stacked ? 2.1 : 1.2))}" fill="url(#${sweepId})"/></g>`,
    );
  }

  if (bio) {
    const bioSize = 15;
    const lineHeight = 23;
    const bioTop = lastBaseline + 22;
    // Keep bio lines above the footer so long live bios truncate instead of colliding.
    const hasFooter = Boolean(handle || website);
    const bottomLimit = hasFooter ? layer.h - 24 : layer.h - 6;
    const fitLines = Math.floor((bottomLimit - (bioTop + bioSize * 0.82)) / lineHeight) + 1;
    const maxBioLines = Math.max(1, Math.min(3, fitLines));
    const lines = wrapText(bio, { maxWidth: layer.w, fontSize: bioSize, font: 'sans', maxLines: maxBioLines });
    const bioMarkup = lines
      .map(
        (line, index) =>
          `<text x="0" y="${formatNumber(bioTop + index * lineHeight + bioSize * 0.82)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="${bioSize}" fill="${escapeXml(theme.color('muted'))}">${escapeXml(line)}</text>`,
      )
      .join('');
    parts.push(bioMarkup);
  }

  if (handle || website) {
    const footerY = layer.h - 8;
    let cursor = 0;
    const footer: string[] = [];
    if (handle) {
      const label = handle.startsWith('@') ? handle : `@${handle}`;
      footer.push(
        `<text x="0" y="${formatNumber(footerY)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="12.5" font-weight="500" fill="${escapeXml(theme.color('accent'))}">${escapeXml(label)}</text>`,
      );
      cursor = estimateTextWidth(label, 12.5, 'mono') + 18;
    }
    if (website) {
      footer.push(
        `<text x="${formatNumber(cursor)}" y="${formatNumber(footerY)}" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="12" fill="${escapeXml(theme.color('muted'))}">${escapeXml(website)}</text>`,
      );
      const arrowX = cursor + estimateTextWidth(website, 12, 'mono') + 9;
      footer.push(
        `<path d="M 0 6 L 6 0 M 0 0 H 6 V 6" transform="translate(${formatNumber(arrowX)} ${formatNumber(footerY - 8)})" fill="none" stroke="${escapeXml(theme.color('accent'))}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
    parts.push(`<g>${footer.join('')}</g>`);
  }

  return parts.join('');
}
