import { escapeXml, formatNumber } from '../text.js';
import { FONT_STACKS, parseHexColor } from '../tokens.js';
import type { AvatarLayer } from '../types.js';
import { resolveColor, safeIdPart, type BlockContext } from './context.js';

const DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function resolveAsset(asset: string | undefined, assets: Record<string, string> | undefined): string | undefined {
  if (!asset) return undefined;
  const value = assets?.[asset] ?? asset;
  return DATA_IMAGE_RE.test(value) ? value : undefined;
}

export function renderAvatar(layer: AvatarLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme, prefix } = context;
  const color = resolveColor(theme, props.color, 'accent');
  const shape = props.shape ?? 'circle';
  const ring = props.ring === true;
  const pad = ring ? 4 : 0;
  const id = `${prefix}-${safeIdPart(layer.id)}-avatar`;
  const cx = layer.w / 2;
  const cy = layer.h / 2;
  const rx = layer.w / 2 - pad;
  const ry = layer.h / 2 - pad;
  const image = props.mode === 'ascii' ? undefined : resolveAsset(props.asset, context.assets);
  const parts: string[] = [];

  if (image) {
    if (shape === 'circle') {
      context.addDef(`<clipPath id="${id}-clip"><ellipse cx="${formatNumber(cx)}" cy="${formatNumber(cy)}" rx="${formatNumber(rx)}" ry="${formatNumber(ry)}"/></clipPath>`);
    } else {
      const radius = shape === 'squircle' ? Math.min(layer.w, layer.h) / 3.2 : 3;
      context.addDef(`<clipPath id="${id}-clip"><rect x="${formatNumber(pad)}" y="${formatNumber(pad)}" width="${formatNumber(layer.w - pad * 2)}" height="${formatNumber(layer.h - pad * 2)}" rx="${formatNumber(radius)}"/></clipPath>`);
    }
    if (props.duotone) {
      const stops = ['card', 'accent', 'accentBright'].map((key) => parseHexColor(theme.color(key as 'card' | 'accent' | 'accentBright')) ?? [0, 0, 0]);
      const table = (channel: 0 | 1 | 2): string => stops.map((rgb) => ((rgb[channel] ?? 0) / 255).toFixed(3)).join(' ');
      context.addDef(
        `<filter id="${id}-duo" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="table" tableValues="${table(0)}"/><feFuncG type="table" tableValues="${table(1)}"/><feFuncB type="table" tableValues="${table(2)}"/></feComponentTransfer></filter>`,
      );
    }
    const filterAttr = props.duotone ? ` filter="url(#${id}-duo)"` : '';
    parts.push(
      `<circle cx="${formatNumber(cx)}" cy="${formatNumber(cy)}" r="${formatNumber(Math.min(layer.w, layer.h) / 2 - pad)}" fill="${escapeXml(theme.color('surface'))}"/>`,
    );
    parts.push(
      `<image href="${image}" x="${formatNumber(pad)}" y="${formatNumber(pad)}" width="${formatNumber(layer.w - pad * 2)}" height="${formatNumber(layer.h - pad * 2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}-clip)"${filterAttr}/>`,
    );
  } else if (props.ascii?.trim()) {
    const lines = props.ascii.replace(/\r\n/g, '\n').split('\n');
    const cols = Math.max(1, ...lines.map((line) => line.length));
    const rows = lines.length;
    const fontSize = props.asciiSize ?? Math.max(2, Math.min(layer.w / (cols * 0.62), layer.h / (rows * 1.05)));
    const lineHeight = fontSize * 1.05;
    const blockHeight = rows * lineHeight;
    const top = Math.max(0, (layer.h - blockHeight) / 2) + fontSize * 0.85;
    const tspans = lines
      .map((line, index) => `<tspan x="${formatNumber(cx)}" y="${formatNumber(top + index * lineHeight)}">${escapeXml(line)}</tspan>`)
      .join('');
    parts.push(
      `<text text-anchor="middle" xml:space="preserve" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="${formatNumber(fontSize)}" fill="${escapeXml(color)}">${tspans}</text>`,
    );
  } else {
    const r = Math.min(layer.w, layer.h) / 2 - pad;
    parts.push(`<circle cx="${formatNumber(cx)}" cy="${formatNumber(cy)}" r="${formatNumber(r)}" fill="${escapeXml(theme.color('surface'))}" stroke="${escapeXml(theme.color('border'))}" stroke-width="1"/>`);
    parts.push(`<circle cx="${formatNumber(cx)}" cy="${formatNumber(cy)}" r="${formatNumber(r * 0.42)}" fill="none" stroke="${escapeXml(color)}" stroke-width="2"/>`);
    parts.push(`<circle cx="${formatNumber(cx)}" cy="${formatNumber(cy)}" r="${formatNumber(r * 0.12)}" fill="${escapeXml(theme.color('accentBright'))}"/>`);
    parts.push(
      `<text x="${formatNumber(cx)}" y="${formatNumber(cy + r + 16)}" text-anchor="middle" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="9.5" letter-spacing="1.4" fill="${escapeXml(theme.color('muted'))}">PORTRAIT</text>`,
    );
  }

  if (ring) {
    if (shape === 'circle') {
      parts.push(`<ellipse cx="${formatNumber(cx)}" cy="${formatNumber(cy)}" rx="${formatNumber(layer.w / 2 - 1)}" ry="${formatNumber(layer.h / 2 - 1)}" fill="none" stroke="${escapeXml(color)}" stroke-width="2"/>`);
    } else {
      const radius = (shape === 'squircle' ? Math.min(layer.w, layer.h) / 3.2 : 3) + 2;
      parts.push(`<rect x="1" y="1" width="${formatNumber(layer.w - 2)}" height="${formatNumber(layer.h - 2)}" rx="${formatNumber(radius)}" fill="none" stroke="${escapeXml(color)}" stroke-width="2"/>`);
    }
  }
  if (props.statusDot) {
    const r = Math.max(5, Math.min(layer.w, layer.h) * 0.065);
    const dx = layer.w - r - 4;
    const dy = layer.h - r - 4;
    parts.push(`<circle cx="${formatNumber(dx)}" cy="${formatNumber(dy)}" r="${formatNumber(r)}" fill="${escapeXml(theme.color('accentBright'))}" stroke="${escapeXml(theme.color('card'))}" stroke-width="2.5"/>`);
  }
  return parts.join('');
}
