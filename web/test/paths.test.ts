import { beforeEach, describe, expect, it } from 'vitest';
import { validateCardDoc } from '@nocturne/core';
import { activeCardOf, resetEditorForTests, useEditorStore } from '../src/editor/store';

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());

beforeEach(() => {
  localStorage.clear();
  resetEditorForTests();
});

describe('motion paths in the editor store', () => {
  it('adds, edits and removes a layer motion path with undo', () => {
    const layer = state().addLayer('badge');
    state().setLayerPath(layer.id, {
      points: [
        { t: 1, x: 80, y: -20, ease: 'ease-out' },
        { t: 0, x: 0, y: 0 },
        { t: 2, x: 40, y: 60 },
      ],
    });
    const stored = card().layers[0]!;
    expect(stored.motion?.path?.points.map((point) => point.t)).toEqual([0, 1, 2]);
    expect(stored.motion?.tracks).toEqual([]);
    expect(validateCardDoc(card()).success).toBe(true);

    state().setLayerPath(layer.id, { points: [{ t: 0, x: 10, y: 10 }, { t: 1.5, x: 50, y: -10 }] });
    expect(card().layers[0]!.motion?.path?.points[0]).toMatchObject({ x: 10, y: 10 });
    state().undo();
    expect(card().layers[0]!.motion?.path?.points).toHaveLength(3);

    state().setLayerPath(layer.id, null);
    expect(card().layers[0]!.motion).toBeUndefined();
    state().undo();
    expect(card().layers[0]!.motion?.path?.points).toHaveLength(3);
    expect(validateCardDoc(card()).success).toBe(true);
  });

  it('keeps existing tracks when adding and removing a path', () => {
    const layer = state().addLayer('badge');
    state().addKeyframe(layer.id, 'opacity', 0, 0);
    state().addKeyframe(layer.id, 'opacity', 1, 1);
    state().setLayerPath(layer.id, { points: [{ t: 0, x: 0, y: 0 }, { t: 1, x: 20, y: -10 }] });
    expect(card().layers[0]!.motion?.tracks).toHaveLength(1);
    expect(card().layers[0]!.motion?.path?.points).toHaveLength(2);
    state().setLayerPath(layer.id, null);
    expect(card().layers[0]!.motion?.tracks).toHaveLength(1);
    expect(card().layers[0]!.motion?.path).toBeUndefined();
    expect(validateCardDoc(card()).success).toBe(true);
  });
});
