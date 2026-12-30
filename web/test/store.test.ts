import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validateCardDoc } from '@nocturne/core';
import {
  activeCardOf,
  activeProjectOf,
  beginGesture,
  endGesture,
  flushPendingSave,
  layerUiStateOf,
  layersTopDown,
  resetEditorForTests,
  updateGesture,
  useEditorStore,
} from '../src/editor/store';
import { HISTORY_LIMIT } from '../src/editor/history';
import { readStoredProjects } from '../src/editor/project';

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());
const project = () => activeProjectOf(state());

beforeEach(() => {
  localStorage.clear();
  resetEditorForTests();
});

describe('editor store: layers and history', () => {
  it('adds a layer, selects it, and undoes and redoes', () => {
    const layer = state().addLayer('text');
    expect(card().layers).toHaveLength(1);
    expect(card().layers[0]!.id).toBe(layer.id);
    expect(state().selectedLayerIds).toEqual([layer.id]);
    expect(state().past).toHaveLength(1);

    expect(state().undo()).toBe(true);
    expect(card().layers).toHaveLength(0);
    expect(state().selectedLayerIds).toEqual([]);
    expect(state().future).toHaveLength(1);

    expect(state().redo()).toBe(true);
    expect(card().layers).toHaveLength(1);
    expect(state().selectedLayerIds).toEqual([]);
  });

  it('coalesces rapid edits with the same coalesce key into one undo step', () => {
    const layer = state().addLayer('text');
    const before = card().layers[0]!;
    const start = before.type === 'text' ? before.props.text : '';
    state().updateLayerProps(layer.id, { text: 'A' }, `prop:${layer.id}:text`);
    state().updateLayerProps(layer.id, { text: 'AB' }, `prop:${layer.id}:text`);
    state().updateLayerProps(layer.id, { text: 'ABC' }, `prop:${layer.id}:text`);
    expect(state().past.filter((entry) => entry.label === 'Edit props')).toHaveLength(1);
    const edited = card().layers[0]!;
    expect(edited.type === 'text' ? edited.props.text : '').toBe('ABC');
    state().undo();
    const undone = card().layers[0]!;
    expect(undone.type === 'text' ? undone.props.text : '').toBe(start);
  });

  it('records one gesture as one move step', () => {
    const layer = state().addLayer('badge');
    const originalX = card().layers[0]!.x;
    beginGesture('Move');
    updateGesture(({ card: draft }) => {
      draft.layers[0]!.x = originalX + 40;
      draft.layers[0]!.y = 12;
    });
    updateGesture(({ card: draft }) => {
      draft.layers[0]!.x = originalX + 80;
      draft.layers[0]!.y = 24;
    });
    endGesture();
    expect(card().layers.find((item) => item.id === layer.id)!.x).toBe(originalX + 80);
    expect(state().past).toHaveLength(2);
    expect(state().past[1]!.label).toBe('Move');
    state().undo();
    expect(card().layers.find((item) => item.id === layer.id)!.x).toBe(originalX);
  });

  it('updates layout fields with bounds and rotation normalization', () => {
    const layer = state().addLayer('badge');
    state().updateLayer(layer.id, { x: 20.555, y: 30, w: -5, opacity: 4, rotate: 190, z: 12.7 });
    const updated = card().layers[0]!;
    expect(updated.x).toBe(20.56);
    expect(updated.w).toBe(4);
    expect(updated.opacity).toBe(1);
    expect(updated.rotate).toBe(-170);
    expect(updated.z).toBe(13);
    state().updateLayer(layer.id, { rotate: 0 });
    expect('rotate' in card().layers[0]!).toBe(false);
  });

  it('renames layers only to valid unique ids and migrates UI state', () => {
    const first = state().addLayer('badge');
    state().addLayer('badge');
    state().selectLayer(first.id);
    state().toggleLayersLock([first.id]);
    expect(state().renameLayer(first.id, 'hero badge')).toBe(false);
    expect(state().renameLayer(first.id, 'badge-2')).toBe(false);
    expect(state().renameLayer(first.id, 'hero-badge')).toBe(true);
    expect(card().layers[0]!.id).toBe('hero-badge');
    expect(layerUiStateOf(project(), card().name, 'hero-badge').locked).toBe(true);
    expect(layerUiStateOf(project(), card().name, first.id).locked).toBeUndefined();
    expect(state().selectedLayerIds).toContain('hero-badge');
    state().undo();
    expect(card().layers[0]!.id).toBe('badge');
    expect(layerUiStateOf(project(), card().name, 'badge').locked).toBe(true);
    expect(state().selectedLayerIds).toEqual([]);
  });

  it('duplicates, copies, pastes and deletes layers with fresh ids', () => {
    const first = state().addLayer('badge');
    const second = state().addLayer('text');
    state().setSelection([first.id, second.id]);
    const duplicated = state().duplicateLayers();
    expect(duplicated).toHaveLength(2);
    expect(new Set(card().layers.map((layer) => layer.id)).size).toBe(4);
    expect(card().layers.find((layer) => layer.id === duplicated[0])!.x).toBe(card().layers[0]!.x + 16);
    expect(state().selectedLayerIds).toEqual(duplicated);

    state().setSelection([first.id, second.id]);
    expect(state().copySelection()).toBe(2);
    const pasted = state().pasteClipboard();
    expect(pasted).toHaveLength(2);
    expect(card().layers).toHaveLength(6);
    expect(state().pasteClipboard()).toHaveLength(2);
    expect(card().layers).toHaveLength(8);

    const removed = state().deleteLayers(pasted);
    expect(removed).toBe(2);
    expect(card().layers).toHaveLength(6);
    state().undo();
    expect(card().layers).toHaveLength(8);
  });

  it('toggles locks and visibility and filters selection', () => {
    const first = state().addLayer('badge');
    const second = state().addLayer('badge');
    state().selectLayer(first.id);
    expect(state().toggleLayersLock()).toBe(true);
    expect(layerUiStateOf(project(), card().name, first.id).locked).toBe(true);
    state().undo();
    expect(layerUiStateOf(project(), card().name, first.id).locked).toBeUndefined();

    state().setSelection([first.id, second.id]);
    expect(state().toggleLayerHidden(first.id)).toBe(true);
    expect(layerUiStateOf(project(), card().name, first.id).hidden).toBe(true);
    expect(state().selectedLayerIds).toEqual([second.id]);
    state().undo();
    expect(layerUiStateOf(project(), card().name, first.id).hidden).toBeUndefined();
  });

  it('reorders layers by z order and display index', () => {
    const first = state().addLayer('badge');
    const second = state().addLayer('badge');
    const third = state().addLayer('badge');
    expect(layersTopDown(card()).map((layer) => layer.id)).toEqual([third.id, second.id, first.id]);
    state().bringToFront(first.id);
    expect(layersTopDown(card()).map((layer) => layer.id)).toEqual([first.id, third.id, second.id]);
    state().sendBackward(first.id);
    expect(layersTopDown(card()).map((layer) => layer.id)).toEqual([third.id, first.id, second.id]);
    state().moveLayerToDisplayIndex(second.id, 0);
    expect(layersTopDown(card()).map((layer) => layer.id)).toEqual([second.id, third.id, first.id]);
    state().sendToBack(second.id);
    expect(layersTopDown(card()).map((layer) => layer.id)).toEqual([third.id, first.id, second.id]);
    state().bringForward(second.id);
    expect(layersTopDown(card()).map((layer) => layer.id)).toEqual([third.id, second.id, first.id]);
    state().sendBackward(second.id);
    expect(layersTopDown(card()).map((layer) => layer.id)).toEqual([third.id, first.id, second.id]);
  });

  it('aligns and distributes selections', () => {
    const ids = ['badge', 'badge-2', 'badge-3'];
    for (let index = 0; index < 3; index += 1) state().addLayer('badge');
    state().updateLayer(ids[0]!, { x: 100, y: 100, w: 100, h: 40 });
    state().updateLayer(ids[1]!, { x: 250, y: 200, w: 100, h: 40 });
    state().updateLayer(ids[2]!, { x: 600, y: 300, w: 100, h: 40 });
    state().setSelection(ids);
    state().alignSelection('left');
    expect(card().layers.map((layer) => layer.x)).toEqual([100, 100, 100]);
    state().undo();
    state().alignSelection('centerY');
    expect(card().layers.map((layer) => layer.y)).toEqual([200, 200, 200]);
    state().undo();
    state().distributeSelection('x');
    expect(card().layers.map((layer) => layer.x)).toEqual([100, 350, 600]);
    state().undo();
    state().setSelectionPosition(40, 50);
    expect(Math.min(...card().layers.map((layer) => layer.x))).toBe(40);
    expect(Math.min(...card().layers.map((layer) => layer.y))).toBe(50);
  });

  it('nudges unlocked selected layers', () => {
    const layer = state().addLayer('badge');
    const start = card().layers[0]!;
    state().nudgeSelection(10, -2);
    expect(card().layers[0]!.x).toBe(start.x + 10);
    expect(card().layers[0]!.y).toBe(start.y - 2);
    state().toggleLayersLock([layer.id]);
    state().nudgeSelection(10, 10);
    expect(card().layers[0]!.x).toBe(start.x + 10);
  });

  it('caps undo history at the configured limit', () => {
    const layer = state().addLayer('text');
    for (let index = 0; index < HISTORY_LIMIT + 20; index += 1) {
      state().updateLayerProps(layer.id, { text: `value ${index}` }, `distinct-${index}`);
    }
    expect(state().past.length).toBeLessThanOrEqual(HISTORY_LIMIT);
    expect(state().past.length).toBe(HISTORY_LIMIT);
  });

  it('binds and unbinds data props', () => {
    const layer = state().addLayer('badge');
    state().setLayerBind(layer.id, 'label', 'github.user.name');
    expect(card().layers[0]!.bind).toEqual({ label: 'github.user.name' });
    state().setLayerBind(layer.id, 'label', '   ');
    expect(card().layers[0]!.bind).toBeUndefined();
  });
});

describe('editor store: cards, projects and persistence', () => {
  it('manages cards with unique names and active-card tracking', () => {
    expect(card().name).toBe('card');
    state().addBlankCard();
    expect(card().name).toBe('card-2');
    expect(card().layers).toHaveLength(0);
    expect(state().activeCardIndex).toBe(1);
    expect(state().renameCard(1, 'second')).toBe(true);
    state().duplicateCard(1);
    expect(card().name).toBe('second-copy');
    expect(state().activeCardIndex).toBe(2);
    expect(state().renameCard(2, 'second')).toBe(false);
    state().reorderCards(2, 0);
    expect(state().activeCardIndex).toBe(0);
    expect(project().cards.map((item) => item.name)).toEqual(['second-copy', 'card', 'second']);
    expect(state().deleteCard(0)).toBe(1);
    expect(project().cards).toHaveLength(2);
    expect(state().activeCardIndex).toBe(0);
    state().undo();
    expect(project().cards).toHaveLength(3);
  });

  it('updates card settings and clamps timeline duration above keyframe times', () => {
    state().updateCardSettings({ name: 'Hero card', canvas: { width: 20, height: 1200, background: 'surface', radius: 24 }, timeline: { duration: 0.01, loop: true } });
    expect(card().name).toBe('Hero card');
    expect(card().canvas.width).toBe(64);
    expect(card().canvas.height).toBe(1200);
    expect(card().canvas.background).toBe('surface');
    expect(card().canvas.radius).toBe(24);
    expect(card().timeline).toEqual({ duration: 0.1, loop: true });
  });

  it('updates canvas pattern and opacity with clamping, clearing and undo', () => {
    expect(card().canvas.pattern).toBeUndefined();
    state().updateCardSettings({ canvas: { pattern: 'grid', patternOpacity: 0.4 } });
    expect(card().canvas.pattern).toBe('grid');
    expect(card().canvas.patternOpacity).toBe(0.4);
    state().updateCardSettings({ canvas: { patternOpacity: 4 } });
    expect(card().canvas.patternOpacity).toBe(1);
    state().updateCardSettings({ canvas: { patternOpacity: 0.01 } });
    expect(card().canvas.patternOpacity).toBe(0.05);
    state().undo();
    expect(card().canvas.patternOpacity).toBe(1);
    state().updateCardSettings({ canvas: { pattern: 'waves' } });
    expect(card().canvas.pattern).toBe('waves');
    expect(card().canvas.patternOpacity).toBe(1);
    state().updateCardSettings({ canvas: { pattern: null } });
    expect('pattern' in card().canvas).toBe(false);
    expect('patternOpacity' in card().canvas).toBe(false);
    state().undo();
    expect(card().canvas.pattern).toBe('waves');
    expect(card().canvas.patternOpacity).toBe(1);
    state().updateCardSettings({ canvas: { pattern: 'bogus' as never } });
    expect(card().canvas.pattern).toBe('waves');
    state().updateCardSettings({ canvas: { pattern: 'grain', patternOpacity: 0.3 } });
    expect(validateCardDoc(card()).success).toBe(true);
    const json = state().exportProjectJson()!;
    expect(state().importProjectFromJson(json)).toBe(true);
    expect(card().canvas.pattern).toBe('grain');
    expect(card().canvas.patternOpacity).toBe(0.3);
  });

  it('adds badges at the bottom-left, selects them, avoids overlap and undoes', () => {
    const first = state().addBadge();
    expect(first.type).toBe('badge');
    if (first.type !== 'badge') throw new Error('expected badge');
    expect(first.props).toEqual({ label: 'Badge', dot: true });
    expect(card().layers).toHaveLength(1);
    expect(state().selectedLayerIds).toEqual([first.id]);
    expect(first.x).toBeGreaterThanOrEqual(12);
    expect(first.y).toBeGreaterThan(0);
    expect(first.x + first.w).toBeLessThanOrEqual(card().canvas.width);
    expect(first.y + first.h).toBeLessThanOrEqual(card().canvas.height);
    expect(first.z).toBeGreaterThan(0);
    const second = state().addBadge();
    expect(second.id).not.toBe(first.id);
    expect(second.id).toBe('badge-2');
    expect(second.y).toBeLessThan(first.y);
    expect(state().selectedLayerIds).toEqual([second.id]);
    expect(validateCardDoc(card()).success).toBe(true);
    state().undo();
    expect(card().layers).toHaveLength(1);
    expect(state().selectedLayerIds).toEqual([]);
    state().undo();
    expect(card().layers).toHaveLength(0);
    expect(state().selectedLayerIds).toEqual([]);
  });

  it('opens templates as projects and appends cards with unique names', () => {
    expect(state().openTemplateAsNewProject('starter-profile')).toBe(true);
    expect(project().cards).toHaveLength(11);
    expect(project().name).toBe('Starter profile');
    expect(state().previewTheme).toBe('dusk');
    expect(state().appendTemplate('hero')).toBe(1);
    expect(card().name).toBe('hero-2');
    state().undo();
    expect(project().cards).toHaveLength(11);
    expect(state().openTemplateAsNewProject('title-light')).toBe(true);
    expect(state().previewTheme).toBe('paper');
    expect(state().openTemplateAsNewProject('missing')).toBe(false);
  });

  it('creates, switches, renames, duplicates, deletes and restores projects', () => {
    const firstId = project().id;
    state().createBlankProjectAction('Second', );
    expect(state().projects).toHaveLength(2);
    const secondId = project().id;
    state().renameProject('Renamed second');
    expect(project().name).toBe('Renamed second');
    const copyId = state().duplicateProject();
    expect(copyId).toBeTruthy();
    expect(state().projects).toHaveLength(3);
    expect(project().name).toBe('Renamed second copy');
    const snapshot = state().deleteProject(project().id)!;
    expect(state().projects).toHaveLength(2);
    expect(state().activeProjectId).not.toBe(copyId);
    state().restoreProjects(snapshot);
    expect(state().projects).toHaveLength(3);
    expect(state().activeProjectId).toBe(copyId);
    expect(state().openProject(firstId)).toBe(true);
    expect(state().openProject('nope')).toBe(false);
    expect(secondId).toBeTruthy();
  });

  it('imports and exports project backups', () => {
    state().addLayer('badge');
    state().renameProject('Backup me');
    const json = state().exportProjectJson()!;
    expect(JSON.parse(json).project.name).toBe('Backup me');
    expect(state().importProjectFromJson(json)).toBe(true);
    expect(state().projects).toHaveLength(2);
    expect(project().name).toBe('Backup me');
    expect(project().cards[0]!.layers).toHaveLength(1);
    expect(state().importProjectFromJson('{broken')).toBe(false);
    expect(state().importProjectFromJson('{"version":1,"cards":[]}')).toBe(false);
  });

  it('persists edits and reports storage failures', () => {
    const layer = state().addLayer('badge');
    state().updateLayer(layer.id, { x: 77 });
    expect(flushPendingSave()).toBe(true);
    expect(state().saveStatus).toBe('saved');
    const stored = readStoredProjects();
    expect(stored?.projects[0]?.cards[0]?.layers[0]?.x).toBe(77);

    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    expect(state().persistNow()).toBe(false);
    expect(state().saveStatus).toBe('error');
    spy.mockRestore();
  });

  it('toggles preview flags and replay nonce', () => {
    expect(state().replayNonce).toBe(0);
    state().setStaticPreview(true);
    expect(state().staticPreview).toBe(true);
    state().replayCard();
    expect(state().replayNonce).toBe(1);
    expect(state().staticPreview).toBe(false);
    state().setPreviewTheme('paper');
    expect(state().previewTheme).toBe('paper');
    state().setSnapEnabled(false);
    expect(state().snapEnabled).toBe(false);
    state().fitStage();
    expect(state().zoom).toBeGreaterThan(0);
    state().zoomToSelection();
  });
});

describe('editor store: B4 timeline, themes and remix', () => {
  it('adds, edits, eases, and deletes keyframes with validated values', () => {
    const layer = state().addLayer('badge');
    const added = state().addKeyframe(layer.id, 'opacity', 0.4, 0.5);
    expect(added).toEqual({ layerId: layer.id, property: 'opacity', index: 0 });
    expect(card().layers[0]!.motion?.tracks[0]).toEqual({ property: 'opacity', keys: [{ t: 0.4, v: 0.5 }] });
    expect(state().keySelection).toEqual([added]);

    // Values are clamped to schema limits: opacity 0..1, scale > 0.
    const clampedOpacity = state().addKeyframe(layer.id, 'opacity', 1.2, 9);
    expect(clampedOpacity).toEqual({ layerId: layer.id, property: 'opacity', index: 1 });
    expect(card().layers[0]!.motion?.tracks[0]!.keys[1]).toEqual({ t: 1.2, v: 1 });
    const scaleRef = state().addKeyframe(layer.id, 'scale', 0.2, -3)!;
    expect(card().layers[0]!.motion?.tracks.find((track) => track.property === 'scale')!.keys[0]!.v).toBe(0.01);
    const fillRef = state().addKeyframe(layer.id, 'fill', 0.1, 'not a color')!;
    expect(card().layers[0]!.motion?.tracks.find((track) => track.property === 'fill')!.keys[0]!.v).toBe('accent');
    state().deleteKeyframes([fillRef]);
    expect(card().layers[0]!.motion?.tracks.some((track) => track.property === 'fill')).toBe(false);

    // Moving the middle key reorders the track and returns the new index.
    const moved = state().updateKeyframe(added!, { time: 2.5, value: 0.25 });
    expect(moved).toEqual({ layerId: layer.id, property: 'opacity', index: 1 });
    expect(card().layers[0]!.motion!.tracks[0]!.keys).toEqual([
      { t: 1.2, v: 1 },
      { t: 2.5, v: 0.25 },
    ]);
    // Time is clamped to the timeline duration.
    const clampedTime = state().updateKeyframe(moved!, { time: 99 })!;
    expect(card().layers[0]!.motion!.tracks[0]!.keys.at(-1)!.t).toBe(3);

    state().setKeyframeEase([clampedTime], 'ease-out');
    expect(card().layers[0]!.motion!.tracks[0]!.keys.at(-1)!.ease).toBe('ease-out');
    state().setKeyframeEase([clampedTime], null);
    expect('ease' in card().layers[0]!.motion!.tracks[0]!.keys.at(-1)!).toBe(false);
    state().setKeyframeEase([clampedTime], 'not-an-easing' as never);
    expect('ease' in card().layers[0]!.motion!.tracks[0]!.keys.at(-1)!).toBe(false);

    expect(state().deleteKeyframes()).toBe(1);
    expect(card().layers[0]!.motion?.tracks.find((track) => track.property === 'opacity')!.keys).toEqual([{ t: 1.2, v: 1 }]);
    expect(scaleRef.index).toBe(0);
    state().setKeySelection([
      { layerId: layer.id, property: 'opacity', index: 0 },
      { layerId: layer.id, property: 'scale', index: 0 },
    ]);
    expect(state().deleteKeyframes()).toBe(2);
    expect(card().layers[0]!.motion).toBeUndefined();
    expect(state().keySelection).toEqual([]);
    expect(state().undo()).toBe(true);
    const restoredTracks = card().layers[0]!.motion?.tracks ?? [];
    expect(restoredTracks.flatMap((track) => track.keys)).toHaveLength(2);
  });

  it('keeps timeline duration at or above motion path points and clamps dock height', () => {
    const layer = state().addLayer('badge');
    state().addKeyframe(layer.id, 'opacity', 0, 1);
    state().setLayerPath(layer.id, {
      points: [
        { t: 0, x: 0, y: 0 },
        { t: 3, x: 40, y: -10 },
      ],
    });
    state().updateCardSettings({ timeline: { duration: 1 } });
    expect(card().timeline?.duration).toBe(3);
    expect(validateCardDoc(card()).success).toBe(true);
    state().updateCardSettings({ timeline: { duration: 6 } });
    expect(card().timeline?.duration).toBe(6);

    expect(state().timelineHeight).toBe(224);
    state().setTimelineHeight(10);
    expect(state().timelineHeight).toBe(140);
    state().setTimelineHeight(999);
    expect(state().timelineHeight).toBe(480);
    state().setTimelineHeight(Number.NaN);
    expect(state().timelineHeight).toBe(224);
  });

  it('applies motion presets to selected layers and expands the timeline rows', () => {
    const a = state().addLayer('badge');
    const b = state().addLayer('text');
    state().setSelection([a.id, b.id]);
    state().setPlayhead(0.5);
    const count = state().applyPresetToSelection('pop');
    expect(count).toBe(2);
    for (const layer of card().layers) {
      const properties = layer.motion?.tracks.map((track) => track.property).sort();
      expect(properties).toEqual(['opacity', 'scale']);
      for (const track of layer.motion!.tracks) {
        for (const key of track.keys) {
          expect(key.t).toBeGreaterThanOrEqual(0.5);
          expect(key.t).toBeLessThanOrEqual(3);
        }
      }
    }
    // Staggered: the second selected layer starts after the first.
    const firstStart = Math.min(...card().layers[0]!.motion!.tracks[0]!.keys.map((key) => key.t));
    const secondStart = Math.min(...card().layers[1]!.motion!.tracks[0]!.keys.map((key) => key.t));
    expect(secondStart).toBeGreaterThan(firstStart);
    state().undo();
    expect(card().layers.every((layer) => layer.motion === undefined)).toBe(true);
    state().toggleTimelineLayer(a.id);
    expect(state().expandedTimelineLayers).toContain(a.id);
  });

  it('keeps loop flags from ambient presets and clears them with one-shot presets', () => {
    const layer = state().addLayer('badge');
    state().setPlayhead(0);
    expect(state().applyPresetToSelection('ring')).toBe(1);
    const ring = card().layers.find((item) => item.id === layer.id)!.motion!;
    expect(ring.tracks.map((track) => track.property).sort()).toEqual(['rotate', 'scale']);
    expect(ring.tracks.every((track) => track.loop === true)).toBe(true);
    expect(card().timeline?.loop).toBe(false);

    state().applyPresetToSelection('marquee');
    const marquee = card().layers.find((item) => item.id === layer.id)!.motion!;
    expect(marquee.tracks.map((track) => track.property).sort()).toEqual(['x', 'y']);
    expect(marquee.tracks.every((track) => track.loop === true)).toBe(true);

    state().applyPresetToSelection('pop');
    const pop = card().layers.find((item) => item.id === layer.id)!.motion!;
    expect(pop.tracks.map((track) => track.property).sort()).toEqual(['opacity', 'scale']);
    expect(pop.tracks.every((track) => track.loop === undefined)).toBe(true);
  });

  it('switches the card font mode between embedded and system', () => {
    expect(card().export?.fonts).toBeUndefined();
    state().updateCardSettings({ export: { fonts: 'system' } });
    expect(card().export?.fonts).toBe('system');
    state().updateCardSettings({ export: { fonts: 'invalid' as never } });
    expect(card().export?.fonts).toBe('system');
    state().updateCardSettings({ export: { fonts: 'embedded' } });
    expect(card().export?.fonts).toBe('embedded');
    expect(state().undo()).toBe(true);
    expect(card().export?.fonts).toBe('system');
  });

  it('overrides and resets theme tokens per theme with undo history', () => {
    expect(state().updateThemeToken('dusk', 'iris', '#ff00aa', 'theme-token:dusk:iris')).toBe(true);
    expect(state().updateThemeToken('dusk', 'iris', '#FF00AB', 'theme-token:dusk:iris')).toBe(true);
    expect(project().themeOverrides.dusk.iris).toBe('#FF00AB');
    expect(state().past.filter((entry) => entry.label === 'Edit theme')).toHaveLength(1);
    expect(state().updateThemeToken('dusk', 'unknown', '#ffffff')).toBe(false);
    expect(state().updateThemeToken('paper', 'violet', 'url(javascript:1)')).toBe(false);
    expect(state().updateThemeToken('paper', 'violet', 'rgb(80, 90, 180)')).toBe(true);
    expect(project().themeOverrides.paper.violet).toBe('rgb(80, 90, 180)');
    state().updateThemeToken('dusk', 'iris', null);
    expect(project().themeOverrides.dusk.iris).toBeUndefined();
    state().resetTheme('paper');
    expect(project().themeOverrides.paper).toEqual({});
    expect(state().undo()).toBe(true);
    expect(project().themeOverrides.paper.violet).toBe('rgb(80, 90, 180)');
  });

  it('remixes style deterministically and undoes in one step', () => {
    state().addLayer('badge');
    state().addLayer('text');
    const snapshot = () => JSON.stringify({ cards: project().cards, themeOverrides: project().themeOverrides, remixSeed: project().remixSeed });
    const before = snapshot();
    const seed = state().remixProject();
    expect(seed).toBe(1);
    expect(project().remixSeed).toBe(1);
    expect(Object.keys(project().themeOverrides.dusk).length).toBeGreaterThan(0);
    expect(Object.keys(project().themeOverrides.paper).length).toBeGreaterThan(0);
    expect(snapshot()).not.toBe(before);
    for (const layer of card().layers) expect(layer.motion?.tracks.length).toBeGreaterThan(0);
    expect(state().past.at(-1)?.label).toBe('Remix project');
    const after = snapshot();
    let seenDifferent = false;
    for (let next = 2; next <= 6; next += 1) {
      state().remixProject(next);
      expect(project().remixSeed).toBe(next);
      if (snapshot() !== after) seenDifferent = true;
    }
    expect(seenDifferent).toBe(true);
    for (let step = 0; step < 6; step += 1) state().undo();
    expect(snapshot()).toBe(before);
  });

  it('creates a starter project from live GitHub data', () => {
    const id = state().createProjectFromStarter({
      username: 'grace',
      snapshot: { ...project().github.snapshot, user: { ...project().github.snapshot.user, login: 'grace', name: 'Grace Hopper' } },
      template: 'portrait',
      theme: 'paper',
      density: 'compact',
      cardSet: 'compact',
      seed: 3,
    });
    expect(state().activeProjectId).toBe(id);
    expect(project().name).toContain('starter');
    const heroIdentity = project().cards[0]!.layers.find((layer) => layer.type === 'identity');
    expect(heroIdentity?.type === 'identity' ? heroIdentity.props.first : '').toBe('Grace');
    expect(heroIdentity?.type === 'identity' ? heroIdentity.props.last : '').toBe('Hopper');
    expect(project().theme).toBe('paper');
    expect(project().github.username).toBe('grace');
    expect(project().remixSeed).toBe(3);
    expect(project().cards.length).toBeGreaterThanOrEqual(6);
    expect(state().playing).toBe(true);
    expect(state().modal).toBeNull();
  });
});
