import { describe, expect, it } from 'vitest';
import { createDemoDoc } from '../src/demo.js';
import { parseCardDoc, validateCardDoc } from '../src/schema.js';

describe('card schema', () => {
  it('accepts the demo document', () => {
    const doc = parseCardDoc(createDemoDoc());
    expect(doc.version).toBe(1);
    expect(doc.layers).toHaveLength(5);
  });

  it('rejects unknown top-level keys', () => {
    const doc = { ...createDemoDoc(), extra: true };
    expect(() => parseCardDoc(doc)).toThrow(/Invalid CardDoc/);
    expect(validateCardDoc(doc).success).toBe(false);
  });

  it('rejects unknown layer and props keys', () => {
    const doc = createDemoDoc();
    const layerWithExtra = { ...doc.layers[0]!, hidden: true };
    expect(validateCardDoc({ ...doc, layers: [layerWithExtra] }).issues.join(' ')).toMatch(/Unrecognized key/);
    const textLayer = doc.layers.find((layer) => layer.type === 'text')!;
    const propsWithExtra = { ...textLayer.props, shadow: 4 };
    expect(validateCardDoc({ ...doc, layers: [{ ...textLayer, props: propsWithExtra }] }).success).toBe(false);
  });

  it('reports duplicate layer ids', () => {
    const doc = createDemoDoc();
    const result = validateCardDoc({ ...doc, layers: [doc.layers[0]!, doc.layers[0]!] });
    expect(result.success).toBe(false);
    expect(result.issues.join(' ')).toMatch(/Duplicate layer id/);
  });

  it('validates keyframe values and duration', () => {
    const doc = createDemoDoc();
    const identity = doc.layers.find((layer) => layer.type === 'identity')!;
    const badOpacity = {
      ...doc,
      layers: [{ ...identity, motion: { tracks: [{ property: 'opacity', keys: [{ t: 0, v: 2 }] }] } }],
    };
    expect(validateCardDoc(badOpacity).issues.join(' ')).toMatch(/Opacity must be between 0 and 1/);
    const late = {
      ...doc,
      timeline: { duration: 1 },
      layers: [{ ...identity, motion: { tracks: [{ property: 'opacity', keys: [{ t: 2, v: 1 }] }] } }],
    };
    expect(validateCardDoc(late).issues.join(' ')).toMatch(/exceeds timeline duration/);
  });

  it('validates optional track loops while keeping old documents valid', () => {
    const doc = createDemoDoc();
    const identity = doc.layers.find((layer) => layer.type === 'identity')!;
    const legacy = {
      ...doc,
      layers: [{ ...identity, motion: { tracks: [{ property: 'rotate', keys: [{ t: 0, v: 0 }, { t: 1, v: 90 }] }] } }],
    };
    expect(validateCardDoc(legacy).success).toBe(true);
    expect(parseCardDoc(legacy).layers[0]!.motion?.tracks[0]?.loop).toBeUndefined();
    const looped = {
      ...doc,
      layers: [{ ...identity, motion: { tracks: [{ property: 'rotate', keys: [{ t: 0, v: 0 }, { t: 1, v: 360 }], loop: true }] } }],
    };
    const parsed = parseCardDoc(looped);
    expect(parsed.layers[0]!.motion?.tracks[0]?.loop).toBe(true);
    const bad = {
      ...doc,
      layers: [{ ...identity, motion: { tracks: [{ property: 'rotate', keys: [{ t: 0, v: 0 }], loop: 'yes' }] } }],
    };
    expect(validateCardDoc(bad).success).toBe(false);
  });

  it('rejects unsafe colors and easing strings', () => {
    const doc = createDemoDoc();
    const badColor = { ...doc, canvas: { ...doc.canvas, background: 'url(http://example.com)' } };
    expect(validateCardDoc(badColor).success).toBe(false);
    const identity = doc.layers.find((layer) => layer.type === 'identity')!;
    const badEase = {
      ...doc,
      layers: [{ ...identity, motion: { tracks: [{ property: 'x', keys: [{ t: 0, v: 0, ease: 'bounce' }, { t: 1, v: 2 }] }] } }],
    };
    expect(validateCardDoc(badEase).success).toBe(false);
    const badFill = {
      ...doc,
      layers: [{ ...identity, motion: { tracks: [{ property: 'fill', keys: [{ t: 0, v: 'red; fill: blue' }] }] } }],
    };
    expect(validateCardDoc(badFill).success).toBe(false);
  });
});
