export interface WrapOptions {
  maxWidth: number;
  fontSize: number;
  font?: 'display' | 'sans' | 'mono';
  maxLines?: number;
}

const WIDTH_FACTORS = {
  display: 0.5,
  sans: 0.54,
  mono: 0.61,
} as const;

export function isWideChar(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe10 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x1f300 && code <= 0x1faff)
  );
}

export function estimateTextWidth(text: string, fontSize: number, font: 'display' | 'sans' | 'mono' = 'sans'): number {
  const factor = WIDTH_FACTORS[font];
  let width = 0;
  for (const char of text) {
    if (isWideChar(char)) width += fontSize;
    else if (char === ' ') width += fontSize * factor * 0.7;
    else if (/[ilI1.,:;'|!]/.test(char)) width += fontSize * factor * 0.45;
    else if (/[MW@#%]/.test(char)) width += fontSize * factor * 1.35;
    else width += fontSize * factor;
  }
  return width;
}

export function wrapText(text: string, options: WrapOptions): string[] {
  const { maxWidth, fontSize, font = 'sans', maxLines } = options;
  const lines: string[] = [];
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');

  for (const paragraph of paragraphs) {
    if (paragraph.trim() === '') {
      lines.push('');
      continue;
    }
    const tokens: string[] = [];
    let current = '';
    for (const char of paragraph) {
      if (isWideChar(char)) {
        if (current) {
          tokens.push(current);
          current = '';
        }
        tokens.push(char);
      } else if (/\s/.test(char)) {
        if (current) {
          tokens.push(current);
          current = '';
        }
        tokens.push(' ');
      } else {
        current += char;
      }
    }
    if (current) tokens.push(current);

    let line = '';
    for (const token of tokens) {
      if (token === ' ' && line === '') continue;
      const candidate = line + token;
      if (line !== '' && estimateTextWidth(candidate.trimEnd(), fontSize, font) > maxWidth) {
        if (token === ' ') {
          lines.push(line.trimEnd());
          line = '';
          continue;
        }
        lines.push(line.trimEnd());
        line = '';
      }
      if (line === '' && token !== ' ' && estimateTextWidth(token, fontSize, font) > maxWidth) {
        let chunk = '';
        for (const char of token) {
          if (chunk !== '' && estimateTextWidth(chunk + char, fontSize, font) > maxWidth) {
            lines.push(chunk);
            chunk = char;
          } else {
            chunk += char;
          }
        }
        line = chunk;
        continue;
      }
      line += token;
    }
    if (line !== '' || tokens.length === 0) lines.push(line.trimEnd());
  }

  if (maxLines && lines.length > maxLines) {
    const truncated = lines.slice(0, maxLines);
    const last = truncated[maxLines - 1] ?? '';
    truncated[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1)}…` : '…';
    return truncated;
  }
  return lines;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}
