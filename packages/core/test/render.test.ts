import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
import { createDemoDoc } from '../src/demo.js';
import { renderCard, renderCardPair } from '../src/renderCard.js';
import { parseCardDoc } from '../src/schema.js';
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
  const document = parser.parseFromString(svg, 'image/svg+xml');
  return { document, errors };
}

function assertInvariants(svg: string) {
  const { document, errors } = parseSvg(svg);
  expect(errors).toEqual([]);
  expect(document.documentElement?.nodeName).toBe('svg');
  expect(document.documentElement?.getAttribute('role')).toBe('img');
  const rootChildren = Array.from(document.documentElement?.childNodes ?? [])
    .filter((node) => node.nodeType === 1)
    .map((node) => node.nodeName);
  expect(rootChildren.filter((name) => name === 'title')).toHaveLength(1);
  expect(rootChildren.filter((name) => name === 'desc')).toHaveLength(1);
  expect(document.getElementsByTagName('script')).toHaveLength(0);
  expect(document.getElementsByTagName('image')).toHaveLength(0);
  expect(document.getElementsByTagName('foreignObject')).toHaveLength(0);
  const labelledBy = document.documentElement?.getAttribute('aria-labelledby') ?? '';
  const ids = new Set<string>();
  for (const part of labelledBy.split(' ')) expect(document.getElementById(part)).not.toBeNull();
  for (const element of Array.from(document.getElementsByTagName('*'))) {
    const id = element.getAttribute('id');
    if (id) {
      expect(ids.has(id), `duplicate id ${id}`).toBe(false);
      ids.add(id);
    }
  }
  expect(svg).not.toMatch(/<script\b/i);
  expect(svg).not.toMatch(/javascript:/i);
  expect(svg).not.toMatch(/\shref\s*=\s*["'](?!data:image\/)/i);
  expect(svg).not.toMatch(/xlink:href/i);
  expect(svg).not.toMatch(/@import/i);
  expect(svg).not.toMatch(/url\(\s*['"]?(?!#|data:font\/woff2;base64,)/i);
}

describe('renderCard', () => {
  it('renders the demo in both themes with valid, self-contained SVG', () => {
    const dusk = renderCard(createDemoDoc(), { themeOverride: 'dusk' });
    const paper = renderCard(createDemoDoc(), { themeOverride: 'paper' });
    assertInvariants(dusk);
    assertInvariants(paper);
    expect(dusk).toContain('fill="#0B0B12"');
    expect(paper).toContain('fill="#ECECF8"');
    expect(dusk.length).toBeLessThan(40000);
    expect(paper.length).toBeLessThan(40000);
  });

  it('is deterministic and byte-identical for the same document', () => {
    const doc = createDemoDoc();
    expect(renderCard(doc, { themeOverride: 'dusk' })).toBe(renderCard(doc, { themeOverride: 'dusk' }));
  });

  it('keeps the theme pair structurally identical and changes only colors', () => {
    const pair = renderCardPair(createDemoDoc());
    assertInvariants(pair.dusk);
    assertInvariants(pair.paper);
    const stripColors = (svg: string) => svg.replace(/#[0-9a-fA-F]{6}/g, '#COLOR');
    expect(stripColors(pair.paper)).toBe(stripColors(pair.dusk));
    expect(pair.dusk).not.toBe(pair.paper);
  });

  it('salts generated ids by document and optional idSalt', () => {
    const a = createDemoDoc();
    const b = { ...createDemoDoc(), name: 'other-card' };
    const renderA = renderCard(a);
    const saltA = /id="(n-[a-f0-9]{8})-title"/.exec(renderA)?.[1];
    const saltB = /id="(n-[a-f0-9]{8})-title"/.exec(renderCard(b))?.[1];
    expect(saltA).toBeTruthy();
    expect(saltB).toBeTruthy();
    expect(saltA).not.toBe(saltB);
    const salted = renderCard(a, { idSalt: 'second' });
    expect(/id="(n-[a-f0-9]{8})-title"/.exec(salted)?.[1]).not.toBe(saltA);
  });

  it('renders static twins without animations', () => {
    const staticSvg = renderCard(createDemoDoc(), { themeOverride: 'dusk', static: true });
    assertInvariants(staticSvg);
    expect(staticSvg).not.toContain('@keyframes');
    expect(staticSvg).not.toContain('animation:');
    expect(staticSvg).not.toContain('<style>');
    expect(staticSvg).toContain('style="opacity: 1"');
    expect(staticSvg).toContain('style="color: #A9ADE0"');
    const animated = renderCard(createDemoDoc(), { themeOverride: 'dusk', static: false });
    expect(animated).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('embeds subset fonts only for referenced families and supports system mode', () => {
    const doc = createDemoDoc();
    const embedded = renderCard(doc, { themeOverride: 'dusk', fonts: 'embedded' });
    assertInvariants(embedded);
    expect(embedded).toContain("font-family:'Fraunces'");
    expect(embedded).toContain("font-family:'Inter'");
    expect(embedded).toContain("font-family:'JetBrains Mono'");
    expect(embedded).toContain('data:font/woff2;base64,');
    expect(embedded).toContain("font-style:italic");
    expect(embedded.length).toBeLessThan(160000);
    expect(embedded.length).toBeGreaterThan(40000);

    const system = renderCard(doc, { themeOverride: 'dusk', fonts: 'system' });
    assertInvariants(system);
    expect(system).not.toContain('@font-face');
    expect(system).not.toContain('data:font/woff2');
    expect(system.length).toBeLessThan(40000);

    const monoOnly: CardDoc = {
      version: 1,
      name: 'mono',
      canvas: { width: 320, height: 120 },
      layers: [{ id: 'label', type: 'badge', x: 20, y: 20, w: 120, h: 28, props: { label: 'LABEL' } }],
    };
    const monoEmbedded = renderCard(monoOnly);
    expect(monoEmbedded).toContain("font-family:'JetBrains Mono'");
    expect(monoEmbedded).not.toContain("font-family:'Fraunces'");
    expect(monoEmbedded).not.toContain("font-family:'Inter'");
    expect(renderCard(monoOnly, { fonts: 'system' }).length).toBeLessThan(monoEmbedded.length);

    const systemDoc: CardDoc = { ...monoOnly, export: { fonts: 'system' } };
    expect(renderCard(systemDoc)).not.toContain('@font-face');
    expect(renderCard(systemDoc, { fonts: 'embedded' })).toContain('@font-face');
    expect(renderCard({ ...monoOnly, export: { fonts: 'embedded' } })).toContain('@font-face');
  });

  it('resolves token names in fill keyframes', () => {
    const animated = renderCard(createDemoDoc(), { themeOverride: 'dusk' });
    expect(animated).toContain('color: #8085C9');
    expect(animated).toContain('color: #A9ADE0');
    expect(animated).not.toContain('color: accent');
  });

  it('applies data bindings and dataOverride without mutating the document', () => {
    const doc = createDemoDoc();
    const bound = renderCard(doc, { dataOverride: { github: { user: { name: 'Grace', bio: 'Compiler builder.' } } } });
    expect(bound).toContain('>Grace</tspan>');
    expect(bound).toContain('Compiler builder.');
    expect(bound).toContain('@octocat');
    expect(doc.data?.github).toMatchObject({ user: { name: 'Ada' } });
    expect(renderCard(doc, { dataOverride: {} })).toContain('>Ada</tspan>');
  });

  it('escapes user text and titles', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'A & B <card>',
      canvas: { width: 320, height: 120 },
      layers: [
        {
          id: 'headline',
          type: 'text',
          x: 16,
          y: 16,
          w: 288,
          h: 80,
          props: { text: '<script>alert("x")</script> & "quoted"', variant: 'mono', maxLines: 3 },
        },
      ],
    };
    const svg = renderCard(doc);
    assertInvariants(svg);
    expect(svg).toContain('A &amp; B &lt;card&gt;');
    expect(svg).toContain('&lt;script&gt;');
  });

  it('renders every block variant and custom tokens', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'blocks',
      canvas: { width: 640, height: 520, radius: 0, background: 'card' },
      theme: { preset: 'paper', tokens: { accent: '#3355AA' } },
      timeline: { duration: 2, loop: false },
      layers: [
        { id: 'panel-outline', type: 'panel', x: 20, y: 20, w: 280, h: 120, props: { variant: 'outline', eyebrow: 'One', title: 'Outline panel' } },
        { id: 'panel-soft', type: 'panel', x: 320, y: 20, w: 280, h: 120, props: { variant: 'soft', title: 'Soft panel', caption: 'Caption copy that wraps inside the panel body.' } },
        { id: 'panel-solid', type: 'panel', x: 20, y: 160, w: 280, h: 120, props: { variant: 'solid', color: 'accent', title: 'Solid panel', radius: 24 } },
        { id: 'divider-label', type: 'divider', x: 320, y: 170, w: 280, h: 24, props: { label: 'Label' } },
        { id: 'divider-plain', type: 'divider', x: 320, y: 210, w: 280, h: 24, props: {} },
        { id: 'dots', type: 'lines', x: 20, y: 300, w: 280, h: 80, props: { variant: 'dot-grid', count: 30, color: 'accent' } },
        { id: 'grain', type: 'lines', x: 320, y: 300, w: 280, h: 80, props: { variant: 'grain', count: 40, seed: 7 } },
        { id: 'staff', type: 'lines', x: 20, y: 400, w: 280, h: 80, props: { variant: 'staff', count: 3 } },
        { id: 'heading', type: 'text', x: 320, y: 400, w: 280, h: 50, props: { text: 'Heading', variant: 'heading', align: 'end', italic: true } },
        { id: 'body', type: 'text', x: 320, y: 450, w: 280, h: 50, props: { text: 'Body text centered here.', variant: 'body', align: 'middle' } },
        { id: 'identity-min', type: 'identity', x: 20, y: 240, w: 280, h: 50, props: { first: 'Ada' } },
      ],
    };
    const svg = renderCard(doc);
    assertInvariants(svg);
    expect(svg).toContain('#3355AA');
    expect(svg).toContain('>LABEL<');
    expect(svg).toContain('Outline panel');
    expect(svg).toContain('Soft panel');
    expect(svg).toContain('Solid panel');
  });

  it('applies base rotation around the layer center in animated and static output', () => {
    const doc: CardDoc = {
      version: 1,
      name: 'rotated',
      canvas: { width: 320, height: 200 },
      layers: [
        { id: 'badge-rotated', type: 'badge', x: 60, y: 80, w: 120, h: 28, rotate: 15, props: { label: 'Rotated' } },
      ],
    };
    const animated = renderCard(doc);
    const still = renderCard(doc, { static: true });
    assertInvariants(animated);
    expect(animated).toContain('transform="translate(60 80) rotate(15 60 14)"');
    expect(still).toContain('transform="translate(60 80) rotate(15 60 14)"');
    expect(() => parseCardDoc({ ...doc, layers: [{ ...doc.layers[0], rotate: 400 }] })).toThrow(/rotate/);
  });

  it('matches the render snapshots', () => {
    const dusk = renderCard(createDemoDoc(), { themeOverride: 'dusk' });
    const paperStatic = renderCard(createDemoDoc(), { themeOverride: 'paper', static: true });
    expect(dusk).toMatchSnapshot();
    expect(paperStatic).toMatchSnapshot();
  });
});
