import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';

export type ProjectName = 'desktop' | 'tablet' | 'phone';

export function projectName(testInfo: TestInfo): ProjectName {
  return testInfo.project.name as ProjectName;
}

export async function screenshot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const body = await page.screenshot();
  await testInfo.attach(`${testInfo.project.name}-${name}.png`, { body, contentType: 'image/png' });
}

export function editorRoot(page: Page): Locator {
  return page.getByTestId('editor-root');
}

export async function gotoEditor(page: Page): Promise<void> {
  await page.goto('/editor/');
  await expect(editorRoot(page)).toBeVisible();
  await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
}

export async function openProjectMenu(page: Page): Promise<void> {
  await page.getByTestId('project-menu-trigger').click();
}

export async function openMenuItem(page: Page, name: string | RegExp): Promise<void> {
  await openProjectMenu(page);
  await page.getByRole('menuitem', { name }).click();
}

/** The editor boots with a starter profile. Tests start from a blank card for deterministic layers. */
export async function newBlankProject(page: Page): Promise<void> {
  await openMenuItem(page, 'Blank project');
  await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
  await expect(page.getByTestId('card-svg')).not.toContainText('Ada Lovelace');
}

/**
 * Opens the Blocks panel and adds one block. Works across the desktop
 * three-pane layout, tablet drawers and phone bottom sheets.
 */
export async function addBlock(page: Page, testInfo: TestInfo, type: string): Promise<void> {
  const mode = projectName(testInfo);
  if (mode === 'desktop') {
    const panel = page.getByTestId('left-panel');
    const blocksTab = panel.getByRole('tab', { name: 'Blocks', exact: true });
    if ((await blocksTab.getAttribute('aria-selected')) !== 'true') await blocksTab.click();
    await page.getByTestId(`block-item-${type}`).click();
    return;
  }
  if (mode === 'tablet') {
    await page.getByTestId('topbar').getByRole('button', { name: 'View', exact: true }).click();
    await page.getByRole('menuitemcheckbox', { name: /Left panel/ }).click();
    const drawer = page.getByTestId('tablet-drawer-left');
    await expect(drawer).toBeVisible();
    const blocksTab = drawer.getByRole('tab', { name: 'Blocks', exact: true });
    if ((await blocksTab.getAttribute('aria-selected')) !== 'true') await blocksTab.click();
    await drawer.getByTestId(`block-item-${type}`).click();
    await drawer.getByRole('button', { name: 'Close' }).click();
    await expect(drawer).toBeHidden();
    return;
  }
  await page.getByRole('button', { name: 'Blocks', exact: true }).click();
  const sheet = page.getByTestId('bottom-sheet');
  await expect(sheet).toBeVisible();
  const sheetBlocksTab = sheet.getByRole('tab', { name: 'Blocks', exact: true });
  if ((await sheetBlocksTab.getAttribute('aria-selected')) !== 'true') await sheetBlocksTab.click();
  await sheet.getByTestId(`block-item-${type}`).click();
  await sheet.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(sheet).toBeHidden();
}

/** Open the Export dialog. Phone keeps Export inside the More menu. */
export async function clickTopbarExport(page: Page, testInfo: TestInfo): Promise<void> {
  const topbar = page.getByTestId('topbar');
  if (projectName(testInfo) === 'phone') {
    await topbar.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Export', exact: true }).click();
    return;
  }
  await topbar.getByRole('button', { name: 'Export', exact: true }).click();
}

/** Open the View menu on desktop and tablet, or the View section inside More on phone. */
export async function openViewMenu(page: Page, testInfo: TestInfo): Promise<Locator> {
  const topbar = page.getByTestId('topbar');
  if (projectName(testInfo) === 'phone') {
    await topbar.getByRole('button', { name: 'More', exact: true }).click();
  } else {
    await topbar.getByRole('button', { name: 'View', exact: true }).click();
  }
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  return menu;
}

/** Open the Layers panel (with the Cards section) on desktop, tablet drawer or phone sheet. */
export async function openLayersPanel(page: Page, testInfo: TestInfo): Promise<Locator> {
  const mode = projectName(testInfo);
  if (mode === 'desktop') {
    const panel = page.getByTestId('left-panel');
    await panel.getByRole('tab', { name: 'Layers' }).click();
    return panel;
  }
  if (mode === 'tablet') {
    await page.getByTestId('topbar').getByRole('button', { name: 'View', exact: true }).click();
    await page.getByRole('menuitemcheckbox', { name: /Left panel/ }).click();
    const drawer = page.getByTestId('tablet-drawer-left');
    await expect(drawer).toBeVisible();
    await drawer.getByRole('tab', { name: 'Layers' }).click();
    return drawer;
  }
  await page.getByRole('button', { name: 'Layers', exact: true }).click();
  const sheet = page.getByTestId('bottom-sheet');
  await expect(sheet).toBeVisible();
  return sheet;
}

export function timelineDock(page: Page): Locator {
  return page.getByTestId('timeline-dock');
}

export async function ensureTimelineVisible(page: Page, testInfo: TestInfo): Promise<Locator> {
  if (projectName(testInfo) === 'phone') {
    await page.getByRole('button', { name: 'Timeline', exact: true }).click();
    await expect(page.getByTestId('bottom-sheet')).toBeVisible();
  }
  const dock = timelineDock(page);
  await expect(dock).toBeVisible();
  return dock;
}

/** Opens the timeline settings popover from the settings button or the time pill. */
export async function openTimelineSettings(page: Page, dock: Locator): Promise<Locator> {
  if ((await dock.getByTestId('timeline-settings-button').count()) > 0) {
    await dock.getByTestId('timeline-settings-button').click();
  } else {
    await dock.getByTestId('timeline-time').click();
  }
  const popover = page.getByTestId('timeline-settings-popover');
  await expect(popover).toBeVisible();
  return popover;
}

/** Returns the Motion presets trigger, opening timeline settings first on compact tiers. */
export async function timelinePresetTrigger(page: Page, dock: Locator): Promise<Locator> {
  const trigger = page.getByTestId('timeline-preset-button');
  if ((await trigger.count()) === 0) {
    await openTimelineSettings(page, dock);
  }
  await expect(trigger).toBeVisible();
  return trigger;
}

export async function closeOverlayIfPhone(page: Page, testInfo: TestInfo): Promise<void> {
  if (projectName(testInfo) !== 'phone') return;
  const sheet = page.getByTestId('bottom-sheet');
  if (await sheet.isVisible().catch(() => false)) {
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toBeHidden();
  }
}
