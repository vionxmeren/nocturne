import { expect, test, type Locator, type Page } from '@playwright/test';
import { editorRoot, gotoEditor } from './helpers';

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
  test('landing, docs, editor and dialogs stay inside the viewport', async ({ page }) => {
    for (const path of ['/', '/ja/', '/zh-cn/', '/docs/', '/docs/guide/publish/']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoOverflow(page, path);
    }

    await gotoEditor(page);
    await expect(editorRoot(page)).toBeVisible();
    await expectNoOverflow(page, '/editor/');

    await page.getByTestId('topbar').getByRole('button', { name: 'Export', exact: true }).click();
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

  test('key landing and editor controls meet target sizes', async ({ page }) => {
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
    if (coarse) {
      await expectMinSize(page.getByTestId('project-menu-trigger'), 44, 44, 'project menu');
      await expectMinSize(topbar.getByRole('button', { name: 'Export', exact: true }), 44, 44, 'export button');
      await expectMinSize(topbar.getByRole('button', { name: 'Publish', exact: true }), 44, 44, 'publish button');
      await expectMinSize(page.getByRole('button', { name: 'Select tool' }), 44, 44, 'select tool');
      await expectMinSize(page.getByRole('button', { name: 'Hand tool' }), 44, 44, 'hand tool');
    }

    await topbar.getByRole('button', { name: 'Export', exact: true }).click();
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
});
