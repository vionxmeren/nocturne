import { beforeEach, describe, expect, it } from 'vitest';
import { validateCardDoc } from '@nocturne/core';
import {
  activeCardOf,
  activeProjectOf,
  resetEditorForTests,
  useEditorStore,
  visibleLayers,
} from '../src/editor/store';

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetEditorForTests();
});

describe('group containers in the editor store', () => {
  it('groups selected layers, moves and resizes descendants, and ungroups', () => {
    const first = state().addLayer('badge');
    state().updateLayer(first.id, { x: 100, y: 80, w: 120, h: 28 });
    const second = state().addLayer('tile');
    state().updateLayer(second.id, { x: 260, y: 140, w: 200, h: 120 });
    state().setSelection([first.id, second.id]);
    const groupId = state().groupLayers()!;
    expect(groupId).toBeTruthy();
    expect(validateCardDoc(card()).success).toBe(true);
    let group = card().layers.find((layer) => layer.id === groupId)!;
    expect(group.type).toBe('group');
    expect({ x: group.x, y: group.y, w: group.w, h: group.h }).toEqual({ x: 100, y: 80, w: 360, h: 180 });
    expect(card().layers.find((layer) => layer.id === first.id)?.parentId).toBe(groupId);
    expect(state().selectedLayerIds).toEqual([groupId]);

    // Moving the group translates every descendant.
    state().updateLayer(groupId, { x: 130, y: 100 });
    expect(card().layers.find((layer) => layer.id === first.id)).toMatchObject({ x: 130, y: 100 });
    expect(card().layers.find((layer) => layer.id === second.id)).toMatchObject({ x: 290, y: 160 });

    // Resizing the group scales descendants relative to its origin.
    state().updateLayer(groupId, { w: 180, h: 90 });
    const resizedFirst = card().layers.find((layer) => layer.id === first.id)!;
    const resizedSecond = card().layers.find((layer) => layer.id === second.id)!;
    expect(resizedFirst).toMatchObject({ x: 130, y: 100, w: 60, h: 14 });
    expect(resizedSecond).toMatchObject({ x: 210, y: 130, w: 100, h: 60 });

    state().undo();
    state().undo();
    group = card().layers.find((layer) => layer.id === groupId)!;
    expect({ x: group.x, y: group.y, w: group.w, h: group.h }).toEqual({ x: 100, y: 80, w: 360, h: 180 });

    // Nudging the selected group moves children with it.
    state().selectLayer(groupId);
    state().nudgeSelection(10, -5);
    expect(card().layers.find((layer) => layer.id === first.id)).toMatchObject({ x: 110, y: 75 });
    expect(card().layers.find((layer) => layer.id === groupId)).toMatchObject({ x: 110, y: 75 });

    // Ungrouping removes the group and keeps children at their absolute positions.
    state().selectLayer(groupId);
    expect(state().ungroupLayers()).toBe(1);
    expect(card().layers.find((layer) => layer.id === groupId)).toBeUndefined();
    expect(card().layers.find((layer) => layer.id === first.id)?.parentId).toBeUndefined();
    expect(card().layers.find((layer) => layer.id === second.id)?.parentId).toBeUndefined();
    expect(validateCardDoc(card()).success).toBe(true);
  });

  it('supports nesting, deleting, duplicating, copying and renaming groups', () => {
    const a = state().addLayer('badge');
    state().updateLayer(a.id, { x: 40, y: 40 });
    const b = state().addLayer('badge');
    state().updateLayer(b.id, { x: 160, y: 40 });
    state().setSelection([a.id, b.id]);
    const outer = state().groupLayers()!;
    const inner = card().layers.find((layer) => layer.id === a.id)!;
    state().updateLayer(inner.id, { x: 60, y: 60 });
    state().selectLayer(inner.id);
    const nested = state().groupLayers()!;
    expect(card().layers.find((layer) => layer.id === inner.id)?.parentId).toBe(nested);
    expect(card().layers.find((layer) => layer.id === nested)?.parentId).toBe(outer);
    expect(validateCardDoc(card()).success).toBe(true);

    // Renaming a group rewrites child parent references.
    expect(state().renameLayer(nested, 'inner-group')).toBe(true);
    expect(card().layers.find((layer) => layer.id === inner.id)?.parentId).toBe('inner-group');

    // Duplicate the outer group with all descendants and unique ids.
    state().selectLayer(outer);
    const duplicated = state().duplicateLayers([outer]);
    expect(duplicated).toHaveLength(1);
    expect(duplicated[0]).not.toBe(outer);
    const dupChildren = card().layers.filter((layer) => layer.parentId === duplicated[0]);
    expect(dupChildren.length).toBeGreaterThan(0);
    expect(validateCardDoc(card()).success).toBe(true);

    // Copy and paste clones the subtree and keeps internal parents remapped.
    state().selectLayer(outer);
    expect(state().copySelection()).toBeGreaterThan(1);
    const pasted = state().pasteClipboard();
    expect(pasted).toHaveLength(1);
    expect(card().layers.some((layer) => layer.parentId === pasted[0])).toBe(true);
    expect(validateCardDoc(card()).success).toBe(true);

    // Hiding a group hides descendants from visibleLayers.
    state().toggleLayerHidden(outer);
    const visibleIds = visibleLayers(card(), activeProjectOf(state())).map((layer) => layer.id);
    expect(visibleIds).not.toContain(outer);
    expect(visibleIds).not.toContain('inner-group');
    expect(visibleIds).not.toContain(inner.id);

    // Deleting the outer group removes the whole subtree.
    const before = card().layers.length;
    const removed = state().deleteLayers([outer]);
    expect(removed).toBeGreaterThan(2);
    expect(card().layers.length).toBe(before - removed);
    expect(validateCardDoc(card()).success).toBe(true);
  });

  it('moves children into and out of groups with cycle protection', () => {
    const a = state().addLayer('badge');
    const b = state().addLayer('badge');
    const groupId = state().groupLayers([a.id])!;
    expect(state().setLayerParent(b.id, groupId)).toBe(true);
    expect(card().layers.find((layer) => layer.id === b.id)?.parentId).toBe(groupId);
    expect(state().setLayerParent(groupId, groupId)).toBe(false);
    const childGroup = state().groupLayers([b.id])!;
    expect(card().layers.find((layer) => layer.id === childGroup)?.parentId).toBe(groupId);
    expect(state().setLayerParent(groupId, childGroup)).toBe(false);
    expect(state().setLayerParent(b.id, null)).toBe(true);
    expect(card().layers.find((layer) => layer.id === b.id)?.parentId).toBeUndefined();
    expect(validateCardDoc(card()).success).toBe(true);
  });
});
