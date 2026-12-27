import { expect, test } from '@playwright/test';
import { screenshot } from './helpers';

test.describe('landing page', () => {
  test('shows the live hero card, toggles Dusk and Paper, and starts the GitHub flow', async ({ page }, testInfo) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('hero-svg-dusk')).toBeVisible();
    await expect(page.getByTestId('hero-svg-paper')).toBeHidden();
    await screenshot(page, testInfo, 'landing-hero-dusk');

    await page.getByTestId('hero-theme-paper').click();
    await expect(page.getByTestId('hero-svg-paper')).toBeVisible();
    await expect(page.getByTestId('hero-svg-dusk')).toBeHidden();
    await screenshot(page, testInfo, 'landing-hero-paper');

    const handle = page.getByTestId('landing-handle');
    await handle.fill('bad name');
    await page.getByTestId('landing-start').click();
    await expect(page.locator('#landing-handle-error')).toBeVisible();
    await expect(page.locator('#landing-handle-error')).toHaveText('Enter a valid GitHub username.');

    await handle.fill('@grace');
    await page.getByTestId('landing-start').click();
    await page.waitForURL(/\/editor\/\?starter=grace$/);
    const dialog = page.getByRole('dialog', { name: 'Start with GitHub' });
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('starter-handle')).toHaveValue('grace');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('opens the starter flow without a handle from the empty landing form', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('landing-start').click();
    await page.waitForURL(/\/editor\/\?starter=1$/);
    await expect(page.getByRole('dialog', { name: 'Start with GitHub' })).toBeVisible();
    await expect(page.getByTestId('starter-handle')).toHaveValue('');
  });

  test('keeps the hero username input and submit grouped and the plain editor link in the helper line', async ({ page }, testInfo) => {
    await page.goto('/');
    const group = page.getByTestId('landing-cta-group');
    const handle = page.getByTestId('landing-handle');
    const start = page.getByTestId('landing-start');
    const openEditor = page.getByTestId('landing-open-editor');
    const hint = page.locator('#landing-handle-hint');

    await expect(group.getByTestId('landing-handle')).toBeVisible();
    await expect(group.getByTestId('landing-start')).toBeVisible();
    await expect(hint).toContainText('Opens the editor with the starter flow prefilled.');
    await expect(openEditor).toContainText('Open the editor without a username');
    await expect(openEditor).toHaveAttribute('href', /\/editor\/$/);

    const hintBox = await hint.boundingBox();
    const linkBox = await openEditor.boundingBox();
    expect(hintBox).not.toBeNull();
    expect(linkBox).not.toBeNull();
    // The plain editor link sits with the helper copy, either on the same line or wrapped just below it.
    expect(linkBox!.y).toBeGreaterThanOrEqual(hintBox!.y - 8);
    expect(linkBox!.y).toBeLessThanOrEqual(hintBox!.y + hintBox!.height + 24);
    expect(linkBox!.x).toBeGreaterThanOrEqual(hintBox!.x - 1);

    if (testInfo.project.name !== 'phone') {
      const handleBox = await handle.boundingBox();
      const startBox = await start.boundingBox();
      expect(handleBox).not.toBeNull();
      expect(startBox).not.toBeNull();
      const handleCenter = handleBox!.y + handleBox!.height / 2;
      const startCenter = startBox!.y + startBox!.height / 2;
      expect(Math.abs(handleCenter - startCenter)).toBeLessThanOrEqual(2);
      expect(startBox!.x).toBeGreaterThanOrEqual(handleBox!.x + handleBox!.width - 1);
    }
  });

  test('opens the editor from the inline helper link without the starter flow', async ({ page }) => {
    await page.goto('/');
    const openEditor = page.getByTestId('landing-open-editor');
    await expect(openEditor).toBeVisible();
    await openEditor.click();
    await page.waitForURL(/\/editor\/$/);
    await expect(page.getByTestId('editor-root')).toBeVisible();
    await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Start with GitHub' })).toBeHidden();
  });

  test('browses the live gallery by category and theme and opens a template in the editor', async ({ page }, testInfo) => {
    await page.goto('/');
    const gallery = page.getByTestId('landing-gallery');
    await gallery.scrollIntoViewIfNeeded();
    // Hydration replaces the single server-rendered grid with the wave layers.
    await expect(gallery.locator('[data-testid="gallery-card-hero"]')).toHaveCount(2, { timeout: 10000 });
    await expect(gallery.locator('[data-theme="dusk"]')).toBeVisible();
    await expect(gallery.locator('[data-theme="dusk"] svg').first()).toBeVisible();
    await screenshot(page, testInfo, 'landing-gallery-dusk');

    await page.getByTestId('gallery-category-repos').click();
    await expect(gallery.locator('[data-theme="dusk"] [data-testid^="gallery-card-repo-slot-"]')).toHaveCount(5);
    await expect(gallery.locator('[data-theme="dusk"] [data-testid="gallery-card-repo-data-analytics-core"]')).toBeVisible();
    await expect(page.getByTestId('gallery-count')).toContainText('6');

    await page.getByTestId('gallery-theme-paper').click();
    await expect(gallery.locator('[data-theme="paper"]')).toBeVisible();
    await expect(gallery.locator('[data-theme="paper"] [data-testid="gallery-card-repo-slot-6"]')).toBeVisible();
    await expect(gallery.locator('[data-theme="dusk"]')).toBeHidden();
    await screenshot(page, testInfo, 'landing-gallery-paper');

    await page.getByTestId('gallery-category-all').click();
    await expect(gallery.locator('[data-theme="paper"] [data-testid^="gallery-card-"]')).toHaveCount(6);
    await gallery.locator('[data-theme="paper"] a', { hasText: 'Open in editor' }).first().click();
    await page.waitForURL(/\/editor\/\?template=/);
    await expect(page.getByTestId('editor-root')).toBeVisible();
    await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
    await expect(page.getByTestId('project-menu-trigger')).not.toHaveText(/Untitled/);
  });

  test('switches landing languages and keeps the choice', async ({ page }, testInfo) => {
    await page.goto('/ja/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('カードが自分で組み上がる');
    await screenshot(page, testInfo, 'landing-ja');
    await page.locator('[data-locale-switch="en"]').click();
    await page.waitForURL((url) => !url.pathname.includes('/ja/') && !url.pathname.includes('/zh-cn/'));
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Cards that compose themselves.');
    await page.goto('/zh-cn/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('卡片会自己组合成形');
  });

  test('serves the trilingual docs under /docs/ with working navigation', async ({ page }, testInfo) => {
    await page.goto('/docs/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Nocturne');
    await page.goto('/docs/guide/editor/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Editor');
    await page.goto('/docs/guide/themes/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Themes and typography');
    await screenshot(page, testInfo, 'docs-guide-themes');
    await page.goto('/docs/ja/guide/editor/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('エディター');
    await page.goto('/docs/stack/');
    await expect(page.getByText('THIRD_PARTY_NOTICES.md').first()).toBeVisible();
  });
});
