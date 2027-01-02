import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  clickTopbarExport,
  editorRoot,
  gotoEditor,
  openLayersPanel,
  openViewMenu,
  projectName,
} from './helpers';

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

async function closeLeftPanel(page: Page, mode: string): Promise<void> {
  if (mode === 'tablet') {
    await page.getByTestId('tablet-drawer-left').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByTestId('tablet-drawer-left')).toBeHidden();
  }
  if (mode === 'phone') {
    await page.getByTestId('bottom-sheet').getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByTestId('bottom-sheet')).toBeHidden();
  }
}

async function topbarBoxes(topbar: Locator) {
  return topbar.evaluate((el) => {
    const bar = el.getBoundingClientRect();
    return Array.from(el.querySelectorAll('button, a[href]'))
      .filter((node) => node.getBoundingClientRect().width > 0)
      .map((node) => {
        const rect = node.getBoundingClientRect();
        return {
          name: node.getAttribute('aria-label') ?? node.textContent?.trim() ?? '',
          left: rect.left,
          right: rect.right,
          width: rect.width,
          height: rect.height,
          barLeft: bar.left,
          barRight: bar.right,
        };
      });
  });
}

async function expectBarFits(page: Page): Promise<void> {
  const topbar = page.getByTestId('topbar');
  const overflow = await topbar.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow, 'toolbar internal overflow').toBeLessThanOrEqual(0);
  const controls = await topbarBoxes(topbar);
  expect(controls.length).toBeGreaterThanOrEqual(5);
  for (const control of controls) {
    expect(control.left, `${control.name} left edge`).toBeGreaterThanOrEqual(control.barLeft - 0.5);
    expect(control.right, `${control.name} right edge`).toBeLessThanOrEqual(control.barRight + 0.5);
  }
}

async function expectTouchTargets(page: Page): Promise<void> {
  const controls = await topbarBoxes(page.getByTestId('topbar'));
  for (const control of controls) {
    expect(control.width, `${control.name} width`).toBeGreaterThanOrEqual(44);
    expect(control.height, `${control.name} height`).toBeGreaterThanOrEqual(44);
  }
}

test.describe('editor command bar', () => {
  test('toolbar tiers keep every control reachable', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    const topbar = page.getByTestId('topbar');
    await expectBarFits(page);
    // Zoom lives in the stage HUD only; the command bar has no zoom trigger on any tier.
    await expect(topbar.getByTestId('zoom-trigger')).toHaveCount(0);
    await expect(topbar.getByRole('button', { name: /^Zoom / })).toHaveCount(0);
    await expect(page.getByTestId('zoom-hud')).toBeVisible();

    if (mode === 'desktop') {
      await expect(topbar).toHaveAttribute('data-tier', 'wide');
      await expect(topbar).toHaveAttribute('data-density', 'compact');
      const box = await topbar.boundingBox();
      expect(box?.height).toBe(48);
      for (const name of ['View', 'Undo', 'Redo', 'Replay', 'Loop', 'Command palette', 'Export', 'Publish', 'More']) {
        await expect(topbar.getByRole('button', { name, exact: true })).toBeVisible();
      }
      for (const name of ['Dusk', 'Paper']) {
        await expect(topbar.getByRole('tab', { name, exact: true })).toBeVisible();
      }
      await expect(topbar.getByTestId('save-status')).toContainText('Saved');
      // Wide tier shows the wordmark and the visible View and theme labels.
      await expect(topbar.getByRole('link', { name: 'Nocturne' })).toContainText('nocturne');
      await expect(topbar.getByRole('button', { name: 'View', exact: true })).toContainText('View');
      await expect(topbar.getByTestId('theme-pill')).toContainText('Dusk');
      // More only carries the utilities when nothing overflowed.
      await topbar.getByRole('button', { name: 'More', exact: true }).click();
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await expect(menu.getByRole('menuitemcheckbox')).toHaveCount(1);
      await expect(menu.getByRole('menuitemcheckbox', { name: 'Interface sound' })).toBeVisible();
      await expect(menu.getByRole('menuitem', { name: /Keyboard shortcuts/ })).toBeVisible();
      await expect(menu.getByRole('menuitemradio')).toHaveCount(0);
      await expect(menu.getByRole('menuitem', { name: /Command palette/ })).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      return;
    }

    if (mode === 'tablet') {
      await expect(topbar).toHaveAttribute('data-tier', 'tablet');
      await expect(topbar).toHaveAttribute('data-density', 'touch');
      const box = await topbar.boundingBox();
      expect(box?.height).toBe(56);
      await expectTouchTargets(page);
      await expect(topbar.getByRole('button', { name: 'Export', exact: true })).toBeVisible();
      await expect(topbar.getByRole('button', { name: 'Publish', exact: true })).toBeVisible();
      await expect(topbar.getByRole('button', { name: 'View', exact: true })).toBeVisible();
      await expect(topbar.getByRole('button', { name: 'View', exact: true })).not.toContainText('View');
      await expect(topbar.getByTestId('theme-pill')).toHaveCount(0);
      await expect(topbar.getByRole('button', { name: 'Replay', exact: true })).toHaveCount(0);
      await expect(topbar.getByRole('button', { name: 'Loop', exact: true })).toHaveCount(0);
      await expect(topbar.getByRole('button', { name: 'Command palette', exact: true })).toHaveCount(0);
      // Overflowed controls live in More.
      await topbar.getByRole('button', { name: 'More', exact: true }).click();
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      for (const label of ['Dusk', 'Paper']) {
        await expect(menu.getByRole('menuitemradio', { name: label, exact: true })).toBeVisible();
      }
      for (const name of [/^Replay/, /Command palette/, /Keyboard shortcuts/]) {
        await expect(menu.getByRole('menuitem', { name })).toBeVisible();
      }
      await expect(menu.getByRole('menuitemcheckbox', { name: /^Loop/ })).toBeVisible();
      await expect(menu.getByRole('menuitemcheckbox', { name: 'Interface sound' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      // Cards are not part of the bar at any tier.
      await expect(topbar.getByTestId('card-chips')).toHaveCount(0);
      return;
    }

    await expect(topbar).toHaveAttribute('data-tier', 'phone');
    await expect(topbar).toHaveAttribute('data-density', 'touch');
    const box = await topbar.boundingBox();
    expect(box?.height).toBe(56);
    await expectTouchTargets(page);
    for (const name of ['Publish', 'Undo', 'Redo', 'More']) {
      await expect(topbar.getByRole('button', { name, exact: true })).toBeVisible();
    }
    await expect(topbar.getByRole('button', { name: /^Undo/ })).toBeVisible();
    await expect(topbar.getByRole('button', { name: /^Redo/ })).toBeVisible();
    await expect(topbar.getByTestId('project-menu-trigger')).toBeVisible();
    await expect(topbar.getByTestId('save-status')).toHaveAttribute('role', 'status');
    await expect(topbar.getByTestId('save-status')).toContainText('Saved');
    // Export, View, theme, replay, loop and palette live in More on phone.
    await expect(topbar.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0);
    await expect(topbar.getByRole('button', { name: 'View', exact: true })).toHaveCount(0);
    await topbar.getByRole('button', { name: 'More', exact: true }).click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Export', exact: true })).toBeVisible();
    for (const name of [/^Left panel/, /^Right panel/, /^Focus mode/]) {
      await expect(menu.getByRole('menuitemcheckbox', { name })).toBeVisible();
    }
    for (const name of [/^Fit/, /^Zoom to selection/, /^Reset panels/, /^Replay/, /Command palette/, /Keyboard shortcuts/]) {
      await expect(menu.getByRole('menuitem', { name })).toBeVisible();
    }
    await expect(menu.getByRole('menuitemcheckbox', { name: /^Loop/ })).toBeVisible();
    await expect(menu.getByRole('menuitemcheckbox', { name: 'Interface sound' })).toBeVisible();
    for (const label of ['Dusk', 'Paper']) {
      await expect(menu.getByRole('menuitemradio', { name: label, exact: true })).toBeVisible();
    }
  });

  test('project menu keeps lifecycle items and moves shortcuts to More', async ({ page }) => {
    await gotoEditor(page);
    const topbar = page.getByTestId('topbar');
    await topbar.getByTestId('project-menu-trigger').click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    const menuOverflow = await menu.evaluate((el) => ({
      x: el.scrollWidth - el.clientWidth,
      overflowX: getComputedStyle(el).overflowX,
    }));
    expect(menuOverflow.overflowX).toBe('hidden');
    expect(menuOverflow.x).toBeLessThanOrEqual(0);
    for (const name of ['Blank project', 'From starter profile', 'Theme studio', 'Remix style']) {
      await expect(menu.getByRole('menuitem', { name, exact: true })).toBeVisible();
    }
    await expect(menu.getByRole('menuitem', { name: /Keyboard shortcuts/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();

    await topbar.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitem', { name: /Keyboard shortcuts/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
    await expect(dialog).toBeVisible();
    for (const label of ['Replay card', 'Toggle card loop', 'Switch Dusk or Paper preview', 'Toggle focus mode', 'Toggle left panel', 'Toggle right panel', 'Open export dialog', 'Open publish dialog']) {
      await expect(dialog).toContainText(label);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('project menu scrolls vertically without a horizontal scrollbar on short viewports', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'desktop', 'desktop short viewport check');
    await gotoEditor(page);
    await page.setViewportSize({ width: 1024, height: 600 });
    await page.waitForTimeout(200);
    await page.getByTestId('project-menu-trigger').click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    const metrics = await menu.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        x: el.scrollWidth - el.clientWidth,
        overflowX: style.overflowX,
        scrollbarWidth: style.scrollbarWidth,
        canScroll: el.scrollHeight > el.clientHeight,
      };
    });
    expect(metrics.overflowX).toBe('hidden');
    expect(metrics.x).toBeLessThanOrEqual(0);
    expect(metrics.scrollbarWidth).toBe('thin');
    expect(metrics.canScroll).toBe(true);
    const scrolled = await menu.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return { left: el.scrollLeft, top: el.scrollTop, max: el.scrollHeight - el.clientHeight };
    });
    expect(scrolled.left).toBe(0);
    expect(scrolled.top).toBe(scrolled.max);
    const settings = menu.getByRole('menuitem', { name: 'Settings', exact: true });
    const settingsBox = (await settings.boundingBox())!;
    const menuBox = (await menu.boundingBox())!;
    expect(settingsBox.y + settingsBox.height).toBeLessThanOrEqual(menuBox.y + menuBox.height + 1);
  });

  test('View menu toggles panels and focus mode', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    const topbar = page.getByTestId('topbar');

    if (mode === 'desktop') {
      const sidebar = page.locator('aside[data-slot="sidebar"]');
      await expect(sidebar).toHaveAttribute('data-state', 'expanded');
      let menu = await openViewMenu(page, testInfo);
      await expect(menu.getByRole('menuitemcheckbox', { name: /^Left panel/ })).toHaveAttribute('aria-checked', 'true');
      await menu.getByRole('menuitemcheckbox', { name: /^Left panel/ }).click();
      await expect(menu).toBeHidden();
      await expect(sidebar).toHaveAttribute('data-state', 'collapsed');

      menu = await openViewMenu(page, testInfo);
      await menu.getByRole('menuitemcheckbox', { name: /^Right panel/ }).click();
      await expect(page.getByTestId('inspector')).toHaveCount(0);

      menu = await openViewMenu(page, testInfo);
      await menu.getByRole('menuitemcheckbox', { name: /^Focus mode/ }).click();
      await expect(menu).toBeHidden();
      await expect(page.getByTestId('focus-exit')).toBeVisible();
      await expect(page.getByTestId('timeline-dock')).toHaveCount(0);
      await expect(page.getByTestId('inspector')).toHaveCount(0);
      await expect(sidebar).toHaveAttribute('data-state', 'collapsed');

      await page.getByTestId('focus-exit').click();
      await expect(page.getByTestId('focus-exit')).toHaveCount(0);
      // Previous values return: timeline open again, left and right panels still closed.
      await expect(page.getByTestId('timeline-dock')).toBeVisible();
      await expect(page.getByTestId('inspector')).toHaveCount(0);
      await expect(sidebar).toHaveAttribute('data-state', 'collapsed');

      menu = await openViewMenu(page, testInfo);
      await menu.getByRole('menuitem', { name: /^Reset panels/ }).click();
      await expect(sidebar).toHaveAttribute('data-state', 'expanded');
      await expect(page.getByTestId('inspector')).toBeVisible();
      return;
    }

    if (mode === 'tablet') {
      let menu = await openViewMenu(page, testInfo);
      await menu.getByRole('menuitemcheckbox', { name: /^Left panel/ }).click();
      const leftDrawer = page.getByTestId('tablet-drawer-left');
      await expect(leftDrawer).toBeVisible();
      await leftDrawer.getByRole('button', { name: 'Close' }).click();
      await expect(leftDrawer).toBeHidden();

      menu = await openViewMenu(page, testInfo);
      await menu.getByRole('menuitemcheckbox', { name: /^Right panel/ }).click();
      const rightDrawer = page.getByTestId('tablet-drawer-right');
      await expect(rightDrawer).toBeVisible();
      await rightDrawer.getByRole('button', { name: 'Close' }).click();
      await expect(rightDrawer).toBeHidden();

      menu = await openViewMenu(page, testInfo);
      await menu.getByRole('menuitemcheckbox', { name: /^Focus mode/ }).click();
      await expect(page.getByTestId('timeline-dock')).toHaveCount(0);
      await expect(page.getByTestId('focus-exit')).toBeVisible();
      await page.getByTestId('focus-exit').click();
      await expect(page.getByTestId('timeline-dock')).toBeVisible();
      await expect(page.getByTestId('focus-exit')).toHaveCount(0);
      return;
    }

    // Phone: View items live inside More, and focus mode hides the bottom dock.
    let menu = await openViewMenu(page, testInfo);
    await menu.getByRole('menuitemcheckbox', { name: /^Left panel/ }).click();
    const sheet = page.getByTestId('bottom-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByTestId('cards-section')).toBeVisible();
    await sheet.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(sheet).toBeHidden();

    await topbar.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('menuitemcheckbox', { name: /^Focus mode/ }).click();
    await expect(page.getByTestId('focus-exit')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Blocks', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Layers', exact: true })).toHaveCount(0);
    await page.getByTestId('focus-exit').click();
    await expect(page.getByTestId('focus-exit')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Blocks', exact: true })).toBeVisible();

    menu = await openViewMenu(page, testInfo);
    await menu.getByRole('menuitem', { name: /^Zoom to selection/ }).click();
    await expect(menu).toBeHidden();
    await expect(page.getByTestId('zoom-hud')).toHaveAttribute('aria-label', 'Zoom controls');
    await expect(topbar.getByRole('button', { name: /^Zoom / })).toHaveCount(0);
  });

  test('stage zoom HUD owns zoom controls on every tier', async ({ page }) => {
    await gotoEditor(page);
    const topbar = page.getByTestId('topbar');
    await expect(topbar.getByRole('button', { name: /^Zoom / })).toHaveCount(0);
    await expect(topbar.getByTestId('zoom-trigger')).toHaveCount(0);
    const hud = page.getByTestId('zoom-hud');
    await expect(hud).toBeVisible();
    const reset = hud.getByTestId('zoom-reset');
    await expect(reset).toHaveAccessibleName(/Reset zoom to 100%/);
    // Let the initial fit effect settle before reading the fitted percentage.
    await expect.poll(async () => (await reset.innerText()).trim()).not.toBe('100%');
    const fittedText = (await reset.innerText()).trim();
    expect(fittedText).toMatch(/^\d+%$/);

    await hud.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(reset).not.toHaveText(fittedText);
    await reset.click();
    await expect(reset).toHaveText('100%');
    await expect(reset).toHaveAccessibleName(/Reset zoom to 100%/);
    await hud.getByRole('button', { name: 'Zoom out', exact: true }).click();
    await expect(reset).toHaveText('83%');
    await hud.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(reset).toHaveText('100%');
    await hud.getByRole('button', { name: 'Fit card to stage', exact: true }).click();
    await expect(reset).toHaveText(fittedText);

    // Zoom to selection changes the zoom, and Ctrl+0 resets it again.
    await page.keyboard.press('Control+a');
    await expect(page.getByTestId('selection-toolbar')).toBeVisible();
    await hud.getByRole('button', { name: 'Zoom to selection', exact: true }).click();
    await expect(reset).not.toHaveText(fittedText);
    await page.keyboard.press('Control+0');
    await expect(reset).toHaveText('100%');
  });

  test('settings volume range slider track and progress fill stay cleanly clipped', async ({ page }) => {
    await gotoEditor(page);
    await page.getByTestId('project-menu-trigger').click();
    await page.getByRole('menuitem', { name: 'Settings', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Settings', exact: true });
    await expect(dialog).toBeVisible();
    // Interface sound starts off, which disables the slider until opted in.
    await dialog.getByRole('switch', { name: 'Turn interface sound off', exact: true }).click();
    const slider = dialog.getByRole('slider', { name: 'Volume', exact: true });
    await expect(slider).toBeVisible();
    await expect(slider).not.toHaveAttribute('aria-disabled', 'true');

    const readGeometry = () =>
      dialog.evaluate((root) => {
        const thumb = root.querySelector('[role="slider"]') as HTMLElement;
        const track = thumb.parentElement as HTMLElement;
        const clip = track.children[0] as HTMLElement;
        const fill = clip.children[0] as HTMLElement;
        const row = track.parentElement?.parentElement as HTMLElement;
        const box = (element: Element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return {
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
            overflow: style.overflow,
            outlineStyle: style.outlineStyle,
            outlineWidth: style.outlineWidth,
            outlineOffset: style.outlineOffset,
          };
        };
        const trackStyle = getComputedStyle(track);
        const clipStyle = getComputedStyle(clip);
        const fillStyle = getComputedStyle(fill);
        return {
          min: Number(thumb.getAttribute('aria-valuemin')),
          max: Number(thumb.getAttribute('aria-valuemax')),
          value: Number(thumb.getAttribute('aria-valuenow')),
          track: box(track),
          clip: box(clip),
          fill: box(fill),
          thumb: box(thumb),
          row: box(row),
          dialog: box(root),
          trackRadius: parseFloat(trackStyle.borderTopLeftRadius),
          clipRadius: parseFloat(clipStyle.borderTopLeftRadius),
          fillRadius: parseFloat(fillStyle.borderTopLeftRadius),
        };
      });

    const assertCleanGeometry = async (target: number) => {
      await expect
        .poll(async () => {
          const geometry = await readGeometry();
          const fraction = (target - geometry.min) / (geometry.max - geometry.min);
          const expected = geometry.track.left + 8 + (geometry.track.width - 20) * fraction;
          return Math.abs(geometry.thumb.left - expected);
        })
        .toBeLessThan(1);
      const geometry = await readGeometry();
      expect(geometry.value, 'slider value').toBe(target);
      expect(geometry.trackRadius, 'track radius').toBeGreaterThan(0);
      expect(geometry.clipRadius, 'fill clip radius matches track radius').toBe(geometry.trackRadius);
      expect(geometry.fillRadius, 'fill radius matches track radius').toBe(geometry.trackRadius);
      expect(geometry.track.overflow, 'track clips children').toBe('hidden');
      expect(geometry.clip.overflow, 'fill clip clips translated fill').toBe('hidden');
      // The fill clip is the track shape itself: no inset offset that cuts the left cap.
      expect(geometry.clip.left, 'fill clip left').toBeCloseTo(geometry.track.left, 0);
      expect(geometry.clip.right, 'fill clip right').toBeCloseTo(geometry.track.right, 0);
      expect(geometry.clip.top, 'fill clip top').toBeCloseTo(geometry.track.top, 0);
      expect(geometry.clip.bottom, 'fill clip bottom').toBeCloseTo(geometry.track.bottom, 0);
      expect(geometry.clip.width, 'fill clip width').toBeCloseTo(geometry.track.width, 0);
      // Fill covers the left cap radius and its right cap stays inside the track.
      expect(geometry.fill.left, 'fill reaches track left').toBeLessThanOrEqual(geometry.track.left + 0.5);
      expect(geometry.fill.right, 'fill stays inside track right').toBeLessThanOrEqual(geometry.track.right + 0.5);
      expect(geometry.fill.right, 'fill covers the thumb').toBeGreaterThanOrEqual(geometry.thumb.right - 0.5);
      // Handle stays inside the track, and the track stays inside its row and dialog padding.
      expect(geometry.thumb.left, 'thumb left').toBeGreaterThanOrEqual(geometry.track.left - 0.5);
      expect(geometry.thumb.right, 'thumb right').toBeLessThanOrEqual(geometry.track.right + 0.5);
      expect(geometry.thumb.top, 'thumb top').toBeGreaterThanOrEqual(geometry.track.top - 0.5);
      expect(geometry.thumb.bottom, 'thumb bottom').toBeLessThanOrEqual(geometry.track.bottom + 0.5);
      expect(geometry.track.left, 'track inside row left').toBeGreaterThanOrEqual(geometry.row.left - 0.5);
      expect(geometry.track.right, 'track inside row right').toBeLessThanOrEqual(geometry.row.right + 0.5);
      expect(geometry.track.top, 'track inside row top').toBeGreaterThanOrEqual(geometry.row.top - 0.5);
      expect(geometry.track.bottom, 'track inside row bottom').toBeLessThanOrEqual(geometry.row.bottom + 0.5);
      expect(geometry.track.left, 'track inside dialog padding').toBeGreaterThanOrEqual(geometry.dialog.left + 12 - 0.5);
      expect(geometry.track.right, 'track inside dialog padding').toBeLessThanOrEqual(geometry.dialog.right - 12 + 0.5);
      return geometry;
    };

    // Default volume before touching the slider.
    const initialGeometry = await readGeometry();
    expect(initialGeometry.min).toBe(0);
    expect(initialGeometry.max).toBe(100);
    const initialValue = initialGeometry.value;
    await assertCleanGeometry(initialValue);

    // Keyboard focus and Home move to the left end; the focus ring stays inside the track.
    await slider.focus();
    await page.keyboard.press('Home');
    const atMin = await assertCleanGeometry(0);
    expect(atMin.track.outlineStyle, 'focus ring style').toBe('solid');
    expect(atMin.track.outlineWidth, 'focus ring width').toBe('2px');
    expect(atMin.track.outlineOffset, 'focus ring drawn inside').toBe('-2px');

    await page.keyboard.press('ArrowRight');
    await assertCleanGeometry(1);

    for (let step = 0; step < 5; step += 1) await page.keyboard.press('PageUp');
    await assertCleanGeometry(51);

    await page.keyboard.press('End');
    await assertCleanGeometry(100);

    await page.keyboard.press('ArrowLeft');
    await assertCleanGeometry(99);
  });

  test('Replay and Loop stay in sync with the timeline dock', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    const topbar = page.getByTestId('topbar');

    if (mode === 'phone') {
      await topbar.getByRole('button', { name: 'More', exact: true }).click();
      const loopItem = page.getByRole('menuitemcheckbox', { name: /^Loop/ });
      await expect(loopItem).toHaveAttribute('aria-checked', 'false');
      await loopItem.click();
      await expect(loopItem).toHaveAttribute('aria-checked', 'true');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Timeline', exact: true }).click();
      const sheet = page.getByTestId('bottom-sheet');
      const dockLoop = sheet.getByRole('button', { name: 'Loop' });
      await expect(dockLoop).toHaveAttribute('aria-pressed', 'true');
      await dockLoop.click();
      await expect(dockLoop).toHaveAttribute('aria-pressed', 'false');
      await sheet.getByRole('button', { name: 'Close', exact: true }).click();
      await topbar.getByRole('button', { name: 'More', exact: true }).click();
      await expect(page.getByRole('menuitemcheckbox', { name: /^Loop/ })).toHaveAttribute('aria-checked', 'false');
      return;
    }

    if (mode === 'tablet') {
      // Tablet moves Replay and Loop into More while keeping the timeline dock visible.
      const dockLoop = page.getByTestId('timeline-dock').getByRole('button', { name: 'Loop' });
      await expect(dockLoop).toHaveAttribute('aria-pressed', 'false');
      await topbar.getByRole('button', { name: 'More', exact: true }).click();
      const loopItem = page.getByRole('menuitemcheckbox', { name: /^Loop/ });
      await expect(loopItem).toHaveAttribute('aria-checked', 'false');
      await loopItem.click();
      await expect(loopItem).toHaveAttribute('aria-checked', 'true');
      await page.keyboard.press('Escape');
      await expect(dockLoop).toHaveAttribute('aria-pressed', 'true');
      await dockLoop.click();
      await expect(dockLoop).toHaveAttribute('aria-pressed', 'false');
      await topbar.getByRole('button', { name: 'More', exact: true }).click();
      await expect(page.getByRole('menuitemcheckbox', { name: /^Loop/ })).toHaveAttribute('aria-checked', 'false');
      await page.keyboard.press('Escape');
      return;
    }

    const dock = page.getByTestId('timeline-dock');
    const loopButton = topbar.getByRole('button', { name: 'Loop', exact: true });
    await expect(loopButton).toHaveAttribute('aria-pressed', 'false');
    await loopButton.click();
    await expect(loopButton).toHaveAttribute('aria-pressed', 'true');
    const dockLoop = dock.getByRole('button', { name: 'Loop' });
    await expect(dockLoop).toHaveAttribute('aria-pressed', 'true');
    await dockLoop.click();
    await expect(dockLoop).toHaveAttribute('aria-pressed', 'false');
    await expect(loopButton).toHaveAttribute('aria-pressed', 'false');

    // Replay from the bar restarts the timeline from zero and plays.
    const stop = dock.getByRole('button', { name: 'Stop' });
    if (await stop.isVisible().catch(() => false)) await stop.click();
    await topbar.getByRole('button', { name: 'Replay', exact: true }).click();
    await expect
      .poll(
        async () => {
          const text = await dock.getByTestId('timeline-time').innerText();
          return Number.parseFloat(text.split('/')[0] ?? '0');
        },
        { timeout: 4000 },
      )
      .toBeGreaterThan(0.1);
  });

  test('theme pill and More radios switch the preview theme', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    const topbar = page.getByTestId('topbar');

    if (mode === 'desktop') {
      const dusk = topbar.getByRole('tab', { name: 'Dusk', exact: true });
      const paper = topbar.getByRole('tab', { name: 'Paper', exact: true });
      await expect(dusk).toHaveAttribute('aria-selected', 'true');
      const before = await page.getByTestId('card-svg').innerHTML();
      await paper.click();
      await expect(paper).toHaveAttribute('aria-selected', 'true');
      await expect(dusk).toHaveAttribute('aria-selected', 'false');
      await expect.poll(async () => page.getByTestId('card-svg').innerHTML()).not.toBe(before);
      return;
    }

    await topbar.getByRole('button', { name: 'More', exact: true }).click();
    const menu = page.getByRole('menu');
    const paper = menu.getByRole('menuitemradio', { name: 'Paper', exact: true });
    const dusk = menu.getByRole('menuitemradio', { name: 'Dusk', exact: true });
    await expect(dusk).toHaveAttribute('aria-checked', 'true');
    const before = await page.getByTestId('card-svg').innerHTML();
    await paper.click();
    await expect(menu).toBeHidden();
    await expect.poll(async () => page.getByTestId('card-svg').innerHTML()).not.toBe(before);
    await topbar.getByRole('button', { name: 'More', exact: true }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Paper', exact: true })).toHaveAttribute('aria-checked', 'true');
  });

  test('save status is an announced live region', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const status = page.getByTestId('topbar').getByTestId('save-status');
    await expect(status).toHaveAttribute('role', 'status');
    await expect(status).toHaveAttribute('aria-live', 'polite');
    await expect(status).toHaveAttribute('data-status', 'saved');
    await expect(status).toContainText('Saved');
    await expect(page.getByTestId('save-status-title')).toHaveAttribute('title', /Fixture data · @/);

    if (projectName(testInfo) === 'desktop') {
      await page.getByTestId('block-item-badge').click();
      await expect(status).toHaveAttribute('data-status', 'saved');
      await expect(status).toContainText('Saved');
    }
  });

  test('tooltips include shortcut keycaps and explain disabled undo', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'desktop', 'Hover tooltips are covered by unit tests on touch tiers.');
    await gotoEditor(page);
    const topbar = page.getByTestId('topbar');
    const replay = topbar.getByRole('button', { name: 'Replay', exact: true });
    await replay.hover();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText('Replay');
    await expect(tooltip).toContainText('R');
    const barBox = await topbar.boundingBox();
    const tooltipBox = await tooltip.boundingBox();
    expect(barBox).not.toBeNull();
    expect(tooltipBox).not.toBeNull();
    expect(tooltipBox!.y - (barBox!.y + barBox!.height)).toBeGreaterThanOrEqual(4);

    const undo = topbar.getByRole('button', { name: 'Undo', exact: true });
    await expect(undo).toHaveAttribute('aria-disabled', 'true');
    await undo.hover();
    await expect(page.getByRole('tooltip')).toBeVisible();
    await expect(page.getByRole('tooltip')).toContainText('Nothing to undo');
    await expect(page.getByRole('tooltip')).toContainText('Ctrl/⌘');
    await expect(page.getByRole('tooltip')).toContainText('Z');
    const cardBefore = await page.getByTestId('card-svg').innerHTML();
    await undo.click({ force: true });
    expect(await page.getByTestId('card-svg').innerHTML()).toBe(cardBefore);

    // Keyboard focus also opens the tooltip with its shortcut.
    await undo.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(replay).toBeFocused();
    await expect(page.getByRole('tooltip')).toContainText('Replay');
    await expect(page.getByRole('tooltip')).toContainText('R');
    await page.mouse.move(700, 500);
  });

  test('Cards section selects, reorders, adds and auto-scrolls', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    const panel = await openLayersPanel(page, testInfo);
    const toggle = panel.getByTestId('cards-toggle');
    const list = panel.getByTestId('cards-list');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(list).toBeVisible();
    await expect(list.locator('[data-card-row]')).toHaveCount(11);

    // Collapse and expand the section.
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(panel.getByTestId('cards-list')).toHaveCount(0);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const listAgain = panel.getByTestId('cards-list');
    await expect(listAgain.locator('[data-card-row]')).toHaveCount(11);

    // Add a card from the section header: it becomes active and visible.
    await panel.getByTestId('cards-add').click();
    await expect(listAgain.locator('[data-card-row]')).toHaveCount(12);
    const active = listAgain.locator('[aria-current="true"]');
    await expect(active).toContainText('card');
    const listBox = await listAgain.boundingBox();
    const activeBox = await active.boundingBox();
    expect(listBox).not.toBeNull();
    expect(activeBox).not.toBeNull();
    expect(activeBox!.y).toBeGreaterThanOrEqual(listBox!.y - 1);
    expect(activeBox!.y + activeBox!.height).toBeLessThanOrEqual(listBox!.y + listBox!.height + 1);

    // Select a row.
    await panel.getByTestId('card-row-1').click();
    await expect(panel.getByTestId('card-row-1')).toHaveAttribute('aria-current', 'true');
    await expect(panel.getByTestId('card-row-0')).not.toHaveAttribute('aria-current', 'true');

    // Keyboard reorder with Alt plus arrow keys. The active card follows the move.
    const rowLabel = async (index: number) =>
      (await panel.getByTestId(`card-row-${index}`).innerText()).replace(/\s+/g, ' ').trim().replace(/^\d+\s+/, '');
    const firstLabel = await rowLabel(0);
    const secondLabel = await rowLabel(1);
    await panel.getByTestId('card-row-0').focus();
    await page.keyboard.press('Alt+ArrowDown');
    await expect(panel.getByTestId('card-row-0')).toContainText(secondLabel);
    await expect(panel.getByTestId('card-row-1')).toContainText(firstLabel);
    // The moved card stays active because it was active before the move.
    await expect(panel.getByTestId('card-row-0')).toHaveAttribute('aria-current', 'true');

    // Pointer drag with the handle (mouse-capable desktop project only for stability).
    if (mode === 'desktop') {
      const handle = panel.getByTestId('card-row-handle-0');
      const target = panel.getByTestId('card-row-2');
      const handleBox = await handle.boundingBox();
      const targetBox = await target.boundingBox();
      expect(handleBox).not.toBeNull();
      expect(targetBox).not.toBeNull();
      await page.mouse.move(handleBox!.x + handleBox!.width / 2, handleBox!.y + handleBox!.height / 2);
      await page.mouse.down();
      await page.mouse.move(targetBox!.x + targetBox!.width / 2, targetBox!.y + targetBox!.height / 2, { steps: 8 });
      await page.mouse.up();
      await expect(panel.getByTestId('card-row-2')).toContainText(secondLabel);
      await expect(panel.getByTestId('card-row-2')).toHaveAttribute('aria-current', 'true');
    }

    // Switching cards elsewhere (command palette) reveals the active row inside the capped list.
    await page.keyboard.press('Control+k');
    const palette = page.getByRole('dialog', { name: /command palette/i });
    await expect(palette).toBeVisible();
    await page.keyboard.type('repo-2');
    await page.keyboard.press('Enter');
    await expect(palette).toBeHidden();
    const activeRow = panel.locator('[data-testid="cards-list"] [aria-current="true"]');
    await expect(activeRow).toContainText('repo-2');
    const scrolled = await panel.getByTestId('cards-list').evaluate((el) => {
      const active = el.querySelector('[aria-current="true"]');
      if (!active) return null;
      const listRect = el.getBoundingClientRect();
      const rowRect = active.getBoundingClientRect();
      return {
        scrollTop: el.scrollTop,
        visible: rowRect.top >= listRect.top - 1 && rowRect.bottom <= listRect.bottom + 1,
        headerVisible: (document.querySelector('[data-testid="cards-toggle"]') as HTMLElement | null)?.getBoundingClientRect().top! >= 0,
      };
    });
    expect(scrolled).not.toBeNull();
    expect(scrolled!.scrollTop).toBeGreaterThan(0);
    expect(scrolled!.visible).toBe(true);
    expect(scrolled!.headerVisible).toBe(true);

    if (mode === 'tablet') await page.getByTestId('tablet-drawer-left').getByRole('button', { name: 'Close' }).click();
    if (mode === 'phone') await page.getByTestId('bottom-sheet').getByRole('button', { name: 'Close', exact: true }).click();
  });

  test('Cards rows show framed previews that follow the preview theme and keep text clean', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    const panel = await openLayersPanel(page, testInfo);
    const list = panel.getByTestId('cards-list');
    const previewOf = (index: number) => panel.locator(`[data-testid="card-item-${index}"] [data-card-preview]`);
    await expect(list.locator('[data-card-row]')).toHaveCount(11);
    await expect(list.locator('[data-card-preview]')).toHaveCount(11);

    const first = panel.getByTestId('card-row-0');
    const firstPreview = previewOf(0);
    await expect(firstPreview).toHaveCount(1);
    await expect(first.locator('[data-card-preview]')).toHaveCount(0);
    await expect(firstPreview).toHaveAttribute('aria-hidden', 'true');
    await expect(firstPreview).toHaveAttribute('data-fit', 'contain');
    await expect(firstPreview).toHaveAttribute('data-preview-theme', 'dusk');
    await expect(firstPreview.locator('svg')).toHaveCount(1);
    expect(
      await firstPreview.evaluate(
        (el) => el.classList.contains('n-card-preview') && el.classList.contains('n-card-preview-compact'),
      ),
    ).toBe(true);
    const frame = await firstPreview.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        ratio: rect.width / rect.height,
        radius: parseFloat(style.borderTopLeftRadius),
        shadow: style.boxShadow,
      };
    });
    expect(frame.ratio).toBeCloseTo(880 / 432, 1);
    expect(frame.radius).toBeGreaterThan(0);
    expect(frame.shadow).toContain('rgba(221, 221, 245, 0.1)');

    // Row text and accessible name stay index plus name; the sibling aria-hidden preview adds nothing.
    const rowText = (await first.innerText()).trim();
    expect(rowText).toMatch(/^01\s+hero$/);
    await expect(first).toHaveAccessibleName('01 hero');

    // The preview follows the preview theme and keeps rendering Dusk and Paper.
    const duskHtml = await firstPreview.innerHTML();
    if (mode === 'desktop') {
      await setPreviewTheme(page, 'Paper');
      await expect(firstPreview).toHaveAttribute('data-preview-theme', 'paper');
      await expect
        .poll(async () => firstPreview.innerHTML())
        .not.toBe(duskHtml);
      await setPreviewTheme(page, 'Dusk');
      await expect(firstPreview).toHaveAttribute('data-preview-theme', 'dusk');
      await expect.poll(async () => firstPreview.innerHTML()).toBe(duskHtml);
    } else {
      // Drawers and sheets cover the theme switch, so cycle the preview theme from the bar between openings.
      await closeLeftPanel(page, mode);
      await setPreviewTheme(page, 'Paper');
      await openLayersPanel(page, testInfo);
      const paperPreview = previewOf(0);
      await expect(paperPreview).toHaveAttribute('data-preview-theme', 'paper');
      await expect.poll(async () => paperPreview.innerHTML()).not.toBe(duskHtml);
      await closeLeftPanel(page, mode);
      await setPreviewTheme(page, 'Dusk');
      await openLayersPanel(page, testInfo);
      await expect(previewOf(0)).toHaveAttribute('data-preview-theme', 'dusk');
    }

    // Selection and reorder keep one preview per row and move the preview with its card.
    await panel.getByTestId('card-row-1').click();
    await expect(panel.getByTestId('card-row-1')).toHaveAttribute('aria-current', 'true');
    await expect(list.locator('[data-card-preview]')).toHaveCount(11);
    const movedHtml = await previewOf(1).innerHTML();
    await panel.getByTestId('card-row-1').focus();
    await page.keyboard.press('Alt+ArrowDown');
    await expect(panel.getByTestId('card-row-2')).toHaveAttribute('aria-current', 'true');
    await expect.poll(async () => previewOf(2).innerHTML()).toBe(movedHtml);
    await expect(list.locator('[data-card-preview][aria-hidden="true"] svg')).toHaveCount(11);

    // A new blank card gets a framed preview too.
    await panel.getByTestId('cards-add').click();
    await expect(list.locator('[data-card-row]')).toHaveCount(12);
    await expect(list.locator('[data-card-preview]')).toHaveCount(12);
    await expect(previewOf(11).locator('svg')).toHaveCount(1);
    expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

    await closeLeftPanel(page, mode);
  });

  test('toolbar shortcuts work and stay quiet in text fields', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'desktop', 'Global shortcut matrix runs once on the desktop project.');
    await gotoEditor(page);
    const topbar = page.getByTestId('topbar');
    const status = topbar.getByTestId('save-status');

    await page.keyboard.press('f');
    await expect(page.getByTestId('focus-exit')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('focus-exit')).toHaveCount(0);

    await page.keyboard.press('t');
    await expect(topbar.getByRole('tab', { name: 'Paper', exact: true })).toHaveAttribute('aria-selected', 'true');

    await page.keyboard.press('l');
    await expect(topbar.getByRole('button', { name: 'Loop', exact: true })).toHaveAttribute('aria-pressed', 'true');

    const dock = page.getByTestId('timeline-dock');
    const stop = dock.getByRole('button', { name: 'Stop' });
    if (await stop.isVisible().catch(() => false)) await stop.click();
    await page.keyboard.press('r');
    await expect
      .poll(
        async () => Number.parseFloat((await dock.getByTestId('timeline-time').innerText()).split('/')[0] ?? '0'),
        { timeout: 4000 },
      )
      .toBeGreaterThan(0.1);

    await page.keyboard.press('Control+Alt+b');
    await expect(page.getByTestId('inspector')).toHaveCount(0);
    await page.keyboard.press('Control+Alt+b');
    await expect(page.getByTestId('inspector')).toBeVisible();

    const sidebar = page.locator('aside[data-slot="sidebar"]');
    await page.keyboard.press('Control+b');
    await expect(sidebar).toHaveAttribute('data-state', 'collapsed');
    await page.keyboard.press('Control+b');
    await expect(sidebar).toHaveAttribute('data-state', 'expanded');

    await page.keyboard.press('Control+Shift+E');
    const exportDialog = page.getByRole('dialog', { name: 'Export', exact: true });
    await expect(exportDialog).toBeVisible();
    // While a modal is open, single letter shortcuts stay inactive.
    await page.keyboard.press('f');
    await page.keyboard.press('Escape');
    await expect(exportDialog).toBeHidden();
    await expect(page.getByTestId('focus-exit')).toHaveCount(0);

    await page.keyboard.press('Control+Shift+P');
    const publishDialog = page.getByRole('dialog', { name: 'Publish to GitHub' });
    await expect(publishDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(publishDialog).toBeHidden();

    // Typing in a text field never triggers the single letter shortcuts.
    await page.getByTestId('left-panel').getByRole('tab', { name: 'Layers' }).click();
    const nameInput = page.getByTestId('left-panel').getByRole('textbox', { name: 'Rename card', exact: true });
    await nameInput.click();
    await nameInput.pressSequentially('ftlr');
    await expect(nameInput).toHaveValue(/ftlr/);
    await expect(page.getByTestId('focus-exit')).toHaveCount(0);
    await expect(topbar.getByRole('tab', { name: 'Paper', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(topbar.getByRole('button', { name: 'Loop', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await nameInput.blur();
    await expect(status).toHaveAttribute('role', 'status');
  });

  test('command palette exposes toolbar actions', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    await page.keyboard.press('Control+k');
    const palette = page.getByRole('dialog', { name: /command palette/i });
    await expect(palette).toBeVisible();
    await page.keyboard.type('focus mode');
    const focusOption = page.getByRole('option', { name: /Toggle focus mode/i });
    await expect(focusOption).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(palette).toBeHidden();
    await expect(page.getByTestId('focus-exit')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('focus-exit')).toHaveCount(0);

    await page.keyboard.press('Control+k');
    await expect(palette).toBeVisible();
    await page.keyboard.type('open export dialog');
    await page.getByRole('option', { name: /Open export dialog/i }).click();
    const exportDialog = page.getByRole('dialog', { name: 'Export', exact: true });
    await expect(exportDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(exportDialog).toBeHidden();

    if (mode === 'desktop') {
      await page.keyboard.press('Control+k');
      await expect(palette).toBeVisible();
      await page.keyboard.type('card loop');
      await page.getByRole('option', { name: /Toggle card loop/i }).click();
      await expect(page.getByTestId('topbar').getByRole('button', { name: 'Loop', exact: true })).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test('Export keeps its exact name on desktop, tablet and phone', async ({ page }, testInfo) => {
    await gotoEditor(page);
    if (projectName(testInfo) === 'phone') {
      await clickTopbarExport(page, testInfo);
      await expect(page.getByRole('dialog', { name: 'Export' })).toBeVisible();
    } else {
      const topbar = page.getByTestId('topbar');
      await expect(topbar.getByRole('button', { name: 'Export', exact: true })).toBeVisible();
      await clickTopbarExport(page, testInfo);
      await expect(page.getByRole('dialog', { name: 'Export' })).toBeVisible();
    }
  });
});
