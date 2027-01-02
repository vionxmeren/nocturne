import { expect, test, type Locator, type Page } from '@playwright/test';
import { gotoEditor, projectName } from './helpers';

type Mode = 'desktop' | 'tablet' | 'phone';
type TabId = 'blocks' | 'layers' | 'templates';

const TAB_LABELS: Record<TabId, string> = { blocks: 'Blocks', layers: 'Layers', templates: 'Templates' };

async function expectNoOverflow(page: Page, label: string): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${label} horizontal overflow`).toBeLessThanOrEqual(1);
}

async function clickTab(panel: Locator, tab: TabId): Promise<void> {
  const button = panel.getByRole('tab', { name: TAB_LABELS[tab], exact: true });
  if ((await button.getAttribute('aria-selected')) !== 'true') await button.click();
}

async function openLeft(page: Page, mode: Mode, initial: TabId = 'blocks'): Promise<Locator> {
  if (mode === 'desktop') {
    const panel = page.getByTestId('left-panel');
    await expect(panel).toBeVisible();
    await clickTab(panel, initial);
    return panel;
  }
  if (mode === 'tablet') {
    await page.getByTestId('topbar').getByRole('button', { name: 'View', exact: true }).click();
    await page.getByRole('menuitemcheckbox', { name: /Left panel/ }).click();
    const drawer = page.getByTestId('tablet-drawer-left');
    await expect(drawer).toBeVisible();
    await page.waitForTimeout(350);
    await clickTab(drawer, initial);
    return drawer;
  }
  await page.getByRole('button', { name: initial === 'layers' ? 'Layers' : 'Blocks', exact: true }).click();
  const sheet = page.getByTestId('bottom-sheet');
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(450);
  await clickTab(sheet, initial);
  return sheet;
}

async function setPreviewTheme(page: Page, theme: 'Dusk' | 'Paper'): Promise<void> {
  const topbar = page.getByTestId('topbar');
  const tab = topbar.getByRole('tab', { name: theme, exact: true });
  if ((await tab.count()) > 0) {
    await tab.click();
    return;
  }
  await topbar.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitemradio', { name: theme, exact: true }).click();
  await expect(page.getByRole('menu')).toBeHidden();
}

async function expectMinHeight(locator: Locator, min: number, label: string): Promise<void> {
  const count = await locator.count();
  expect(count, `${label} count`).toBeGreaterThan(0);
  for (let index = 0; index < count; index += 1) {
    const box = await locator.nth(index).boundingBox();
    expect(box, `${label} ${index} box`).not.toBeNull();
    expect(box!.height, `${label} ${index} height`).toBeGreaterThanOrEqual(min - 0.5);
  }
}

test.describe('left panel refactor', () => {
  test('segmented tabs fit, support keyboard navigation and keep per-tab state and scroll', async ({ page }, testInfo) => {
    const mode = projectName(testInfo) as Mode;
    await gotoEditor(page);
    const panel = await openLeft(page, mode, 'blocks');

    const tablist = panel.getByRole('tablist');
    const tabBox = await tablist.boundingBox();
    expect(tabBox).not.toBeNull();
    expect(Math.abs(tabBox!.height - (mode === 'desktop' ? 40 : 44))).toBeLessThanOrEqual(1.5);
    const geometry = await panel.evaluate((el) => {
      const list = el.querySelector('[role="tablist"]') as HTMLElement;
      const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
      return {
        listOverflow: list.scrollWidth - list.clientWidth,
        tabs: tabs.map((tab) => {
          const label = tab.querySelector('span:last-child') as HTMLElement;
          const box = tab.getBoundingClientRect();
          return {
            text: label.textContent?.trim(),
            width: box.width,
            height: box.height,
            truncated: label.scrollWidth > label.clientWidth + 0.5,
            draggable: tab.getAttribute('draggable'),
          };
        }),
      };
    });
    expect(geometry.listOverflow).toBeLessThanOrEqual(1);
    expect(geometry.tabs.map((tab) => tab.text)).toEqual(['Blocks', 'Layers', 'Templates']);
    for (const tab of geometry.tabs) {
      expect(tab.width).toBeGreaterThanOrEqual(44);
      expect(tab.height).toBeGreaterThanOrEqual(mode === 'desktop' ? 32 : 44);
      expect(tab.truncated).toBe(false);
      expect(tab.draggable).toBeNull();
    }

    // Roving keyboard navigation: arrows, Home and End.
    const blocksTab = panel.getByRole('tab', { name: 'Blocks', exact: true });
    await blocksTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(panel.getByRole('tab', { name: 'Layers', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(panel.getByRole('tab', { name: 'Layers', exact: true })).toBeFocused();
    await page.keyboard.press('End');
    await expect(panel.getByRole('tab', { name: 'Templates', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(panel.getByRole('tab', { name: 'Templates', exact: true })).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(panel.getByRole('tab', { name: 'Blocks', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(panel.getByRole('tab', { name: 'Templates', exact: true })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(panel.getByRole('tab', { name: 'Blocks', exact: true })).toHaveAttribute('aria-selected', 'true');

    // All three panels stay mounted.
    await expect(panel.locator('[role="tabpanel"]')).toHaveCount(3);

    // Layers collapse state survives a tab switch.
    await clickTab(panel, 'layers');
    const cardsToggle = panel.getByTestId('cards-toggle');
    await expect(cardsToggle).toHaveAttribute('aria-expanded', 'true');
    await cardsToggle.click();
    await expect(cardsToggle).toHaveAttribute('aria-expanded', 'false');
    const expandedGroup = panel.locator('[role="treeitem"][aria-expanded="true"]').first();
    await expect(expandedGroup).toHaveCount(1);
    const rowsExpanded = await panel.locator('[role="treeitem"]').count();
    await expandedGroup.click();
    await expect(panel.locator('[role="treeitem"]')).not.toHaveCount(rowsExpanded);
    const rowsCollapsed = await panel.locator('[role="treeitem"]').count();

    // Blocks search and scroll survive a tab switch.
    await clickTab(panel, 'blocks');
    await panel.getByTestId('blocks-search').fill('chart');
    await expect(panel.locator('[data-testid^="block-item-"]')).toHaveCount(1);
    await clickTab(panel, 'templates');
    await panel.getByTestId('template-category-stats').click();
    await expect(panel.getByTestId('template-category-stats')).toHaveAttribute('aria-pressed', 'true');
    const templatesScroll = panel.getByTestId('templates-scroll');
    await templatesScroll.evaluate((el) => {
      el.scrollTop = 60;
    });
    const templateScrollTop = await templatesScroll.evaluate((el) => el.scrollTop);
    expect(templateScrollTop).toBeGreaterThan(0);

    await clickTab(panel, 'layers');
    await expect(cardsToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(panel.locator('[role="treeitem"]')).toHaveCount(rowsCollapsed);
    await cardsToggle.click();
    await expect(cardsToggle).toHaveAttribute('aria-expanded', 'true');

    await clickTab(panel, 'blocks');
    await expect(panel.getByTestId('blocks-search')).toHaveValue('chart');
    await expect(panel.locator('[data-testid^="block-item-"]')).toHaveCount(1);
    await panel.getByRole('button', { name: 'Clear search' }).click();
    await expect(panel.getByTestId('blocks-search')).toHaveValue('');
    const blocksScrollTop = await panel.getByTestId('blocks-scroll').evaluate((el) => {
      el.scrollTop = 120;
      return el.scrollTop;
    });
    expect(blocksScrollTop).toBeGreaterThan(0);

    await clickTab(panel, 'templates');
    await expect(panel.getByTestId('template-category-stats')).toHaveAttribute('aria-pressed', 'true');
    expect(await panel.getByTestId('templates-scroll').evaluate((el) => el.scrollTop)).toBe(templateScrollTop);
    await clickTab(panel, 'blocks');
    expect(await panel.getByTestId('blocks-scroll').evaluate((el) => el.scrollTop)).toBe(blocksScrollTop);

    // No shared tabpanel scroll carry: scrolling Templates leaves Layers at the top.
    await clickTab(panel, 'templates');
    await panel.getByTestId('templates-scroll').evaluate((el) => {
      el.scrollTop = 73;
    });
    await clickTab(panel, 'layers');
    expect(await panel.getByTestId('layers-tree').evaluate((el) => el.scrollTop)).toBe(0);
    expect(await panel.getByTestId('cards-list').evaluate((el) => el.scrollTop)).toBe(0);
    await expectNoOverflow(page, `${mode} left panel`);
  });

  test('blocks library searches, filters, adds, drags and exposes real buttons', async ({ page }, testInfo) => {
    const mode = projectName(testInfo) as Mode;
    await gotoEditor(page);
    const panel = await openLeft(page, mode, 'blocks');

    const analysis = await panel.evaluate((el) => {
      const items = Array.from(el.querySelectorAll<HTMLButtonElement>('[data-testid^="block-item-"]'));
      const icons = items.map((item) => item.querySelector('span svg')?.outerHTML ?? '');
      return {
        count: items.length,
        allButtons: items.every((item) => item.tagName === 'BUTTON' && item.getAttribute('role') === null && item.type === 'button'),
        draggable: items.every((item) => item.getAttribute('draggable') === 'true'),
        titled: items.every((item) => Boolean(item.getAttribute('title'))),
        uniqueIcons: new Set(icons).size,
        described: items.filter((item) => {
          const desc = item.querySelector('[data-block-desc]') as HTMLElement | null;
          return !desc || desc.textContent!.trim().length === 0;
        }).length,
        heights: items.map((item) => Math.round(item.getBoundingClientRect().height)),
        truncated: items.filter((item) => {
          const label = item.querySelector('span:last-of-type') as HTMLElement;
          return label.scrollWidth > label.clientWidth + 0.5;
        }).length,
        truncatedDescriptions: items.filter((item) => {
          const desc = item.querySelector('[data-block-desc]') as HTMLElement | null;
          return desc ? desc.scrollWidth > desc.clientWidth + 0.5 : false;
        }).length,
      };
    });
    expect(analysis.count).toBe(21);
    expect(analysis.allButtons).toBe(true);
    expect(analysis.draggable).toBe(true);
    expect(analysis.titled).toBe(true);
    expect(analysis.uniqueIcons).toBe(21);
    expect(analysis.described).toBe(0);
    expect(analysis.truncated).toBe(0);
    expect(analysis.truncatedDescriptions).toBe(0);
    // Category headings carry their member count next to the title.
    await expect(panel.getByRole('heading', { name: /^Content/ })).toContainText('5');
    await expect(panel.getByRole('heading', { name: /^Data/ })).toContainText('8');
    expect(Math.min(...analysis.heights)).toBeGreaterThanOrEqual(mode === 'desktop' ? 32 : 44);
    if (mode === 'desktop') expect(Math.max(...analysis.heights)).toBeLessThanOrEqual(40);

    // Grouped headings on the default view.
    await expect(panel.getByRole('heading', { name: /^Content/ })).toBeVisible();
    await expect(panel.getByRole('heading', { name: /^Data/ })).toBeVisible();
    await expect(panel.getByRole('heading', { name: /^Visuals/ })).toBeVisible();
    await expect(panel.getByRole('heading', { name: /^Layout/ })).toBeVisible();

    // Search by name, type key and English keywords.
    await panel.getByTestId('blocks-search').fill('repo');
    await expect(panel.locator('[data-testid^="block-item-"]')).toHaveCount(1);
    await expect(panel.getByTestId('block-item-repo-card')).toBeVisible();
    await expect(panel.getByRole('heading', { name: /^Content/ })).toHaveCount(0);
    await panel.getByTestId('blocks-search').fill('bar-chart');
    await expect(panel.getByTestId('block-item-bar-chart')).toBeVisible();
    await panel.getByTestId('blocks-search').fill('zzzz');
    await expect(panel.getByTestId('blocks-empty')).toBeVisible();
    await panel.getByTestId('blocks-empty').getByRole('button', { name: 'Clear search' }).click();
    await expect(panel.getByTestId('blocks-search')).toHaveValue('');
    await expect(panel.locator('[data-testid^="block-item-"]')).toHaveCount(21);

    // Category chips are toggle buttons with aria-pressed.
    await panel.getByTestId('block-category-data').click();
    await expect(panel.getByTestId('block-category-data')).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.getByTestId('block-category-all')).toHaveAttribute('aria-pressed', 'false');
    await expect(panel.locator('[data-testid^="block-item-"]')).toHaveCount(8);
    await expect(panel.getByRole('heading', { name: /^Content/ })).toHaveCount(0);
    await panel.getByTestId('block-category-visuals').click();
    await expect(panel.locator('[data-testid^="block-item-"]')).toHaveCount(4);
    await expect(panel.getByTestId('block-item-shape')).toBeVisible();
    await panel.getByTestId('block-category-all').click();
    await expect(panel.locator('[data-testid^="block-item-"]')).toHaveCount(21);

    // Click adds a layer and enables undo.
    const undo = page.getByTestId('topbar').getByRole('button', { name: 'Undo', exact: true });
    await expect(undo).toHaveAttribute('aria-disabled', 'true');
    await panel.getByTestId('block-item-badge').click();
    await expect(undo).not.toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByText('Added Badge').first()).toBeVisible();

    // Drag start carries the block type payload.
    const payload = await panel.evaluate((el) => {
      const button = el.querySelector('[data-testid="block-item-badge"]') as HTMLElement;
      const data = new DataTransfer();
      button.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: data }));
      return { custom: data.getData('application/x-nocturne-block'), plain: data.getData('text/plain') };
    });
    expect(payload).toEqual({ custom: 'badge', plain: 'badge' });
    await expectNoOverflow(page, `${mode} blocks`);
  });

  test('layers outliner has row controls, a contextual selection bar and card actions', async ({ page }, testInfo) => {
    const mode = projectName(testInfo) as Mode;
    await gotoEditor(page);
    const panel = await openLeft(page, mode, 'layers');

    // One Cards section, no filmstrip duplicate.
    await expect(panel.locator('section[aria-label="Cards"]')).toHaveCount(1);
    await expect(panel.getByTestId('cards-list')).toBeVisible();
    await expect(panel.getByTestId('cards-toggle')).toHaveAttribute('aria-expanded', 'true');
    const barToggle = panel.getByTestId('layers-toggle-groups');
    await expect(barToggle).toHaveAttribute('aria-label', 'Collapse all groups');

    // Card rename, duplicate and delete moved into the Cards section.
    const renameInput = panel.getByRole('textbox', { name: 'Rename card', exact: true });
    await expect(renameInput).toBeVisible();
    await renameInput.fill('hero-renamed');
    await expect(panel.getByTestId('card-row-0')).toContainText('hero-renamed');
    await renameInput.fill('hero');
    await expect(panel.getByTestId('card-row-0')).toContainText('hero');
    // Card rows show an active state, layer and size metadata and a framed preview sibling.
    const firstCard = panel.getByTestId('card-item-0');
    await expect(firstCard).toHaveAttribute('data-active', 'true');
    await expect(firstCard.locator('[data-card-meta="0"]')).toContainText('layers');
    await expect(firstCard.locator('[data-card-preview-frame="0"] [data-card-preview]')).toHaveCount(1);
    await expect(panel.getByTestId('cards-section')).toContainText('01 / 11');
    const cardRowFit = await panel.evaluate((el) => {
      const list = el.querySelector('[data-testid="cards-list"]') as HTMLElement;
      const rows = Array.from(el.querySelectorAll<HTMLElement>('[data-card-row]'));
      return {
        listOverflow: list.scrollWidth - list.clientWidth,
        minRowHeight: Math.min(...rows.map((row) => row.getBoundingClientRect().height)),
      };
    });
    expect(cardRowFit.listOverflow).toBeLessThanOrEqual(1);
    if (mode === 'phone') expect(Math.round(cardRowFit.minRowHeight)).toBeGreaterThanOrEqual(44);
    await panel.getByTestId('cards-duplicate').click();
    await expect(panel.getByTestId('cards-list').locator('[data-card-row]')).toHaveCount(12);
    await panel.getByTestId('cards-delete').click();
    await expect(panel.getByTestId('cards-list').locator('[data-card-row]')).toHaveCount(11);
    // Deleting the duplicate leaves the next card active; select the hero card again.
    await panel.getByTestId('card-row-0').click();
    await expect(panel.getByTestId('card-row-0')).toHaveAttribute('aria-current', 'true');

    // Row sizing and per-row action visibility.
    const rows = panel.locator('[role="treeitem"]');
    const rowCount = await rows.count();
    expect(rowCount).toBe(9);
    const rowHeights = await rows.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().height)));
    expect(Math.min(...rowHeights)).toBeGreaterThanOrEqual(mode === 'desktop' ? 32 : 44);
    if (mode === 'desktop') expect(Math.max(...rowHeights)).toBeLessThanOrEqual(38);
    const firstRow = rows.first();
    const firstId = (await firstRow.getAttribute('data-testid'))!.replace('layer-row-', '');
    const actions = panel.getByTestId(`layer-actions-${firstId}`);
    if (mode === 'desktop') {
      expect(await actions.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
      await firstRow.hover();
      await expect.poll(async () => actions.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
      await page.mouse.move(700, 500);
    } else {
      expect(await actions.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
      expect(await panel.getByTestId(`layer-hide-${firstId}`).evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
      expect(await panel.getByTestId(`layer-lock-${firstId}`).evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThanOrEqual(44);
    }
    await expect(panel.getByTestId(`layer-row-${firstId}`).locator('span[title]')).toHaveAttribute('title', /Badge/);

    // Per-row hide and lock keep the state visible and the type icon present.
    const hideButton = panel.getByTestId(`layer-hide-${firstId}`);
    const lockButton = panel.getByTestId(`layer-lock-${firstId}`);
    await firstRow.hover();
    await hideButton.click();
    await expect(panel.getByTestId(`layer-row-${firstId}`)).toHaveAttribute('data-hidden', 'true');
    await expect(hideButton).toHaveAttribute('aria-label', 'Show layer');
    await expect(hideButton).toHaveAttribute('data-state', 'hidden');
    expect(await panel.getByTestId(`layer-row-${firstId}`).evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(1);
    await expect(panel.getByTestId(`layer-row-${firstId}`).locator('svg')).toHaveCount(4);
    await firstRow.hover();
    await hideButton.click();
    await expect(panel.getByTestId(`layer-row-${firstId}`)).not.toHaveAttribute('data-hidden', 'true');
    await expect(hideButton).toHaveAttribute('aria-label', 'Hide layer');
    await firstRow.hover();
    await lockButton.click();
    await expect(panel.getByTestId(`layer-row-${firstId}`)).toHaveAttribute('data-locked', 'true');
    await expect(lockButton).toHaveAttribute('aria-label', 'Unlock layer');
    await firstRow.hover();
    await lockButton.click();
    await expect(panel.getByTestId(`layer-row-${firstId}`)).not.toHaveAttribute('data-locked', 'true');

    // Selection bar is absent without a selection.
    await expect(panel.getByTestId('layers-selection-bar')).toHaveCount(0);
    await panel.getByTestId(`layer-row-${firstId}`).click({ position: { x: 54, y: 14 } });
    const bar = panel.getByTestId('layers-selection-bar');
    await expect(bar).toBeVisible();
    await expect(panel.getByTestId('layers-selection-count')).toHaveText('1');
    const barButtons = bar.locator('button');
    await expect(barButtons).toHaveCount(7);
    const buttonTops = await barButtons.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
    expect(new Set(buttonTops).size, 'selection bar stays on one row').toBe(1);
    if (mode === 'desktop') {
      expect(await bar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
    await expect(bar.getByRole('button', { name: 'Move up', exact: true })).toBeEnabled();
    await expect(bar.getByRole('button', { name: 'Ungroup layers', exact: true })).toBeDisabled();
    if (mode !== 'desktop') await expectMinHeight(barButtons, 44, 'selection bar buttons');

    // Duplicate and delete from the bar.
    await bar.getByRole('button', { name: 'Duplicate', exact: true }).click();
    await expect(rows).toHaveCount(rowCount + 1);
    await bar.getByRole('button', { name: 'Delete' }).click();
    await expect(rows).toHaveCount(rowCount);
    await expect(panel.getByTestId('layers-selection-bar')).toHaveCount(0);

    // More actions menu: lock, unlock, hide, show.
    const secondId = (await rows.nth(1).getAttribute('data-testid'))!.replace('layer-row-', '');
    await rows.nth(1).click({ position: { x: 54, y: 14 } });
    await panel.getByTestId('layers-more-actions').click();
    await page.getByRole('menuitem', { name: 'Lock layer', exact: true }).click();
    await expect(panel.getByTestId(`layer-row-${secondId}`)).toHaveAttribute('data-locked', 'true');
    await panel.getByTestId('layers-more-actions').click();
    await page.getByRole('menuitem', { name: 'Unlock layer', exact: true }).click();
    await expect(panel.getByTestId(`layer-row-${secondId}`)).not.toHaveAttribute('data-locked', 'true');
    await panel.getByTestId('layers-more-actions').click();
    await page.getByRole('menuitem', { name: 'Hide layer', exact: true }).click();
    await expect(panel.getByTestId(`layer-row-${secondId}`)).toHaveAttribute('data-hidden', 'true');
    await expect(panel.getByTestId('layers-selection-bar')).toHaveCount(0);
    await rows.nth(1).click({ position: { x: 54, y: 14 } });
    await panel.getByTestId('layers-more-actions').click();
    await page.getByRole('menuitem', { name: 'Show layer', exact: true }).click();
    await expect(panel.getByTestId(`layer-row-${secondId}`)).not.toHaveAttribute('data-hidden', 'true');

    // Multi-select and group/ungroup. Deleting the second row above leaves 9 rows.
    await bar.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(rows).toHaveCount(rowCount - 1);
    const baseRows = rowCount - 1;
    // The hero cover field group holds four child layers in round 2.
    const collapsedRows = baseRows - 4;
    await rows.nth(0).click({ position: { x: 54, y: 14 } });
    await page.keyboard.down('Shift');
    await rows.nth(1).click({ position: { x: 54, y: 14 } });
    await page.keyboard.up('Shift');
    await expect(panel.getByTestId('layers-selection-count')).toHaveText('2');
    await bar.getByRole('button', { name: 'Group layers', exact: true }).click();
    await expect(rows).toHaveCount(baseRows + 1);
    await bar.getByRole('button', { name: 'Ungroup layers', exact: true }).click();
    await expect(rows).toHaveCount(baseRows);

    // Collapse all and expand all groups.
    await panel.getByTestId('layers-toggle-groups').click();
    await expect(panel.getByTestId('layers-toggle-groups')).toHaveAttribute('aria-label', 'Expand all groups');
    await expect(rows).toHaveCount(collapsedRows);
    await panel.getByTestId('layers-toggle-groups').click();
    await expect(panel.getByTestId('layers-toggle-groups')).toHaveAttribute('aria-label', 'Collapse all groups');
    await expect(rows).toHaveCount(baseRows);

    // Tree keyboard navigation still works.
    await rows.nth(0).focus();
    await page.keyboard.press('ArrowDown');
    await expect(rows.nth(1)).toBeFocused();
    await expect(rows.nth(1)).toHaveAttribute('tabindex', '0');
    const groupRow = panel.locator('[role="treeitem"][aria-expanded="true"]').first();
    const groupRowId = (await groupRow.getAttribute('data-testid'))!;
    const stableGroupRow = panel.getByTestId(groupRowId);
    await groupRow.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(rows).toHaveCount(collapsedRows);
    await expect(stableGroupRow).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('ArrowRight');
    await expect(rows).toHaveCount(baseRows);
    await expect(stableGroupRow).toHaveAttribute('aria-expanded', 'true');
    await expectNoOverflow(page, `${mode} layers`);
  });

  test('templates browser filters, paginates, opens and appends', async ({ page }, testInfo) => {
    const mode = projectName(testInfo) as Mode;
    await gotoEditor(page);
    const panel = await openLeft(page, mode, mode === 'phone' ? 'layers' : 'blocks');
    await clickTab(panel, 'templates');

    const items = panel.locator('[data-testid^="template-item-"]');
    const pageLabel = panel.getByTestId('templates-page');
    await expect(items).toHaveCount(4);
    await expect(pageLabel).toHaveText('Page 1 of 4');
    await expect(panel.getByTestId('templates-prev')).toBeDisabled();
    await expect(panel.getByTestId('templates-next')).toBeEnabled();
    await expect(panel.getByTestId('templates-summary')).toContainText('15 templates');
    await expect(panel.getByTestId('templates-range')).toHaveText('1-4 of 15');
    await expect(panel.getByTestId('template-category-all').locator('[aria-hidden="true"]')).toHaveText('15');
    await expect(items.first().locator('[data-template-meta="cards"]')).toHaveText('11 cards');
    await expect(items.first().locator('[data-template-meta="layers"]')).toHaveText('9 layers');
    await expect(items.first().locator('[data-template-meta="size"]')).toHaveText('880 × 432');

    const frames = await items.evaluateAll((nodes) =>
      nodes.map((node) => {
        const frame = node.querySelector<HTMLElement>('[data-card-preview]');
        const svg = frame?.querySelector('svg');
        const frameBox = frame?.getBoundingClientRect();
        const svgBox = svg?.getBoundingClientRect();
        const style = frame ? getComputedStyle(frame) : null;
        return {
          isFirst: node.firstElementChild === frame,
          className: frame?.className ?? '',
          fit: frame?.getAttribute('data-fit'),
          theme: frame?.getAttribute('data-preview-theme'),
          aspect: frame?.style.aspectRatio ?? '',
          width: Math.round(frameBox?.width ?? 0),
          height: Math.round(frameBox?.height ?? 0),
          radius: style ? parseFloat(style.borderTopLeftRadius) : 0,
          shadow: style?.boxShadow ?? '',
          fits: Boolean(svgBox && frameBox && svgBox.height <= frameBox.height + 1 && svgBox.width <= frameBox.width + 1),
        };
      }),
    );
    expect(frames.every((frame) => frame.isFirst)).toBe(true);
    expect(new Set(frames.map((frame) => frame.height)).size).toBe(1);
    expect(new Set(frames.map((frame) => frame.width)).size).toBe(1);
    expect(frames[0]!.width / frames[0]!.height).toBeCloseTo(880 / 432, 1);
    for (const frame of frames) {
      expect(frame.className).toContain('n-card-preview');
      expect(frame.fit).toBe('contain');
      expect(frame.theme).toBe('dusk');
      expect(frame.aspect).toBe('880 / 432');
      expect(frame.radius).toBeGreaterThan(0);
      expect(frame.shadow).toContain('rgba(221, 221, 245, 0.1)');
      expect(frame.fits).toBe(true);
    }

    const firstCard = items.first();
    expect(await firstCard.getByRole('button', { name: 'Open', exact: true }).evaluate((el) => Math.round(el.getBoundingClientRect().height))).toBe(mode === 'desktop' ? 32 : 44);
    expect(await firstCard.getByRole('button', { name: 'Add', exact: true }).evaluate((el) => Math.round(el.getBoundingClientRect().height))).toBe(mode === 'desktop' ? 32 : 44);
    expect(await panel.getByTestId('templates-search').evaluate((el) => Math.round(el.getBoundingClientRect().height))).toBe(mode === 'desktop' ? 32 : 44);

    await panel.getByTestId('templates-next').click();
    await expect(pageLabel).toHaveText('Page 2 of 4');
    await expect(items.first()).toHaveAttribute('data-testid', 'template-item-learn');
    await panel.getByTestId('templates-prev').click();
    await expect(pageLabel).toHaveText('Page 1 of 4');

    // Category resets the page and filters.
    await panel.getByTestId('templates-next').click();
    await expect(pageLabel).toHaveText('Page 2 of 4');
    await panel.getByTestId('template-category-stats').click();
    await expect(panel.getByTestId('template-category-stats')).toHaveAttribute('aria-pressed', 'true');
    await expect(pageLabel).toHaveText('Page 1 of 1');
    await expect(items).toHaveCount(4);
    await expect(items.first()).toHaveAttribute('data-testid', 'template-item-activity');

    // Search and empty state with clear.
    await panel.getByTestId('templates-search').fill('heat');
    await expect(items).toHaveCount(1);
    await expect(items.first()).toHaveAttribute('data-testid', 'template-item-heatmap');
    await panel.getByTestId('templates-search').fill('zzzz');
    await expect(panel.getByTestId('templates-empty')).toBeVisible();
    await panel.getByRole('button', { name: 'Clear filters' }).click();
    await expect(panel.getByTestId('templates-search')).toHaveValue('');
    await expect(panel.getByTestId('template-category-all')).toHaveAttribute('aria-pressed', 'true');
    await expect(pageLabel).toHaveText('Page 1 of 4');
    await expect(items).toHaveCount(4);

    // Open as new project and append to the current project.
    const heroCard = panel.getByTestId('template-item-hero');
    await heroCard.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('Added Hero to this project').first()).toBeVisible();
    await clickTab(panel, 'layers');
    await expect(panel.getByTestId('card-row-11')).toBeVisible();
    await clickTab(panel, 'templates');
    await panel.getByTestId('template-item-starter-profile').getByRole('button', { name: 'Open', exact: true }).click();
    await expect(page.getByText('Opened Starter profile').first()).toBeVisible();
    await expectNoOverflow(page, `${mode} templates`);
  });

  test('Templates panel and template picker share the same framed preview treatment', async ({ page }, testInfo) => {
    const mode = projectName(testInfo) as Mode;
    await gotoEditor(page);
    await setPreviewTheme(page, 'Paper');
    const panel = await openLeft(page, mode, 'templates');
    const panelHero = panel.getByTestId('template-item-starter-profile').locator('[data-card-preview]');
    await expect(panelHero).toHaveAttribute('data-fit', 'contain');
    await expect(panelHero).toHaveAttribute('data-preview-theme', 'paper');
    await expect(panelHero.locator('svg')).toHaveCount(1);
    const panelStyle = await panelHero.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        class: el.className,
        aspect: (el as HTMLElement).style.aspectRatio,
        ratio: rect.width / rect.height,
        radius: parseFloat(style.borderTopLeftRadius),
        shadow: style.boxShadow,
        background: style.backgroundColor,
      };
    });
    expect(panelStyle.class).toContain('n-card-preview');
    expect(panelStyle.aspect).toBe('880 / 432');
    expect(panelStyle.ratio).toBeCloseTo(880 / 432, 1);
    expect(panelStyle.shadow).toContain('rgba(221, 221, 245, 0.1)');

    if (mode === 'tablet') {
      await page.getByTestId('tablet-drawer-left').getByRole('button', { name: 'Close' }).click();
      await expect(page.getByTestId('tablet-drawer-left')).toBeHidden();
    }
    if (mode === 'phone') {
      await page.getByTestId('bottom-sheet').getByRole('button', { name: 'Close', exact: true }).click();
      await expect(page.getByTestId('bottom-sheet')).toBeHidden();
    }

    await page.getByTestId('project-menu-trigger').click();
    await page.getByRole('menuitem', { name: /^From template/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Template picker' });
    await expect(dialog).toBeVisible();
    const cards = dialog.locator('[data-testid^="template-card-"]');
    await expect(cards).toHaveCount(6);
    const dialogHero = dialog.getByTestId('template-card-starter-profile').locator('[data-card-preview]');
    await expect(dialogHero).toHaveAttribute('data-fit', 'contain');
    await expect(dialogHero).toHaveAttribute('data-preview-theme', 'paper');
    await expect(dialogHero.locator('svg')).toHaveCount(1);
    const dialogStyle = await dialogHero.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        class: el.className,
        aspect: (el as HTMLElement).style.aspectRatio,
        ratio: rect.width / rect.height,
        radius: parseFloat(style.borderTopLeftRadius),
        shadow: style.boxShadow,
        background: style.backgroundColor,
      };
    });
    expect(dialogStyle.class).toBe(panelStyle.class);
    expect(dialogStyle.aspect).toBe(panelStyle.aspect);
    expect(dialogStyle.ratio).toBeCloseTo(panelStyle.ratio, 2);
    expect(dialogStyle.radius).toBe(panelStyle.radius);
    expect(dialogStyle.shadow).toBe(panelStyle.shadow);
    expect(dialogStyle.background).toBe(panelStyle.background);

    const dialogFrames = await cards.evaluateAll((nodes) =>
      nodes.map((node) => {
        const frame = node.querySelector<HTMLElement>('[data-card-preview]');
        const rect = frame?.getBoundingClientRect();
        return {
          aspect: frame?.style.aspectRatio ?? '',
          fit: frame?.getAttribute('data-fit'),
          theme: frame?.getAttribute('data-preview-theme'),
          className: frame?.className ?? '',
          height: Math.round(rect?.height ?? 0),
          svg: Boolean(frame?.querySelector('svg')),
        };
      }),
    );
    for (const frame of dialogFrames) {
      expect(frame.className).toContain('n-card-preview');
      expect(frame.aspect).toBe('880 / 432');
      expect(frame.fit).toBe('contain');
      expect(frame.theme).toBe('paper');
      expect(frame.svg).toBe(true);
      expect(frame.height).toBeGreaterThan(80);
    }
    // Cards are the first child of each picker article; no extra ad hoc preview wrapper remains.
    const firstChildren = await cards.evaluateAll((nodes) =>
      nodes.map((node) => node.firstElementChild?.hasAttribute('data-card-preview') ?? false),
    );
    expect(firstChildren.every(Boolean)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('template picker scrolls inside the viewport and keeps pagination reachable', async ({ page }) => {
    await gotoEditor(page);
    await page.getByTestId('project-menu-trigger').click();
    await page.getByRole('menuitem', { name: /^From template/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Template picker' });
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(500);

    // Richer card metadata, category counters and footer range.
    const starterCard = dialog.getByTestId('template-card-starter-profile');
    await expect(starterCard.locator('[data-template-meta="cards"]')).toHaveText('11 cards');
    await expect(starterCard.locator('[data-template-meta="layers"]')).toHaveText('9 layers');
    await expect(starterCard.locator('[data-template-meta="size"]')).toHaveText('880 × 432');
    // The selected tab pill renders its label twice for the clipped flip animation.
    await expect(dialog.locator('[data-template-tab-count="all"]').first()).toHaveText('15');
    await expect(dialog.getByTestId('template-picker-page')).toHaveText('Page 1 of 3');
    await expect(dialog.getByTestId('template-picker-range')).toHaveText('1-6 of 15');
    await expect(dialog.getByTestId('template-picker-footer')).toContainText('Dusk preview');

    // Search narrows cards and resets the page before browsing.
    await dialog.getByTestId('template-picker-search').fill('heat');
    await expect(dialog.locator('[data-testid^="template-card-"]')).toHaveCount(1);
    await expect(dialog.getByTestId('template-picker-range')).toHaveText('1-1 of 1');
    await dialog.getByTestId('template-picker-search').fill('');
    await expect(dialog.locator('[data-testid^="template-card-"]')).toHaveCount(6);
    await expect(dialog.getByTestId('template-picker-range')).toHaveText('1-6 of 15');

    const viewport = page.viewportSize()!;
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(-1);
    expect(box!.y).toBeGreaterThanOrEqual(-1);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);

    const scroll = dialog.getByTestId('template-picker-scroll');
    const metrics = await scroll.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      overflowY: getComputedStyle(el).overflowY,
      scrollTop: el.scrollTop,
    }));
    expect(metrics.overflowY).toBe('auto');
    expect(metrics.scrollHeight).toBeGreaterThan(metrics.clientHeight);

    const footer = dialog.getByTestId('template-picker-footer');
    const pagination = dialog.getByRole('navigation', { name: 'Pagination' });
    await expect(footer).toBeVisible();
    await expect(pagination).toBeVisible();
    const footerBox = await footer.boundingBox();
    const scrollBox = await scroll.boundingBox();
    expect(footerBox).not.toBeNull();
    expect(scrollBox).not.toBeNull();
    expect(footerBox!.y + footerBox!.height).toBeLessThanOrEqual(box!.y + box!.height + 1);
    expect(scrollBox!.y + scrollBox!.height).toBeLessThanOrEqual(footerBox!.y + 1);

    await scroll.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    expect(await scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(metrics.scrollTop);
    await expect(dialog.getByTestId('template-card-activity')).toBeVisible();
    const bottomCard = dialog.locator('[data-testid^="template-card-"]').last();
    const bottomCardBox = await bottomCard.boundingBox();
    expect(bottomCardBox).not.toBeNull();
    expect(bottomCardBox!.y + bottomCardBox!.height).toBeLessThanOrEqual(footerBox!.y + 1);
    await expect(pagination).toBeVisible();

    await pagination.getByRole('button', { name: 'Next page' }).click();
    await expect(dialog.locator('[data-testid^="template-card-"]')).toHaveCount(6);
    await expect(dialog.getByTestId('template-card-heatmap')).toBeVisible();
    await expect(dialog.locator('[aria-current="page"]')).toHaveText('2');

    await pagination.getByRole('button', { name: 'Page 3' }).click();
    await expect(dialog.locator('[data-testid^="template-card-"]')).toHaveCount(3);
    const blank = dialog.getByTestId('template-card-blank');
    await expect(blank).toBeVisible();
    await blank.scrollIntoViewIfNeeded();
    await expect(blank.getByRole('button', { name: 'Open as new project' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('phone dock sheets expose Templates from both Blocks and Layers', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'phone', 'Phone dock contract');
    await gotoEditor(page);
    for (const name of ['Blocks', 'Layers', 'Inspector', 'Timeline']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Layers', exact: true }).click();
    let sheet = page.getByTestId('bottom-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('aria-label', 'Left panel');
    const tabs = sheet.getByRole('tab');
    await expect(tabs).toHaveCount(3);
    await expect(sheet.getByRole('tab', { name: 'Layers', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(sheet.getByTestId('cards-section')).toBeVisible();
    await sheet.getByRole('tab', { name: 'Templates', exact: true }).click();
    await expect(sheet.getByTestId('templates-search')).toBeVisible();
    await expect(sheet.locator('[data-testid^="template-item-"]')).toHaveCount(4);
    await sheet.getByTestId('template-item-hero').getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('Added Hero to this project').first()).toBeVisible();
    await sheet.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByTestId('bottom-sheet')).toBeHidden();

    await page.getByRole('button', { name: 'Blocks', exact: true }).click();
    sheet = page.getByTestId('bottom-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('tab', { name: 'Blocks', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(sheet.getByTestId('block-item-text')).toBeVisible();
    await sheet.getByRole('tab', { name: 'Templates', exact: true }).click();
    await expect(sheet.getByTestId('templates-search')).toBeVisible();
    await sheet.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByTestId('bottom-sheet')).toBeHidden();
  });

  test('left panel fits a 320px phone and meets coarse touch targets', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'phone', 'Phone width check');
    await gotoEditor(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(page.getByTestId('editor-root')).toHaveAttribute('data-breakpoint', 'phone');
    await expectNoOverflow(page, '320px editor');
    await page.getByRole('button', { name: 'Blocks', exact: true }).click();
    const sheet = page.getByTestId('bottom-sheet');
    await expect(sheet).toBeVisible();
    const sheetBox = await sheet.boundingBox();
    expect(sheetBox).not.toBeNull();
    expect(sheetBox!.x).toBeGreaterThanOrEqual(-0.5);
    expect(sheetBox!.x + sheetBox!.width).toBeLessThanOrEqual(320.5);
    const fit = await sheet.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const list = el.querySelector('[role="tablist"]') as HTMLElement;
      const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'));
      const chips = Array.from(el.querySelectorAll<HTMLElement>('[data-testid^="block-category-"]'));
      const rows = Array.from(el.querySelectorAll<HTMLElement>('[data-testid^="block-item-"]'));
      const within = (node: HTMLElement) => {
        const box = node.getBoundingClientRect();
        return box.left >= rect.left - 1 && box.right <= rect.right + 1;
      };
      return {
        tabOverflow: list.scrollWidth - list.clientWidth,
        tabsWithin: tabs.every(within),
        tabsHeight: Math.min(...tabs.map((tab) => tab.getBoundingClientRect().height)),
        chipsWithin: chips.every(within),
        chipsHeight: Math.min(...chips.map((chip) => chip.getBoundingClientRect().height)),
        rowsWithin: rows.every(within),
        rowsHeight: Math.min(...rows.map((row) => row.getBoundingClientRect().height)),
        searchHeight: (el.querySelector('[data-testid="blocks-search"]') as HTMLElement).getBoundingClientRect().height,
        scrollOverflow: (el.querySelector('[data-testid="blocks-scroll"]') as HTMLElement).scrollWidth - (el.querySelector('[data-testid="blocks-scroll"]') as HTMLElement).clientWidth,
      };
    });
    expect(fit.tabOverflow).toBeLessThanOrEqual(1);
    expect(fit.tabsWithin).toBe(true);
    expect(Math.round(fit.tabsHeight)).toBeGreaterThanOrEqual(44);
    expect(fit.chipsWithin).toBe(true);
    expect(Math.round(fit.chipsHeight)).toBeGreaterThanOrEqual(44);
    expect(fit.rowsWithin).toBe(true);
    expect(Math.round(fit.rowsHeight)).toBeGreaterThanOrEqual(44);
    expect(Math.round(fit.searchHeight)).toBeGreaterThanOrEqual(44);
    expect(fit.scrollOverflow).toBeLessThanOrEqual(1);

    // Layers tab at 320px.
    await sheet.getByRole('tab', { name: 'Layers', exact: true }).click();
    const layerFit = await sheet.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const rows = Array.from(el.querySelectorAll<HTMLElement>('[role="treeitem"]'));
      const rowButtons = Array.from(rows[0]!.querySelectorAll<HTMLElement>('button'));
      const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-testid^="card-row-"]:not([data-testid^="card-row-handle"])'));
      const within = (node: HTMLElement) => {
        const box = node.getBoundingClientRect();
        return box.left >= rect.left - 1 && box.right <= rect.right + 1;
      };
      return {
        rowsHeight: Math.min(...rows.map((row) => row.getBoundingClientRect().height)),
        rowButtonsHeight: Math.min(...rowButtons.map((button) => button.getBoundingClientRect().height)),
        rowButtonsWidth: Math.min(...rowButtons.map((button) => button.getBoundingClientRect().width)),
        rowButtonsOpacity: getComputedStyle(rowButtons[0]!.parentElement as HTMLElement).opacity,
        cardsHeight: Math.min(...cards.map((card) => card.getBoundingClientRect().height)),
        addHeight: (el.querySelector('[data-testid="cards-add"]') as HTMLElement).getBoundingClientRect().height,
        rowsWithin: rows.every(within),
        cardsListOverflow: (el.querySelector('[data-testid="cards-list"]') as HTMLElement).scrollWidth - (el.querySelector('[data-testid="cards-list"]') as HTMLElement).clientWidth,
        treeOverflow: (el.querySelector('[data-testid="layers-tree"]') as HTMLElement).scrollWidth - (el.querySelector('[data-testid="layers-tree"]') as HTMLElement).clientWidth,
      };
    });
    expect(Math.round(layerFit.rowsHeight)).toBeGreaterThanOrEqual(44);
    expect(Math.round(layerFit.rowButtonsHeight)).toBeGreaterThanOrEqual(44);
    expect(Math.round(layerFit.rowButtonsWidth)).toBeGreaterThanOrEqual(44);
    expect(Number(layerFit.rowButtonsOpacity)).toBe(1);
    expect(Math.round(layerFit.cardsHeight)).toBeGreaterThanOrEqual(44);
    expect(Math.round(layerFit.addHeight)).toBeGreaterThanOrEqual(44);
    expect(layerFit.rowsWithin).toBe(true);
    expect(layerFit.cardsListOverflow).toBeLessThanOrEqual(1);
    expect(layerFit.treeOverflow).toBeLessThanOrEqual(1);

    await sheet.locator('[role="treeitem"]').first().click({ position: { x: 50, y: 20 } });
    const bar = sheet.getByTestId('layers-selection-bar');
    await expect(bar).toBeVisible();
    const barFit = await bar.evaluate((el) => {
      const buttons = Array.from(el.querySelectorAll<HTMLElement>('button'));
      const tops = buttons.map((button) => Math.round(button.getBoundingClientRect().top));
      return {
        count: buttons.length,
        rows: new Set(tops).size,
        minHeight: Math.min(...buttons.map((button) => button.getBoundingClientRect().height)),
        minWidth: Math.min(...buttons.map((button) => button.getBoundingClientRect().width)),
      };
    });
    expect(barFit.count).toBe(7);
    expect(barFit.rows).toBe(1);
    expect(Math.round(barFit.minHeight)).toBeGreaterThanOrEqual(44);
    expect(Math.round(barFit.minWidth)).toBeGreaterThanOrEqual(44);
    await expectNoOverflow(page, '320px layers sheet');

    // Templates tab at 320px.
    await sheet.getByRole('tab', { name: 'Templates', exact: true }).click();
    const templateFit = await sheet.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const search = el.querySelector('[data-testid="templates-search"]') as HTMLElement;
      const chips = Array.from(el.querySelectorAll<HTMLElement>('[data-testid^="template-category-"]'));
      const buttons = Array.from(el.querySelectorAll<HTMLElement>('[data-testid^="template-item-"] button'));
      const pager = Array.from(el.querySelectorAll<HTMLElement>('[data-testid="templates-prev"], [data-testid="templates-next"]'));
      const scroll = el.querySelector('[data-testid="templates-scroll"]') as HTMLElement;
      const within = (node: HTMLElement) => {
        const box = node.getBoundingClientRect();
        return box.left >= rect.left - 1 && box.right <= rect.right + 1;
      };
      return {
        searchHeight: search.getBoundingClientRect().height,
        chipsWithin: chips.every(within),
        chipsHeight: Math.min(...chips.map((chip) => chip.getBoundingClientRect().height)),
        buttonsHeight: Math.min(...buttons.map((button) => button.getBoundingClientRect().height)),
        buttonsWithin: buttons.every(within),
        pagerHeight: Math.min(...pager.map((button) => button.getBoundingClientRect().height)),
        pagerWidth: Math.min(...pager.map((button) => button.getBoundingClientRect().width)),
        scrollOverflow: scroll.scrollWidth - scroll.clientWidth,
      };
    });
    expect(Math.round(templateFit.searchHeight)).toBeGreaterThanOrEqual(44);
    expect(templateFit.chipsWithin).toBe(true);
    expect(Math.round(templateFit.chipsHeight)).toBeGreaterThanOrEqual(44);
    expect(Math.round(templateFit.buttonsHeight)).toBeGreaterThanOrEqual(44);
    expect(templateFit.buttonsWithin).toBe(true);
    expect(Math.round(templateFit.pagerHeight)).toBeGreaterThanOrEqual(44);
    expect(Math.round(templateFit.pagerWidth)).toBeGreaterThanOrEqual(44);
    expect(templateFit.scrollOverflow).toBeLessThanOrEqual(1);
    await expectNoOverflow(page, '320px templates sheet');
  });
});
