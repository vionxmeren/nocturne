import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));

describe('demo page', () => {
  it('contains animated and static cards in both themes with unique ids', () => {
    const html = readFileSync(join(here, '..', 'demo', 'index.html'), 'utf8');
    expect(html).toContain('Dusk, animated');
    expect(html).toContain('Paper, animated');
    expect(html).toContain('Dusk, static');
    expect(html).toContain('Paper, static');
    expect(html).not.toMatch(/<script\b/i);
    const svgs = html.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
    expect(svgs).toHaveLength(4);
    const ids = new Set<string>();
    for (const svg of svgs) {
      const errors: string[] = [];
      const parser = new DOMParser({
        errorHandler: {
          warning: (message: string) => errors.push(message),
          error: (message: string) => errors.push(message),
          fatalError: (message: string) => errors.push(message),
        },
      });
      const doc = parser.parseFromString(svg, 'image/svg+xml');
      expect(errors).toEqual([]);
      expect(doc.documentElement?.getAttribute('role')).toBe('img');
      for (const match of svg.match(/\sid="([^"]+)"/g) ?? []) {
        const id = match.slice(5, -1);
        expect(ids.has(id), `duplicate demo id ${id}`).toBe(false);
        ids.add(id);
      }
    }
  });
});
