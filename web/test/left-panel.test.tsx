import './editorChunks';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EditorApp from '../src/editor/EditorApp';
import { BLOCK_CATEGORIES, BLOCK_ICONS } from '../src/editor/components/BlocksPanel';
import { translate } from '../src/i18n/catalog';
import { LAYER_TYPES } from '../src/editor/layerDefaults';
import { activeCardOf, activeProjectOf, resetEditorForTests, useEditorStore } from '../src/editor/store';

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  window.dispatchEvent(new Event('resize'));
}

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());
const project = () => activeProjectOf(state());

function seedStarter() {
  act(() => {
    expect(state().openTemplateAsNewProject('starter-profile')).toBe(true);
  });
}

function openLayersTab() {
  fireEvent.click(screen.getByRole('tab', { name: 'Layers' }));
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetEditorForTests();
  setViewportWidth(1440);
});

describe('left panel segmented tabs', () => {
  it('uses a compact tablist with mounted panels and roving keyboard navigation', () => {
    render(<EditorApp />);
    const panel = screen.getByTestId('left-panel');
    const tablist = within(panel).getByRole('tablist', { name: 'Editor panels' });
    expect(tablist).toBeInTheDocument();
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['Blocks', 'Layers', 'Templates']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0]).toHaveAttribute('tabindex', '0');
    expect(tabs[1]).toHaveAttribute('tabindex', '-1');
    expect(tabs.every((tab) => tab.getAttribute('draggable') === null)).toBe(true);

    const panels = within(panel).getAllByRole('tabpanel', { hidden: true });
    expect(panels).toHaveLength(3);
    expect(panels[0]).not.toHaveAttribute('hidden');
    expect(panels[1]).toHaveAttribute('hidden');
    expect(panels[2]).toHaveAttribute('hidden');
    expect(tabs[0]!.getAttribute('aria-controls')).toBe(panels[0]!.id);
    expect(panels[0]!.getAttribute('aria-labelledby')).toBe(tabs[0]!.id);

    // Left/Right/Home/End switch tabs and follow focus.
    tabs[0]!.focus();
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
    expect(state().leftTab).toBe('layers');
    expect(screen.getByRole('tab', { name: 'Layers' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Layers' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Layers' }), { key: 'End' });
    expect(state().leftTab).toBe('templates');
    expect(screen.getByRole('tab', { name: 'Templates' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Templates' }), { key: 'ArrowRight' });
    expect(state().leftTab).toBe('blocks');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Blocks' }), { key: 'ArrowLeft' });
    expect(state().leftTab).toBe('templates');
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Templates' }), { key: 'Home' });
    expect(state().leftTab).toBe('blocks');
  });

  it('preserves Cards collapse, group collapse, filters and scroll across tab switches', () => {
    seedStarter();
    const { container } = render(<EditorApp />);
    openLayersTab();
    fireEvent.click(screen.getByTestId('cards-toggle'));
    expect(screen.getByTestId('cards-toggle')).toHaveAttribute('aria-expanded', 'false');
    const groupRow = screen.getAllByRole('treeitem').find((row) => row.getAttribute('aria-expanded') === 'true')!;
    fireEvent.click(groupRow);
    expect(screen.getAllByRole('treeitem')).toHaveLength(5);

    // Filter values in Blocks and Templates.
    fireEvent.click(screen.getByRole('tab', { name: 'Blocks' }));
    fireEvent.change(screen.getByTestId('blocks-search'), { target: { value: 'chart' } });
    fireEvent.click(screen.getByTestId('block-category-data'));
    const blocksScroll = container.querySelector('[data-testid="blocks-scroll"]') as HTMLElement;
    blocksScroll.scrollTop = 64;

    fireEvent.click(screen.getByRole('tab', { name: 'Templates' }));
    fireEvent.click(screen.getByTestId('template-category-stats'));
    fireEvent.click(screen.getByTestId('templates-next'));
    const templatesScroll = container.querySelector('[data-testid="templates-scroll"]') as HTMLElement;
    templatesScroll.scrollTop = 48;

    fireEvent.click(screen.getByRole('tab', { name: 'Layers' }));
    expect(screen.getByTestId('cards-toggle')).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByRole('treeitem')).toHaveLength(5);

    fireEvent.click(screen.getByRole('tab', { name: 'Blocks' }));
    expect(screen.getByTestId('blocks-search')).toHaveValue('chart');
    expect(screen.getByTestId('block-category-data')).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('[data-testid="blocks-scroll"]')).toBe(blocksScroll);
    expect(blocksScroll.scrollTop).toBe(64);

    fireEvent.click(screen.getByRole('tab', { name: 'Templates' }));
    expect(screen.getByTestId('template-category-stats')).toHaveAttribute('aria-pressed', 'true');
    expect(container.querySelector('[data-testid="templates-scroll"]')).toBe(templatesScroll);
    expect(templatesScroll.scrollTop).toBe(48);
  });

  it('exposes localized aside and tab names without duplicate Editor panels landmarks', () => {
    localStorage.setItem('nocturne.locale.v1', 'ja');
    render(<EditorApp />);
    expect(screen.getByRole('complementary', { name: '左パネル' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'エディターパネル' })).toBeInTheDocument();
    const shape = screen.getByTestId('block-item-shape');
    expect(shape).toHaveTextContent('図形');
    expect(shape.textContent).not.toContain('?');
  });
});

describe('blocks library', () => {
  it('uses real buttons, one distinct icon per type, and covers all layer types in categories', () => {
    render(<EditorApp />);
    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="block-item-"]'));
    expect(items).toHaveLength(21);
    for (const item of items) {
      expect(item.tagName).toBe('BUTTON');
      expect(item.getAttribute('role')).toBeNull();
      expect(item.getAttribute('type')).toBe('button');
      expect(item.getAttribute('draggable')).toBe('true');
    }
    expect(Object.keys(BLOCK_ICONS).sort()).toEqual([...LAYER_TYPES].sort());
    expect(new Set(Object.values(BLOCK_ICONS)).size).toBe(LAYER_TYPES.length);
    const categoryTypes = Object.values(BLOCK_CATEGORIES).flat().sort();
    expect(categoryTypes).toEqual([...LAYER_TYPES].sort());
    const iconMarkup = items.map((item) => item.querySelector('span svg')?.outerHTML ?? '');
    expect(new Set(iconMarkup).size).toBe(21);
  });

  it('shows an icon chip, localized description and count metadata for every block and category', () => {
    render(<EditorApp />);
    for (const type of LAYER_TYPES) {
      const row = screen.getByTestId(`block-item-${type}`);
      expect(row.querySelector(`[data-block-icon="${type}"]`)).toBeTruthy();
      const description = translate('en', `blocks.descriptions.${type}`);
      expect(description, type).not.toBe(`blocks.descriptions.${type}`);
      expect(row.textContent, type).toContain(description);
      expect(row).toHaveAttribute('title', expect.stringContaining(description));
    }
    for (const [category, count] of [
      ['content', 5],
      ['data', 8],
      ['visuals', 4],
      ['layout', 4],
    ] as const) {
      expect(screen.getByRole('heading', { name: new RegExp(`^${category}`, 'i') })).toHaveTextContent(String(count));
    }
    fireEvent.click(screen.getByTestId('block-category-data'));
    expect(screen.queryByRole('heading', { name: /^Data/i })).toBeNull();
    expect(screen.getByTestId('blocks-scroll').textContent).toContain('8 blocks');
    fireEvent.click(screen.getByTestId('block-category-visuals'));
    expect(screen.getByTestId('blocks-scroll').textContent).toContain('4 blocks');
    fireEvent.change(screen.getByTestId('blocks-search'), { target: { value: 'portrait' } });
    expect(screen.getByTestId('blocks-scroll').textContent).toContain('1 block');
    expect(screen.getByTestId('block-item-avatar')).toHaveTextContent(translate('en', 'blocks.descriptions.avatar'));
  });

  it('searches localized descriptions without breaking existing synonyms', () => {
    render(<EditorApp />);
    fireEvent.change(screen.getByTestId('blocks-search'), { target: { value: 'calendar' } });
    expect(screen.getAllByTestId(/^block-item-/).map((item) => item.getAttribute('data-testid'))).toEqual([
      'block-item-heatmap',
    ]);
    fireEvent.change(screen.getByTestId('blocks-search'), { target: { value: 'trend' } });
    const trendIds = screen.getAllByTestId(/^block-item-/).map((item) => item.getAttribute('data-testid'));
    expect(trendIds).toContain('block-item-sparkline');
    expect(trendIds).not.toContain('block-item-text');
  });

  it('filters by search and category, shows an empty state, adds and drags blocks', () => {
    render(<EditorApp />);
    const visibleIds = () =>
      Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="block-item-"]')).map((item) =>
        item.getAttribute('data-testid')!.replace('block-item-', ''),
      );

    fireEvent.change(screen.getByTestId('blocks-search'), { target: { value: 'repo' } });
    expect(visibleIds()).toEqual(['repo-card']);
    fireEvent.change(screen.getByTestId('blocks-search'), { target: { value: 'チャート' } });
    expect(visibleIds()).toEqual([]);
    expect(screen.getByTestId('blocks-empty')).toBeInTheDocument();
    fireEvent.click(within(screen.getByTestId('blocks-empty')).getByRole('button', { name: 'Clear search' }));
    expect(screen.getByTestId('blocks-search')).toHaveValue('');
    expect(visibleIds()).toHaveLength(21);

    fireEvent.click(screen.getByTestId('block-category-data'));
    expect(screen.getByTestId('block-category-data')).toHaveAttribute('aria-pressed', 'true');
    expect(visibleIds().sort()).toEqual([...BLOCK_CATEGORIES.data].sort());
    expect(screen.queryByRole('heading', { name: /Content/ })).toBeNull();
    fireEvent.click(screen.getByTestId('block-category-all'));
    expect(screen.getByRole('heading', { name: /Content/ })).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('block-item-text'));
    expect(card().layers).toHaveLength(1);
    expect(card().layers[0]!.type).toBe('text');

    const setData = vi.fn();
    fireEvent.dragStart(screen.getByTestId('block-item-badge'), {
      dataTransfer: { setData, effectAllowed: 'none' },
    });
    expect(setData).toHaveBeenCalledWith('application/x-nocturne-block', 'badge');
    expect(setData).toHaveBeenCalledWith('text/plain', 'badge');
  });
});

describe('layers panel', () => {
  it('keeps a single Cards section, moves rename, duplicate and delete into it', () => {
    seedStarter();
    const { container } = render(<EditorApp />);
    openLayersTab();
    expect(container.querySelectorAll('section[aria-label="Cards"]')).toHaveLength(1);
    expect(within(screen.getByTestId('left-panel')).getAllByRole('button', { name: 'Delete card' })).toHaveLength(1);

    const nameInput = screen.getByRole('textbox', { name: 'Rename card' });
    expect(nameInput).toBe(within(screen.getByTestId('left-panel')).getByLabelText('Card name'));
    fireEvent.change(nameInput, { target: { value: 'hero-renamed' } });
    expect(project().cards[0]!.name).toBe('hero-renamed');

    const before = project().cards.length;
    fireEvent.click(screen.getByTestId('cards-duplicate'));
    expect(project().cards).toHaveLength(before + 1);
    expect(screen.getByTestId('cards-delete')).toBeEnabled();
    fireEvent.click(screen.getByTestId('cards-delete'));
    expect(project().cards).toHaveLength(before);
  });

  it('disables card delete when only one card remains', () => {
    render(<EditorApp />);
    openLayersTab();
    expect(project().cards).toHaveLength(1);
    expect(screen.getByTestId('cards-delete')).toBeDisabled();
  });

  it('toggles visibility and lock from each row while keeping the type icon', () => {
    seedStarter();
    render(<EditorApp />);
    openLayersTab();
    const firstRow = screen.getAllByRole('treeitem')[0]!;
    const id = firstRow.getAttribute('data-testid')!.replace('layer-row-', '');
    const iconCount = firstRow.querySelectorAll('svg').length;

    fireEvent.click(screen.getByTestId(`layer-hide-${id}`));
    expect(project().layerState.hero?.[id]?.hidden).toBe(true);
    expect(screen.getByTestId(`layer-row-${id}`)).toHaveAttribute('data-hidden', 'true');
    expect(screen.getByTestId(`layer-row-${id}`)).toHaveClass('opacity-50');
    expect(screen.getByTestId(`layer-hide-${id}`)).toHaveAttribute('aria-label', 'Show layer');
    expect(screen.getByTestId(`layer-hide-${id}`)).toHaveAttribute('data-state', 'hidden');
    expect(screen.getByTestId(`layer-row-${id}`).querySelectorAll('svg').length).toBeGreaterThanOrEqual(iconCount);

    fireEvent.click(screen.getByTestId(`layer-hide-${id}`));
    expect(project().layerState.hero?.[id]?.hidden).toBeUndefined();
    expect(screen.getByTestId(`layer-hide-${id}`)).toHaveAttribute('aria-label', 'Hide layer');

    fireEvent.click(screen.getByTestId(`layer-lock-${id}`));
    expect(project().layerState.hero?.[id]?.locked).toBe(true);
    expect(screen.getByTestId(`layer-row-${id}`)).toHaveAttribute('data-locked', 'true');
    expect(screen.getByTestId(`layer-row-${id}`)).toHaveClass('text-muted-foreground/70');
    expect(screen.getByTestId(`layer-lock-${id}`)).toHaveAttribute('aria-label', 'Unlock layer');
    fireEvent.click(screen.getByTestId(`layer-lock-${id}`));
    expect(project().layerState.hero?.[id]?.locked).toBeUndefined();
  });

  it('renders icon chips, depth rails, disclosure state, state dots and key hints', () => {
    seedStarter();
    render(<EditorApp />);
    openLayersTab();
    expect(screen.getByRole('heading', { name: /Layers/ })).toHaveTextContent(String(card().layers.length));
    const tree = screen.getByRole('tree', { name: 'Layers' });
    expect(tree).toHaveAttribute('aria-orientation', 'vertical');
    const rows = screen.getAllByRole('treeitem');
    const topRow = rows[0]!;
    expect(topRow.querySelectorAll('[data-depth-rail]')).toHaveLength(0);
    expect(topRow.querySelector('[data-testid^="layer-disclosure-"]')).toBeNull();
    expect(topRow.querySelector('[data-testid^="layer-actions-"]')?.className).toContain('group-hover/row:opacity-100');
    const groupRow = rows.find((row) => row.getAttribute('aria-expanded') === 'true')!;
    const groupId = groupRow.getAttribute('data-testid')!.replace('layer-row-', '');
    expect(groupRow).toHaveAttribute('data-group', 'true');
    const disclosure = screen.getByTestId(`layer-disclosure-${groupId}`);
    expect(disclosure.querySelector('svg')).toHaveClass('rotate-90');
    const childRow = rows[rows.indexOf(groupRow) + 1]!;
    expect(childRow).toHaveAttribute('aria-level', '2');
    expect(childRow.querySelectorAll('[data-depth-rail]')).toHaveLength(1);
    expect(childRow.querySelector('[data-state-dot]')).toBeNull();

    fireEvent.click(groupRow);
    expect(screen.getByTestId(`layer-disclosure-${groupId}`).querySelector('svg')).not.toHaveClass('rotate-90');
    expect(screen.getAllByRole('treeitem')).toHaveLength(5);

    const id = topRow.getAttribute('data-testid')!.replace('layer-row-', '');
    fireEvent.click(screen.getByTestId(`layer-hide-${id}`));
    expect(screen.getByTestId(`layer-row-${id}`).querySelector('[data-state-dot="hidden"]')).toBeTruthy();
    fireEvent.click(screen.getByTestId(`layer-hide-${id}`));
    expect(screen.getByTestId(`layer-row-${id}`).querySelector('[data-state-dot]')).toBeNull();
    fireEvent.click(screen.getByTestId(`layer-lock-${id}`));
    expect(screen.getByTestId(`layer-row-${id}`).querySelector('[data-state-dot="locked"]')).toBeTruthy();

    const hints = screen.getByTestId('layers-key-hints');
    expect(hints).toHaveTextContent('Navigate');
    expect(hints).toHaveTextContent('Groups');
    expect(hints).toHaveTextContent('Multi-select');
    expect(hints.querySelectorAll('kbd')).toHaveLength(3);
  });

  it('shows aria-hidden framed card previews that follow the preview theme and survive selection and reorder', () => {
    seedStarter();
    render(<EditorApp />);
    openLayersTab();
    const rows = () =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('[data-testid^="card-row-"]:not([data-testid^="card-row-handle"])'));
    expect(rows()).toHaveLength(11);

    const firstRow = rows()[0]!;
    const previewOf = (index: number) =>
      document.querySelector<HTMLElement>(`[data-testid="card-item-${index}"] [data-card-preview]`);
    // The button text and accessible name are only the zero-padded index and name;
    // the preview is a sibling so its SVG text never leaks into the button.
    expect(firstRow.textContent?.trim()).toBe('01 hero');
    expect(firstRow).toHaveAccessibleName('01 hero');
    expect(firstRow.querySelector('[data-card-preview]')).toBeNull();
    // No nested tab stops inside the row button.
    expect(firstRow.querySelectorAll('button, a, input, [tabindex]')).toHaveLength(0);

    const preview = previewOf(0)!;
    expect(preview).toBeTruthy();
    expect(preview).toHaveClass('n-card-preview', 'n-card-preview-compact');
    expect(preview).toHaveAttribute('aria-hidden', 'true');
    expect(preview).toHaveAttribute('data-fit', 'contain');
    expect(preview).toHaveAttribute('data-preview-theme', 'dusk');
    expect(preview.style.aspectRatio).toBe('880 / 432');
    expect(preview.querySelector('svg')).toBeTruthy();
    expect(preview.innerHTML.length).toBeGreaterThan(100);
    expect(preview.innerHTML).not.toContain('@font-face');
    expect(document.querySelectorAll('[data-testid="cards-section"] [data-card-preview]')).toHaveLength(11);
    for (let index = 0; index < 11; index += 1) {
      expect(previewOf(index)?.querySelector('svg'), `preview ${index}`).toBeTruthy();
      expect(previewOf(index)).toHaveAttribute('aria-hidden', 'true');
    }

    // Previews follow the current preview theme.
    const duskHtml = preview.innerHTML;
    act(() => state().setPreviewTheme('paper'));
    const paperPreview = previewOf(0)!;
    expect(paperPreview).toHaveAttribute('data-preview-theme', 'paper');
    expect(paperPreview.innerHTML).not.toBe(duskHtml);
    act(() => state().setPreviewTheme('dusk'));
    expect(previewOf(0)!.innerHTML).toBe(duskHtml);

    // Selection and reorder keep one preview per row and move it with its card.
    const cardPreviews = () => document.querySelectorAll('[data-testid="cards-section"] [data-card-preview]');
    expect(cardPreviews()).toHaveLength(11);
    fireEvent.click(rows()[1]!);
    expect(state().activeCardIndex).toBe(1);
    expect(cardPreviews()).toHaveLength(11);
    fireEvent.click(rows()[2]!);
    const movedHtml = previewOf(2)!.innerHTML;
    fireEvent.keyDown(rows()[2]!, { key: 'ArrowUp', altKey: true });
    expect(state().activeCardIndex).toBe(1);
    expect(cardPreviews()).toHaveLength(11);
    expect(previewOf(1)!.innerHTML).toBe(movedHtml);
    for (let index = 0; index < 11; index += 1) {
      expect(previewOf(index)?.querySelector('svg')).toBeTruthy();
    }
  });

  it('shows card index chips, metadata, framed previews, active state and footer panel details', () => {
    seedStarter();
    render(<EditorApp />);
    openLayersTab();
    const toggle = screen.getByTestId('cards-toggle');
    expect(toggle).toHaveTextContent(String(project().cards.length));
    expect(toggle.querySelector('svg')).toHaveClass('rotate-90');
    const firstRow = screen.getByTestId('card-item-0');
    expect(firstRow).toHaveAttribute('data-active', 'true');
    expect(firstRow.querySelectorAll('span.absolute')).toHaveLength(1);
    const button = screen.getByTestId('card-row-0');
    expect(button.textContent?.trim()).toBe('01 hero');
    expect(button).toHaveAccessibleName('01 hero');
    expect(button.querySelector('span')?.className).toContain('w-6');
    const firstCard = project().cards[0]!;
    const firstMeta = firstRow.querySelector('[data-card-meta="0"]') as HTMLElement;
    expect(firstMeta).toHaveTextContent(`${firstCard.layers.length} layers`);
    expect(firstMeta).toHaveTextContent(`${Math.round(firstCard.canvas.width)}×${Math.round(firstCard.canvas.height)}`);
    expect(firstMeta).toHaveAttribute('title', expect.stringContaining('layers'));
    const frame = firstRow.querySelector('[data-card-preview-frame="0"]') as HTMLElement;
    expect(frame.querySelector('[data-card-preview]')).toBeTruthy();
    expect(frame.className).toContain('border-primary/40');
    const secondMeta = screen.getByTestId('card-item-1').querySelector('[data-card-meta="1"]') as HTMLElement;
    expect(secondMeta).toHaveTextContent('1 layer');
    expect(secondMeta.textContent).not.toContain('1 layers');

    fireEvent.click(screen.getByTestId('card-row-1'));
    expect(screen.getByTestId('card-item-1')).toHaveAttribute('data-active', 'true');
    expect(screen.getByTestId('card-item-0')).not.toHaveAttribute('data-active');
    expect(screen.getByTestId('card-item-0').querySelectorAll('span.absolute')).toHaveLength(0);
    const section = screen.getByTestId('cards-section');
    expect(section.textContent).toContain('02 / 11');
    expect(section.textContent).toContain('Card name');

    fireEvent.click(toggle);
    expect(screen.getByTestId('cards-toggle').querySelector('svg')).not.toHaveClass('rotate-90');
    expect(screen.queryByTestId('cards-list')).toBeNull();
  });

  it('shows the selection action bar only with a selection and supports its actions', async () => {
    seedStarter();
    render(<EditorApp />);
    openLayersTab();
    expect(screen.queryByRole('toolbar', { name: 'Layer actions' })).toBeNull();

    const panel = within(screen.getByTestId('left-panel'));
    const rows = screen.getAllByRole('treeitem');
    const firstId = rows[0]!.getAttribute('data-testid')!.replace('layer-row-', '');
    fireEvent.click(rows[0]!);
    const bar = panel.getByRole('toolbar', { name: 'Layer actions' });
    expect(bar).toBeInTheDocument();
    expect(screen.getByTestId('layers-selection-count')).toHaveTextContent('1');
    expect(bar.className).toContain('border-primary/30');
    expect(bar.querySelectorAll('[data-selection-separator]')).toHaveLength(3);
    expect(bar.querySelectorAll('button')).toHaveLength(7);
    expect(state().selectedLayerIds).toEqual([firstId]);
    expect(within(bar).getByRole('button', { name: 'Move up' })).toBeEnabled();
    expect(within(bar).getByRole('button', { name: 'Ungroup layers' })).toBeDisabled();

    const layerCount = card().layers.length;
    fireEvent.click(within(bar).getByRole('button', { name: 'Duplicate' }));
    expect(card().layers).toHaveLength(layerCount + 1);

    // Re-select a row and toggle lock and hide from the More actions menu.
    const targetRow = screen.getAllByRole('treeitem')[1]!;
    const targetId = targetRow.getAttribute('data-testid')!.replace('layer-row-', '');
    fireEvent.click(targetRow);
    fireEvent.click(screen.getByTestId('layers-more-actions'));
    const menu = await screen.findByRole('menu');
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Lock layer' }));
    expect(project().layerState.hero?.[targetId]?.locked).toBe(true);

    fireEvent.click(screen.getByTestId('layers-more-actions'));
    const menuAgain = await screen.findByRole('menu');
    fireEvent.click(within(menuAgain).getByRole('menuitem', { name: 'Hide layer' }));
    expect(project().layerState.hero?.[targetId]?.hidden).toBe(true);

    // Delete removes the selection and hides the bar.
    fireEvent.click(within(bar).getByRole('button', { name: 'Delete' }));
    expect(screen.queryByRole('toolbar', { name: 'Layer actions' })).toBeNull();

    if (firstId) expect(state().selectedLayerIds).toEqual([]);
  });

  it('collapses and expands all groups and keeps tree keyboard navigation', () => {
    seedStarter();
    render(<EditorApp />);
    openLayersTab();
    expect(screen.getAllByRole('treeitem')).toHaveLength(9);
    const toggle = screen.getByTestId('layers-toggle-groups');
    expect(toggle).toHaveAttribute('aria-label', 'Collapse all groups');
    fireEvent.click(toggle);
    expect(screen.getAllByRole('treeitem')).toHaveLength(5);
    expect(toggle).toHaveAttribute('aria-label', 'Expand all groups');
    fireEvent.click(toggle);
    expect(screen.getAllByRole('treeitem')).toHaveLength(9);

    const tree = screen.getByRole('tree', { name: 'Layers' });
    expect(tree).toHaveAttribute('aria-multiselectable', 'true');
    const items = screen.getAllByRole('treeitem');
    items[0]!.focus();
    fireEvent.keyDown(items[0]!, { key: 'ArrowDown' });
    expect(items[1]).toHaveFocus();
    expect(items[1]).toHaveAttribute('tabindex', '0');
    expect(items[0]).toHaveAttribute('tabindex', '-1');
    fireEvent.keyDown(items[1]!, { key: 'ArrowDown' });
    const group = screen.getAllByRole('treeitem').find((row) => row.getAttribute('aria-expanded') === 'true')!;
    group.focus();
    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    expect(screen.getAllByRole('treeitem')).toHaveLength(5);
    expect(group).toHaveAttribute('aria-expanded', 'false');
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(screen.getAllByRole('treeitem')).toHaveLength(9);
    expect(group).toHaveAttribute('aria-expanded', 'true');
    const leaf = screen.getAllByRole('treeitem').find((row) => row.getAttribute('aria-expanded') === null)!;
    leaf.focus();
    fireEvent.keyDown(leaf, { key: 'Enter' });
    expect(leaf).toHaveAttribute('aria-selected', 'true');
  });
});

describe('templates browser', () => {
  it('paginates, filters, resets pages, shows an empty state and opens or appends templates', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByRole('tab', { name: 'Templates' }));
    const articles = () => Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="template-item-"]'));
    expect(articles()).toHaveLength(4);
    expect(screen.getByTestId('templates-page')).toHaveTextContent('Page 1 of 4');
    expect(screen.getByTestId('templates-prev')).toBeDisabled();
    expect(screen.getByTestId('templates-next')).toBeEnabled();

    fireEvent.click(screen.getByTestId('templates-next'));
    expect(screen.getByTestId('templates-page')).toHaveTextContent('Page 2 of 4');
    expect(articles()[0]).toHaveAttribute('data-testid', 'template-item-learn');

    // Changing category resets to page 1.
    fireEvent.click(screen.getByTestId('template-category-stats'));
    expect(screen.getByTestId('template-category-stats')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('templates-page')).toHaveTextContent('Page 1 of 1');
    expect(articles()).toHaveLength(4);
    expect(articles().map((item) => item.getAttribute('data-testid'))).toEqual([
      'template-item-activity',
      'template-item-heatmap',
      'template-item-stats-panel',
      'template-item-languages',
    ]);

    fireEvent.change(screen.getByTestId('templates-search'), { target: { value: 'heat' } });
    expect(articles()).toHaveLength(1);
    expect(articles()[0]).toHaveAttribute('data-testid', 'template-item-heatmap');

    fireEvent.change(screen.getByTestId('templates-search'), { target: { value: 'zzzz' } });
    expect(screen.getByTestId('templates-empty')).toBeInTheDocument();
    fireEvent.click(within(screen.getByTestId('templates-empty')).getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByTestId('templates-search')).toHaveValue('');
    expect(screen.getByTestId('template-category-all')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('templates-page')).toHaveTextContent('Page 1 of 4');

    const projectsBefore = state().projects.length;
    const cardsBefore = project().cards.length;
    fireEvent.click(within(articles()[0]!).getByRole('button', { name: 'Add' }));
    expect(project().cards).toHaveLength(cardsBefore + 11);
    fireEvent.click(within(articles()[0]!).getByRole('button', { name: 'Open' }));
    expect(state().projects).toHaveLength(projectsBefore + 1);
    expect(activeProjectOf(state()).cards).toHaveLength(11);
  });

  it('shows template metadata, category counts, summary and pager detail in the panel', () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByRole('tab', { name: 'Templates' }));
    expect(screen.getByTestId('template-category-all')).toHaveTextContent('15');
    expect(screen.getByTestId('template-category-profile')).toHaveTextContent('4');
    expect(screen.getByTestId('template-category-stats')).toHaveTextContent('4');
    expect(screen.getByTestId('templates-summary')).toHaveTextContent('All');
    expect(screen.getByTestId('templates-summary')).toHaveTextContent('15 templates');
    const starter = screen.getByTestId('template-item-starter-profile');
    expect(starter.querySelector('[data-template-meta="cards"]')).toHaveTextContent('11 cards');
    expect(starter.querySelector('[data-template-meta="layers"]')).toHaveTextContent('9 layers');
    expect(starter.querySelector('[data-template-meta="size"]')).toHaveTextContent('880 × 432');
    expect(screen.getByTestId('templates-range')).toHaveTextContent('1-4 of 15');
    expect(screen.getByTestId('templates-dots').children).toHaveLength(4);

    fireEvent.click(screen.getByTestId('template-category-stats'));
    expect(screen.getByTestId('templates-summary')).toHaveTextContent('Stats');
    expect(screen.getByTestId('templates-summary')).toHaveTextContent('4 templates');
    expect(screen.getByTestId('templates-page')).toHaveTextContent('Page 1 of 1');
    expect(screen.getByTestId('templates-range')).toHaveTextContent('1-4 of 4');
    expect(screen.getByTestId('templates-dots').children).toHaveLength(1);
    for (const article of Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="template-item-"]'))) {
      expect(article.querySelector('[data-template-meta="cards"]'), article.dataset.testid).toBeTruthy();
      expect(article.querySelector('[data-template-meta="layers"]'), article.dataset.testid).toBeTruthy();
      expect(article.querySelector('[data-template-meta="size"]'), article.dataset.testid).toBeTruthy();
    }

    fireEvent.change(screen.getByTestId('templates-search'), { target: { value: 'zzzz' } });
    expect(screen.getByTestId('templates-empty')).toHaveTextContent('Try another word or clear the category filter.');
    expect(screen.getByTestId('templates-summary')).toHaveTextContent('0 templates');
    expect(screen.getByTestId('templates-range')).toHaveTextContent('0 of 0');
  });

  it('uses the shared framed preview in the Templates panel and the template picker', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByRole('tab', { name: 'Templates' }));
    const panelArticles = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="template-item-"]'));
    expect(panelArticles).toHaveLength(4);
    for (const article of panelArticles) {
      const preview = article.querySelector<HTMLElement>('[data-card-preview]')!;
      expect(preview).toBeTruthy();
      expect(preview).toHaveClass('n-card-preview');
      expect(preview).toHaveAttribute('aria-hidden', 'true');
      expect(preview).toHaveAttribute('data-fit', 'contain');
      expect(preview).toHaveAttribute('data-preview-theme', 'dusk');
      expect(preview.style.aspectRatio).toBe('880 / 432');
      expect(preview.querySelector('svg')).toBeTruthy();
    }
    const starterPanel = document.querySelector<HTMLElement>('[data-testid="template-item-starter-profile"] [data-card-preview]')!;
    expect(starterPanel).toBeTruthy();
    const panelDuskHtml = starterPanel.innerHTML;

    act(() => state().setPreviewTheme('paper'));
    const panelPaper = document.querySelector<HTMLElement>('[data-testid="template-item-starter-profile"] [data-card-preview]')!;
    expect(panelPaper).toHaveAttribute('data-preview-theme', 'paper');
    expect(panelPaper.innerHTML).not.toBe(panelDuskHtml);

    act(() => state().setModal('templates'));
    const dialog = await screen.findByRole('dialog', { name: 'Template picker' });
    const dialogCards = Array.from(dialog.querySelectorAll<HTMLElement>('[data-testid^="template-card-"]'));
    expect(dialogCards).toHaveLength(6);
    for (const card of dialogCards) {
      const preview = card.querySelector<HTMLElement>('[data-card-preview]')!;
      expect(preview).toHaveClass('n-card-preview');
      expect(preview).toHaveAttribute('aria-hidden', 'true');
      expect(preview).toHaveAttribute('data-fit', 'contain');
      expect(preview).toHaveAttribute('data-preview-theme', 'paper');
      expect(preview.style.aspectRatio).toBe('880 / 432');
      expect(preview.querySelector('svg')).toBeTruthy();
    }
    const starterDialog = dialog.querySelector<HTMLElement>('[data-testid="template-card-starter-profile"] [data-card-preview]')!;
    expect(starterDialog.className).toBe(panelPaper.className);
    expect(starterDialog.getAttribute('data-fit')).toBe(panelPaper.getAttribute('data-fit'));
    expect(starterDialog.style.aspectRatio).toBe(panelPaper.style.aspectRatio);

    // Both surfaces follow the theme back to Dusk.
    act(() => state().setPreviewTheme('dusk'));
    expect(document.querySelector('[data-testid="template-card-starter-profile"] [data-card-preview]')).toHaveAttribute(
      'data-preview-theme',
      'dusk',
    );
    expect(document.querySelector('[data-testid="template-item-starter-profile"] [data-card-preview]')).toHaveAttribute(
      'data-preview-theme',
      'dusk',
    );
  });

  it('shows card metadata, category counts, search, range and preview theme in the template picker', async () => {
    render(<EditorApp />);
    act(() => state().setModal('templates'));
    const dialog = await screen.findByRole('dialog', { name: 'Template picker' });

    // Every card carries card count, layer count and canvas size metadata.
    const starter = within(dialog).getByTestId('template-card-starter-profile');
    expect(starter.querySelector('[data-template-meta="cards"]')).toHaveTextContent('11 cards');
    expect(starter.querySelector('[data-template-meta="layers"]')).toHaveTextContent('9 layers');
    expect(starter.querySelector('[data-template-meta="size"]')).toHaveTextContent('880 × 432');
    const hero = within(dialog).getByTestId('template-card-hero');
    expect(hero.querySelector('[data-template-meta="cards"]')).toHaveTextContent('1 card');
    expect(hero.querySelector('[data-template-meta="layers"]')).toHaveTextContent('9 layers');
    const tile = within(dialog).getByTestId('template-card-build');
    expect(tile.querySelector('[data-template-meta="layers"]')).toHaveTextContent('1 layer');
    expect(tile.querySelector('[data-template-meta="size"]')).toHaveTextContent('293.333 × 222');
    for (const card of Array.from(dialog.querySelectorAll<HTMLElement>('[data-testid^="template-card-"]'))) {
      expect(card.querySelector('[data-template-meta="cards"]'), card.dataset.testid).toBeTruthy();
      expect(card.querySelector('[data-template-meta="layers"]'), card.dataset.testid).toBeTruthy();
      expect(card.querySelector('[data-template-meta="size"]'), card.dataset.testid).toBeTruthy();
    }

    // Category tabs count templates per filter (decorative for assistive tech).
    expect(dialog.querySelector('[data-template-tab-count="all"]')).toHaveTextContent('15');
    expect(dialog.querySelector('[data-template-tab-count="profile"]')).toHaveTextContent('4');
    expect(dialog.querySelector('[data-template-tab-count="tiles"]')).toHaveTextContent('3');
    expect(dialog.querySelector('[data-template-tab-count="stats"]')).toHaveTextContent('4');
    expect(dialog.querySelector('[data-template-tab-count="repos"]')).toHaveTextContent('1');
    expect(dialog.querySelector('[data-template-tab-count="titles"]')).toHaveTextContent('2');
    expect(dialog.querySelector('[data-template-tab-count="utility"]')).toHaveTextContent('1');

    // Footer reports page, range and the preview theme used by the thumbnails.
    expect(within(dialog).getByTestId('template-picker-page')).toHaveTextContent('Page 1 of 3');
    expect(within(dialog).getByTestId('template-picker-range')).toHaveTextContent('1-6 of 15');
    expect(within(dialog).getByTestId('template-picker-footer')).toHaveTextContent('Dusk preview');
    act(() => state().setPreviewTheme('paper'));
    expect(within(dialog).getByTestId('template-picker-footer')).toHaveTextContent('Paper preview');
    act(() => state().setPreviewTheme('dusk'));

    // Paging remounts the animated grid and updates the range.
    const gridBefore = within(dialog).getByTestId('template-picker-grid');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next page' }));
    const gridAfter = within(dialog).getByTestId('template-picker-grid');
    expect(gridAfter).not.toBe(gridBefore);
    expect(within(dialog).getByTestId('template-picker-page')).toHaveTextContent('Page 2 of 3');
    expect(within(dialog).getByTestId('template-picker-range')).toHaveTextContent('7-12 of 15');

    // Search matches localized labels, ids and layer content, and resets the page.
    fireEvent.change(within(dialog).getByTestId('template-picker-search'), { target: { value: 'heat' } });
    expect(within(dialog).getByTestId('template-picker-page')).toHaveTextContent('Page 1 of 1');
    expect(within(dialog).getByTestId('template-picker-range')).toHaveTextContent('1-1 of 1');
    expect(dialog.querySelectorAll('[data-testid^="template-card-"]')).toHaveLength(1);
    expect(within(dialog).getByTestId('template-card-heatmap')).toBeInTheDocument();
    fireEvent.change(within(dialog).getByTestId('template-picker-search'), { target: { value: 'chart' } });
    expect(within(dialog).getByTestId('template-card-activity')).toBeInTheDocument();

    fireEvent.change(within(dialog).getByTestId('template-picker-search'), { target: { value: 'zzzz' } });
    expect(within(dialog).getByTestId('template-picker-empty')).toBeInTheDocument();
    expect(within(dialog).getByTestId('template-picker-range')).toHaveTextContent('0 of 0');
    expect(within(dialog).getByTestId('template-picker-page')).toHaveTextContent('Page 1 of 1');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear filters' }));
    expect(within(dialog).getByTestId('template-picker-search')).toHaveValue('');
    expect(dialog.querySelectorAll('[data-testid^="template-card-"]')).toHaveLength(6);
    expect(within(dialog).getByTestId('template-picker-range')).toHaveTextContent('1-6 of 15');
  });
});

describe('phone left panel sheet', () => {
  it('exposes Blocks, Layers and Templates tabs inside the Blocks and Layers bottom sheets', async () => {
    resetEditorForTests();
    setViewportWidth(390);
    render(<EditorApp />);
    expect(screen.getByTestId('editor-root')).toHaveAttribute('data-breakpoint', 'phone');

    fireEvent.click(screen.getByRole('button', { name: 'Layers' }));
    const sheet = await screen.findByTestId('bottom-sheet');
    const tabs = within(sheet).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['Blocks', 'Layers', 'Templates']);
    expect(within(sheet).getByRole('tab', { name: 'Layers' })).toHaveAttribute('aria-selected', 'true');
    expect(within(sheet).getByTestId('cards-section')).toBeInTheDocument();

    fireEvent.click(within(sheet).getByRole('tab', { name: 'Templates' }));
    expect(within(sheet).getByTestId('templates-search')).toBeInTheDocument();
    expect(within(sheet).getByTestId('templates-page')).toHaveTextContent('Page 1 of 4');

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByTestId('bottom-sheet')).not.toBeInTheDocument(), { timeout: 3000 });

    fireEvent.click(screen.getByRole('button', { name: 'Blocks' }));
    const sheetAgain = await screen.findByTestId('bottom-sheet');
    expect(within(sheetAgain).getByRole('tab', { name: 'Blocks' })).toHaveAttribute('aria-selected', 'true');
    expect(within(sheetAgain).getByTestId('block-item-text')).toBeInTheDocument();
  });
});
