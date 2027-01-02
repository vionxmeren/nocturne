import './editorChunks';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EditorApp from '../src/editor/EditorApp';
import { activeCardOf, resetEditorForTests, STAGE_HINT_KEY, useEditorStore } from '../src/editor/store';
import {
  boxesOverlap,
  contextMenuRegion,
  inlineEditorBox,
  panForResizedStage,
  phoneFocusExitBox,
  placeSelectionToolbar,
} from '../src/editor/stage/layout';
import { I18nProvider } from '@/i18n/provider';
import { PAN_HINT_DURATION_MS } from '../src/editor/stage/StageChrome';
import {
  STAGE_CONTEXT_MENU_CLASS,
  StageContextMenuItems,
} from '../src/editor/stage/StageContextMenu';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '../src/components/ui/context-menu';

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  window.dispatchEvent(new Event('resize'));
}

async function resetStageView() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
  act(() => state().setViewport(1, { x: 0, y: 0 }));
}

function numberedRect(width: number, height: number, left = 0, top = 0): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON: () => ({}),
  } as DOMRect;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetEditorForTests();
  setViewportWidth(1440);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('stage layout math', () => {
  const rail = { left: 12, top: 12, right: 114, bottom: 58 };
  const hud = { left: 12, top: 630, right: 230, bottom: 672 };

  it('prefers placing the selection toolbar outside the card frame above it', () => {
    const placement = placeSelectionToolbar({
      selection: { left: 96, top: 239, right: 493, bottom: 444 },
      card: { left: 56, top: 163, right: 784, bottom: 520 },
      stage: { width: 840, height: 684 },
      size: { width: 219, height: 42 },
      avoid: [rail, hud],
    });
    expect(placement.side).toBe('card-above');
    expect(placement.left).toBe(185);
    expect(placement.top).toBe(111);
    const rect = { left: placement.left, top: placement.top, right: placement.left + 219, bottom: placement.top + 42 };
    expect(boxesOverlap(rect, rail)).toBe(false);
    expect(boxesOverlap(rect, hud)).toBe(false);
    expect(rect.top).toBeGreaterThanOrEqual(8);
    expect(rect.bottom).toBeLessThanOrEqual(684 - 8);
  });

  it('clamps narrow-stage toolbars inside the stage and avoids chrome', () => {
    const phoneRail = { left: 12, top: 12, right: 114, bottom: 66 };
    const phoneHud = { left: 12, top: 458, right: 248, bottom: 512 };
    const placement = placeSelectionToolbar({
      selection: { left: 90, top: 300, right: 230, bottom: 380 },
      card: { left: 24, top: 190, right: 296, bottom: 324 },
      stage: { width: 320, height: 520 },
      size: { width: 284, height: 54 },
      avoid: [phoneRail, phoneHud],
    });
    expect(placement.left).toBeGreaterThanOrEqual(8);
    expect(placement.left + 284).toBeLessThanOrEqual(320 - 8);
    expect(placement.top).toBeGreaterThanOrEqual(8);
    expect(placement.top + 54).toBeLessThanOrEqual(520 - 8);
    const rect = { left: placement.left, top: placement.top, right: placement.left + 284, bottom: placement.top + 54 };
    expect(boxesOverlap(rect, phoneRail)).toBe(false);
    expect(boxesOverlap(rect, phoneHud)).toBe(false);
  });

  it('flips below when the preferred above side would cross the tool rail', () => {
    const placement = placeSelectionToolbar({
      selection: { left: 90, top: 70, right: 230, bottom: 130 },
      card: { left: 24, top: 60, right: 296, bottom: 160 },
      stage: { width: 320, height: 520 },
      size: { width: 284, height: 54 },
      avoid: [{ left: 12, top: 12, right: 114, bottom: 66 }],
    });
    expect(['below', 'card-below']).toContain(placement.side);
    expect(placement.top).toBeGreaterThanOrEqual(66);
  });

  it('keeps a toolbar visible when the selection is below the stage', () => {
    const placement = placeSelectionToolbar({
      selection: { left: 100, top: 900, right: 300, bottom: 960 },
      card: { left: 24, top: 100, right: 800, bottom: 500 },
      stage: { width: 840, height: 684 },
      size: { width: 219, height: 42 },
      avoid: [hud],
    });
    expect(placement.top).toBeGreaterThanOrEqual(8);
    expect(placement.top + 42).toBeLessThanOrEqual(684 - 8);
  });

  it('clamps a toolbar wider than the stage to the inset', () => {
    const placement = placeSelectionToolbar({
      selection: { left: 20, top: 200, right: 300, bottom: 300 },
      card: { left: 10, top: 100, right: 310, bottom: 400 },
      stage: { width: 320, height: 520 },
      size: { width: 600, height: 54 },
    });
    expect(placement.left).toBe(8);
  });

  it('keeps the context menu region inside the stage below the rail and above the HUD', () => {
    const phone = contextMenuRegion(
      { left: 0, top: 56, right: 390, bottom: 780 },
      { left: 12, top: 68, right: 114, bottom: 122 },
      { left: 12, top: 714, right: 248, bottom: 768 },
    );
    expect(phone).toEqual({ left: 8, top: 130, right: 382, bottom: 706 });
    expect(phone.bottom - phone.top).toBeGreaterThanOrEqual(414);

    const small = contextMenuRegion(
      { left: 0, top: 56, right: 320, bottom: 576 },
      { left: 12, top: 68, right: 114, bottom: 122 },
      { left: 12, top: 510, right: 210, bottom: 564 },
    );
    expect(small).toEqual({ left: 8, top: 130, right: 312, bottom: 502 });
  });

  it('falls back to the stage inset when chrome leaves too little room', () => {
    const region = contextMenuRegion(
      { left: 0, top: 0, right: 320, bottom: 200 },
      { left: 12, top: 12, right: 114, bottom: 66 },
      { left: 12, top: 150, right: 200, bottom: 190 },
    );
    expect(region).toEqual({ left: 8, top: 8, right: 312, bottom: 192 });
  });

  it('sizes the inline editor in screen space so it stays readable at low zoom', () => {
    const box = inlineEditorBox({
      layer: { x: 60, y: 500, w: 650, h: 60 },
      pan: { x: 24, y: 280 },
      zoom: 0.31,
      stage: { width: 390, height: 724 },
    });
    expect(box.width).toBeGreaterThanOrEqual(160);
    expect(box.height).toBe(52);
    expect(box.left).toBeCloseTo(24 + 60 * 0.31, 1);
    expect(box.top).toBeCloseTo(280 + 500 * 0.31, 1);
    expect(box.left + box.width).toBeLessThanOrEqual(390 - 8);
    expect(box.top + box.height).toBeLessThanOrEqual(724 - 8);

    const clamped = inlineEditorBox({
      layer: { x: 820, y: 400, w: 60, h: 20 },
      pan: { x: 0, y: 0 },
      zoom: 1,
      stage: { width: 390, height: 300 },
    });
    expect(clamped.left + clamped.width).toBeLessThanOrEqual(390 - 8);
    expect(clamped.top + clamped.height).toBeLessThanOrEqual(300 - 8);
    expect(clamped.height).toBeGreaterThanOrEqual(52);
  });

  it('shifts pan by half a stage size change to keep the visual center', () => {
    expect(panForResizedStage({ width: 1024, height: 720 }, { width: 840, height: 684 }, { x: 100, y: 50 })).toEqual({
      x: 8,
      y: 32,
    });
    expect(panForResizedStage({ width: 840, height: 684 }, { width: 840, height: 684 }, { x: 10, y: 20 })).toEqual({
      x: 10,
      y: 20,
    });
  });

  it('places the phone focus exit clear of the tool rail and zoom HUD at 390 and 320 px', () => {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 320, height: 640 },
    ]) {
      const exit = phoneFocusExitBox(viewport);
      const stageTop = 56;
      const rail = { left: 12, top: stageTop + 12, right: 114, bottom: stageTop + 66 };
      const hud = { left: 12, top: viewport.height - 66, right: 248, bottom: viewport.height - 12 };
      expect(exit.left).toBeGreaterThanOrEqual(128);
      expect(exit.right).toBeLessThanOrEqual(viewport.width - 12);
      expect(exit.top).toBe(64);
      expect(boxesOverlap(exit, rail)).toBe(false);
      expect(boxesOverlap(exit, hud)).toBe(false);
    }
  });
});

describe('stage chrome', () => {
  it('renders labelled tool and zoom toolbars with the right pressed states', async () => {
    render(<EditorApp />);
    const rail = screen.getByRole('toolbar', { name: 'Canvas tools' });
    const select = within(rail).getByRole('button', { name: 'Select tool' });
    const hand = within(rail).getByRole('button', { name: 'Hand tool' });
    expect(select).toHaveAttribute('aria-pressed', 'true');
    expect(hand).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(hand);
    expect(state().handTool).toBe(true);
    expect(hand).toHaveAttribute('aria-pressed', 'true');
    expect(select).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(select);
    expect(state().handTool).toBe(false);
    expect(state().stageHintDismissed).toBe(true);

    fireEvent.pointerEnter(select);
    fireEvent.pointerEnter(hand);
    await waitFor(() => {
      const texts = screen.queryAllByRole('tooltip').map((node) => node.textContent ?? '');
      expect(
        texts.some(
          (text) =>
            text.includes('Hand tool') &&
            text.includes('H') &&
            text.includes('or hold Space') &&
            text.includes('two-finger drag'),
        ),
      ).toBe(true);
    });
    fireEvent.pointerEnter(select);
    await waitFor(() => {
      const texts = screen.queryAllByRole('tooltip').map((node) => node.textContent ?? '');
      expect(texts.some((text) => text.includes('Select tool') && text.includes('V'))).toBe(true);
    });

    const hud = screen.getByTestId('zoom-hud');
    expect(hud).toHaveAttribute('role', 'toolbar');
    expect(hud).toHaveAttribute('aria-label', 'Zoom controls');
  });

  it('labels the tool rail and aligns every zoom HUD control on one surface', () => {
    render(<EditorApp />);
    const rail = screen.getByRole('toolbar', { name: 'Canvas tools' });
    expect(rail).toHaveTextContent('Tools');
    expect(within(rail).getByRole('button', { name: 'Select tool' })).toHaveTextContent('Select');
    expect(within(rail).getByRole('button', { name: 'Hand tool' })).toHaveTextContent('Hand');
    expect(rail.className).toContain('rounded-2xl');

    const hud = screen.getByTestId('zoom-hud');
    expect(hud.className).toContain('rounded-2xl');
    const stepper = hud.querySelector('[data-hud-group="stepper"]') as HTMLElement;
    const view = hud.querySelector('[data-hud-group="view"]') as HTMLElement;
    expect(stepper).toBeTruthy();
    expect(view).toBeTruthy();
    for (const button of within(hud).getAllByRole('button')) {
      expect(button.className).toContain('rounded-lg');
    }
    expect(within(stepper).getByTestId('zoom-reset').className).not.toContain('border');
    expect(within(stepper).getByTestId('zoom-reset')).toHaveTextContent('100%');
    expect(within(stepper).getByRole('button', { name: 'Zoom out' })).toBeInTheDocument();
    expect(within(stepper).getByRole('button', { name: 'Zoom in' })).toBeInTheDocument();
    expect(within(view).getByTestId('zoom-fit')).toHaveTextContent('Fit');
    expect(within(view).getByRole('button', { name: 'Zoom to selection' })).toBeInTheDocument();
    expect(within(hud).getAllByRole('button')).toHaveLength(5);

    const hint = screen.getByTestId('stage-pan-hint');
    expect(hint.querySelector('svg')).toBeTruthy();
    expect(hint.className).toContain('min-[1360px]:bottom-3');
    expect(hint.textContent).not.toContain('%');
  });

  it('toggles the hand tool with H and returns to Select with V, ignoring text fields', () => {
    render(<EditorApp />);
    fireEvent.keyDown(window, { key: 'h' });
    expect(state().handTool).toBe(true);
    fireEvent.keyDown(window, { key: 'h' });
    expect(state().handTool).toBe(false);
    fireEvent.keyDown(window, { key: 'h' });
    fireEvent.keyDown(window, { key: 'v' });
    expect(state().handTool).toBe(false);

    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: 'h' });
    expect(state().handTool).toBe(false);
    input.remove();
  });

  it('offers first-class zoom HUD buttons, reset, fit, selection and shortcuts', async () => {
    render(<EditorApp />);
    const hud = screen.getByTestId('zoom-hud');
    const buttons = within(hud).getAllByRole('button');
    expect(buttons.length).toBe(5);
    for (const button of buttons) {
      expect(button).toBeEnabled();
    }
    expect(within(hud).getByRole('button', { name: 'Fit card to stage' })).toBeVisible();
    expect(within(hud).getByRole('button', { name: 'Zoom to selection' })).toBeVisible();

    act(() => state().setViewport(0.8, { x: 10, y: 20 }));
    const zoomOut = within(hud).getByRole('button', { name: 'Zoom out' });
    fireEvent.click(zoomOut);
    expect(state().zoom).toBeCloseTo(0.8 / 1.2, 5);
    fireEvent.click(within(hud).getByRole('button', { name: 'Zoom in' }));
    expect(state().zoom).toBeCloseTo(0.8, 5);

    const reset = within(hud).getByTestId('zoom-reset');
    expect(reset).toHaveAccessibleName(/Reset zoom to 100%/);
    expect(reset.textContent).toBe('80%');
    fireEvent.click(reset);
    expect(state().zoom).toBe(1);
    expect(state().pan).toEqual({ x: (1024 - card().canvas.width) / 2, y: (720 - card().canvas.height) / 2 });

    act(() => state().setViewport(2, { x: 0, y: 0 }));
    fireEvent.click(within(hud).getByRole('button', { name: 'Fit card to stage' }));
    expect(state().zoom).not.toBe(2);
    expect(state().zoom).toBeGreaterThan(0);

    fireEvent.keyDown(window, { key: '0', ctrlKey: true });
    expect(state().zoom).toBe(1);

    fireEvent.pointerEnter(within(hud).getByTestId('zoom-fit'));
    await waitFor(() => {
      const texts = screen.queryAllByRole('tooltip').map((node) => node.textContent ?? '');
      expect(texts.some((text) => text.includes('Fit card to stage') && text.includes('Shift') && text.includes('1'))).toBe(
        true,
      );
    });
    fireEvent.pointerEnter(reset);
    await waitFor(() => {
      const texts = screen.queryAllByRole('tooltip').map((node) => node.textContent ?? '');
      expect(texts.some((text) => text.includes('Reset zoom to 100%') && text.includes('Ctrl/⌘') && text.includes('0'))).toBe(
        true,
      );
    });
  });

  it('shows a transient pan hint on fine pointers only, without a zoom percentage', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<EditorApp />);
    const hint = screen.getByTestId('stage-pan-hint');
    expect(hint).toHaveTextContent('Two-finger drag or hold Space to pan');
    expect(hint.textContent).not.toContain('%');
    expect(hint).toHaveClass('pointer-events-none');
    expect(screen.queryByText(/Two-finger drag or hold Space to pan/)).toBe(hint);

    act(() => {
      vi.advanceTimersByTime(PAN_HINT_DURATION_MS);
    });
    expect(screen.queryByTestId('stage-pan-hint')).toBeNull();
    expect(state().stageHintDismissed).toBe(true);
    expect(sessionStorage.getItem(STAGE_HINT_KEY)).toBe('1');
  });

  it('never renders the pan hint for coarse pointers', () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('coarse'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
    try {
      render(<EditorApp />);
      expect(screen.queryByTestId('stage-pan-hint')).toBeNull();
      expect(state().stageHintDismissed).toBe(false);
    } finally {
      window.matchMedia = original;
    }
  });

  it('dismisses the hint on first pan and remembers it for the session', () => {
    render(<EditorApp />);
    expect(screen.getByTestId('stage-pan-hint')).toBeInTheDocument();
    const stage = screen.getByTestId('stage-viewport');
    act(() => state().setViewport(1, { x: 100, y: 50 }));
    fireEvent.wheel(stage, { deltaY: 30 });
    expect(state().pan).toEqual({ x: 100, y: 20 });
    expect(screen.queryByTestId('stage-pan-hint')).toBeNull();
    expect(state().stageHintDismissed).toBe(true);
  });

  it('pans with plain, diagonal and Shift wheel input, normalizes line and page deltas, and zooms with Ctrl+wheel', () => {
    render(<EditorApp />);
    const stage = screen.getByTestId('stage-viewport');
    act(() => state().setViewport(1, { x: 100, y: 50 }));

    fireEvent.wheel(stage, { deltaY: 30 });
    expect(state().pan).toEqual({ x: 100, y: 20 });
    expect(state().zoom).toBe(1);

    // Two-finger trackpad drags deliver diagonal deltas and pan both axes.
    fireEvent.wheel(stage, { deltaX: 12, deltaY: 5 });
    expect(state().pan).toEqual({ x: 88, y: 15 });
    expect(state().zoom).toBe(1);

    // Line and page delta modes normalize to pixels per axis.
    fireEvent.wheel(stage, { deltaX: 1, deltaY: 1, deltaMode: 1 });
    expect(state().pan).toEqual({ x: 72, y: -1 });
    act(() => state().setViewport(1, { x: 100, y: 50 }));
    Object.defineProperty(stage, 'clientWidth', { configurable: true, value: 800 });
    Object.defineProperty(stage, 'clientHeight', { configurable: true, value: 600 });
    fireEvent.wheel(stage, { deltaX: 1, deltaY: 1, deltaMode: 2 });
    expect(state().pan).toEqual({ x: -700, y: -550 });

    act(() => state().setViewport(1, { x: 100, y: 50 }));
    fireEvent.wheel(stage, { deltaY: 40, shiftKey: true });
    expect(state().pan).toEqual({ x: 60, y: 50 });
    // Shift keeps diagonal wheel input horizontal.
    fireEvent.wheel(stage, { deltaX: 10, deltaY: 40, shiftKey: true });
    expect(state().pan).toEqual({ x: 50, y: 50 });

    fireEvent.wheel(stage, { deltaY: -100, ctrlKey: true });
    expect(state().zoom).toBeGreaterThan(1);
    expect(state().pan.x).not.toBe(50);
    // Ctrl+wheel zooms only and never adds a pan delta from deltaX.
    const afterZoom = { ...state().pan };
    const zoomed = state().zoom;
    fireEvent.wheel(stage, { deltaX: 60, deltaY: 0, ctrlKey: true });
    expect(state().pan).toEqual(afterZoom);
    expect(state().zoom).toBe(zoomed);

    // Overlays and form controls keep their native scrolling.
    const before = { ...state().pan };
    const zoom = state().zoom;
    fireEvent.wheel(screen.getByTestId('zoom-hud'), { deltaX: 20, deltaY: 40 });
    expect(state().pan).toEqual(before);
    expect(state().zoom).toBe(zoom);
  });

  it('pans with two-finger touch translation without selecting, nudging or marquee selection, and keeps pinch zoom', async () => {
    render(<EditorApp />);
    await resetStageView();
    const stage = screen.getByTestId('stage-viewport');
    const first = state().addLayer('text', { x: 120, y: 120 });
    const second = state().addLayer('badge', { x: 420, y: 120 });
    const secondX = second.x;
    const secondY = second.y;
    act(() => {
      state().setSnapEnabled(false);
      state().setSelection([first.id]);
      state().setViewport(1, { x: 0, y: 0 });
    });
    const firstBefore = { ...card().layers.find((layer) => layer.id === first.id)! };
    const touch = (pointerId: number, clientX: number, clientY: number) => ({
      pointerId,
      pointerType: 'touch',
      button: 0,
      clientX,
      clientY,
    });

    // The first finger lands on the unselected layer and provisionally selects it.
    fireEvent.pointerDown(stage, touch(11, secondX + 10, secondY + 10));
    expect(state().selectedLayerIds).toEqual([second.id]);
    // The second finger restores the selection and turns the gesture into a pan.
    fireEvent.pointerDown(stage, touch(12, secondX + 90, secondY + 10));
    expect(state().selectedLayerIds).toEqual([first.id]);
    expect(screen.queryByTestId('marquee')).toBeNull();

    // Both fingers move together by 30, 30 with constant distance.
    fireEvent.pointerMove(stage, touch(11, secondX + 40, secondY + 40));
    fireEvent.pointerMove(stage, touch(12, secondX + 120, secondY + 40));
    expect(state().zoom).toBe(1);
    expect(state().pan).toEqual({ x: 30, y: 30 });
    expect(screen.queryByTestId('marquee')).toBeNull();
    expect(state().selectedLayerIds).toEqual([first.id]);
    expect(card().layers.find((layer) => layer.id === second.id)!.x).toBe(secondX);
    expect(card().layers.find((layer) => layer.id === first.id)!.x).toBe(firstBefore.x);

    fireEvent.pointerUp(stage, touch(11, secondX + 40, secondY + 40));
    fireEvent.pointerUp(stage, touch(12, secondX + 120, secondY + 40));
    expect(state().selectedLayerIds).toEqual([first.id]);
    expect(screen.queryByTestId('marquee')).toBeNull();

    // Pinch zoom with two fingers still zooms around their midpoint.
    act(() => state().setViewport(1, { x: 0, y: 0 }));
    fireEvent.pointerDown(stage, touch(21, 200, 200));
    fireEvent.pointerDown(stage, touch(22, 300, 200));
    fireEvent.pointerMove(stage, touch(21, 180, 200));
    fireEvent.pointerMove(stage, touch(22, 320, 200));
    expect(state().zoom).toBeCloseTo(1.4, 5);
    fireEvent.pointerUp(stage, touch(21, 180, 200));
    fireEvent.pointerUp(stage, touch(22, 320, 200));
  });
});

describe('selection toolbar and overlay', () => {
  it('keeps primary actions direct and folds secondary actions into Arrange on narrow stages', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('block-item-text'));
    fireEvent.click(screen.getByTestId('block-item-badge'));

    act(() => state().selectAllLayers());
    let toolbar = await screen.findByTestId('selection-toolbar');
    expect(toolbar).toHaveAttribute('role', 'toolbar');
    expect(toolbar).toHaveAttribute('aria-label', 'Selection actions');
    expect(toolbar).toHaveAttribute('data-compact', 'false');
    expect(within(toolbar).getByRole('button', { name: 'Align left' })).toBeInTheDocument();
    expect(within(toolbar).getByRole('button', { name: 'Duplicate' })).toBeInTheDocument();

    act(() => state().setStageViewport(390, 724));
    toolbar = screen.getByTestId('selection-toolbar');
    expect(toolbar).toHaveAttribute('data-compact', 'true');
    expect(toolbar.className).not.toContain('overflow-x-auto');
    for (const name of ['Duplicate', 'Group selection', 'Lock', 'Delete']) {
      expect(within(toolbar).getByRole('button', { name })).toBeInTheDocument();
    }
    expect(within(toolbar).queryByRole('button', { name: 'Align left' })).toBeNull();

    const arrange = within(toolbar).getByTestId('selection-arrange');
    expect(arrange).toHaveAccessibleName('Arrange');
    fireEvent.click(arrange);
    const menu = await screen.findByRole('menu');
    // Rows carry icon chips and aria-hidden shortcut keycaps, so read the label span itself.
    const items = within(menu)
      .getAllByRole('menuitem')
      .map((item) => item.querySelector('[data-menu-label]')?.textContent?.trim() ?? item.textContent?.trim());
    expect(items).toEqual(expect.arrayContaining(['Bring forward', 'Send backward', 'Align']));
    expect(items).not.toContain('Align left');
    expect(items).not.toContain('Distribute');
    expect(menu.querySelectorAll('[data-menu-section]').length).toBeGreaterThanOrEqual(1);
    expect(menu.querySelectorAll('[data-menu-icon]').length).toBeGreaterThanOrEqual(3);

    const xs = card().layers.map((layer) => layer.x);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Align' }));
    const alignLeft = await screen.findByRole('menuitem', { name: 'Align left' });
    expect(alignLeft).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem', { name: /^Align / }).length).toBeGreaterThanOrEqual(6);
    fireEvent.click(alignLeft);
    expect(new Set(card().layers.map((layer) => layer.x)).size).toBe(1);
    expect(card().layers.every((layer) => layer.x <= Math.max(...xs))).toBe(true);
  });

  it('shows Edit text and distribute actions when applicable', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('block-item-text'));
    fireEvent.click(screen.getByTestId('block-item-badge'));
    fireEvent.click(screen.getByTestId('block-item-shape'));
    act(() => state().selectAllLayers());
    act(() => state().setStageViewport(390, 724));
    const toolbar = screen.getByTestId('selection-toolbar');
    fireEvent.click(within(toolbar).getByTestId('selection-arrange'));
    const menu = await screen.findByRole('menu');
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Distribute' }));
    expect(await screen.findByRole('menuitem', { name: 'Distribute horizontally' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Distribute vertically' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });

    act(() => state().selectLayer(card().layers.find((layer) => layer.type === 'text')!.id, 'replace'));
    await waitFor(() => expect(within(screen.getByTestId('selection-toolbar')).getByRole('button', { name: 'Edit text' })).toBeInTheDocument());
  });

  it('adds a selection count readout, grouped wells and shortcut tooltips on the full toolbar', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('block-item-text'));
    fireEvent.click(screen.getByTestId('block-item-badge'));
    act(() => state().selectAllLayers());
    const toolbar = await screen.findByTestId('selection-toolbar');
    expect(toolbar.className).toContain('rounded-2xl');
    expect(toolbar).toHaveAttribute('data-compact', 'false');
    expect(within(toolbar).getByTestId('selection-count')).toHaveTextContent('2 selected');
    expect(toolbar.querySelectorAll('[data-selection-group]')).toHaveLength(3);
    expect(toolbar.querySelector('[data-selection-group="layer"]')).toBeTruthy();
    expect(toolbar.querySelector('[data-selection-group="arrange"]')).toBeTruthy();
    expect(toolbar.querySelector('[data-selection-group="danger"]')).toBeTruthy();

    const duplicate = within(toolbar).getByRole('button', { name: 'Duplicate' });
    fireEvent.pointerEnter(duplicate);
    await waitFor(() => {
      const texts = screen.queryAllByRole('tooltip').map((node) => node.textContent ?? '');
      expect(texts.some((text) => text.includes('Duplicate') && text.includes('Ctrl/⌘') && text.includes('D'))).toBe(true);
    });

    fireEvent.click(within(toolbar).getByRole('button', { name: 'Lock' }));
    const unlock = within(toolbar).getByRole('button', { name: 'Unlock' });
    expect(unlock).toHaveAttribute('aria-pressed', 'true');
    expect(unlock.className).toContain('ring-primary/50');
    fireEvent.pointerEnter(unlock);
    await waitFor(() => {
      const texts = screen.queryAllByRole('tooltip').map((node) => node.textContent ?? '');
      expect(texts.some((text) => text.includes('Unlock'))).toBe(true);
    });

    // The danger group keeps Delete last with its keycap hint.
    const deleteButton = within(toolbar).getByRole('button', { name: 'Delete' });
    fireEvent.pointerEnter(deleteButton);
    await waitFor(() => {
      const texts = screen.queryAllByRole('tooltip').map((node) => node.textContent ?? '');
      expect(texts.some((text) => text.includes('Delete') && text.includes('Delete'))).toBe(true);
    });
  });

  it('folds ungroup into Arrange on compact toolbars and keeps rows labelled', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('block-item-text'));
    fireEvent.click(screen.getByTestId('block-item-badge'));
    act(() => state().selectAllLayers());
    act(() => state().groupLayers());
    act(() => state().selectAllLayers());
    act(() => state().setStageViewport(390, 724));
    const toolbar = screen.getByTestId('selection-toolbar');
    expect(toolbar).toHaveAttribute('data-compact', 'true');
    expect(within(toolbar).queryByTestId('selection-count')).toBeNull();
    expect(within(toolbar).queryByRole('button', { name: 'Ungroup selection' })).toBeNull();
    fireEvent.click(within(toolbar).getByTestId('selection-arrange'));
    const menu = await screen.findByRole('menu');
    expect(menu.querySelector('[data-menu-section]')).toHaveTextContent('Order');
    expect(within(menu).getByRole('menuitem', { name: 'Ungroup selection' })).toBeInTheDocument();
    expect(menu.querySelectorAll('[data-menu-icon]').length).toBeGreaterThanOrEqual(3);
  });

  it('renders the stage context menu with a layer header, sections, chips and shortcut hints', async () => {
    render(<EditorApp />);
    const first = state().addLayer('text', { x: 100, y: 100 });
    const second = state().addLayer('badge', { x: 300, y: 100 });
    const noop = () => undefined;
    const menuFor = (selected: typeof first[], context: typeof first | null) => (
      <I18nProvider>
      <ContextMenu boundary={() => ({ left: 0, top: 0, right: 1024, bottom: 720 })}>
        <ContextMenuTrigger>
          <div data-testid="ctx-stage">canvas</div>
        </ContextMenuTrigger>
        <ContextMenuContent className={STAGE_CONTEXT_MENU_CLASS}>
          <StageContextMenuItems
            selectedLayers={selected}
            contextLayer={context}
            contextAllLocked={false}
            contextHidden={false}
            stageLabel="Card canvas"
            onEditText={noop}
            onDuplicate={noop}
            onToggleLock={noop}
            onToggleHidden={noop}
            onReorder={noop}
            onDelete={noop}
            onSelectAll={noop}
          />
        </ContextMenuContent>
      </ContextMenu>
      </I18nProvider>
    );

    const firstRender = render(menuFor([first], first));
    fireEvent.contextMenu(screen.getByTestId('ctx-stage'), { clientX: 200, clientY: 200 });
    const menu = await screen.findByRole('menu');
    expect(Array.from(menu.querySelectorAll('[data-menu-section]')).map((node) => node.textContent?.trim())).toEqual([
      'Layer',
      'Order',
    ]);
    expect(menu).toHaveTextContent('Text');
    expect(menu.querySelectorAll('[data-menu-icon]').length).toBeGreaterThanOrEqual(9);
    const duplicate = within(menu).getByRole('menuitem', { name: 'Duplicate' });
    expect(duplicate).toHaveTextContent('Ctrl/⌘');
    expect(duplicate).toHaveTextContent('D');
    const forward = within(menu).getByRole('menuitem', { name: 'Bring forward' });
    expect(forward).toHaveTextContent(']');
    const remove = within(menu).getByRole('menuitem', { name: 'Delete' });
    expect(remove.querySelector('[data-menu-icon="destructive"]')).toBeTruthy();
    expect(remove.className).toContain('text-destructive');
    fireEvent.keyDown(menu, { key: 'Escape' });
    firstRender.unmount();

    const emptyRender = render(menuFor([], null));
    fireEvent.contextMenu(screen.getByTestId('ctx-stage'), { clientX: 220, clientY: 220 });
    const emptyMenu = await screen.findByRole('menu');
    expect(Array.from(emptyMenu.querySelectorAll('[data-menu-section]')).map((node) => node.textContent?.trim())).toEqual([
      'Selection',
    ]);
    const selectAll = within(emptyMenu).getByRole('menuitem', { name: 'Select all' });
    expect(selectAll).toHaveTextContent('Ctrl/⌘');
    expect(selectAll).toHaveTextContent('A');
    emptyRender.unmount();
    void second;
  });

  it('removes pointer-only handles from the tab order, localizes labels and announces bounds at gesture end', async () => {
    render(<EditorApp />);
    await resetStageView();
    const layer = state().addLayer('text', { x: 100, y: 100 });
    act(() => {
      state().setSnapEnabled(false);
      state().setViewport(1, { x: 0, y: 0 });
    });
    const overlay = await screen.findByTestId('selection-overlay');
    const handles = overlay.querySelectorAll<HTMLButtonElement>('button[data-handle]');
    expect(handles.length).toBe(9);
    for (const handle of handles) {
      expect(handle.tabIndex).toBe(-1);
    }
    expect(within(overlay).getByRole('button', { name: 'Resize from top left' })).toBeInTheDocument();
    expect(within(overlay).getByRole('button', { name: 'Resize from bottom right' })).toBeInTheDocument();
    expect(within(overlay).getByRole('button', { name: 'Rotate' })).toBeInTheDocument();

    const live = overlay.querySelector('[aria-live="polite"]')!;
    expect(live.textContent).toBe('');
    const se = overlay.querySelector<HTMLButtonElement>('button[data-handle="se"]')!;
    const startX = layer.x + layer.w;
    const startY = layer.y + layer.h;
    fireEvent.pointerDown(se, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: startX, clientY: startY });
    fireEvent.pointerMove(se, { pointerId: 1, pointerType: 'mouse', buttons: 1, clientX: startX + 30, clientY: startY + 20 });
    expect(live.textContent).toBe('');
    fireEvent.pointerUp(se, { pointerId: 1, pointerType: 'mouse', clientX: startX + 30, clientY: startY + 20 });
    const resized = card().layers.find((item) => item.id === layer.id)!;
    expect(resized.w).toBe(layer.w + 30);
    expect(resized.h).toBe(layer.h + 20);
    expect(live.textContent).toBe(`${Math.round(resized.w)} × ${Math.round(resized.h)}`);
  });

  it('localizes handle names in Japanese and Simplified Chinese', async () => {
    localStorage.setItem('nocturne.locale.v1', 'ja');
    const first = render(<EditorApp />);
    state().addLayer('text');
    expect(await screen.findByRole('button', { name: '左上からサイズ変更' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '回転' })).toBeInTheDocument();
    first.unmount();

    localStorage.setItem('nocturne.locale.v1', 'zh-CN');
    resetEditorForTests();
    const second = render(<EditorApp />);
    state().addLayer('text');
    expect(await screen.findByRole('button', { name: '从左上角调整大小' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '旋转' })).toBeInTheDocument();
    second.unmount();
  });
});

describe('stage interaction polish', () => {
  it('recenters pan on stage resize without changing zoom', () => {
    render(<EditorApp />);
    const stage = screen.getByTestId('stage-viewport');
    act(() => state().setViewport(1, { x: 100, y: 50 }));
    Object.defineProperty(stage, 'clientWidth', { configurable: true, value: 840 });
    Object.defineProperty(stage, 'clientHeight', { configurable: true, value: 684 });
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(state().viewport).toEqual({ width: 840, height: 684 });
    expect(state().zoom).toBe(1);
    expect(state().pan).toEqual({ x: 8, y: 32 });
  });

  it('shows a hover outline and move cursor over the topmost layer, not over chrome', () => {
    render(<EditorApp />);
    const layer = state().addLayer('text', { x: 200, y: 150 });
    act(() => {
      state().clearSelection();
      state().setViewport(1, { x: 0, y: 0 });
    });
    const stage = screen.getByTestId('stage-viewport');
    const inside = { clientX: layer.x + 20, clientY: layer.y + 20, pointerType: 'mouse' };

    fireEvent.pointerMove(stage, inside);
    const outline = screen.getByTestId('stage-hover-outline');
    expect(outline.style.left).toBe(`${layer.x}px`);
    expect(outline.style.top).toBe(`${layer.y}px`);
    expect(outline.style.width).toBe(`${layer.w}px`);
    expect(stage).toHaveClass('cursor-move');

    fireEvent.pointerMove(stage, { clientX: 900, clientY: 650, pointerType: 'mouse' });
    expect(screen.queryByTestId('stage-hover-outline')).toBeNull();
    expect(stage).toHaveClass('cursor-default');

    fireEvent.pointerMove(stage, inside);
    expect(screen.getByTestId('stage-hover-outline')).toBeInTheDocument();
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.queryByTestId('stage-hover-outline')).toBeNull();
    expect(stage).toHaveClass('cursor-grab');
    fireEvent.keyUp(window, { code: 'Space', key: ' ' });
    expect(stage).toHaveClass('cursor-default');
  });

  it('clamps the context menu inside the boundary, caps its height and scrolls', async () => {
    const original = HTMLElement.prototype.getBoundingClientRect;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') === 'menu') {
        const maxHeight = Number.parseFloat(this.style.maxHeight);
        const height = Number.isFinite(maxHeight) ? Math.min(414, maxHeight) : 414;
        return numberedRect(224, height);
      }
      return original.call(this);
    });
    const bounds = { left: 0, top: 56, right: 320, bottom: 576 };
    render(
      <ContextMenu boundary={() => bounds}>
        <ContextMenuTrigger>
          <div data-testid="ctx-trigger">canvas</div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Duplicate</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByTestId('ctx-trigger'), { clientX: 300, clientY: 560 });
    const menu = await screen.findByRole('menu');
    const portal = menu.closest('[data-context-menu-portal]') as HTMLElement;
    const left = Number.parseFloat(portal.style.left);
    const top = Number.parseFloat(portal.style.top);
    const height = Math.min(414, Number.parseFloat(menu.style.maxHeight));
    expect(menu.style.overflowY).toBe('auto');
    expect(Number.parseFloat(menu.style.maxHeight)).toBe(504);
    expect(left).toBeGreaterThanOrEqual(bounds.left + 8);
    expect(left + 224).toBeLessThanOrEqual(bounds.right - 8);
    expect(top).toBeGreaterThanOrEqual(bounds.top + 8);
    expect(top + height).toBeLessThanOrEqual(bounds.bottom - 8);
    // The menu opens above the pointer instead of overflowing the bottom edge.
    expect(top).toBeLessThan(560);
    fireEvent.keyDown(menu, { key: 'Escape' });

    const short = { left: 0, top: 56, right: 320, bottom: 330 };
    render(
      <ContextMenu boundary={() => short}>
        <ContextMenuTrigger>
          <div data-testid="ctx-trigger-2">canvas</div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Duplicate</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.contextMenu(screen.getByTestId('ctx-trigger-2'), { clientX: 300, clientY: 300 });
    const menus = await screen.findAllByRole('menu');
    const shortMenu = menus[menus.length - 1]!;
    const shortPortal = shortMenu.closest('[data-context-menu-portal]') as HTMLElement;
    expect(Number.parseFloat(shortMenu.style.maxHeight)).toBe(330 - 56 - 16);
    const shortHeight = Math.min(414, Number.parseFloat(shortMenu.style.maxHeight));
    expect(Number.parseFloat(shortPortal.style.top) + shortHeight).toBeLessThanOrEqual(short.bottom - 8);
  });

  it('renders the inline editor in screen space, commits live and closes on Escape and blur', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('block-item-text'));
    act(() => {
      state().setStageViewport(390, 724);
      state().setViewport(0.35, { x: 24, y: 300 });
    });
    const toolbar = await screen.findByTestId('selection-toolbar');
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Edit text' }));
    const editor = await screen.findByTestId('inline-text-editor');
    expect(editor).toHaveAccessibleName('Edit Text');
    expect(editor.tagName).toBe('TEXTAREA');
    expect(editor).toHaveClass('text-[15px]', 'leading-5');
    expect(parseFloat(editor.style.height)).toBeGreaterThanOrEqual(52);
    expect(parseFloat(editor.style.width)).toBeGreaterThanOrEqual(160);
    expect(parseFloat(editor.style.left) + parseFloat(editor.style.width)).toBeLessThanOrEqual(390 - 8);
    expect(parseFloat(editor.style.top) + parseFloat(editor.style.height)).toBeLessThanOrEqual(724 - 8);

    const layer = card().layers[0]!;
    fireEvent.change(editor, { target: { value: 'Updated copy' } });
    expect((card().layers[0]!.props as Record<string, unknown>).text).toBe('Updated copy');
    fireEvent.keyDown(editor, { key: 'Escape' });
    expect(screen.queryByTestId('inline-text-editor')).toBeNull();
    expect(state().editingLayerId).toBeNull();
    expect((card().layers.find((item) => item.id === layer.id)!.props as Record<string, unknown>).text).toBe('Updated copy');

    act(() => state().setEditingLayerId(layer.id));
    const reopened = await screen.findByTestId('inline-text-editor');
    fireEvent.blur(reopened);
    expect(state().editingLayerId).toBeNull();
  });

  it('double-click selects the deepest text layer inside a group and starts inline editing', async () => {
    render(<EditorApp />);
    const text = state().addLayer('text', { x: 120, y: 120 });
    state().addLayer('badge', { x: 420, y: 120 });
    act(() => state().selectAllLayers());
    const toolbar = await screen.findByTestId('selection-toolbar');
    fireEvent.click(within(toolbar).getByRole('button', { name: 'Group selection' }));
    await resetStageView();
    act(() => state().clearSelection());
    const stage = screen.getByTestId('stage-viewport');
    fireEvent.doubleClick(stage, {
      clientX: state().pan.x + (text.x + 20) * state().zoom,
      clientY: state().pan.y + (text.y + 20) * state().zoom,
    });
    expect(state().editingLayerId).toBe(text.id);
    expect(await screen.findByTestId('inline-text-editor')).toHaveAccessibleName('Edit Text');
  });
});

describe('empty stage action', () => {
  async function clickEmptyAction() {
    const action = await screen.findByTestId('stage-empty-action');
    expect(action).toHaveAccessibleName('Add your first block');
    const empty = screen.getByTestId('stage-empty-state');
    expect(empty).toHaveClass('pointer-events-none');
    expect(empty).toHaveTextContent('Drop a block here to get started.');
    expect(empty).toHaveTextContent('Drag a block from the Blocks panel, or add your first block below.');
    expect(empty.querySelector('svg')).toBeTruthy();
    fireEvent.click(action);
  }

  it('opens the Blocks sidebar on desktop', async () => {
    render(<EditorApp />);
    act(() => {
      state().setLeftTab('layers');
      state().setLeftOpen(false);
    });
    await clickEmptyAction();
    expect(state().leftOpen).toBe(true);
    expect(state().leftTab).toBe('blocks');
    expect(screen.getByTestId('left-panel')).toBeInTheDocument();
  });

  it('opens the left drawer on tablet', async () => {
    setViewportWidth(800);
    render(<EditorApp />);
    act(() => {
      state().setLeftTab('layers');
      state().setLeftOpen(false);
      state().setRightOpen(true);
    });
    await clickEmptyAction();
    expect(state().leftOpen).toBe(true);
    expect(state().rightOpen).toBe(false);
    expect(state().leftTab).toBe('blocks');
    expect(await screen.findByTestId('tablet-drawer-left')).toBeInTheDocument();
  });

  it('opens the Blocks bottom sheet on phone', async () => {
    setViewportWidth(390);
    render(<EditorApp />);
    act(() => state().setActiveMobilePanel(null));
    await clickEmptyAction();
    expect(state().activeMobilePanel).toBe('blocks');
    expect(state().leftTab).toBe('blocks');
    expect(await screen.findByTestId('bottom-sheet')).toBeInTheDocument();
  });
});

describe('focus mode placement', () => {
  it('uses the top placement on phone and keeps the bottom placement elsewhere', async () => {
    setViewportWidth(390);
    render(<EditorApp />);
    act(() => state().setFocusMode(true));
    const exit = await screen.findByTestId('focus-exit');
    expect(exit).toHaveTextContent('Exit focus mode');
    expect(exit.querySelector('kbd')).toHaveTextContent('F');
    expect(exit.querySelector('[aria-hidden="true"] svg')).toBeTruthy();
    expect(exit.parentElement).toHaveClass('left-[128px]', 'right-3', 'top-16');
    expect(exit.parentElement?.className).not.toContain('bottom-4');
    act(() => state().setFocusMode(false));
    expect(screen.queryByTestId('focus-exit')).toBeNull();
  });
});
