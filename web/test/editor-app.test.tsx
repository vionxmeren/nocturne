import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import EditorApp from '../src/editor/EditorApp';
import { activeCardOf, resetEditorForTests, useEditorStore } from '../src/editor/store';

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  window.dispatchEvent(new Event('resize'));
}

beforeEach(() => {
  localStorage.clear();
  resetEditorForTests();
  setViewportWidth(1440);
});

describe('editor shell', () => {
  it('renders the desktop three-pane studio and adds, undoes and redoes a block', async () => {
    render(<EditorApp />);
    expect(screen.getByTestId('editor-root')).toHaveAttribute('data-breakpoint', 'desktop');
    expect(screen.getByTestId('topbar')).toBeInTheDocument();
    expect(screen.getByTestId('stage-viewport')).toBeInTheDocument();
    expect(screen.getByTestId('timeline-dock')).toBeInTheDocument();
    expect(screen.getByTestId('left-panel')).toBeInTheDocument();
    expect(screen.getByTestId('inspector')).toBeInTheDocument();
    expect(activeCardOf(useEditorStore.getState()).layers).toHaveLength(0);

    fireEvent.click(screen.getByTestId('block-item-text'));
    expect(activeCardOf(useEditorStore.getState()).layers).toHaveLength(1);
    expect(screen.getByTestId('selection-overlay')).toBeInTheDocument();

    const topbar = screen.getByTestId('topbar');
    fireEvent.click(within(topbar).getByRole('button', { name: 'Undo' }));
    expect(activeCardOf(useEditorStore.getState()).layers).toHaveLength(0);
    fireEvent.click(within(topbar).getByRole('button', { name: 'Redo' }));
    expect(activeCardOf(useEditorStore.getState()).layers).toHaveLength(1);
  });

  it('switches to tablet drawers and phone bottom sheets', async () => {
    setViewportWidth(800);
    render(<EditorApp />);
    expect(screen.getByTestId('editor-root')).toHaveAttribute('data-breakpoint', 'tablet');
    // Panels now live in the View menu instead of the toolbar edge.
    fireEvent.click(screen.getByTestId('view-menu-trigger'));
    fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: /Left panel/ }));
    const drawer = await screen.findByTestId('tablet-drawer-left');
    expect(drawer).toBeInTheDocument();
    expect(useEditorStore.getState().leftOpen).toBe(true);
    fireEvent.click(within(drawer).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(useEditorStore.getState().leftOpen).toBe(false), { timeout: 3000 });
    await waitFor(() => expect(screen.queryByTestId('tablet-drawer-left')).not.toBeInTheDocument(), { timeout: 3000 });

    act(() => setViewportWidth(390));
    await waitFor(() => expect(screen.getByTestId('editor-root')).toHaveAttribute('data-breakpoint', 'phone'));
    // The bottom dock carries Blocks, Layers, Inspector and Timeline.
    fireEvent.click(screen.getByRole('button', { name: 'Blocks' }));
    expect(await screen.findByTestId('bottom-sheet')).toBeInTheDocument();
    expect(screen.getAllByTestId('block-item-badge').length).toBeGreaterThan(0);
  });

  it('opens the command palette with Ctrl+K and lists actions', async () => {
    render(<EditorApp />);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
    });
    expect(await screen.findByRole('dialog', { name: /command palette/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Add Text block/i })).toBeInTheDocument();
  });
});
