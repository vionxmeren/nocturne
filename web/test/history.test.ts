import { describe, expect, it } from 'vitest';
import { HISTORY_LIMIT, applyOps, createEntry, diffValues, mergeEntries, pushHistory } from '../src/editor/history';

describe('patch history', () => {
  it('diffs and applies nested object changes', () => {
    const before = { project: { name: 'A', cards: [{ layers: [{ id: 'x', x: 1 }] }] }, active: 0 };
    const after = { project: { name: 'B', cards: [{ layers: [{ id: 'x', x: 42, z: 3 }] }] }, active: 1 };
    const { forward, backward } = diffValues(before, after);
    expect(forward.length).toBeGreaterThan(0);
    expect(applyOps(before, forward)).toEqual(after);
    expect(applyOps(after, backward)).toEqual(before);
  });

  it('replaces arrays when their length changes', () => {
    const before = { layers: [{ id: 'a' }, { id: 'b' }] };
    const after = { layers: [{ id: 'a' }] };
    const { forward, backward } = diffValues(before, after);
    expect(applyOps(before, forward)).toEqual(after);
    expect(applyOps(after, backward)).toEqual(before);
  });

  it('applies forward and backward ops in the right order when several siblings change', () => {
    const before = { a: 1, b: { c: 2, d: [1, 2, 3] }, e: 'old' };
    const after = { a: 9, b: { c: 5, d: [4, 5, 6] }, f: 'new' };
    const { forward, backward } = diffValues(before, after);
    expect(applyOps(before, forward)).toEqual(after);
    expect(applyOps(after, backward)).toEqual(before);
  });

  it('returns no entry for equal values', () => {
    expect(createEntry('noop', { a: 1 }, { a: 1 }, 100)).toBeNull();
  });

  it('merges coalesced entries and keeps both directions reversible', () => {
    const first = createEntry('Edit', { value: 'a' }, { value: 'ab' }, 1000, 'typing')!;
    const second = createEntry('Edit', { value: 'ab' }, { value: 'abc' }, 1100, 'typing')!;
    const merged = mergeEntries(first, second);
    expect(merged.forward).toHaveLength(2);
    expect(merged.backward).toHaveLength(2);
    expect(applyOps({ value: 'a' }, merged.forward)).toEqual({ value: 'abc' });
    expect(applyOps({ value: 'abc' }, merged.backward)).toEqual({ value: 'a' });
  });

  it('caps history at the configured limit', () => {
    let past: ReturnType<typeof pushHistory> = [];
    for (let index = 0; index < HISTORY_LIMIT + 20; index += 1) {
      const entry = createEntry('Edit', { value: index }, { value: index + 1 }, index)!;
      past = pushHistory(past, entry);
    }
    expect(past).toHaveLength(HISTORY_LIMIT);
    expect(past[0]?.forward[0]?.value).toBe(21);
    expect(past[past.length - 1]?.forward[0]?.value).toBe(HISTORY_LIMIT + 20);
  });

  it('clones patch values so later mutations cannot rewrite history', () => {
    const next = { layers: [{ id: 'x' }] };
    const entry = createEntry('Add', { layers: [] }, next, 1)!;
    next.layers.push({ id: 'mutated' });
    const restored = applyOps({ layers: [] }, entry.forward) as { layers: Array<{ id: string }> };
    expect(restored.layers).toEqual([{ id: 'x' }]);
  });
});
