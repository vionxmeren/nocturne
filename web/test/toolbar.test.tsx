import './editorChunks';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EditorApp from '../src/editor/EditorApp';
import { TopBar } from '../src/editor/components/TopBar';
import { I18nProvider } from '@/i18n/provider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { activeCardOf, activeProjectOf, resetEditorForTests, useEditorStore } from '../src/editor/store';
import { resolveToolbarLayout, toolbarTierForWidth } from '../src/editor/toolbarLayout';

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  window.dispatchEvent(new Event('resize'));
}

function renderBar() {
  return render(
    <I18nProvider>
      <TooltipProvider delay={0}>
        <TopBar />
      </TooltipProvider>
    </I18nProvider>,
  );
}

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());

beforeEach(() => {
  localStorage.clear();
  resetEditorForTests();
  setViewportWidth(1440);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('toolbar layout tiers', () => {
  it('maps widths to deterministic tiers and never drops a control from both bar and overflow', () => {
    expect(toolbarTierForWidth(320)).toBe('phone');
    expect(toolbarTierForWidth(767)).toBe('phone');
    expect(toolbarTierForWidth(768)).toBe('tablet');
    expect(toolbarTierForWidth(1023)).toBe('tablet');
    expect(toolbarTierForWidth(1024)).toBe('desktop');
    expect(toolbarTierForWidth(1279)).toBe('desktop');
    expect(toolbarTierForWidth(1280)).toBe('wide');

    for (const tier of ['phone', 'tablet', 'desktop', 'wide'] as const) {
      for (const coarse of [false, true]) {
        const layout = resolveToolbarLayout(tier, coarse);
        expect(layout.compact).toBe((tier === 'desktop' || tier === 'wide') && !coarse);
        expect(layout.barClass).toBe(layout.compact ? 'h-12' : 'h-14');
        expect('zoom' in layout).toBe(false);
        expect(layout.more).toBe(true);
        expect(layout.undo).toBe(true);
        expect(layout.redo).toBe(true);
        if (!layout.export) expect(layout.overflow.export).toBe(true);
        if (!layout.view) expect(layout.overflow.viewSection).toBe(true);
        if (!layout.theme) expect(layout.overflow.theme).toBe(true);
        if (!layout.replay) expect(layout.overflow.replay).toBe(true);
        if (!layout.loop) expect(layout.overflow.loop).toBe(true);
        if (!layout.search) expect(layout.overflow.search).toBe(true);
      }
    }

    expect(resolveToolbarLayout('phone', true)).toMatchObject({
      barClass: 'h-14',
      compact: false,
      save: 'dot',
      publish: 'icon',
      export: false,
      view: false,
      theme: false,
      replay: false,
      loop: false,
      search: false,
    });
    expect(resolveToolbarLayout('tablet', true)).toMatchObject({
      barClass: 'h-14',
      compact: false,
      view: true,
      viewLabel: false,
      theme: false,
      replay: false,
      loop: false,
      search: false,
      save: 'full',
      export: true,
      publish: 'labeled',
    });
    expect(resolveToolbarLayout('desktop', false)).toMatchObject({
      barClass: 'h-12',
      compact: true,
      wordmark: false,
      viewLabel: true,
      themeLabels: false,
      search: true,
      export: true,
    });
    expect(resolveToolbarLayout('wide', false)).toMatchObject({
      barClass: 'h-12',
      compact: true,
      wordmark: true,
      viewLabel: true,
      themeLabels: true,
      search: true,
    });
    expect(resolveToolbarLayout('desktop', true)).toMatchObject({
      barClass: 'h-14',
      compact: false,
      viewLabel: false,
      theme: true,
      replay: true,
      loop: true,
      search: false,
    });
  });
});

describe('toolbar rendering by tier', () => {
  it('renders the wide desktop command bar with five groups and no card chips', async () => {
    setViewportWidth(1440);
    renderBar();
    const topbar = screen.getByTestId('topbar');
    expect(topbar).toHaveAttribute('data-tier', 'wide');
    expect(topbar).toHaveAttribute('data-density', 'compact');
    expect(topbar).toHaveAttribute('aria-label', 'Editor command bar');
    expect(within(topbar).queryByTestId('card-chips')).toBeNull();
    expect(within(topbar).getAllByTestId('toolbar-divider')).toHaveLength(4);

    for (const name of ['View', 'Undo', 'Redo', 'Replay', 'Loop', 'Command palette', 'Export', 'Publish', 'More']) {
      expect(within(topbar).getByRole('button', { name })).toBeInTheDocument();
    }
    for (const name of ['Dusk', 'Paper']) {
      expect(within(topbar).getByRole('tab', { name })).toBeInTheDocument();
    }
    expect(within(topbar).queryByRole('button', { name: /^Zoom/i })).toBeNull();
    expect(within(topbar).queryByTestId('zoom-trigger')).toBeNull();
    expect(within(topbar).queryByTestId('zoom-popover')).toBeNull();
    expect(within(topbar).getByRole('link', { name: 'Nocturne' })).toHaveTextContent('nocturne');
    expect(within(topbar).getByRole('button', { name: 'View' })).toHaveTextContent('View');
    expect(within(topbar).getByRole('button', { name: 'Export' })).toHaveTextContent('Export');
    expect(within(topbar).getByRole('button', { name: 'Publish' })).toHaveTextContent('Publish');
    expect(within(topbar).getByTestId('theme-pill')).toHaveTextContent('Dusk');
    expect(within(topbar).getByTestId('theme-pill')).toHaveTextContent('Paper');

    const undo = within(topbar).getByRole('button', { name: 'Undo' });
    expect(undo.className).toContain('h-8');
    expect(undo.className).toContain('w-8');
    expect(undo).toHaveAttribute('aria-disabled', 'true');

    const status = within(topbar).getByTestId('save-status');
    expect(status).toHaveAttribute('role', 'status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveAttribute('data-status', 'saved');
    expect(status).toHaveTextContent('Saved');
    expect(screen.getByTestId('save-status-title')).toHaveAttribute('title', expect.stringContaining('Fixture data · @'));

    // Group order: identity, view, utilities, save status, actions.
    const view = within(topbar).getByRole('button', { name: 'View' });
    const replay = within(topbar).getByRole('button', { name: 'Replay' });
    const publish = within(topbar).getByRole('button', { name: 'Publish' });
    const more = within(topbar).getByRole('button', { name: 'More' });
    expect(view.compareDocumentPosition(replay) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(replay.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(status.compareDocumentPosition(publish) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(publish.compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // Wide desktop More only carries the utilities.
    fireEvent.click(more);
    const menu = await screen.findByRole('menu');
    expect(within(menu).getAllByRole('menuitemcheckbox')).toHaveLength(1);
    expect(within(menu).getByRole('menuitemcheckbox', { name: 'Interface sound' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Keyboard shortcuts/ })).toBeInTheDocument();
    expect(within(menu).queryByRole('menuitemradio')).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: /Command palette/ })).toBeNull();
  });

  it('groups command bar clusters, project glyph detail and the save status pill', () => {
    setViewportWidth(1440);
    const wide = renderBar();
    const topbar = screen.getByTestId('topbar');
    for (const group of ['identity', 'view', 'utility', 'status', 'actions']) {
      expect(topbar.querySelector(`[data-toolbar-group="${group}"]`), group).toBeTruthy();
    }
    const project = within(topbar).getByTestId('project-menu-trigger');
    expect(project.className).toContain('rounded-lg');
    expect(project.className).toContain('h-8');
    expect(project.querySelectorAll('svg')).toHaveLength(2);
    expect(project).not.toHaveTextContent('Project');
    expect(project).toHaveTextContent('Untitled project');

    const utility = topbar.querySelector('[data-toolbar-group="utility"]')!;
    expect(utility.className).toContain('rounded-xl');
    expect(topbar.querySelectorAll('[data-toolbar-separator="utility"]')).toHaveLength(2);
    // The View trigger and the More trigger expose open state for their menus.
    expect(within(topbar).getByTestId('view-menu-trigger').className).toContain('data-[state=open]:bg-muted');

    const status = within(topbar).getByTestId('save-status');
    expect(status.className).toContain('rounded-lg');
    expect(status.className).toContain('border-emerald-400/25');
    expect(status.className).toContain('h-8');
    expect(status).toHaveTextContent('Saved');

    // Wide desktop shows both theme labels inside the segmented track.
    const pill = within(topbar).getByTestId('theme-pill');
    expect(pill).toHaveTextContent('Dusk');
    expect(pill).toHaveTextContent('Paper');

    // Tablet drops the utility capsule and its inner separators.
    wide.unmount();
    setViewportWidth(800);
    const tablet = renderBar();
    expect(within(tablet.getByTestId('topbar')).getAllByTestId('toolbar-divider')).toHaveLength(4);
    expect(tablet.getByTestId('topbar').querySelectorAll('[data-toolbar-separator="utility"]')).toHaveLength(0);
    expect(tablet.getByTestId('topbar').querySelector('[data-toolbar-group="utility"]')?.className).toContain('rounded-xl');
    tablet.unmount();
  });

  it('shows a stacked project caption on phone and keeps the coarse save dot', () => {
    setViewportWidth(390);
    renderBar();
    const topbar = screen.getByTestId('topbar');
    const project = within(topbar).getByTestId('project-menu-trigger');
    expect(project).toHaveTextContent('Project');
    expect(project).toHaveTextContent('Untitled project');
    expect(project.className).toContain('h-11');
    const status = within(topbar).getByTestId('save-status');
    expect(status.className).toContain('h-11');
    expect(status.querySelector('.sr-only')).toHaveTextContent('Saved');
    expect(topbar.querySelectorAll('[data-toolbar-separator="utility"]')).toHaveLength(0);
    expect(topbar.querySelector('[data-toolbar-group="utility"]')?.className).not.toContain('rounded-xl');
  });

  it('renders the project menu as a sectioned command surface with a current project summary', async () => {
    setViewportWidth(1440);
    renderBar();
    fireEvent.click(screen.getByTestId('project-menu-trigger'));
    const menu = await screen.findByRole('menu');
    expect(menu.className).toContain('n-scroll');
    expect(menu.className).toContain('overflow-x-hidden');
    const sections = Array.from(menu.querySelectorAll('[data-menu-section]')).map((node) => node.textContent?.trim());
    expect(sections).toEqual(['Projects', 'Studio', 'Share and publish', 'Preferences']);
    expect(menu).toHaveTextContent('Untitled project');
    expect(menu).toHaveTextContent('Current');
    expect(menu).toHaveTextContent('1 card · @');
    expect(menu.querySelectorAll('[data-menu-icon]').length).toBeGreaterThanOrEqual(10);

    // Descriptions are supplementary: the exposed row names stay unchanged.
    const themed = within(menu).getByRole('menuitem', { name: 'Theme studio' });
    expect(themed).toHaveAccessibleName('Theme studio');
    expect(themed.querySelector('[data-menu-description]')).toHaveTextContent(
      'Tune Dusk and Paper colors with contrast checks',
    );
    expect(themed.querySelector('[data-menu-icon="default"]')).toBeTruthy();
    const exportItem = within(menu).getByRole('menuitem', { name: 'Export...' });
    expect(exportItem.querySelector('[data-menu-icon="primary"]')).toBeTruthy();
    expect(exportItem).toHaveTextContent('Ctrl/⌘');
    const language = within(menu).getByRole('menuitem', { name: 'Language' });
    expect(language).toHaveTextContent('English');
    expect(language.querySelector('[data-menu-icon]')).toBeTruthy();
  });

  it('groups the phone More menu into labeled sections with icon chips and current state', async () => {
    setViewportWidth(390);
    renderBar();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    const menu = await screen.findByRole('menu');
    const sections = Array.from(menu.querySelectorAll('[data-menu-section]')).map((node) => node.textContent?.trim());
    expect(sections).toEqual(['Actions', 'View', 'Preview theme', 'Playback', 'Preferences']);
    const exportItem = within(menu).getByRole('menuitem', { name: 'Export' });
    expect(exportItem.querySelector('[data-menu-icon="primary"]')).toBeTruthy();
    expect(exportItem).toHaveTextContent('Shift');
    const dusk = within(menu).getByRole('menuitemradio', { name: 'Dusk' });
    expect(dusk).toHaveAttribute('aria-checked', 'true');
    expect(dusk.querySelector('[data-menu-icon="primary"]')).toBeTruthy();
    const paper = within(menu).getByRole('menuitemradio', { name: 'Paper' });
    expect(paper.querySelector('[data-menu-icon="default"]')).toBeTruthy();
    const left = within(menu).getByRole('menuitemcheckbox', { name: /^Left panel/ });
    expect(left).toHaveAttribute('aria-checked', 'false');
    expect(left.querySelector('[data-menu-icon="default"]')).toBeTruthy();
  });

  it('labels the desktop More menu as Preferences with sound state and shortcut hints', async () => {
    setViewportWidth(1440);
    renderBar();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    const menu = await screen.findByRole('menu');
    const sections = Array.from(menu.querySelectorAll('[data-menu-section]')).map((node) => node.textContent?.trim());
    expect(sections).toEqual(['Preferences']);
    const sound = within(menu).getByRole('menuitemcheckbox', { name: 'Interface sound' });
    expect(sound.querySelector('[data-menu-icon="default"]')).toBeTruthy();
    expect(sound.querySelector('[data-menu-description]')).toHaveTextContent('Soft Studio cues, off by default');
    const shortcuts = within(menu).getByRole('menuitem', { name: /Keyboard shortcuts/ });
    expect(shortcuts).toHaveTextContent('?');
  });

  it('keeps every desktop control visible at 1024 to 1279 with icon-only theme tabs', () => {
    setViewportWidth(1100);
    renderBar();
    const topbar = screen.getByTestId('topbar');
    expect(topbar).toHaveAttribute('data-tier', 'desktop');
    expect(topbar).toHaveAttribute('data-density', 'compact');
    expect(within(topbar).getByRole('link', { name: 'Nocturne' })).not.toHaveTextContent('nocturne');
    expect(within(topbar).getByRole('button', { name: 'View' })).toHaveTextContent('View');
    expect(within(topbar).getByTestId('theme-pill')).not.toHaveTextContent('Dusk');
    expect(within(topbar).getByRole('tab', { name: 'Dusk' })).toBeInTheDocument();
    expect(within(topbar).getByRole('button', { name: 'Replay' })).toBeInTheDocument();
    expect(within(topbar).getByRole('button', { name: 'Loop' })).toBeInTheDocument();
    expect(within(topbar).getByRole('button', { name: 'Command palette' })).toBeInTheDocument();
  });

  it('uses touch sizing on tablet and moves theme, replay, loop and palette into More', async () => {
    setViewportWidth(800);
    renderBar();
    const topbar = screen.getByTestId('topbar');
    expect(topbar).toHaveAttribute('data-tier', 'tablet');
    expect(topbar).toHaveAttribute('data-density', 'touch');
    const view = within(topbar).getByRole('button', { name: 'View' });
    expect(view.textContent).toBe('');
    const exp = within(topbar).getByRole('button', { name: 'Export' });
    expect(exp).toHaveTextContent('Export');
    expect(exp.className).toContain('h-11');
    const publish = within(topbar).getByRole('button', { name: 'Publish' });
    expect(publish).toHaveTextContent('Publish');
    expect(within(topbar).getByRole('button', { name: 'Undo' }).className).toContain('w-11');
    expect(within(topbar).queryByTestId('theme-pill')).toBeNull();
    expect(within(topbar).queryByRole('button', { name: 'Replay' })).toBeNull();
    expect(within(topbar).queryByRole('button', { name: 'Loop' })).toBeNull();
    expect(within(topbar).queryByRole('button', { name: 'Command palette' })).toBeNull();
    expect(within(topbar).queryByRole('button', { name: /^Zoom / })).toBeNull();
    expect(within(topbar).queryByTestId('zoom-trigger')).toBeNull();

    fireEvent.click(within(topbar).getByRole('button', { name: 'More' }));
    const menu = await screen.findByRole('menu');
    for (const label of ['Dusk', 'Paper']) {
      expect(within(menu).getByRole('menuitemradio', { name: label })).toBeInTheDocument();
    }
    expect(within(menu).getByRole('menuitemcheckbox', { name: /^Loop/ })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitemcheckbox', { name: 'Interface sound' })).toBeInTheDocument();
    for (const name of [/^Replay/, /Command palette/, /Keyboard shortcuts/]) {
      expect(within(menu).getByRole('menuitem', { name })).toBeInTheDocument();
    }
  });

  it('renders the phone bar with Project, Undo/Redo, save dot, Publish and More, and puts Export and View in More', async () => {
    setViewportWidth(390);
    renderBar();
    const topbar = screen.getByTestId('topbar');
    expect(topbar).toHaveAttribute('data-tier', 'phone');
    expect(topbar).toHaveAttribute('data-density', 'touch');
    expect(within(topbar).queryAllByTestId('toolbar-divider')).toHaveLength(0);
    const publish = within(topbar).getByRole('button', { name: 'Publish' });
    expect(publish.textContent).toBe('');
    expect(publish.className).toContain('h-11');
    expect(publish.className).toContain('w-11');
    const undo = within(topbar).getByRole('button', { name: 'Undo' });
    expect(undo.className).toContain('w-11');
    expect(publish.className).toContain('bg-primary');
    expect(within(topbar).queryByRole('button', { name: 'Export' })).toBeNull();
    expect(within(topbar).queryByRole('button', { name: 'View' })).toBeNull();
    expect(within(topbar).queryByRole('button', { name: /^Zoom / })).toBeNull();
    expect(within(topbar).queryByTestId('zoom-trigger')).toBeNull();
    expect(within(topbar).getByTestId('project-menu-trigger')).toBeInTheDocument();
    const status = within(topbar).getByTestId('save-status');
    expect(status).toHaveAttribute('role', 'status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status.querySelector('.sr-only')).toHaveTextContent('Saved');
    expect(screen.getByTestId('save-status-title')).toHaveAttribute('title', expect.stringContaining('Fixture data · @'));

    fireEvent.click(within(topbar).getByRole('button', { name: 'More' }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Export' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitemcheckbox', { name: /^Left panel/ })).toHaveAttribute('aria-checked', 'false');
    expect(within(menu).getByRole('menuitemcheckbox', { name: /^Right panel/ })).toHaveAttribute('aria-checked', 'false');
    expect(within(menu).getByRole('menuitemcheckbox', { name: /^Focus mode/ })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitemcheckbox', { name: /^Loop/ })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitemcheckbox', { name: 'Interface sound' })).toBeInTheDocument();
    for (const label of ['Dusk', 'Paper']) {
      expect(within(menu).getByRole('menuitemradio', { name: label })).toBeInTheDocument();
    }
    for (const name of [/^Fit/, /^Zoom to selection/, /^Reset panels/, /^Replay/, /Command palette/, /Keyboard shortcuts/]) {
      expect(within(menu).getByRole('menuitem', { name })).toBeInTheDocument();
    }
  });

  it('keeps project lifecycle items in the project menu and moves Keyboard shortcuts to More', async () => {
    renderBar();
    const topbar = screen.getByTestId('topbar');
    fireEvent.click(within(topbar).getByTestId('project-menu-trigger'));
    const menu = await screen.findByRole('menu');
    for (const name of ['Blank project', 'From starter profile', 'Theme studio', 'Remix style']) {
      expect(within(menu).getByRole('menuitem', { name })).toBeInTheDocument();
    }
    expect(within(menu).queryByRole('menuitem', { name: /Keyboard shortcuts/ })).toBeNull();
  });
});

describe('View menu and focus mode', () => {
  it('toggles panels, focus mode, fit and reset from the View menu', async () => {
    render(<EditorApp />);
    const openView = async () => {
      fireEvent.click(screen.getByTestId('view-menu-trigger'));
      const menu = await screen.findByRole('menu');
      return menu;
    };
    const waitClosed = async () => {
      await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    };

    let menu = await openView();
    const leftItem = within(menu).getByRole('menuitemcheckbox', { name: /^Left panel/ });
    expect(leftItem).toHaveAttribute('aria-checked', 'true');
    expect(leftItem).toHaveTextContent('Ctrl/⌘');
    fireEvent.click(leftItem);
    await waitClosed();
    expect(state().leftOpen).toBe(false);

    menu = await openView();
    expect(within(menu).getByRole('menuitemcheckbox', { name: /^Left panel/ })).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /^Right panel/ }));
    await waitClosed();
    expect(state().rightOpen).toBe(false);

    menu = await openView();
    fireEvent.click(within(menu).getByRole('menuitemcheckbox', { name: /^Focus mode/ }));
    await waitClosed();
    expect(state().focusMode).toBe(true);
    expect(state().leftOpen).toBe(false);
    expect(state().rightOpen).toBe(false);
    expect(state().timelineOpen).toBe(false);
    expect(state().activeMobilePanel).toBeNull();
    expect(screen.getByTestId('focus-exit')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('focus-exit'));
    expect(state().focusMode).toBe(false);
    expect(state().leftOpen).toBe(false);
    expect(state().rightOpen).toBe(false);
    expect(state().timelineOpen).toBe(true);

    menu = await openView();
    fireEvent.click(within(menu).getByRole('menuitem', { name: /^Reset panels/ }));
    await waitClosed();
    expect(state().leftOpen).toBe(true);
    expect(state().rightOpen).toBe(true);
    expect(state().timelineOpen).toBe(true);

    act(() => state().setViewport(2, { x: 0, y: 0 }));
    menu = await openView();
    expect(within(menu).getByRole('menuitem', { name: /^Fit/ })).toHaveTextContent('Shift');
    fireEvent.click(within(menu).getByRole('menuitem', { name: /^Fit/ }));
    await waitClosed();
    expect(state().zoom).not.toBe(2);
  });

  it('hides the phone dock in focus mode and exits with the floating button', async () => {
    setViewportWidth(390);
    render(<EditorApp />);
    expect(screen.getByRole('button', { name: 'Blocks' })).toBeInTheDocument();
    act(() => state().setFocusMode(true));
    expect(screen.getByTestId('focus-exit')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Blocks' })).toBeNull();
    fireEvent.click(screen.getByTestId('focus-exit'));
    expect(screen.getByRole('button', { name: 'Blocks' })).toBeInTheDocument();
    expect(screen.queryByTestId('focus-exit')).toBeNull();
  });

  it('keeps zoom out of the command bar at every tier and leaves zoom to the stage HUD', () => {
    for (const width of [1440, 1100, 800, 390] as const) {
      setViewportWidth(width);
      const rendered = renderBar();
      const topbar = screen.getByTestId('topbar');
      expect(within(topbar).queryByRole('button', { name: /^Zoom/i }), `zoom button at ${width}px`).toBeNull();
      expect(within(topbar).queryByTestId('zoom-trigger')).toBeNull();
      expect(within(topbar).queryByTestId('zoom-popover')).toBeNull();
      expect(screen.queryByRole('dialog', { name: 'Zoom' })).toBeNull();
      rendered.unmount();
    }

    setViewportWidth(1440);
    render(<EditorApp />);
    const topbar = screen.getByTestId('topbar');
    expect(within(topbar).queryByRole('button', { name: /^Zoom/i })).toBeNull();
    expect(topbar.querySelector('[data-testid="zoom-trigger"]')).toBeNull();

    const hud = screen.getByTestId('zoom-hud');
    expect(within(hud).getAllByRole('button')).toHaveLength(5);
    act(() => state().setViewport(1, { x: 0, y: 0 }));
    fireEvent.click(within(hud).getByRole('button', { name: 'Zoom in' }));
    expect(state().zoom).toBeCloseTo(1.2, 5);
    expect(within(hud).getByTestId('zoom-reset')).toHaveTextContent('120%');
    fireEvent.click(within(hud).getByRole('button', { name: 'Zoom out' }));
    expect(state().zoom).toBeCloseTo(1, 5);
    fireEvent.click(within(hud).getByRole('button', { name: 'Zoom in' }));
    fireEvent.click(within(hud).getByTestId('zoom-reset'));
    expect(state().zoom).toBe(1);
    act(() => state().setViewport(2, { x: 0, y: 0 }));
    fireEvent.click(within(hud).getByRole('button', { name: 'Fit card to stage' }));
    expect(state().zoom).not.toBe(2);
    expect(state().zoom).toBeGreaterThan(0);
    fireEvent.click(within(hud).getByRole('button', { name: 'Zoom to selection' }));
    expect(state().zoom).toBeGreaterThan(0);
  });
});

describe('toolbar controls and state sync', () => {
  it('keeps Replay and Loop in sync with the timeline dock and the card document', () => {
    render(<EditorApp />);
    const topbar = screen.getByTestId('topbar');
    const loopButton = within(topbar).getByRole('button', { name: 'Loop' });
    expect(loopButton).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(loopButton);
    expect(loopButton).toHaveAttribute('aria-pressed', 'true');
    expect(card().timeline?.loop).toBe(true);

    const dockLoop = within(screen.getByTestId('timeline-dock')).getByRole('button', { name: 'Loop' });
    expect(dockLoop).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(dockLoop);
    expect(loopButton).toHaveAttribute('aria-pressed', 'false');
    expect(card().timeline?.loop ?? false).toBe(false);

    const before = state().replayNonce;
    fireEvent.click(within(topbar).getByRole('button', { name: 'Replay' }));
    expect(state().replayNonce).toBe(before + 1);
  });

  it('switches the preview theme from the segmented pill', () => {
    renderBar();
    const topbar = screen.getByTestId('topbar');
    const dusk = within(topbar).getByRole('tab', { name: 'Dusk' });
    const paper = within(topbar).getByRole('tab', { name: 'Paper' });
    expect(dusk).toHaveAttribute('aria-selected', 'true');
    expect(state().previewTheme).toBe('dusk');
    fireEvent.click(paper);
    expect(state().previewTheme).toBe('paper');
    expect(paper).toHaveAttribute('aria-selected', 'true');
    expect(dusk).toHaveAttribute('aria-selected', 'false');
    fireEvent.keyDown(dusk, { key: 'ArrowRight' });
    expect(state().previewTheme).toBe('paper');
    fireEvent.click(dusk);
    expect(state().previewTheme).toBe('dusk');
  });

  it('announces save status transitions through a polite live region', async () => {
    renderBar();
    const status = screen.getByTestId('save-status');
    expect(status).toHaveAttribute('role', 'status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Saved');
    expect(status).toHaveAttribute('data-status', 'saved');

    act(() => state().updateCardSettings({ timeline: { duration: 5 } }));
    expect(status).toHaveAttribute('data-status', 'saving');
    expect(status).toHaveTextContent('Saving…');
    await waitFor(() => expect(status).toHaveAttribute('data-status', 'saved'), { timeout: 2500 });
    expect(status).toHaveTextContent('Saved');
    expect(screen.getByTestId('save-status-title')).toHaveAttribute('title', expect.stringContaining('Fixture data · @'));

    act(() => state().setActiveCard(0));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    act(() => state().updateCardSettings({ timeline: { duration: 6 } }));
    await waitFor(() => expect(status).toHaveAttribute('data-status', 'error'), { timeout: 2500 });
    expect(status).toHaveTextContent('Not saved');
  });

  it('shows tooltips with shortcut keycaps and explains disabled undo', async () => {
    renderBar();
    const topbar = screen.getByTestId('topbar');
    const replay = within(topbar).getByRole('button', { name: 'Replay' });

    const tooltipTexts = () => screen.queryAllByRole('tooltip').map((node) => node.textContent ?? '');

    fireEvent.pointerEnter(replay);
    await waitFor(() => {
      expect(tooltipTexts().some((text) => text.includes('Replay') && text.includes('R'))).toBe(true);
    });

    const undo = within(topbar).getByRole('button', { name: 'Undo' });
    expect(undo).toHaveAttribute('aria-disabled', 'true');
    fireEvent.pointerEnter(undo);
    await waitFor(() => {
      const matching = tooltipTexts().filter((text) => text.includes('Nothing to undo'));
      expect(matching.length).toBeGreaterThan(0);
      expect(matching[0]).toContain('Ctrl/⌘');
      expect(matching[0]).toContain('Z');
    });
    // Clicking a soft-disabled button changes nothing.
    fireEvent.click(undo);
    expect(activeCardOf(state()).layers).toHaveLength(0);

    act(() => {
      state().addLayer('badge');
    });
    const enabledUndo = within(topbar).getByRole('button', { name: 'Undo' });
    expect(enabledUndo).not.toHaveAttribute('aria-disabled');
    fireEvent.pointerEnter(enabledUndo);
    await waitFor(() => {
      expect(tooltipTexts().some((text) => text.startsWith('Undo') && text.includes('Ctrl/⌘') && !text.includes('Nothing'))).toBe(true);
    });
    fireEvent.click(enabledUndo);
    expect(activeCardOf(state()).layers).toHaveLength(0);

    const more = within(topbar).getByRole('button', { name: 'More' });
    fireEvent.pointerEnter(more);
    await waitFor(() => {
      expect(tooltipTexts().some((text) => text === 'More')).toBe(true);
    });
  });
});

describe('Cards section in the Layers panel', () => {
  it('collapses, selects, reorders with the keyboard, adds and reveals the active row', async () => {
    act(() => {
      state().addBlankCard();
      state().addBlankCard();
    });
    expect(activeProjectOf(state()).cards).toHaveLength(3);
    render(<EditorApp />);
    fireEvent.click(screen.getByRole('tab', { name: 'Layers' }));

    const toggle = await screen.findByTestId('cards-toggle');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute('aria-controls', 'cards-section-list');
    const list = screen.getByTestId('cards-list');
    expect(list.querySelectorAll('[data-card-row]')).toHaveLength(3);
    // No nested focus stops: rows are plain list items with one button each.
    expect(list.querySelectorAll('li[tabindex]')).toHaveLength(0);
    expect(screen.getByTestId('card-row-2')).toHaveAttribute('aria-current', 'true');

    // Select a row.
    fireEvent.click(screen.getByTestId('card-row-0'));
    expect(state().activeCardIndex).toBe(0);
    expect(screen.getByTestId('card-row-0')).toHaveAttribute('aria-current', 'true');
    expect(screen.getByTestId('card-row-2')).not.toHaveAttribute('aria-current', 'true');

    // Collapse and expand.
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('cards-list')).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('cards-list')).toBeInTheDocument();

    // Keyboard reorder: Alt plus ArrowDown moves the focused card and keeps it active.
    const orderBefore = activeProjectOf(state()).cards.map((item) => item.name);
    const row = screen.getByTestId('card-row-0');
    row.focus();
    fireEvent.keyDown(row, { key: 'ArrowDown', altKey: true });
    expect(activeProjectOf(state()).cards.map((item) => item.name)).toEqual([orderBefore[1], orderBefore[0], orderBefore[2]]);
    expect(state().activeCardIndex).toBe(1);
    expect(screen.getByTestId('cards-live')).toHaveTextContent(/Moved/);

    // Add card from the section header becomes active.
    fireEvent.click(screen.getByTestId('cards-add'));
    expect(activeProjectOf(state()).cards).toHaveLength(4);
    expect(state().activeCardIndex).toBe(3);
    expect(screen.getByTestId('card-row-3')).toHaveAttribute('aria-current', 'true');

    // Auto-scroll keeps the active row inside the capped list only.
    const listAfter = screen.getByTestId('cards-list');
    listAfter.scrollTop = 120;
    fireEvent.click(screen.getByTestId('card-row-0'));
    expect(listAfter.scrollTop).toBe(0);
  });
});

describe('toolbar shortcuts and command palette coverage', () => {
  it('handles single-letter and modifier shortcuts and ignores them in text fields, modals and menus', async () => {
    render(<EditorApp />);
    fireEvent.keyDown(window, { key: 'f' });
    expect(state().focusMode).toBe(true);
    expect(screen.getByTestId('focus-exit')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(state().focusMode).toBe(false);

    fireEvent.keyDown(window, { key: 't' });
    expect(state().previewTheme).toBe('paper');
    fireEvent.keyDown(window, { key: 't' });
    expect(state().previewTheme).toBe('dusk');

    fireEvent.keyDown(window, { key: 'l' });
    expect(card().timeline?.loop).toBe(true);
    fireEvent.keyDown(window, { key: 'l' });
    expect(card().timeline?.loop).toBe(false);

    const beforeReplay = state().replayNonce;
    fireEvent.keyDown(window, { key: 'r' });
    expect(state().replayNonce).toBe(beforeReplay + 1);

    fireEvent.keyDown(window, { key: 'b', code: 'KeyB', ctrlKey: true });
    expect(state().leftOpen).toBe(false);
    fireEvent.keyDown(window, { key: 'b', code: 'KeyB', ctrlKey: true });
    expect(state().leftOpen).toBe(true);

    fireEvent.keyDown(window, { key: 'b', code: 'KeyB', ctrlKey: true, altKey: true });
    expect(state().rightOpen).toBe(false);
    expect(state().leftOpen).toBe(true);
    fireEvent.keyDown(window, { key: 'b', code: 'KeyB', ctrlKey: true, altKey: true });
    expect(state().rightOpen).toBe(true);

    fireEvent.keyDown(window, { key: 'E', code: 'KeyE', ctrlKey: true, shiftKey: true });
    expect(state().modal).toBe('export');
    fireEvent.keyDown(window, { key: 'f' });
    expect(state().focusMode).toBe(false);
    act(() => state().setModal(null));

    fireEvent.keyDown(window, { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true });
    expect(state().modal).toBe('publish');
    act(() => state().setModal(null));

    // Text fields keep their native keys.
    const leftPanel = screen.getByTestId('left-panel');
    fireEvent.click(within(leftPanel).getByRole('tab', { name: 'Layers' }));
    const nameInput = await within(leftPanel).findByLabelText('Card name');
    fireEvent.keyDown(nameInput, { key: 'f' });
    fireEvent.keyDown(nameInput, { key: 't' });
    fireEvent.keyDown(nameInput, { key: 'l' });
    fireEvent.keyDown(nameInput, { key: 'b', code: 'KeyB', ctrlKey: true });
    expect(state().focusMode).toBe(false);
    expect(state().previewTheme).toBe('dusk');
    expect(card().timeline?.loop ?? false).toBe(false);
    expect(state().leftOpen).toBe(true);

    // Open menus ignore global keys as well.
    act(() => state().setModal(null));
    fireEvent.click(screen.getByTestId('more-menu-trigger'));
    const menu = await screen.findByRole('menu');
    fireEvent.keyDown(within(menu).getByRole('menuitemcheckbox', { name: 'Interface sound' }), { key: 'f' });
    expect(state().focusMode).toBe(false);
  });

  it('exposes toolbar actions in the existing command palette and lists new shortcuts in the sheet', async () => {
    render(<EditorApp />);
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const palette = await screen.findByRole('dialog', { name: /command palette/i });
    expect(palette).toBeInTheDocument();
    const combobox = screen.getByRole('combobox');
    fireEvent.change(combobox, { target: { value: 'focus mode' } });
    const focusOption = await screen.findByRole('option', { name: /Toggle focus mode/i });
    fireEvent.click(focusOption);
    expect(state().focusMode).toBe(true);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /command palette/i })).not.toBeInTheDocument());
    act(() => state().setFocusMode(false));

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    await screen.findByRole('dialog', { name: /command palette/i });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'publish dialog' } });
    const publishOption = await screen.findByRole('option', { name: /Open publish dialog/i });
    fireEvent.click(publishOption);
    expect(state().modal).toBe('publish');
    act(() => state().setModal(null));

    act(() => state().setModal('shortcuts'));
    const sheet = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    for (const label of ['Replay card', 'Toggle card loop', 'Switch Dusk or Paper preview', 'Toggle focus mode', 'Toggle left panel', 'Toggle right panel', 'Open export dialog', 'Open publish dialog']) {
      expect(sheet).toHaveTextContent(label);
    }
  });
});
