import { describe, expect, it } from 'vitest';
import { createPrng, hashString, pick, randomInt, shortHash, stableStringify } from '../src/prng.js';

describe('seeded PRNG', () => {
  it('is deterministic for a string seed', () => {
    const a = createPrng('nocturne');
    const b = createPrng('nocturne');
    const values = Array.from({ length: 6 }, () => a());
    expect(values).toEqual(Array.from({ length: 6 }, () => b()));
    expect(values).toMatchSnapshot();
    for (const value of values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('changes sequence with the seed and number seeds work', () => {
    expect(createPrng('alpha')()).not.toBe(createPrng('beta')());
    expect(createPrng(42)()).toBe(createPrng(42)());
  });

  it('keeps randomInt inside bounds and pick inside items', () => {
    const prng = createPrng('bounds');
    for (let index = 0; index < 200; index += 1) {
      const value = randomInt(prng, 2, 6);
      expect(value).toBeGreaterThanOrEqual(2);
      expect(value).toBeLessThanOrEqual(6);
      expect(['a', 'b', 'c']).toContain(pick(prng, ['a', 'b', 'c']));
    }
    expect(() => pick(prng, [])).toThrow(/at least one/);
  });

  it('hashes and stringifies deterministically', () => {
    expect(hashString('nocturne')).toBe(hashString('nocturne'));
    expect(shortHash('nocturne')).toHaveLength(8);
    expect(shortHash('nocturne', 12)).toHaveLength(12);
    expect(stableStringify({ b: 1, a: { d: 2, c: [3, { z: 1, y: 2 }] } })).toBe(
      stableStringify({ a: { c: [3, { y: 2, z: 1 }], d: 2 }, b: 1 }),
    );
  });
});
