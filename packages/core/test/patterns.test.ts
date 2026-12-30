import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
import { renderCard } from '../src/renderCard.js';
import { parseCardDoc, validateCardDoc } from '../src/schema.js';
import { CANVAS_PATTERNS, CANVAS_PATTERN_DEFAULT_OPACITY } from '../src/blocks/lines.js';
import { resolveTheme } from '../src/tokens.js';
import type { CanvasPattern, CardDoc } from '../src/types.js';

function parseSvg(svg: string) {
  const errors: string[] = [];
  const parser = new DOMParser({
    errorHandler: {
      warning: (message: string) => errors.push(message),
      error: (message: string) => errors.push(message),
      fatalError: (message: string) => errors.push(message),
    },
  });
  const document = parser.parseFromString(svg, 'image/svg+xml');
  return { document, errors };
}

function assertInvariants(svg: string) {
  const { document, errors } = parseSvg(svg);
  expect(errors).toEqual([]);
  expect(document.documentElement?.nodeName).toBe('svg');
  const ids = new Set<string>();
  for (const element of Array.from(document.getElementsByTagName('*'))) {
    const id = element.getAttribute('id');
    if (id) {
      expect(ids.has(id), `duplicate id ${id}`).toBe(false);
      ids.add(id);
    }
  }
  expect(svg).not.toMatch(/<script\b/i);
  expect(svg).not.toMatch(/javascript:/i);
  expect(svg).not.toMatch(/url\(\s*['"]?(?!#|data:font\/woff2;base64,)/i);
}

function patternDoc(pattern?: CanvasPattern, patternOpacity?: number): CardDoc {
  return {
    version: 1,
    name: 'pattern-card',
    canvas: {
      width: 440,
      height: 220,
      ...(pattern ? { pattern } : {}),
      ...(patternOpacity !== undefined ? { patternOpacity } : {}),
    },
    timeline: { duration: 2, loop: false },
    layers: [
      { id: 'headline', type: 'text', x: 24, y: 24, w: 392, h: 48, props: { text: 'Pattern', variant: 'heading', size: 32 } },
    ],
  };
}

function linesDoc(variant: CanvasPattern, seed?: number | string): CardDoc {
  return {
    version: 1,
    name: 'lines-variant',
    canvas: { width: 440, height: 220 },
    layers: [
      {
        id: 'texture',
        type: 'lines',
        x: 20,
        y: 20,
        w: 400,
        h: 180,
        props: { variant, ...(seed !== undefined ? { seed } : {}) },
      },
    ],
  };
}

describe('canvas pattern schema', () => {
  it('keeps old documents without patterns valid', () => {
    const legacy = patternDoc();
    const parsed = parseCardDoc(legacy);
    expect(parsed.canvas.pattern).toBeUndefined();
    expect(parsed.canvas.patternOpacity).toBeUndefined();
    expect(validateCardDoc(legacy).success).toBe(true);
  });

  it('accepts every canvas pattern and validates opacity bounds', () => {
    for (const pattern of CANVAS_PATTERNS) {
      expect(CANVAS_PATTERNS).toHaveLength(7);
      const parsed = parseCardDoc(patternDoc(pattern, 0.05));
      expect(parsed.canvas.pattern).toBe(pattern);
      expect(parsed.canvas.patternOpacity).toBe(0.05);
      expect(validateCardDoc(patternDoc(pattern, 1)).success).toBe(true);
    }
  });

  it('rejects unknown patterns and out-of-range opacity', () => {
    expect(validateCardDoc(patternDoc('unknown' as CanvasPattern)).success).toBe(false);
    expect(validateCardDoc(patternDoc('grid', 0.04)).success).toBe(false);
    expect(validateCardDoc(patternDoc('grid', 1.01)).success).toBe(false);
    expect(validateCardDoc(patternDoc('grid', Number.NaN)).success).toBe(false);
    const extra = { ...patternDoc('grid'), canvas: { ...patternDoc('grid').canvas, texture: 'grid' } };
    expect(validateCardDoc(extra).issues.join(' ')).toMatch(/Unrecognized key/);
  });

  it('accepts the new lines variants and rejects unknown ones', () => {
    for (const variant of ['grid', 'diagonal', 'crosshatch', 'waves'] as const) {
      expect(validateCardDoc(linesDoc(variant)).success).toBe(true);
    }
    const bad = linesDoc('grid');
    const layer = bad.layers[0]!;
    const invalid = { ...bad, layers: [{ ...layer, props: { variant: 'sparkles' } }] };
    expect(validateCardDoc(invalid).success).toBe(false);
  });
});

describe('lines block new variants', () => {
  it('renders every variant deterministically into valid SVG', () => {
    for (const variant of CANVAS_PATTERNS) {
      const doc = linesDoc(variant, 3);
      const first = renderCard(doc, { themeOverride: 'dusk' });
      const second = renderCard(doc, { themeOverride: 'dusk' });
      assertInvariants(first);
      expect(second, variant).toBe(first);
      expect(first, variant).toContain(`data-layer="texture"`);
    }
  });

  it('produces visually distinct markup for grid, diagonal, crosshatch and waves', () => {
    const grids = ['grid', 'diagonal', 'crosshatch', 'waves'] as const;
    const rendered = grids.map((variant) => renderCard(linesDoc(variant, 5), { themeOverride: 'dusk', static: true }));
    for (const svg of rendered) assertInvariants(svg);
    expect(new Set(rendered).size).toBe(grids.length);
    expect(rendered[0]).toMatch(/<line x1="[\d.]+" y1="0" x2="[\d.]+" y2="180"/);
    expect(rendered[0]).toMatch(/<line x1="0" y1="[\d.]+" x2="400" y2="[\d.]+"/);
    expect(rendered[1]).not.toContain('<path');
    expect(rendered[2]!.split('<line').length).toBeGreaterThan(rendered[1]!.split('<line').length * 1.5);
    expect(rendered[3]).toContain('<path d="M');
    for (const svg of rendered.slice(0, 3)) expect(svg).not.toContain('drift');
  });

  it('seeds the new variants deterministically', () => {
    for (const variant of ['grid', 'diagonal', 'crosshatch', 'waves'] as const) {
      const a = renderCard(linesDoc(variant, 'seed-a'), { themeOverride: 'dusk', static: true });
      const aAgain = renderCard(linesDoc(variant, 'seed-a'), { themeOverride: 'dusk', static: true });
      const b = renderCard(linesDoc(variant, 'seed-b'), { themeOverride: 'dusk', static: true });
      expect(aAgain, variant).toBe(a);
      expect(b, variant).not.toBe(a);
    }
  });
});

describe('renderCard canvas patterns', () => {
  it('draws no pattern markup when canvas.pattern is unset', () => {
    const svg = renderCard(patternDoc(), { themeOverride: 'dusk' });
    expect(svg).not.toContain('__canvas-pattern');
  });

  it('draws every pattern behind layers inside the frame clip with default opacity and theme colors', () => {
    for (const theme of ['dusk', 'paper'] as const) {
      const resolved = resolveTheme(theme);
      for (const pattern of CANVAS_PATTERNS) {
        const svg = renderCard(patternDoc(pattern), { themeOverride: theme });
        assertInvariants(svg);
        const patternId = /<pattern id="(n-[a-f0-9]{8}-__canvas-pattern)"/.exec(svg)?.[1];
        expect(patternId, `${theme}/${pattern}`).toBeTruthy();
        const expectedColor = resolved.color(pattern === 'staff' ? 'rule' : 'dot');
        if (pattern === 'dot-grid' || pattern === 'grain') {
          expect(svg, `${theme}/${pattern}`).toContain(`fill="${expectedColor}"`);
        } else {
          expect(svg, `${theme}/${pattern}`).toContain(`stroke="${expectedColor}"`);
        }
        const patternRect = new RegExp(
          `<rect x="0" y="0" width="440" height="220" fill="url\\(#${patternId}\\)" opacity="${CANVAS_PATTERN_DEFAULT_OPACITY[pattern]}"`,
        );
        expect(svg, `${theme}/${pattern}`).toMatch(patternRect);
        const frameClipIndex = svg.indexOf('<g clip-path="url(#' + patternId.replace('-__canvas-pattern', '-frame-clip') + ')">');
        const patternIndex = svg.indexOf('fill="url(#' + patternId + ')');
        const firstLayerIndex = svg.indexOf('<g data-layer=');
        expect(frameClipIndex, `${theme}/${pattern}`).toBeGreaterThanOrEqual(0);
        expect(patternIndex, `${theme}/${pattern}`).toBeGreaterThan(frameClipIndex);
        expect(firstLayerIndex, `${theme}/${pattern}`).toBeGreaterThan(patternIndex);
      }
    }
  });

  it('honors patternOpacity and stays deterministic in animated and static renders', () => {
    const doc = patternDoc('waves', 0.42);
    const animated = renderCard(doc, { themeOverride: 'paper' });
    const staticSvg = renderCard(doc, { themeOverride: 'paper', static: true });
    assertInvariants(animated);
    assertInvariants(staticSvg);
    expect(animated).toBe(renderCard(doc, { themeOverride: 'paper' }));
    expect(animated).toContain('opacity="0.42"');
    expect(staticSvg).toContain('opacity="0.42"');
    expect(staticSvg).not.toContain('@keyframes');
  });

  it('seeds the pattern from the document identity and keeps theme pairs structural', () => {
    const a = renderCard(patternDoc('grain'), { themeOverride: 'dusk' });
    const b = renderCard({ ...patternDoc('grain'), name: 'other-card' }, { themeOverride: 'dusk' });
    const ink = /<pattern id="[^"]+" width="64" height="64"[^>]*>(.*?)<\/pattern>/.exec(a)?.[1];
    const otherInk = /<pattern id="[^"]+" width="64" height="64"[^>]*>(.*?)<\/pattern>/.exec(b)?.[1];
    expect(ink).toBeTruthy();
    expect(otherInk).toBeTruthy();
    expect(ink).not.toBe(otherInk);

    const dusk = renderCard(patternDoc('grid'), { themeOverride: 'dusk' });
    const paper = renderCard(patternDoc('grid'), { themeOverride: 'paper' });
    const stripColors = (svg: string) => svg.replace(/#[0-9a-fA-F]{6}/g, '#COLOR');
    expect(stripColors(paper)).toBe(stripColors(dusk));
  });

  it('does not collide with a layer named canvas-pattern', () => {
    const doc = patternDoc('diagonal');
    doc.layers.push({
      id: 'canvas-pattern',
      type: 'lines',
      x: 0,
      y: 0,
      w: 440,
      h: 220,
      props: { variant: 'staff', count: 3 },
    });
    const svg = renderCard(doc, { themeOverride: 'dusk', static: true });
    assertInvariants(svg);
  });
});
