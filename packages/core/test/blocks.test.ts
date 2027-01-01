import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
import { renderCard, renderCardPair } from '../src/renderCard.js';
import { FIXTURE_DATA, FIXTURE_DAYS } from '../src/data/fixtures.js';
import { createTileDocs } from '../src/templates.js';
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
}

const PNG_1X1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('v1 blocks', () => {
  it('renders all ten new block types with fixtures', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'all-blocks',
      canvas: { width: 880, height: 1200 },
      timeline: { duration: 3, loop: false },
      assets: { avatar: PNG_1X1 },
      layers: [
        { id: 'avatar-image', type: 'avatar', x: 20, y: 20, w: 120, h: 120, props: { asset: 'avatar', shape: 'circle', ring: true, statusDot: true, duotone: true } },
        { id: 'avatar-ascii', type: 'avatar', x: 160, y: 20, w: 160, h: 120, props: { mode: 'ascii', ascii: ' .#@\n#@ .', color: 'accent' } },
        { id: 'stat-count', type: 'stat', x: 360, y: 20, w: 240, h: 120, props: { eyebrow: 'Streak', value: 0, suffix: 'd', italic: 'steady', caption: 'Days in a row', size: 48 }, bind: { value: 'github.contributions.currentStreak' }, motion: { tracks: [{ property: 'countUp', keys: [{ t: 0, v: 0, ease: 'ease-out' }, { t: 1, v: 12 }] }] } },
        { id: 'tile-solid', type: 'tile', x: 20, y: 170, w: 280, h: 200, props: { variant: 'solid', label: 'Stars', value: 0, suffix: '+', blurb: 'Across public repos.', arrow: true }, bind: { value: 'github.totals.stars' } },
        { id: 'tile-outline', type: 'tile', x: 320, y: 170, w: 260, h: 200, props: { variant: 'outline', label: 'Outline', value: 7, blurb: 'Outlined tile.' } },
        { id: 'tile-soft', type: 'tile', x: 600, y: 170, w: 260, h: 200, props: { variant: 'soft', label: 'Soft', value: 'ok', blurb: 'Soft tile.' } },
        { id: 'activity', type: 'bar-chart', x: 20, y: 400, w: 840, h: 220, props: { eyebrow: 'Activity', meta: '12 months', showValues: true }, bind: { data: 'github.contributions.monthly' } },
        { id: 'heat', type: 'heatmap', x: 0, y: 640, w: 880, h: 250, props: { weeks: 52, eyebrow: 'Contributions', meta: 'Daily', showLegend: true, showMonths: true }, bind: { days: 'github.contributions.days' } },
        { id: 'repo', type: 'repo-card', x: 20, y: 910, w: 300, h: 180, props: { name: 'x', language: 'TypeScript', stars: 0, forks: 0 }, bind: { name: 'github.repos.0.name', description: 'github.repos.0.description', language: 'github.repos.0.language', stars: 'github.repos.0.stars', forks: 'github.repos.0.forks' } },
        { id: 'languages', type: 'language-bar', x: 340, y: 910, w: 520, h: 120, props: { showLegend: true, eyebrow: 'Languages' }, bind: { languages: 'github.languages' } },
        { id: 'stats', type: 'stats-panel', x: 20, y: 1060, w: 600, h: 120, props: { eyebrow: 'Summary', title: 'Contributions' }, bind: { streak: 'github.contributions.currentStreak', total: 'github.contributions.total', activeDays: 'github.contributions.activeDays', bestDay: 'github.contributions.bestDay.count', monthly: 'github.contributions.monthly' } },
        { id: 'title', type: 'section-title', x: 640, y: 920, w: 240, h: 60, props: { title: 'Selected', accent: 'work', index: '01' } },
        { id: 'badge', type: 'badge', x: 640, y: 1000, w: 160, h: 30, props: { label: 'Field notes', dot: true } },
      ],
    };
    const svg = renderCard(doc, { dataOverride: FIXTURE_DATA });
    assertInvariants(svg);
    expect(svg).toContain('data:image/png;base64,');
    expect(svg).toContain('clip-path="url(#');
    expect(svg).toContain('<filter');
    expect(svg).toContain('>STREAK<');
    expect(svg.match(/<set attributeName="opacity"/g)?.length ?? 0).toBeGreaterThan(10);
    expect(svg).toContain('>data-analytics-core<');
    expect(svg).toContain('TypeScript');
    expect(svg).toContain('>CONTRIBUTIONS<');
    expect(svg).not.toContain('>LESS<');
    expect(svg).toContain('>Less<');
    expect(svg).toContain('Contributions');
    expect(svg).toContain('FIELD NOTES');
    expect(svg).toContain('Selected');
    expect(svg).toContain('work');
  });

  it('renders a static twin for the new blocks', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'static-blocks',
      canvas: { width: 640, height: 360 },
      timeline: { duration: 2, loop: false },
      layers: [
        { id: 'tile', type: 'tile', x: 20, y: 20, w: 280, h: 200, props: { variant: 'solid', label: 'Stars', value: 42, suffix: '+' } },
        { id: 'chart', type: 'bar-chart', x: 320, y: 20, w: 300, h: 180, props: { data: [{ label: 'Jan', value: 4 }, { label: 'Feb', value: 9 }] } },
        { id: 'stat', type: 'stat', x: 20, y: 250, w: 280, h: 90, props: { eyebrow: 'Total', value: 0, suffix: '' }, motion: { tracks: [{ property: 'countUp', keys: [{ t: 0, v: 0, ease: 'linear' }, { t: 1, v: 77 }] }] } },
      ],
    };
    const svg = renderCard(doc, { static: true });
    assertInvariants(svg);
    expect(svg).not.toContain('animation:');
    expect(svg).not.toContain('<set');
    expect(svg).toContain('>77<');
    expect(svg).toContain('>42<');
  });

  it('keeps the solid tile sheen inside the layer bounds for narrow tiles', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'narrow-tile',
      canvas: { width: 80, height: 120 },
      timeline: { duration: 3, loop: false },
      layers: [{ id: 'tile', type: 'tile', x: 0, y: 0, w: 80, h: 120, props: { variant: 'solid', label: 'Tiny', value: 1 } }],
    };
    const svg = renderCard(doc);
    assertInvariants(svg);
    const sheen = /<rect class="[^"]+-sheen" x="([^"]+)" y="0" width="([^"]+)"/.exec(svg);
    expect(sheen).not.toBeNull();
    const left = Number(sheen![1]);
    const width = Number(sheen![2]);
    expect(left).toBeGreaterThanOrEqual(0);
    expect(width).toBeGreaterThan(0);
    expect(left + width).toBeLessThanOrEqual(80);
    const keyframes = /@keyframes [^ ]+-tile-sheen-kf \{ 0% \{ transform: translateX\((-?[\d.]+)px\) skewX\(-18deg\); \} 100% \{ transform: translateX\((-?[\d.]+)px\) skewX\(-18deg\); \} \}/.exec(svg);
    expect(keyframes).not.toBeNull();
    const overhang = 120 * Math.tan((18 * Math.PI) / 180);
    expect(left + width + overhang + Number(keyframes![1])).toBeLessThanOrEqual(0);
    expect(left - overhang + Number(keyframes![2])).toBeGreaterThanOrEqual(80);
    expect(svg).not.toContain('5.4s');
  });

  it('falls back to a placeholder avatar when the asset is not a safe data image', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'bad-avatar',
      canvas: { width: 320, height: 200 },
      layers: [
        { id: 'avatar', type: 'avatar', x: 60, y: 40, w: 120, h: 120, props: { asset: 'https://example.com/a.png', ring: true } },
      ],
    };
    const svg = renderCard(doc);
    assertInvariants(svg);
    expect(svg).toContain('PORTRAIT');
    expect(svg).not.toContain('https://example.com');
  });

  it('keeps theme pairs structurally identical for new blocks', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'pair',
      canvas: { width: 640, height: 320 },
      layers: [
        { id: 'heat', type: 'heatmap', x: 0, y: 0, w: 640, h: 200, props: { weeks: 26 }, bind: { days: 'github.contributions.days' } },
      ],
    };
    const dusk = renderCard(doc, { themeOverride: 'dusk', dataOverride: FIXTURE_DATA });
    const paper = renderCard(doc, { themeOverride: 'paper', dataOverride: FIXTURE_DATA });
    const strip = (svg: string) => svg.replace(/#[0-9a-fA-F]{6}/g, '#COLOR');
    expect(strip(paper)).toBe(strip(dusk));
    expect(dusk).not.toContain('data:image');
  });

  it('sweeps the tile sheen fully outside the tile and loops it on non-looping cards', () => {
    const doc = createTileDocs()[0]!;
    const svg = renderCard(doc, { themeOverride: 'dusk' });
    const tile = doc.layers[0]!;
    const sheenRect = /<rect class="([^"]+-tile-sheen)" x="(-?[\d.]+)" y="0" width="([\d.]+)" height="([\d.]+)"/.exec(svg);
    expect(sheenRect).not.toBeNull();
    const [, sheenClass, xRaw, widthRaw, heightRaw] = sheenRect!;
    const keyframes = new RegExp(`@keyframes ${sheenClass}-kf \\{ 0% \\{ transform: translateX\\((-?[\\d.]+)px\\) skewX\\(-18deg\\); \\} 100% \\{ transform: translateX\\((-?[\\d.]+)px\\) skewX\\(-18deg\\); \\} \\}`).exec(svg);
    expect(keyframes).not.toBeNull();
    const x = Number(xRaw);
    const width = Number(widthRaw);
    const height = Number(heightRaw);
    const overhang = height * Math.tan((18 * Math.PI) / 180);
    const startX = Number(keyframes![1]);
    const endX = Number(keyframes![2]);
    expect(x + width + overhang + startX).toBeLessThanOrEqual(0);
    expect(x - overhang + endX).toBeGreaterThanOrEqual(tile.w);
    const animation = new RegExp(`\\.${sheenClass} \\{ animation: ${sheenClass}-kf ([\\d.]+)s linear 0s (\\d|infinite) both; \\}`).exec(svg);
    expect(animation).not.toBeNull();
    expect(Number(animation![1])).toBe(doc.timeline!.duration);
    expect(animation![2]).toBe('infinite');
    expect(svg).not.toMatch(/45%, 100%/);
    expect(svg).toContain('@media (prefers-reduced-motion: reduce) { .' + sheenClass + ' { display: none; } }');
  });

  it('keeps every solid tile sheen inside its timeline and outside the tile edges in both themes', () => {
    for (const doc of createTileDocs()) {
      const pair = renderCardPair(doc, { dataOverride: FIXTURE_DATA });
      for (const svg of [pair.dusk, pair.paper]) {
        const tile = doc.layers[0]!;
        if (tile.type !== 'tile') throw new Error('expected tile layer');
        const keyframes = /@keyframes [^ ]+-tile-sheen-kf \{ 0% \{ transform: translateX\((-?[\d.]+)px\) skewX\(-18deg\); \} 100% \{ transform: translateX\((-?[\d.]+)px\) skewX\(-18deg\); \} \}/.exec(svg);
        expect(keyframes).not.toBeNull();
        const sheen = /<rect class="[^"]+-tile-sheen" x="(-?[\d.]+)" y="0" width="([\d.]+)"/.exec(svg);
        expect(sheen).not.toBeNull();
        const sheenX = Number(sheen![1]);
        const sheenWidth = Number(sheen![2]);
        const overhang = tile.h * Math.tan((18 * Math.PI) / 180);
        expect(sheenX + sheenWidth + overhang + Number(keyframes![1])).toBeLessThanOrEqual(0);
        expect(sheenX - overhang + Number(keyframes![2])).toBeGreaterThanOrEqual(tile.w);
        expect(svg).toContain(`-tile-sheen-kf ${doc.timeline!.duration}s linear 0s infinite both;`);
        expect(svg).not.toContain('5.4s');
        expect(svg).not.toContain('45%, 100%');
      }
    }
  });

  it('loops the tile sheen at the timeline duration when the card loops', () => {
    const doc = createTileDocs()[0]!;
    const looping: CardDoc = { ...doc, timeline: { duration: 2.6, loop: true } };
    const svg = renderCard(looping, { themeOverride: 'paper' });
    expect(svg).toContain('-tile-sheen-kf 2.6s linear 0s infinite both;');
    expect(svg).not.toContain('45%, 100%');
  });

  it('loops ambient block effects when the timeline loop is off', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'ambient-blocks',
      canvas: { width: 880, height: 360 },
      timeline: { duration: 3, loop: false },
      layers: [
        { id: 'staff', type: 'lines', x: 20, y: 20, w: 400, h: 120, props: { variant: 'staff', count: 4 } },
        { id: 'tile', type: 'tile', x: 460, y: 20, w: 280, h: 160, props: { variant: 'solid', label: 'Stars', value: 42 } },
        {
          id: 'identity',
          type: 'identity',
          x: 20,
          y: 180,
          w: 520,
          h: 140,
          props: { first: 'Ada', last: 'Lovelace', eyebrow: 'Engineer', handle: 'ada' },
        },
      ],
    };
    const svg = renderCard(doc, { themeOverride: 'dusk' });
    assertInvariants(svg);
    expect(svg).toMatch(/\.n-[a-f0-9]+-staff-drift \{ animation: n-[a-f0-9]+-staff-drift-kf 14s ease-in-out 0s infinite both; \}/);
    expect(svg).toMatch(/\.n-[a-f0-9]+-tile-tile-sheen \{ animation: n-[a-f0-9]+-tile-tile-sheen-kf 3s linear 0s infinite both; \}/);
    expect(svg).toMatch(/\.n-[a-f0-9]+-identity-live \{ animation: n-[a-f0-9]+-identity-live-kf 2\.8s ease-in-out 0s infinite both; \}/);
    expect(svg).toMatch(/\.n-[a-f0-9]+-identity-sheen \{ animation: n-[a-f0-9]+-identity-sheen-kf 4\.2s ease-in-out 0\.9s infinite both; \}/);
    expect(svg).not.toMatch(/animation:[^;}]+ 0s 1 both/);
    for (const className of ['staff-drift', 'tile-tile-sheen', 'identity-live', 'identity-sheen']) {
      expect(svg).toMatch(new RegExp(`@media \\(prefers-reduced-motion: reduce\\) \\{ \\.n-[a-f0-9]+-${className} \\{`));
    }
    const staticSvg = renderCard(doc, { static: true });
    assertInvariants(staticSvg);
    expect(staticSvg).not.toContain('@keyframes');
    expect(staticSvg).not.toContain('animation:');
    expect(staticSvg).not.toContain('tile-sheen');
  });

  it('omits the tile sheen from static twins', () => {
    const doc = createTileDocs()[0]!;
    const svg = renderCard(doc, { static: true });
    expect(svg).not.toContain('tile-sheen');
    expect(svg).not.toContain('@keyframes');
  });

  it('fits long badge labels inside the layer width', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'badge-overflow',
      canvas: { width: 320, height: 120 },
      layers: [
        {
          id: 'badge',
          type: 'badge',
          x: 20,
          y: 20,
          w: 112,
          h: 28,
          props: { label: 'Open source', dot: true },
          bind: { label: 'github.user.company' },
        },
      ],
    };
    const svg = renderCard(doc, { dataOverride: FIXTURE_DATA });
    assertInvariants(svg);
    expect(svg).toContain('width="111"');
    expect(svg).toMatch(/>ANALYTIC[^<]*…<\/text>/);
    expect(svg).not.toContain('>ANALYTICAL ENGINE<');

    const fits: CardDoc = {
      ...doc,
      layers: [{ id: 'badge', type: 'badge', x: 20, y: 20, w: 240, h: 28, props: { label: 'Analytical Engine', dot: true } }],
    };
    const fitsSvg = renderCard(fits, { dataOverride: FIXTURE_DATA });
    expect(fitsSvg).toContain('>ANALYTICAL ENGINE<');
    expect(fitsSvg).not.toContain('…');
  });

  it('uses repo language colors and distinct fallback swatches in both themes', () => {
    const make = (languages: Array<{ name: string; pct: number }> | undefined, bind: boolean): CardDoc => ({
      version: 1,
      name: 'language-palette',
      canvas: { width: 880, height: 200 },
      layers: [
        {
          id: 'lang',
          type: 'language-bar',
          x: 48,
          y: 30,
          w: 784,
          h: 120,
          props: bind ? { showLegend: true, eyebrow: 'Language mix' } : { showLegend: true, eyebrow: 'Language mix', languages },
          ...(bind ? { bind: { languages: 'github.languages' } } : {}),
        },
      ],
    });
    const swatchesOf = (svg: string) =>
      Array.from(svg.matchAll(/<rect x="[^"]+" y="[^"]+" width="9" height="9" rx="2" fill="(#[0-9A-F]{6})"\/>/g)).map((match) => match[1]);
    for (const theme of ['dusk', 'paper'] as const) {
      const known = renderCard(make(undefined, true), { themeOverride: theme, dataOverride: FIXTURE_DATA });
      expect(swatchesOf(known), theme).toEqual(['#7A82D6', '#8E90B8', '#B08070', '#C7B46A']);
    }
    const unknown = [
      { name: 'One', pct: 25 },
      { name: 'Two', pct: 25 },
      { name: 'Three', pct: 25 },
      { name: 'Four', pct: 25 },
    ];
    for (const theme of ['dusk', 'paper'] as const) {
      const svg = renderCard(make(unknown, false), { themeOverride: theme });
      const swatches = swatchesOf(svg);
      expect(swatches, theme).toHaveLength(4);
      expect(new Set(swatches).size, theme).toBe(4);
    }
  });

  it('places the heatmap legend clear of month labels when both are shown', () => {
    const make = (showMonths: boolean): CardDoc => ({
      version: 1,
      name: 'heat-legend',
      canvas: { width: 880, height: 257 },
      layers: [
        {
          id: 'heat',
          type: 'heatmap',
          x: 0,
          y: 0,
          w: 880,
          h: 257,
          props: { weeks: 52, eyebrow: 'Contributions', meta: 'Daily', showLegend: true, showMonths },
          bind: { days: 'github.contributions.days' },
        },
      ],
    });
    const yOf = (svg: string, label: string) => Number(new RegExp(`<text x="[^"]+" y="([^"]+)"[^>]*>${label}<\\/text>`).exec(svg)?.[1]);
    const both = renderCard(make(true), { dataOverride: FIXTURE_DATA });
    const monthY = yOf(both, 'Jan');
    const legendY = yOf(both, 'Less');
    expect(Number.isFinite(monthY)).toBe(true);
    expect(Number.isFinite(legendY)).toBe(true);
    expect(legendY - monthY).toBeGreaterThanOrEqual(12);
    const legendOnly = renderCard(make(false), { dataOverride: FIXTURE_DATA });
    expect(yOf(legendOnly, 'Less')).toBe(legendY - 17);
  });

  it('renders a fixed number of heatmap cells', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'heat-cells',
      canvas: { width: 880, height: 257 },
      layers: [{ id: 'heat', type: 'heatmap', x: 0, y: 0, w: 880, h: 257, props: { weeks: 10 }, bind: { days: 'github.contributions.days' } }],
    };
    const svg = renderCard(doc, { dataOverride: FIXTURE_DATA });
    expect(svg.match(/<rect[^>]*rx="1"/g)?.length ?? 0).toBeGreaterThanOrEqual(70);
    expect(FIXTURE_DAYS.length).toBe(365);
  });
});
