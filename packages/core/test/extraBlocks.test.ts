import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
import { FIXTURE_DATA } from '../src/data/fixtures.js';
import { renderCard, renderCardPair } from '../src/renderCard.js';
import { parseCardDoc } from '../src/schema.js';
import { createActivityDoc } from '../src/templates.js';
import { contrastRatio, resolveTheme } from '../src/tokens.js';
import type { CardDoc } from '../src/types.js';

function parseSvg(svg: string) {
  const errors: string[] = [];
  const parser = new DOMParser({
    errorHandler: {
      warning: (message: string) => errors.push(message),
      error: (message: string) => errors.push(message),
      fatalError: (message: string) => errors.push(message),
    },
  });
  return { document: parser.parseFromString(svg, 'image/svg+xml'), errors };
}

function assertInvariants(svg: string) {
  const { document, errors } = parseSvg(svg);
  expect(errors).toEqual([]);
  const root = document.documentElement;
  expect(root?.getAttribute('role')).toBe('img');
  const rootChildren = Array.from(root?.childNodes ?? [])
    .filter((node) => node.nodeType === 1)
    .map((node) => node.nodeName);
  expect(rootChildren.filter((name) => name === 'title')).toHaveLength(1);
  expect(rootChildren.filter((name) => name === 'desc')).toHaveLength(1);
  expect(document.getElementsByTagName('script')).toHaveLength(0);
  expect(svg).not.toMatch(/javascript:/i);
  expect(svg).not.toMatch(/@import/i);
  expect(svg).not.toMatch(/url\(\s*['"]?(?!#|data:font\/woff2;base64,)/i);
  expect(svg).not.toMatch(/\shref\s*=\s*["'](?!data:image\/)/i);
}

function extraDoc(): CardDoc {
  return {
    version: 1,
    name: 'extra-blocks',
    canvas: { width: 880, height: 720 },
    timeline: { duration: 3, loop: false },
    layers: [
      { id: 'rect', type: 'shape', x: 24, y: 24, w: 120, h: 64, props: { kind: 'rect', fill: 'accent', radius: 12, strokeWidth: 2 } },
      { id: 'ellipse', type: 'shape', x: 168, y: 24, w: 96, h: 64, props: { kind: 'ellipse', stroke: 'accentBright', filled: false, strokeWidth: 3 } },
      { id: 'line', type: 'shape', x: 288, y: 24, w: 160, h: 24, props: { kind: 'line', stroke: 'accent', strokeWidth: 4 } },
      { id: 'arrow', type: 'shape', x: 470, y: 24, w: 140, h: 34, props: { kind: 'arrow', stroke: 'accent' } },
      { id: 'icon', type: 'icon', x: 650, y: 20, w: 48, h: 48, props: { name: 'star', label: 'Featured', color: 'accentBright' } },
      { id: 'quote', type: 'quote', x: 24, y: 120, w: 480, h: 180, props: { text: 'Type, spacing and motion <in> one document.', author: 'Ada Lovelace', source: 'Field notes', size: 24 } },
      { id: 'spark', type: 'sparkline', x: 24, y: 330, w: 480, h: 120, props: { eyebrow: 'Momentum', meta: '12 months', values: [2, 5, 3, 9, 7, 12], stroke: 'accent', fill: 'accentBright', showDot: true } },
      { id: 'progress', type: 'progress', x: 24, y: 480, w: 420, h: 60, props: { label: 'Active days', value: 0, max: 365, showValue: true }, bind: { value: 'github.contributions.activeDays' } },
      { id: 'empty-spark', type: 'sparkline', x: 540, y: 330, w: 260, h: 80, props: { values: [] } },
      { id: 'clamped-progress', type: 'progress', x: 540, y: 480, w: 260, h: 46, props: { label: 'Clamped', value: 250, max: 100, suffix: '%' } },
    ],
  };
}

describe('extra card blocks', () => {
  it('renders shape, icon, quote, sparkline and progress with bound data', () => {
    const svg = renderCard(extraDoc(), { dataOverride: FIXTURE_DATA });
    assertInvariants(svg);
    expect(svg).toContain('<ellipse');
    expect(svg).toContain('fill="none"');
    expect(svg).toContain('<polygon');
    expect(svg).toContain('data-icon="star"');
    expect(svg).toContain('>Featured<');
    expect(svg).toContain('Type, spacing and motion &lt;in&gt; one<');
    expect(svg).toContain('document.');
    expect(svg).toContain('>ADA LOVELACE<');
    expect(svg).toContain('>Field notes<');
    expect(svg).toContain('>MOMENTUM<');
    expect(svg).toContain('<polyline');
    expect(svg).toContain('>Active days<');
    expect(svg).toContain('>Clamped<');
    expect(svg).toContain('>250%<');
    expect(svg).toContain(`${FIXTURE_DATA.github.contributions.activeDays} / 365`);
  });

  it('renders static twins without animation and keeps theme pairs aligned', () => {
    const doc = extraDoc();
    const animated = renderCard(doc, { dataOverride: FIXTURE_DATA });
    expect(animated).toContain('@keyframes');
    expect(animated).toContain('pathLength="1"');
    const still = renderCard(doc, { dataOverride: FIXTURE_DATA, static: true });
    assertInvariants(still);
    expect(still).not.toContain('@keyframes');
    expect(still).not.toContain('animation:');
    expect(still).not.toContain('pathLength="1"');
    expect(still).toContain('>Active days<');

    const pair = renderCardPair(doc, { dataOverride: FIXTURE_DATA });
    assertInvariants(pair.dusk);
    assertInvariants(pair.paper);
    const strip = (svg: string) => svg.replace(/#[0-9a-fA-F]{6}/g, '#COLOR');
    expect(strip(pair.paper)).toBe(strip(pair.dusk));
    expect(pair.dusk).not.toBe(pair.paper);
    expect(renderCard(doc, { dataOverride: FIXTURE_DATA })).toBe(animated);
  });

  it('draws bound object series and literal number series from the same input', () => {
    const make = (values: number[], bind: boolean): CardDoc => ({
      version: 1,
      name: 'spark-bound',
      canvas: { width: 480, height: 120 },
      layers: [
        {
          id: 'spark',
          type: 'sparkline',
          x: 20,
          y: 20,
          w: 440,
          h: 80,
          props: { eyebrow: 'Momentum', meta: '12 months', values, showDot: true },
          ...(bind ? { bind: { values: 'github.contributions.monthly' } } : {}),
        },
      ],
    });
    const points = (svg: string) => /<polyline[^>]*points="([^"]+)"/.exec(svg)?.[1] ?? '';
    const totals = FIXTURE_DATA.github.contributions.monthly.map((item) => item.total);
    const bound = renderCard(make([1, 2, 3], true), { dataOverride: FIXTURE_DATA });
    const literal = renderCard(make(totals, false), { dataOverride: FIXTURE_DATA });
    const fallback = renderCard(make([1, 2, 3], false), { dataOverride: FIXTURE_DATA });
    assertInvariants(bound);
    expect(points(bound)).toContain(',');
    expect(points(bound)).toBe(points(literal));
    expect(points(bound)).not.toBe(points(fallback));
    expect(bound).not.toContain('NaN');
  });

  it('clamps progress values and handles empty sparklines safely', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'edge-cases',
      canvas: { width: 420, height: 180 },
      layers: [
        { id: 'full', type: 'progress', x: 20, y: 20, w: 300, h: 40, props: { label: 'Full', value: 200, max: 100 } },
        { id: 'low', type: 'progress', x: 20, y: 70, w: 300, h: 40, props: { label: 'Low', value: -5, max: 100, showValue: false } },
        { id: 'flat', type: 'sparkline', x: 20, y: 120, w: 300, h: 40, props: { values: [4, 4, 4] } },
        { id: 'empty', type: 'sparkline', x: 340, y: 120, w: 60, h: 40, props: { values: [] } },
      ],
    };
    const svg = renderCard(doc);
    assertInvariants(svg);
    expect(svg).toContain('width="300"');
    expect(svg).toContain('Low');
    expect(svg).not.toContain('NaN');
  });

  it('keeps small stat suffixes and bar-chart labels AA-readable in both themes', () => {
    for (const theme of ['dusk', 'paper'] as const) {
      const card = resolveTheme(theme).color('card');
      const svg = renderCard(createActivityDoc(), { themeOverride: theme, dataOverride: FIXTURE_DATA });
      assertInvariants(svg);
      const suffix = /<text[^>]*fill="(#[0-9A-F]{6})"[^>]*>d<\/text>/.exec(svg);
      expect(suffix, theme).not.toBeNull();
      expect(contrastRatio(suffix![1]!, card), `${theme} stat suffix`).toBeGreaterThanOrEqual(4.5);
      const peak = /<text[^>]*fill="(#[0-9A-F]{6})"[^>]*>91<\/text>/.exec(svg);
      expect(peak, theme).not.toBeNull();
      expect(contrastRatio(peak![1]!, card), `${theme} peak label`).toBeGreaterThanOrEqual(4.5);
      // Quiet gridlines and a hairline baseline replace the old background tracks.
      expect(svg).toContain('opacity="0.55"');
      expect(svg).toContain(`stroke="${resolveTheme(theme).color('rule')}" stroke-width="1"/>`);
      expect(svg).toContain('>MONTHLY TOTAL<');
      expect(svg).toContain('>CONTRIBUTION ACTIVITY<');
    }
  });

  it('validates strict props for the new blocks', () => {
    const doc = extraDoc();
    expect(parseCardDoc(doc).layers).toHaveLength(doc.layers.length);
    expect(() =>
      parseCardDoc({
        ...doc,
        layers: [{ id: 'bad-icon', type: 'icon', x: 0, y: 0, w: 24, h: 24, props: { name: '<script>' } }],
      }),
    ).toThrow(/icon|invalid/i);
    expect(() =>
      parseCardDoc({
        ...doc,
        layers: [{ id: 'bad-progress', type: 'progress', x: 0, y: 0, w: 200, h: 40, props: { max: 0 } }],
      }),
    ).toThrow(/max/i);
    expect(() =>
      parseCardDoc({
        ...doc,
        layers: [{ id: 'bad-quote', type: 'quote', x: 0, y: 0, w: 200, h: 100, props: { text: '' } }],
      }),
    ).toThrow(/text/i);
    expect(() =>
      parseCardDoc({
        ...doc,
        layers: [{ id: 'bad-extra', type: 'shape', x: 0, y: 0, w: 40, h: 40, props: { kind: 'rect', bogus: true } }],
      }),
    ).toThrow();
  });
});
