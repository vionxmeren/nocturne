import { escapeXml, estimateTextWidth, formatNumber, wrapText } from '../text.js';
import { FONT_STACKS } from '../tokens.js';
import type { StatLayer } from '../types.js';
import { readableAccent, resolveColor, type BlockContext } from './context.js';

function groupNumber(value: number | string): string {
  if (typeof value === 'string') return value;
  if (!Number.isInteger(value)) return formatNumber(value);
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function renderStat(layer: StatLayer, context: BlockContext): string {
  const { props } = layer;
  const { theme } = context;
  const eyebrow = props.eyebrow?.trim();
  const caption = props.caption?.trim();
  const italic = props.italic?.trim();
  const color = context.useCurrentColor ? 'currentColor' : resolveColor(theme, props.color, 'text');
  const size = props.size ?? 56;
  const top = eyebrow ? 26 : 4;
  const baseline = top + size * 0.84;
  const parts: string[] = [];

  if (eyebrow) {
    parts.push(
      `<text x="0" y="12" font-family="${escapeXml(FONT_STACKS.mono)}" font-size="10.5" font-weight="500" letter-spacing="1.5" fill="${escapeXml(theme.color('accent'))}">${escapeXml(eyebrow.toUpperCase())}</text>`,
    );
  }

  const finalValue = typeof props.value === 'number' ? props.value : props.value ?? 0;
  const prefix = props.prefix ?? '';
  const suffix = props.suffix ?? '';
  const label = `${prefix}${groupNumber(finalValue)}${suffix}`;
  const suffixSize = Math.max(14, size * 0.42);
  const numberWidth = estimateTextWidth(`${prefix}${groupNumber(finalValue)}`, size, 'display');
  const suffixWidth = suffix ? estimateTextWidth(suffix, suffixSize, 'display') : 0;

  if (!context.static && context.countUp && context.countUp.frames.length > 0) {
    const frames = context.countUp.frames;
    const frameMarkup = frames
      .map((frame, index) => {
        const begin = formatNumber(frame.t);
        const next = frames[index + 1];
        const off = next ? `<set attributeName="opacity" to="0" begin="${formatNumber(next.t)}s"/>` : '';
        const valueLabel = `${prefix}${groupNumber(frame.v)}${suffix}`;
        return `<text x="0" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(size)}" font-weight="500" fill="${escapeXml(color)}" opacity="0">${escapeXml(valueLabel)}<set attributeName="opacity" to="1" begin="${begin}s"/>${off}</text>`;
      })
      .join('');
    parts.push(`<g>${frameMarkup}</g>`);
  } else {
    const valueText = context.static && context.countUp ? context.countUp.finalValue : finalValue;
    parts.push(
      `<text x="0" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(size)}" font-weight="500" fill="${escapeXml(color)}">${escapeXml(`${prefix}${groupNumber(valueText)}`)}</text>`,
    );
    if (suffix) {
      parts.push(
        `<text x="${formatNumber(numberWidth + 4)}" y="${formatNumber(baseline)}" font-family="${escapeXml(FONT_STACKS.display)}" font-size="${formatNumber(suffixSize)}" font-style="italic" fill="${escapeXml(readableAccent(theme))}">${escapeXml(suffix)}</text>`,
      );
    }
  }
  if (italic) {
    const italicX = suffix ? numberWidth + suffixWidth + 18 : numberWidth + 14;
    parts.push(
      `<text x="${formatNumber(italicX)}" y="${formatNumber(baseline - size * 0.08)}" font-family="${escapeXml(FONT_STACKS.display)}" font-style="italic" font-size="${formatNumber(Math.max(14, size * 0.36))}" fill="${escapeXml(readableAccent(theme))}">${escapeXml(italic)}</text>`,
    );
  }
  if (caption) {
    const sizeCaption = 12.5;
    const lines = wrapText(caption, { maxWidth: layer.w, fontSize: sizeCaption, font: 'sans', maxLines: 2 });
    for (let index = 0; index < lines.length; index += 1) {
      parts.push(
        `<text x="0" y="${formatNumber(baseline + 22 + index * 18)}" font-family="${escapeXml(FONT_STACKS.sans)}" font-size="${sizeCaption}" fill="${escapeXml(theme.color('muted'))}">${escapeXml(lines[index]!)}</text>`,
      );
    }
  }
  return parts.join('');
}
