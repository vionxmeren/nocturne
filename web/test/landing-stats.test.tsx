import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LandingStatValue, parseStatCount } from '../src/components/landing/LandingStatValue';

describe('landing stats', () => {
  it('parses integer counts and keeps suffixes', () => {
    expect(parseStatCount('19')).toMatchObject({ target: 19, digits: 2 });
    expect(parseStatCount('19')?.format(9.6)).toBe('10');
    expect(parseStatCount('7+')?.format(4.2)).toBe('4+');
    expect(parseStatCount('many')).toBeNull();
  });

  it('renders the final value for assistive tech and no-JS output', () => {
    const html = renderToString(<LandingStatValue value="19" />);
    expect(html).toContain('data-stat-state="idle"');
    expect(html).toContain('class="sr-only"');
    expect(html).toMatch(/data-testid="landing-stat-final"[^>]*>19</);
    expect(html).toMatch(/data-testid="landing-stat-number"[^>]*>19</);
    expect(html.match(/aria-hidden="true"/g)?.length).toBeGreaterThanOrEqual(1);
  });
});
