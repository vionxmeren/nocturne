import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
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
  return { document: parser.parseFromString(svg, 'image/svg+xml'), errors };
}

function groupedDoc(): CardDoc {
  return {
    version: 1,
    name: 'grouped',
    canvas: { width: 640, height: 360 },
    timeline: { duration: 2, loop: false },
    layers: [
      {
        id: 'outer',
        type: 'group',
        x: 100,
        y: 50,
        w: 320,
        h: 220,
        z: 1,
        rotate: 10,
        opacity: 0.9,
        props: { variant: 'panel', label: 'Outer', radius: 18 },
      },
      {
        id: 'middle',
        type: 'group',
        x: 140,
        y: 90,
        w: 200,
        h: 140,
        z: 1,
        parentId: 'outer',
        props: { variant: 'frame', label: 'Middle' },
      },
      { id: 'leaf', type: 'badge', x: 150, y: 100, w: 140, h: 28, z: 2, parentId: 'middle', props: { label: 'Nested leaf' } },
      { id: 'sibling', type: 'badge', x: 300, y: 180, w: 120, h: 28, z: 1, parentId: 'outer', props: { label: 'Sibling' } },
      { id: 'root-badge', type: 'badge', x: 20, y: 20, w: 120, h: 28, z: 0, props: { label: 'Root' } },
    ],
  };
}

describe('group containers', () => {
  it('renders nested groups with relative child transforms and surfaces', () => {
    const svg = renderCard(groupedDoc());
    const { document, errors } = parseSvg(svg);
    expect(errors).toEqual([]);
    expect(document.documentElement?.getAttribute('role')).toBe('img');
    expect(svg).toContain('data-layer="outer" transform="translate(100 50) rotate(10 160 110)" opacity="0.9"');
    expect(svg).toContain('data-layer="middle" transform="translate(40 40)"');
    expect(svg).toContain('data-layer="leaf" transform="translate(10 10)"');
    expect(svg).toContain('data-layer="sibling" transform="translate(200 130)"');
    expect(svg).toContain('>OUTER<');
    expect(svg).toContain('>MIDDLE<');
    expect(svg).toContain('>NESTED LEAF<');
    expect(svg).toContain('>SIBLING<');
    expect(svg.indexOf('data-layer="root-badge"')).toBeLessThan(svg.indexOf('data-layer="outer"'));
  });

  it('keeps theme pairs structurally aligned and deterministic for nested groups', () => {
    const doc = groupedDoc();
    const pair = renderCardPair(doc);
    const strip = (svg: string) => svg.replace(/#[0-9a-fA-F]{6}/g, '#COLOR');
    expect(strip(pair.paper)).toBe(strip(pair.dusk));
    expect(pair.dusk).not.toBe(pair.paper);
    expect(renderCard(doc)).toBe(renderCard(doc));
  });

  it('keeps group motion wrappers outside child layers', () => {
    const doc = groupedDoc();
    doc.layers[0]!.motion = {
      tracks: [
        { property: 'opacity', keys: [{ t: 0, v: 0 }, { t: 1, v: 1 }] },
        { property: 'y', keys: [{ t: 0, v: 12 }, { t: 1, v: 0 }] },
      ],
    };
    const animated = renderCard(doc);
    const still = renderCard(doc, { static: true });
    expect(animated).toContain('outer-opacity');
    expect(animated).toContain('outer-y');
    expect(still).not.toContain('animation:');
    expect(still).not.toContain('<set');
    expect(() => parseCardDoc(doc)).not.toThrow();
  });

  it('rejects missing, non-group, self and cyclic parents', () => {
    const base = groupedDoc();
    expect(parseCardDoc(base).layers).toHaveLength(5);
    const withPatch = (patch: Record<string, unknown>) => ({
      ...base,
      layers: base.layers.map((layer) => (layer.id === 'leaf' ? { ...layer, ...patch } : layer)),
    });
    expect(() => parseCardDoc(withPatch({ parentId: 'missing' }))).toThrow(/Unknown parent/);
    expect(() => parseCardDoc(withPatch({ parentId: 'root-badge' }))).toThrow(/must be a group/);
    expect(() => parseCardDoc(withPatch({ parentId: 'leaf' }))).toThrow(/own parent/);
    const cyclic: CardDoc = {
      ...base,
      layers: [
        { id: 'a', type: 'group', x: 0, y: 0, w: 100, h: 100, parentId: 'b', props: {} },
        { id: 'b', type: 'group', x: 0, y: 0, w: 100, h: 100, parentId: 'a', props: {} },
      ],
    };
    expect(() => parseCardDoc(cyclic)).toThrow(/cycle/i);
  });
});
