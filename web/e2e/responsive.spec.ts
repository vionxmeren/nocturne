import { expect, test, type Locator, type Page } from '@playwright/test';
import { clickTopbarExport, editorRoot, gotoEditor, projectName } from './helpers';

async function expectNoOverflow(page: Page, label: string): Promise<void> {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${label} horizontal overflow`).toBeLessThanOrEqual(1);
}

async function expectMinSize(locator: Locator, minWidth: number, minHeight: number, label: string): Promise<void> {
  // Layout sizes ignore transient modal scale transforms during entrance motion.
  const size = await locator.evaluate((element) => ({ width: element.offsetWidth, height: element.offsetHeight }));
  expect(size.width, `${label} width`).toBeGreaterThanOrEqual(minWidth);
  expect(size.height, `${label} height`).toBeGreaterThanOrEqual(minHeight);
}

test.describe('responsive layout and touch targets', () => {
  test('landing, docs, editor and dialogs stay inside the viewport', async ({ page }, testInfo) => {
    for (const path of ['/', '/ja/', '/zh-cn/', '/docs/', '/docs/guide/publish/']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoOverflow(page, path);
    }

    await gotoEditor(page);
    await expect(editorRoot(page)).toBeVisible();
    await expectNoOverflow(page, '/editor/');

    await clickTopbarExport(page, testInfo);
    let dialog = page.getByRole('dialog', { name: 'Export' });
    await expect(dialog).toBeVisible();
    await expectNoOverflow(page, 'export dialog');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.getByTestId('topbar').getByRole('button', { name: 'Publish', exact: true }).click();
    dialog = page.getByRole('dialog', { name: 'Publish to GitHub' });
    await expect(dialog).toBeVisible();
    await expectNoOverflow(page, 'publish dialog');
  });

  test('key landing and editor controls meet target sizes', async ({ page }, testInfo) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const coarse = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
    const localeLinks = page.locator('[data-locale-switch]');
    for (let index = 0; index < (await localeLinks.count()); index += 1) {
      await expectMinSize(localeLinks.nth(index), 24, 24, `locale link ${index}`);
    }
    await expectMinSize(page.getByTestId('landing-start'), 44, 44, 'hero start button');
    await expectMinSize(page.getByTestId('landing-open-editor'), 24, 24, 'hero plain editor link');
    if (coarse) {
      await expectMinSize(page.getByTestId('hero-theme-dusk'), 44, 44, 'hero Dusk toggle');
      await expectMinSize(page.getByTestId('hero-theme-paper'), 44, 44, 'hero Paper toggle');
    }

    await gotoEditor(page);
    const topbar = page.getByTestId('topbar');
    const mode = projectName(testInfo);
    if (coarse) {
      await expectMinSize(page.getByTestId('project-menu-trigger'), 44, 44, 'project menu');
      await expectMinSize(topbar.getByRole('button', { name: 'Publish', exact: true }), 44, 44, 'publish button');
      await expectMinSize(topbar.getByRole('button', { name: 'Undo', exact: true }), 44, 44, 'undo button');
      await expectMinSize(topbar.getByRole('button', { name: 'Redo', exact: true }), 44, 44, 'redo button');
      await expectMinSize(topbar.getByRole('button', { name: 'More', exact: true }), 44, 44, 'more button');
      if (mode !== 'phone') {
        await expectMinSize(topbar.getByRole('button', { name: 'Export', exact: true }), 44, 44, 'export button');
      }
      if (mode === 'tablet') {
        await expectMinSize(topbar.getByRole('button', { name: 'View', exact: true }), 44, 44, 'view button');
        await expectMinSize(topbar.getByRole('button', { name: /^Zoom / }), 44, 44, 'zoom button');
      }
      if (mode === 'phone') {
        await topbar.getByRole('button', { name: 'More', exact: true }).click();
        await expectMinSize(page.getByRole('menuitem', { name: 'Export', exact: true }), 44, 44, 'more export item');
        await expectMinSize(page.getByRole('menuitemcheckbox', { name: /Focus mode/ }), 44, 44, 'more focus mode item');
        await expectMinSize(page.getByRole('menuitemradio', { name: 'Dusk', exact: true }), 44, 44, 'more theme item');
        await page.keyboard.press('Escape');
        await expect(page.getByRole('menu')).toHaveCount(0);
      }
      await expectMinSize(page.getByRole('button', { name: 'Select tool' }), 44, 44, 'select tool');
      await expectMinSize(page.getByRole('button', { name: 'Hand tool' }), 44, 44, 'hand tool');
    }

    await clickTopbarExport(page, testInfo);
    const exportDialog = page.getByRole('dialog', { name: 'Export' });
    await expect(exportDialog).toBeVisible();
    if (coarse) {
      await expectMinSize(exportDialog.getByRole('tab', { name: 'Cards', exact: true }), 44, 44, 'export Cards tab');
      await expectMinSize(exportDialog.getByTestId('export-download-svg'), 44, 44, 'download SVG button');
      await expectMinSize(exportDialog.getByTestId('export-out-dir'), 44, 44, 'output folder input');
    }
    await page.keyboard.press('Escape');
    await expect(exportDialog).toBeHidden();

    await topbar.getByRole('button', { name: 'Publish', exact: true }).click();
    const publishDialog = page.getByRole('dialog', { name: 'Publish to GitHub' });
    await expect(publishDialog).toBeVisible();
    if (coarse) {
      await expectMinSize(publishDialog.getByTestId('publish-repo'), 44, 44, 'repository input');
      await expectMinSize(publishDialog.getByTestId('publish-verify'), 44, 44, 'verify button');
    }
  });

  test('editor toolbar fits a 320px phone width without clipping', async ({ page }) => {
    await gotoEditor(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(editorRoot(page)).toHaveAttribute('data-breakpoint', 'phone');
    const topbar = page.getByTestId('topbar');
    await expect(topbar).toHaveAttribute('data-tier', 'phone');
    await expect(topbar).toHaveAttribute('data-density', 'touch');
    const barOverflow = await topbar.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(barOverflow, 'toolbar internal overflow').toBeLessThanOrEqual(0);
    await expectNoOverflow(page, 'editor toolbar at 320px');

    const controls = await topbar.evaluate((el) => {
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
    expect(controls.length).toBeGreaterThanOrEqual(5);
    for (const control of controls) {
      expect(control.left, `${control.name} left edge`).toBeGreaterThanOrEqual(control.barLeft - 0.5);
      expect(control.right, `${control.name} right edge`).toBeLessThanOrEqual(control.barRight + 0.5);
      expect(control.width, `${control.name} width`).toBeGreaterThanOrEqual(44);
      expect(control.height, `${control.name} height`).toBeGreaterThanOrEqual(44);
    }

    // Phone keeps Project, Undo, Redo, the save dot, Publish and More. Export moves into More.
    await expect(topbar.getByRole('button', { name: 'Publish', exact: true })).toBeVisible();
    await expect(topbar.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0);
    await expect(topbar.getByTestId('save-status')).toHaveAttribute('role', 'status');
    await expect(topbar.getByTestId('save-status')).toHaveAttribute('aria-live', 'polite');
    const project = await topbar.getByTestId('project-menu-trigger').boundingBox();
    expect(project).not.toBeNull();
    expect(project!.width).toBeGreaterThanOrEqual(44);
    expect(project!.x + project!.width).toBeLessThanOrEqual(320);

    await topbar.getByRole('button', { name: 'More', exact: true }).click();
    const exportItem = page.getByRole('menuitem', { name: 'Export', exact: true });
    await expect(exportItem).toBeVisible();
    const menuBox = await page.getByRole('menu').boundingBox();
    expect(menuBox).not.toBeNull();
    expect(menuBox!.x).toBeGreaterThanOrEqual(0);
    expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(320);
    await exportItem.click();
    await expect(page.getByRole('dialog', { name: 'Export' })).toBeVisible();
  });
});
