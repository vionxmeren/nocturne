import './editorChunks';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardDoc } from '@nocturne/core';
import EditorApp from '../src/editor/EditorApp';
import { activeCardOf, resetEditorForTests, useEditorStore } from '../src/editor/store';
import {
  addableProperties,
  buildLayerRows,
  computeRulerTicks,
  formatTickLabel,
  keySpanPercent,
  normalizeRect,
  rectsIntersect,
  resolveTimelineLayout,
  rulerStepFor,
  timeDisplay,
  visibleProperties,
} from '../src/editor/timeline/timelineLayout';

vi.setConfig({ testTimeout: 40_000, hookTimeout: 40_000 });

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  window.dispatchEvent(new Event('resize'));
}

function setElementWidth(width: number) {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get() {
      return width;
    },
  });
  window.dispatchEvent(new Event('resize'));
}

function resetElementWidth() {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get() {
      return 1024;
    },
  });
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetEditorForTests();
  resetElementWidth();
  setViewportWidth(1440);
});

afterEach(() => {
  resetElementWidth();
  vi.restoreAllMocks();
});

describe('timeline layout math', () => {
  it('builds density-aware ruler ticks without colliding labels', () => {
    expect(rulerStepFor(100)).toBe(1);
    expect(rulerStepFor(40)).toBe(2);
    expect(rulerStepFor(0)).toBe(1);
    expect(formatTickLabel(0.5, 0.5)).toBe('0.5s');
    expect(formatTickLabel(2, 1)).toBe('2s');

    const wide = computeRulerTicks(5.2, 636);
    const wideLabels = wide.filter((tick) => tick.major && tick.label).map((tick) => tick.label);
    expect(new Set(wideLabels).size).toBe(wideLabels.length);
    expect(wide.some((tick) => tick.time > 5.2001)).toBe(false);
    // 5.2 is too close to 5 s at this density, so the end label is omitted.
    expect(wideLabels).not.toContain('5.2s');

    const narrow = computeRulerTicks(5.2, 276);
    const end = narrow.find((tick) => Math.abs(tick.time - 5.2) < 1e-6);
    expect(end?.label).toBe('5.2s');
    expect(end?.align).toBe('end');
    const labels = narrow.filter((tick) => tick.major && tick.label).map((tick) => tick.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).not.toContain(undefined as unknown as string);

    expect(computeRulerTicks(0, 400)).toEqual([]);
    expect(computeRulerTicks(3, 0)).toEqual([]);
  });

  it('resolves desktop, tablet and phone layouts', () => {
    expect(resolveTimelineLayout({ width: 840, breakpoint: 'desktop', embedded: false, coarse: false, collapsed: false })).toMatchObject({
      tier: 'full',
      headerFull: true,
      compact: false,
      dense: false,
      leftColumn: 204,
    });
    expect(resolveTimelineLayout({ width: 840, breakpoint: 'desktop', embedded: false, coarse: false, collapsed: true })).toMatchObject({
      tier: 'compact',
      headerFull: false,
    });
    expect(resolveTimelineLayout({ width: 424, breakpoint: 'desktop', embedded: false, coarse: false, collapsed: false })).toMatchObject({
      tier: 'compact',
      headerFull: false,
      compact: true,
      dense: false,
      leftColumn: 152,
    });
    expect(resolveTimelineLayout({ width: 820, breakpoint: 'tablet', embedded: false, coarse: true, collapsed: false })).toMatchObject({
      tier: 'compact',
      leftColumn: 152,
      dense: false,
    });
    expect(resolveTimelineLayout({ width: 390, breakpoint: 'phone', embedded: true, coarse: true, collapsed: false })).toMatchObject({
      tier: 'phone',
      leftColumn: 114,
      dense: true,
    });
    expect(resolveTimelineLayout({ width: 320, breakpoint: 'phone', embedded: true, coarse: true, collapsed: false })).toMatchObject({
      tier: 'phone',
      leftColumn: 108,
    });
    expect(timeDisplay(2.25, 3)).toBe('2.25s / 3.0s');
  });

  it('nests group children under their parent and keeps z-order', () => {
    const doc = {
      layers: [
        { id: 'back', type: 'text', z: 0, x: 0, y: 0, w: 10, h: 10, props: {} },
        { id: 'group', type: 'group', z: 1, x: 0, y: 0, w: 10, h: 10, props: {} },
        { id: 'child-b', type: 'badge', z: 2, x: 0, y: 0, w: 10, h: 10, parentId: 'group', props: {} },
        { id: 'child-a', type: 'badge', z: 3, x: 0, y: 0, w: 10, h: 10, parentId: 'group', props: {} },
        { id: 'top', type: 'icon', z: 4, x: 0, y: 0, w: 10, h: 10, props: {} },
        { id: 'orphan', type: 'badge', z: 5, x: 0, y: 0, w: 10, h: 10, parentId: 'missing', props: {} },
      ],
    } as unknown as CardDoc;
    const rows = buildLayerRows(doc);
    expect(rows.map((row) => [row.layer.id, row.depth])).toEqual([
      ['orphan', 0],
      ['top', 0],
      ['group', 0],
      ['child-a', 1],
      ['child-b', 1],
      ['back', 0],
    ]);
  });

  it('lists visible and addable properties per layer', () => {
    const layer = {
      id: 'badge',
      type: 'badge',
      x: 0,
      y: 0,
      w: 10,
      h: 10,
      props: {},
      motion: { tracks: [{ property: 'scale', keys: [{ t: 0, v: 1 }] }] },
    } as unknown as CardDoc['layers'][number];
    expect(visibleProperties(layer)).toEqual(['opacity', 'scale']);
    expect(addableProperties(layer)).toEqual(['x', 'y', 'rotate', 'fill', 'countUp']);
  });

  it('normalizes and intersects marquee rectangles', () => {
    const box = normalizeRect(50, 80, 10, 20);
    expect(box).toEqual({ left: 10, top: 20, right: 50, bottom: 80 });
    expect(rectsIntersect(box, { left: 40, top: 70, right: 60, bottom: 90 })).toBe(true);
    expect(rectsIntersect(box, { left: 51, top: 20, right: 60, bottom: 80 })).toBe(false);
  });
});

describe('timeline header, settings and popovers', () => {
  it('switches from the full desktop header to compact settings and keeps actions reachable', async () => {
    render(<EditorApp />);
    const dock = screen.getByTestId('timeline-dock');
    expect(dock).toHaveAttribute('data-tier', 'full');
    expect(screen.getByTestId('timeline-duration-input')).toBeInTheDocument();
    expect(screen.getByTestId('timeline-preset-button')).toBeInTheDocument();
    expect(screen.getByTestId('timeline-collapse-button')).toBeInTheDocument();

    act(() => setElementWidth(500));
    await waitFor(() => expect(dock).toHaveAttribute('data-tier', 'compact'));
    expect(screen.queryByTestId('timeline-duration-input')).toBeNull();
    expect(screen.queryByTestId('timeline-preset-button')).toBeNull();
    expect(screen.getByTestId('timeline-collapse-button')).toBeInTheDocument();
    expect(screen.getByTestId('timeline-settings-button')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('timeline-settings-button'));
    const popover = screen.getByTestId('timeline-settings-popover');
    const durationInput = within(popover).getByTestId('timeline-duration-input');
    fireEvent.focus(durationInput);
    fireEvent.change(durationInput, { target: { value: '6' } });
    fireEvent.blur(durationInput);
    expect(card().timeline?.duration).toBe(6);

    fireEvent.click(within(popover).getByTestId('timeline-speed-2'));
    expect(state().playbackSpeed).toBe(2);

    const staticSwitch = within(popover).getByRole('switch', { name: 'Static' });
    fireEvent.click(staticSwitch);
    expect(state().staticPreview).toBe(true);
    expect(staticSwitch).toBeChecked();

    const snapSwitch = within(popover).getByRole('switch', { name: 'Snap' });
    expect(snapSwitch).toBeChecked();
    fireEvent.click(snapSwitch);
    expect(state().snapEnabled).toBe(false);

    fireEvent.click(within(popover).getByRole('button', { name: 'Zoom timeline in' }));
    expect(state().timelineZoom).toBe(1.25);
    fireEvent.click(within(popover).getByRole('button', { name: /Fit timeline/ }));
    expect(state().timelineZoom).toBe(1);

    expect(within(popover).getByTestId('timeline-preset-button')).toBeDisabled();
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
      state().selectLayer(layerId, 'replace');
    });
    await waitFor(() => expect(within(popover).getByTestId('timeline-preset-button')).toBeEnabled());
    fireEvent.click(within(popover).getByTestId('timeline-preset-button'));
    fireEvent.click(within(popover).getByRole('menuitem', { name: 'Fade' }));
    await waitFor(() => expect(screen.queryByTestId('timeline-settings-popover')).toBeNull());
    expect(card().layers[0]!.motion?.tracks.map((track) => track.property)).toEqual(['opacity']);
  });

  it('keeps Loop in sync, edits header duration without spinners and collapses cleanly', async () => {
    render(<EditorApp />);
    act(() => state().addLayer('badge'));
    const dock = screen.getByTestId('timeline-dock');
    const loop = within(dock).getByRole('button', { name: 'Loop' });
    fireEvent.click(loop);
    expect(card().timeline?.loop).toBe(true);
    expect(loop).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(loop);
    expect(card().timeline?.loop).toBe(false);
    expect(loop).toHaveAttribute('aria-pressed', 'false');

    const duration = within(dock).getByTestId('timeline-duration-input');
    expect(duration).not.toHaveAttribute('type', 'number');
    fireEvent.focus(duration);
    fireEvent.keyDown(duration, { key: 'ArrowUp' });
    fireEvent.blur(duration);
    expect(card().timeline?.duration).toBe(3.1);
    fireEvent.focus(duration);
    fireEvent.change(duration, { target: { value: '5' } });
    fireEvent.keyDown(duration, { key: 'Enter' });
    expect(card().timeline?.duration).toBe(5);
    expect(screen.getByTestId('timeline-time')).toHaveTextContent('/ 5.0s');

    // Static preview and Snap live in the settings popover on the full header too.
    fireEvent.click(screen.getByTestId('timeline-time'));
    const popover = screen.getByTestId('timeline-settings-popover');
    expect(within(popover).queryByTestId('timeline-duration-input')).toBeNull();
    fireEvent.click(within(popover).getByRole('switch', { name: 'Static' }));
    expect(state().staticPreview).toBe(true);
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('timeline-settings-popover')).toBeNull());

    fireEvent.click(within(dock).getByTestId('timeline-collapse-button'));
    expect(dock).toHaveAttribute('data-open', 'false');
    expect(screen.queryByTestId('timeline-scroll')).toBeNull();
    expect(within(dock).getByTestId('timeline-collapse-button')).toBeVisible();
    fireEvent.click(within(dock).getByTestId('timeline-collapse-button'));
    expect(dock).toHaveAttribute('data-open', 'true');
  });

  it('exposes presets from the compact header menu as menuitems', () => {
    render(<EditorApp />);
    act(() => setElementWidth(500));
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
      state().selectLayer(layerId, 'replace');
    });
    fireEvent.click(screen.getByTestId('timeline-settings-button'));
    const popover = screen.getByTestId('timeline-settings-popover');
    fireEvent.click(within(popover).getByTestId('timeline-preset-button'));
    expect(within(popover).getByRole('menu', { name: 'Motion presets' })).toBeInTheDocument();
    fireEvent.click(within(popover).getByRole('menuitem', { name: 'Pop' }));
    expect(card().layers[0]!.motion?.tracks.map((track) => track.property).sort()).toEqual(['opacity', 'scale']);
    expect(state().expandedTimelineLayers).toContain(layerId);
  });

  it('aligns every header control on one row and the settings popover into playback and behavior sections', async () => {
    render(<EditorApp />);
    const dock = screen.getByTestId('timeline-dock');
    const header = screen.getByTestId('timeline-header');
    const transport = within(header).getByRole('group', { name: 'Playback controls' });
    expect(transport.className).toContain('gap-0.5');
    expect(within(transport).getByTestId('timeline-play').className).toContain('rounded-lg');
    for (const control of [
      within(header).getByRole('button', { name: 'Loop' }),
      screen.getByTestId('timeline-time'),
      screen.getByTestId('timeline-preset-button'),
    ]) {
      expect(control.className).toContain('h-8');
      expect(control.className).toContain('rounded-lg');
    }
    expect(within(header).getByRole('button', { name: /Speed/ })).toHaveTextContent('1x');
    const playback = within(header).getByRole('group', { name: 'Playback' });
    const duration = within(playback).getByTestId('timeline-duration-input');
    expect(duration.parentElement?.textContent).toContain('s');
    expect(within(header).getByText('Duration', { selector: 'span[aria-hidden="true"]' })).toBeInTheDocument();
    expect(within(header).getByText('Speed', { selector: 'span[aria-hidden="true"]' })).toBeInTheDocument();
    const zoom = within(header).getByRole('group', { name: 'Timeline zoom' });
    expect(within(zoom).getByRole('button', { name: /Fit timeline/ })).toHaveTextContent('100%');
    expect(within(header).getByRole('button', { name: 'Motion presets' })).toHaveAttribute('title', 'Select a layer to apply a motion preset');
    expect(screen.getByTestId('timeline-time')).toHaveTextContent('0.00s / 3.0s');

    // Full header settings popover: playback summary, behavior rows and hint.
    fireEvent.click(screen.getByTestId('timeline-time'));
    const fullPopover = screen.getByTestId('timeline-settings-popover');
    expect(fullPopover).toHaveAttribute('data-tier', 'full');
    expect(within(fullPopover).getByText('Playback')).toBeInTheDocument();
    expect(within(fullPopover).getByText('Behavior')).toBeInTheDocument();
    expect(within(fullPopover).getByText('Zoom')).toBeInTheDocument();
    expect(within(fullPopover).getByText('3.0s')).toBeInTheDocument();
    expect(within(fullPopover).getByText('1x')).toBeInTheDocument();
    expect(within(fullPopover).getByText('100%')).toBeInTheDocument();
    expect(within(fullPopover).getByText('Freezes the preview on the final frame')).toBeInTheDocument();
    expect(within(fullPopover).getByText('Click a lane to add a keyframe', { exact: false })).toBeInTheDocument();
    expect(fullPopover.textContent).toContain('3.0s · 1x · 100%');
    fireEvent.keyDown(document, { key: 'Escape' });

    // Compact popover owns playback controls and keeps section labels.
    act(() => setElementWidth(500));
    await waitFor(() => expect(dock).toHaveAttribute('data-tier', 'compact'));
    fireEvent.click(screen.getByTestId('timeline-settings-button'));
    const compactPopover = screen.getByTestId('timeline-settings-popover');
    expect(within(compactPopover).getByText('Playback')).toBeInTheDocument();
    expect(within(compactPopover).getByText('Behavior')).toBeInTheDocument();
    expect(within(compactPopover).getByRole('group', { name: 'Speed' })).toBeInTheDocument();
    expect(within(compactPopover).getByRole('button', { name: /Fit timeline/ })).toHaveTextContent('100%');
    expect(within(compactPopover).getByTestId('timeline-duration-input').parentElement?.textContent).toContain('s');
  });
});

describe('timeline ruler, tracks and keyframes', () => {
  it('steps and scrubs with the ruler keyboard and pointer, with a time bubble', () => {
    render(<EditorApp />);
    act(() => state().addLayer('badge'));
    const ruler = screen.getByTestId('timeline-ruler');
    expect(ruler).toHaveAttribute('role', 'slider');
    expect(ruler).toHaveAttribute('aria-valuetext', '0.00s / 3.0s');

    fireEvent.keyDown(ruler, { key: 'ArrowRight' });
    expect(state().playhead).toBe(0.05);
    fireEvent.keyDown(ruler, { key: 'ArrowRight', shiftKey: true });
    expect(state().playhead).toBe(0.3);
    fireEvent.keyDown(ruler, { key: 'PageUp' });
    expect(state().playhead).toBe(0.8);
    fireEvent.keyDown(ruler, { key: ',' });
    expect(state().playhead).toBe(0.75);
    fireEvent.keyDown(ruler, { key: '.' });
    expect(state().playhead).toBe(0.8);
    fireEvent.keyDown(ruler, { key: 'End' });
    expect(state().playhead).toBe(3);
    fireEvent.keyDown(ruler, { key: 'Home' });
    expect(state().playhead).toBe(0);
    fireEvent.keyDown(ruler, { key: 'PageDown' });
    expect(state().playhead).toBe(0);

    fireEvent.pointerDown(ruler, { button: 0, pointerType: 'mouse', clientX: 512, pointerId: 7 });
    expect(state().playhead).toBe(1.5);
    expect(screen.getByTestId('timeline-time-bubble')).toHaveTextContent('1.50s');
    expect(screen.getByTestId('timeline-live')).toHaveTextContent('1.50s');
    fireEvent.pointerMove(window, { pointerId: 7, clientX: 768 });
    expect(state().playhead).toBe(2.25);
    fireEvent.pointerUp(window, { pointerId: 7, clientX: 768 });
    expect(screen.queryByTestId('timeline-time-bubble')).toBeNull();
    expect(screen.getByTestId('timeline-time')).toHaveTextContent('2.25s / 3.0s');
    expect(ruler).toHaveAttribute('aria-valuenow', '2.25');
  });

  it('adds properties, removes tracks, filters to selected layers and collapses all', async () => {
    render(<EditorApp />);
    let a = '';
    let b = '';
    act(() => {
      a = state().addLayer('badge').id;
      b = state().addLayer('text').id;
    });
    // Expanding always shows Opacity even when no track exists yet.
    fireEvent.click(screen.getByTestId(`timeline-expand-${a}`));
    expect(screen.getByTestId(`timeline-track-${a}-opacity`)).toBeInTheDocument();
    expect(screen.queryByTestId(`timeline-key-${a}-opacity-0`)).toBeNull();
    expect(screen.queryByTestId(`timeline-track-${a}-x`)).toBeNull();

    fireEvent.click(screen.getByTestId(`timeline-add-key-${a}-opacity`));
    expect(screen.getByTestId(`timeline-key-${a}-opacity-0`)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId(`timeline-add-property-${a}`));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'X' }));
    expect(screen.getByTestId(`timeline-track-${a}-x`)).toBeInTheDocument();
    expect(screen.getByTestId(`timeline-key-${a}-x-0`)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId(`timeline-remove-track-${a}-x`));
    expect(screen.queryByTestId(`timeline-track-${a}-x`)).toBeNull();
    expect(screen.queryByTestId(`timeline-key-${a}-x-0`)).toBeNull();

    // Selected-only filter.
    act(() => state().selectLayer(a, 'replace'));
    const filter = screen.getByTestId('timeline-filter-selected');
    fireEvent.click(filter);
    expect(filter).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId(`timeline-layer-${a}`)).toBeInTheDocument();
    expect(screen.queryByTestId(`timeline-layer-${b}`)).toBeNull();
    act(() => state().clearSelection());
    expect(screen.getByTestId('timeline-filter-empty')).toBeInTheDocument();
    fireEvent.click(filter);
    expect(screen.getByTestId(`timeline-layer-${b}`)).toBeInTheDocument();

    // Expand all then collapse all from the tracks header.
    const toggleAll = screen.getByTestId('timeline-toggle-all');
    fireEvent.click(toggleAll);
    expect(screen.getByTestId(`timeline-track-${b}-opacity`)).toBeInTheDocument();
    fireEvent.click(toggleAll);
    expect(screen.queryByTestId(`timeline-track-${b}-opacity`)).toBeNull();
    expect(screen.queryByTestId(`timeline-track-${a}-opacity`)).toBeNull();
  });

  it('adds keys on a plain lane click and selects with a marquee drag', () => {
    render(<EditorApp />);
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
    });
    fireEvent.click(screen.getByTestId(`timeline-expand-${layerId}`));
    const lane = screen.getByTestId(`timeline-lane-${layerId}-opacity`);
    // Plain click adds a key at the snapped time.
    fireEvent.pointerDown(lane, { button: 0, pointerType: 'mouse', clientX: 512, clientY: 200, pointerId: 1 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 512, clientY: 200 });
    expect(card().layers[0]!.motion?.tracks[0]?.keys).toEqual([{ t: 1.5, v: 1 }]);
    expect(state().keySelection).toHaveLength(1);

    // Add a second key, then clear selection and marquee over both.
    act(() => {
      state().addKeyframe(layerId, 'opacity', 2.5, 0.2);
    });
    act(() => state().setKeySelection([]));
    fireEvent.pointerDown(lane, { button: 0, pointerType: 'mouse', clientX: 20, clientY: 20, pointerId: 2 });
    fireEvent.pointerMove(window, { pointerId: 2, clientX: 900, clientY: 500 });
    expect(screen.getByTestId('timeline-marquee')).toBeInTheDocument();
    fireEvent.pointerUp(window, { pointerId: 2, clientX: 900, clientY: 500 });
    expect(screen.queryByTestId('timeline-marquee')).toBeNull();
    expect(state().keySelection).toHaveLength(2);
    expect(screen.getByTestId('keyframe-bar')).toHaveTextContent('2 keyframes selected');
  });

  it('drags keys with a live tooltip, snapping, Alt bypass, single undo and Escape cancel', () => {
    render(<EditorApp />);
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
      state().addKeyframe(layerId, 'opacity', 0, 1);
      state().addKeyframe(layerId, 'opacity', 1.5, 0);
    });
    fireEvent.click(screen.getByTestId(`timeline-expand-${layerId}`));
    const key = screen.getByTestId(`timeline-key-${layerId}-opacity-0`);
    const keys = () => card().layers[0]!.motion!.tracks[0]!.keys;
    const historyBefore = state().past.length;

    fireEvent.pointerDown(key, { button: 0, pointerType: 'mouse', clientX: 100, pointerId: 3 });
    fireEvent.pointerMove(window, { pointerId: 3, clientX: 130 });
    const tooltip = screen.getByTestId('timeline-drag-tooltip');
    expect(tooltip).toHaveTextContent('Opacity');
    expect(keys()[0]!.t).toBeCloseTo(0.1, 3);
    // Alt bypasses the 0.05 s grid snap and keeps the raw time.
    fireEvent.pointerMove(window, { pointerId: 3, clientX: 130, altKey: true });
    expect(keys()[0]!.t).toBeCloseTo(0.11, 3);
    fireEvent.pointerMove(window, { pointerId: 3, clientX: 130 });
    fireEvent.pointerUp(window, { pointerId: 3, clientX: 130 });
    expect(screen.queryByTestId('timeline-drag-tooltip')).toBeNull();
    expect(keys()[0]!.t).toBeCloseTo(0.1, 3);
    expect(state().past.length).toBe(historyBefore + 1);

    // Escape cancels an in-flight drag and restores the key time.
    const movedKey = screen.getByTestId(`timeline-key-${layerId}-opacity-0`);
    fireEvent.pointerDown(movedKey, { button: 0, pointerType: 'mouse', clientX: 100, pointerId: 4 });
    fireEvent.pointerMove(window, { pointerId: 4, clientX: 200 });
    expect(keys()[0]!.t).toBeCloseTo(0.45, 3);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(keys()[0]!.t).toBeCloseTo(0.1, 3);
    expect(screen.queryByTestId('timeline-drag-tooltip')).toBeNull();
    fireEvent.pointerUp(window, { pointerId: 4, clientX: 200 });
    expect(state().past.length).toBe(historyBefore + 1);
  });

  it('edits time, value, easing and curve in the key editor, and duplicates or deletes keys', async () => {
    render(<EditorApp />);
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
      state().addKeyframe(layerId, 'opacity', 0, 1);
      state().addKeyframe(layerId, 'opacity', 2, 0.5);
    });
    fireEvent.click(screen.getByTestId(`timeline-expand-${layerId}`));
    fireEvent.click(screen.getByTestId(`timeline-key-${layerId}-opacity-0`));
    const bar = screen.getByTestId('keyframe-bar');
    const time = within(bar).getByTestId('keyframe-time-input');
    fireEvent.focus(time);
    fireEvent.change(time, { target: { value: '0.5' } });
    fireEvent.keyDown(time, { key: 'Enter' });
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.t).toBe(0.5);
    expect(state().playhead).toBe(0.5);

    const value = within(bar).getByLabelText('Value');
    fireEvent.focus(value);
    fireEvent.change(value, { target: { value: '0.4' } });
    fireEvent.blur(value);
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.v).toBe(0.4);

    // Curve popover holds the four bezier fields behind the Curve button.
    fireEvent.click(within(bar).getByTestId('timeline-curve-button'));
    const curve = screen.getByTestId('curve-editor');
    const x1 = within(curve).getByTestId('curve-x1');
    fireEvent.focus(x1);
    fireEvent.change(x1, { target: { value: '0.2' } });
    fireEvent.blur(x1);
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.ease).toContain('cubic-bezier(0.2');
    fireEvent.click(within(curve).getByRole('button', { name: 'Reset curve' }));
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.ease).toBeUndefined();
    fireEvent.click(within(curve).getByRole('button', { name: 'Close' }));
    expect(screen.queryByTestId('curve-editor')).toBeNull();

    // Delete the selected key.
    const selectedRef = state().keySelection[0]!;
    fireEvent.click(within(bar).getByRole('button', { name: 'Delete keyframes' }));
    expect(card().layers[0]!.motion!.tracks[0]!.keys).toHaveLength(1);
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.t).toBe(2);
    expect(selectedRef.property).toBe('opacity');

    // Multi-selection: bulk easing, duplicate and delete.
    fireEvent.click(screen.getByTestId(`timeline-add-key-${layerId}-opacity`));
    act(() =>
      state().setKeySelection([
        { layerId, property: 'opacity', index: 0 },
        { layerId, property: 'opacity', index: 1 },
      ]),
    );
    const multi = screen.getByTestId('keyframe-bar');
    expect(multi).toHaveTextContent('2 keyframes selected');
    fireEvent.click(within(multi).getByRole('button', { name: 'Duplicate keyframes' }));
    expect(card().layers[0]!.motion!.tracks[0]!.keys.length).toBeGreaterThan(2);
    const afterDuplicate = card().layers[0]!.motion!.tracks[0]!.keys.length;
    fireEvent.click(within(screen.getByTestId('keyframe-bar')).getByRole('button', { name: 'Delete keyframes' }));
    expect(card().layers[0]!.motion!.tracks[0]!.keys.length).toBeLessThan(afterDuplicate);
  });

  it('offers context menus for keys and lanes with duplicate, easing and remove track', () => {
    render(<EditorApp />);
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
      state().addKeyframe(layerId, 'opacity', 0, 1);
    });
    fireEvent.click(screen.getByTestId(`timeline-expand-${layerId}`));
    const key = screen.getByTestId(`timeline-key-${layerId}-opacity-0`);
    fireEvent.contextMenu(key, { clientX: 200, clientY: 200 });
    const menu = screen.getByTestId('timeline-context-menu');
    expect(menu).toHaveAttribute('role', 'menu');
    fireEvent.click(within(menu).getByTestId('timeline-menu-duplicate'));
    expect(card().layers[0]!.motion!.tracks[0]!.keys).toHaveLength(2);

    const copy = screen.getByTestId(`timeline-key-${layerId}-opacity-1`);
    fireEvent.contextMenu(copy, { clientX: 220, clientY: 220 });
    fireEvent.click(within(screen.getByTestId('timeline-context-menu')).getByRole('menuitem', { name: 'Ease in out' }));
    expect(card().layers[0]!.motion!.tracks[0]!.keys[1]!.ease).toBe('ease-in-out');

    fireEvent.contextMenu(copy, { clientX: 220, clientY: 220 });
    fireEvent.click(within(screen.getByTestId('timeline-context-menu')).getByTestId('timeline-menu-delete'));
    expect(card().layers[0]!.motion!.tracks[0]!.keys).toHaveLength(1);

    const lane = screen.getByTestId(`timeline-lane-${layerId}-opacity`);
    fireEvent.contextMenu(lane, { clientX: 500, clientY: 300 });
    fireEvent.click(within(screen.getByTestId('timeline-context-menu')).getByTestId('timeline-menu-add-key'));
    expect(card().layers[0]!.motion!.tracks[0]!.keys).toHaveLength(2);

    fireEvent.contextMenu(lane, { clientX: 500, clientY: 300 });
    fireEvent.click(within(screen.getByTestId('timeline-context-menu')).getByTestId('timeline-menu-remove-track'));
    expect(card().layers[0]!.motion).toBeUndefined();
  });

  it('nudges selected keys with arrows, steps with keyboard while the timeline is focused and keeps timeline selection scoped', () => {
    render(<EditorApp />);
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
      state().addKeyframe(layerId, 'opacity', 1, 1);
      state().setKeySelection([{ layerId, property: 'opacity', index: 0 }]);
      state().clearSelection();
    });
    const dock = screen.getByTestId('timeline-dock');
    fireEvent.click(screen.getByTestId(`timeline-expand-${layerId}`));
    fireEvent.keyDown(screen.getByTestId(`timeline-key-${layerId}-opacity-0`), { key: 'ArrowRight' });
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.t).toBe(1.05);
    fireEvent.keyDown(screen.getByTestId(`timeline-key-${layerId}-opacity-0`), { key: 'ArrowLeft', shiftKey: true });
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.t).toBe(0.8);

    // Ctrl/Cmd + A inside the timeline selects keyframes instead of layers.
    fireEvent.keyDown(dock, { key: 'a', ctrlKey: true });
    expect(state().keySelection).toHaveLength(1);
    expect(state().selectedLayerIds).toHaveLength(0);
    // The key button exposes an accessible context menu entry point.
    const keyButton = screen.getByTestId(`timeline-key-${layerId}-opacity-0`);
    fireEvent.keyDown(keyButton, { key: 'ContextMenu' });
    expect(screen.getByTestId('timeline-context-menu')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('timeline-context-menu')).toBeNull();
  });
});

describe('timeline height, empty state and phone sheet', () => {
  it('shows the empty state with onboarding hint and keeps the resize separator keyboard accessible', () => {
    render(<EditorApp />);
    expect(screen.getByTestId('timeline-empty')).toHaveTextContent('No layers to animate yet.');
    expect(screen.getByTestId('timeline-empty')).toHaveTextContent('Click a lane to add a keyframe');
    const handle = screen.getByTestId('timeline-resize-handle');
    expect(handle).toHaveAttribute('role', 'separator');
    expect(handle).toHaveAttribute('aria-orientation', 'horizontal');
    expect(handle).toHaveAttribute('aria-valuenow', '224');
    expect(handle).toHaveAttribute('aria-valuemin', '140');
    expect(handle).toHaveAttribute('aria-valuemax', '480');
    expect(handle).toHaveAttribute('tabindex', '0');
    // The resize strip sits above the timeline border so it never overlaps the header controls.
    expect(handle.className).toContain('-top-1.5');

    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    expect(state().timelineHeight).toBe(236);
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    expect(state().timelineHeight).toBe(224);
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(state().timelineHeight).toBe(140);
    fireEvent.keyDown(handle, { key: 'End' });
    expect(state().timelineHeight).toBe(480);
    fireEvent.doubleClick(handle);
    expect(state().timelineHeight).toBe(224);

    fireEvent.pointerDown(handle, { button: 0, pointerType: 'mouse', clientY: 500, pointerId: 9 });
    fireEvent.pointerMove(window, { pointerId: 9, clientY: 450 });
    fireEvent.pointerUp(window, { pointerId: 9, clientY: 450 });
    expect(state().timelineHeight).toBe(274);
  });

  it('renders the embedded phone header with two-row compact settings and a wrapping key editor', async () => {
    setViewportWidth(390);
    render(<EditorApp />);
    act(() => state().addLayer('badge'));
    fireEvent.click(screen.getByRole('button', { name: 'Timeline' }));
    const sheet = await screen.findByTestId('bottom-sheet');
    const dock = within(sheet).getByTestId('timeline-dock');
    expect(dock).toHaveAttribute('data-tier', 'phone');
    expect(dock.getAttribute('style') ?? '').not.toContain('height');
    expect(within(dock).queryByTestId('timeline-collapse-button')).toBeNull();
    expect(within(dock).getByRole('button', { name: 'Loop' })).toBeInTheDocument();
    expect(within(dock).getByTestId('timeline-settings-button')).toBeInTheDocument();

    fireEvent.click(within(dock).getByTestId('timeline-expand-badge'));
    fireEvent.click(within(dock).getByTestId('timeline-add-key-badge-opacity'));
    const bar = screen.getByTestId('keyframe-bar');
    expect(bar.className).toContain('flex-col');
    expect(within(bar).getByTestId('keyframe-time-input')).toBeInTheDocument();

    fireEvent.click(within(dock).getByTestId('timeline-settings-button'));
    const popover = screen.getByTestId('timeline-settings-popover');
    expect(within(popover).getByTestId('timeline-duration-input')).toBeInTheDocument();
    expect(within(popover).getByRole('group', { name: 'Speed' })).toBeInTheDocument();
    expect(within(popover).queryByText('Click a lane to add a keyframe', { exact: false })).toBeNull();

    act(() => setViewportWidth(320));
    await waitFor(() => expect(screen.getByTestId('timeline-dock')).toHaveAttribute('data-tier', 'phone'));
  });
});

describe('timeline lane detail', () => {
  it('computes key range spans for range bands', () => {
    expect(keySpanPercent([1, 0.5, 2.5], 5)).toEqual({ start: 10, end: 50 });
    expect(keySpanPercent([2], 5)).toBeNull();
    expect(keySpanPercent([1, 1], 5)).toBeNull();
    expect(keySpanPercent([0, 10], 5)).toEqual({ start: 0, end: 100 });
    expect(keySpanPercent([0, 1], 0)).toBeNull();
  });

  it('adds ruler progress, tick metadata and a clean playhead knob', () => {
    render(<EditorApp />);
    act(() => {
      state().addLayer('badge');
      state().setPlayhead(1.5);
    });
    const ruler = screen.getByTestId('timeline-ruler');
    const progress = within(ruler).getByTestId('timeline-ruler-progress');
    expect(progress.style.width).toBe('50%');
    expect(progress.className).toContain('bg-primary/65');
    const ticks = ruler.querySelectorAll('[data-ruler-tick]');
    expect(ticks.length).toBeGreaterThan(2);
    expect(ruler.querySelectorAll('[data-ruler-tick="major"]').length).toBeGreaterThan(1);
    const knob = within(ruler).getByTestId('timeline-playhead-knob');
    expect(knob.className).toContain('size-3');
    expect(knob.children).toHaveLength(0);
    expect(screen.getByTestId('timeline-playhead').className).toContain('shadow-');
  });

  it('draws depth rails, key pills, range bands, framed values and selection markers', () => {
    render(<EditorApp />);
    let groupId = '';
    let childId = '';
    act(() => {
      const first = state().addLayer('badge');
      const second = state().addLayer('text');
      childId = first.id;
      state().setSelection([first.id, second.id]);
      groupId = state().groupLayers()!;
      state().addKeyframe(childId, 'opacity', 0, 1);
      state().addKeyframe(childId, 'opacity', 1.5, 0.2);
      state().selectLayer(childId, 'replace');
    });
    expect(groupId).toBeTruthy();
    const badgeRow = screen.getByTestId(`timeline-layer-row-${childId}`);
    expect(badgeRow.querySelectorAll('[data-depth-rail]').length).toBe(1);
    expect(badgeRow.querySelector('[data-depth-rail="0"]')).toBeTruthy();
    expect(within(badgeRow).getByTestId(`timeline-layer-keys-${childId}`)).toHaveTextContent('2');
    const summaryLane = screen.getByTestId(`timeline-summary-lane-${childId}`);
    expect(summaryLane.querySelectorAll('[class*="rotate-45"]').length).toBe(2);
    expect(summaryLane.querySelector('[class*="bg-primary/35"]')).toBeTruthy();
    const tracksHeader = screen.getByTestId('timeline-tracks-header');
    expect(within(tracksHeader).getByTestId('timeline-tracks-count')).toBeInTheDocument();
    expect(within(tracksHeader).getByText('Tracks')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId(`timeline-expand-${childId}`));
    act(() => state().setKeySelection([{ layerId: childId, property: 'opacity', index: 0 }]));
    const lane = screen.getByTestId(`timeline-lane-${childId}-opacity`);
    expect(lane.className).toContain('hover:bg-');
    expect(lane.querySelector('[class*="ring-primary/10"]')).toBeTruthy();
    const key0 = screen.getByTestId(`timeline-key-${childId}-opacity-0`);
    const key1 = screen.getByTestId(`timeline-key-${childId}-opacity-1`);
    expect(key0).toHaveAttribute('data-key-selected', 'true');
    expect(key0.querySelector('[class*="rotate-45"]')?.className).toContain('size-3');
    expect(key1).toHaveAttribute('data-key-selected', 'false');
    expect(key1).toHaveAttribute('data-key-eased', 'false');
    expect(key1.className).toContain('group/key');
    const trackRow = screen.getByTestId(`timeline-track-${childId}-opacity`);
    expect(trackRow.querySelectorAll('[data-depth-rail]').length).toBe(1);
    expect(trackRow.querySelector('[class*="bg-card/60"]')?.textContent).toBe('1');
    const addProperty = screen.getByTestId(`timeline-add-property-${childId}`);
    expect(addProperty.className).toContain('border-dashed');
  });

  it('styles the timeline context menu with icon chips, time chip and menu sections', () => {
    render(<EditorApp />);
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
      state().addKeyframe(layerId, 'opacity', 0, 1);
    });
    fireEvent.click(screen.getByTestId(`timeline-expand-${layerId}`));
    fireEvent.contextMenu(screen.getByTestId(`timeline-key-${layerId}-opacity-0`));
    const menu = screen.getByTestId('timeline-context-menu');
    expect(menu.className).toContain('rounded-2xl');
    expect(menu.querySelector('[data-menu-section]')).toHaveTextContent('Easing');
    expect(within(menu).getByTestId('timeline-menu-duplicate').querySelector('svg')).toBeTruthy();
    expect(within(menu).getByTestId('timeline-menu-delete').className).toContain('text-destructive');
    expect(within(menu).getByRole('menuitem', { name: 'Ease in out' })).toBeInTheDocument();

    fireEvent.contextMenu(screen.getByTestId(`timeline-lane-${layerId}-opacity`), { clientX: 500, clientY: 300 });
    const laneMenu = screen.getByTestId('timeline-context-menu');
    expect(within(laneMenu).getByTestId('timeline-menu-add-key')).toHaveTextContent(/\d+\.\d{2}s/);
    expect(within(laneMenu).getByTestId('timeline-menu-remove-track')).toBeInTheDocument();
  });
});

describe('timeline key editor and curve popover', () => {
  it('groups single key fields, shows key position and applies curve presets', () => {
    render(<EditorApp />);
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
      state().addKeyframe(layerId, 'opacity', 0, 1);
      state().addKeyframe(layerId, 'opacity', 1.5, 0.2);
    });
    fireEvent.click(screen.getByTestId(`timeline-expand-${layerId}`));
    fireEvent.click(screen.getByTestId(`timeline-key-${layerId}-opacity-0`));
    const bar = screen.getByTestId('keyframe-bar');
    expect(bar).toHaveAttribute('data-selection', 'single');
    expect(within(bar).getByTestId('key-editor-title')).toHaveTextContent('badge');
    expect(within(bar).getByTestId('key-editor-title')).toHaveTextContent('Opacity');
    expect(within(bar).getByTestId('key-editor-position-tag')).toHaveTextContent('Key 1 of 2');
    expect(within(bar).getByText('Time', { selector: 'span[aria-hidden="true"]' })).toBeInTheDocument();
    expect(within(bar).getByText('Value', { selector: 'span[aria-hidden="true"]' })).toBeInTheDocument();
    expect(within(bar).getByText('Easing', { selector: 'span[aria-hidden="true"]' })).toBeInTheDocument();

    fireEvent.click(within(bar).getByTestId('timeline-curve-button'));
    expect(within(bar).getByTestId('timeline-curve-button')).toHaveAttribute('aria-expanded', 'true');
    const curve = screen.getByTestId('curve-editor');
    expect(within(curve).getByTestId('curve-preview')).toBeInTheDocument();
    expect(within(curve).getByText('Presets')).toBeInTheDocument();
    expect(within(curve).getByText('Start handle')).toBeInTheDocument();
    expect(within(curve).getByText('End handle')).toBeInTheDocument();
    expect(within(curve).getByTestId('curve-value')).toHaveTextContent('cubic-bezier(0, 0, 1, 1)');
    const presets = curve.querySelectorAll('[data-preset]');
    expect(presets).toHaveLength(8);
    expect(curve.querySelector('[data-preset="linear"]')).toHaveAttribute('aria-pressed', 'true');
    expect(within(curve).getByRole('button', { name: 'Ease in' })).toHaveAttribute('title', 'Ease in');

    fireEvent.click(curve.querySelector('[data-preset="ease-in"]')!);
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.ease).toBe('ease-in');
    expect(curve.querySelector('[data-preset="ease-in"]')).toHaveAttribute('aria-pressed', 'true');
    expect(curve.querySelector('[data-preset="linear"]')).toHaveAttribute('aria-pressed', 'false');
    expect(within(curve).getByTestId('curve-value')).toHaveTextContent('cubic-bezier(0.42, 0, 1, 1)');
    expect(within(curve).getByTestId('curve-x1')).toHaveValue('0.42');
  });

  it('shows bulk controls and a mixed easing state for multi-selection', async () => {
    render(<EditorApp />);
    let layerId = '';
    act(() => {
      layerId = state().addLayer('badge').id;
      state().addKeyframe(layerId, 'opacity', 0, 1, 'ease-in');
      state().addKeyframe(layerId, 'opacity', 1.5, 0.2);
    });
    fireEvent.click(screen.getByTestId(`timeline-expand-${layerId}`));
    act(() =>
      state().setKeySelection([
        { layerId, property: 'opacity', index: 0 },
        { layerId, property: 'opacity', index: 1 },
      ]),
    );
    const bar = screen.getByTestId('keyframe-bar');
    expect(bar).toHaveAttribute('data-selection', 'multi');
    expect(within(bar).getByText('Multiple')).toBeInTheDocument();
    expect(within(bar).getByTestId('key-editor-title')).toHaveTextContent('2 keyframes selected');
    const easing = within(bar).getByRole('button', { name: 'Easing' });
    expect(easing).toHaveTextContent('Mixed');
    fireEvent.click(easing);
    fireEvent.click(await screen.findByRole('option', { name: 'Ease out' }));
    expect(card().layers[0]!.motion!.tracks[0]!.keys.map((key) => key.ease)).toEqual(['ease-out', 'ease-out']);
    const freshBar = screen.getByTestId('keyframe-bar');
    expect(within(freshBar).getByText('Ease out')).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Duplicate keyframes' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Delete keyframes' })).toBeInTheDocument();
  });
});
