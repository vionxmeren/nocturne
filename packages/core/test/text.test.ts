import { describe, expect, it } from 'vitest';
import { escapeXml, estimateTextWidth, formatNumber, isWideChar, wrapText } from '../src/text.js';

describe('text layout', () => {
  it('wraps Latin text on words', () => {
    const lines = wrapText('Cards that compose themselves from one quiet document.', { maxWidth: 200, fontSize: 18, font: 'sans' });
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe('Cards that compose themselves from one quiet document.');
    for (const line of lines) expect(estimateTextWidth(line, 18, 'sans')).toBeLessThanOrEqual(210);
  });

  it('breaks long words and wraps CJK per character', () => {
    const longWord = wrapText('supercalifragilisticexpialidocious', { maxWidth: 80, fontSize: 16, font: 'mono' });
    expect(longWord.length).toBeGreaterThan(1);
    expect(longWord.join('')).toBe('supercalifragilisticexpialidocious');
    const cjk = wrapText('夜想曲は静かにカードを組み立てる', { maxWidth: 64, fontSize: 16, font: 'sans' });
    expect(cjk.length).toBeGreaterThan(1);
    expect(cjk.join('')).toBe('夜想曲は静かにカードを組み立てる');
    expect(isWideChar('夜')).toBe(true);
    expect(isWideChar('a')).toBe(false);
  });

  it('truncates with an ellipsis when maxLines is set', () => {
    const lines = wrapText('one two three four five six seven eight nine ten', { maxWidth: 60, fontSize: 16, maxLines: 2 });
    expect(lines).toHaveLength(2);
    expect(lines[1]!.endsWith('…')).toBe(true);
  });

  it('preserves explicit newlines', () => {
    expect(wrapText('first line\n\nthird line', { maxWidth: 400, fontSize: 16 })).toEqual(['first line', '', 'third line']);
  });

  it('escapes XML and formats numbers', () => {
    expect(escapeXml(`<a href="x">&'`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&apos;');
    expect(formatNumber(1.5)).toBe('1.5');
    expect(formatNumber(2)).toBe('2');
  });
});
