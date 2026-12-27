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

  test('keeps gallery card and page geometry stable across category changes', async ({ page }) => {
    await page.goto('/');
    const gallery = page.getByTestId('landing-gallery');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator('[data-testid="gallery-card-hero"]')).toHaveCount(2, { timeout: 10000 });
    const dusk = gallery.locator('[data-theme="dusk"]');
    const nextSectionTop = async () =>
      Math.round(
        await page
          .locator('#templates ~ section')
          .first()
          .evaluate((element) => element.getBoundingClientRect().top + window.scrollY),
      );
    const measure = async () =>
      dusk.evaluate((element) => {
        const cards = Array.from(element.querySelectorAll<HTMLElement>('[data-testid^="gallery-card-"]'));
        const rects = cards.map((card) => {
          const rect = card.getBoundingClientRect();
          return { width: Math.round(rect.width), height: Math.round(rect.height) };
        });
        return {
          gridHeight: Math.round(element.getBoundingClientRect().height),
          rects,
        };
      });
    const expectUniformCards = (measurement: { gridHeight: number; rects: Array<{ width: number; height: number }> }, count: number) => {
      expect(measurement.rects).toHaveLength(count);
      const first = measurement.rects[0]!;
      for (const rect of measurement.rects) {
        expect(Math.abs(rect.width - first.width), 'card width differs').toBeLessThanOrEqual(1);
        expect(Math.abs(rect.height - first.height), 'card height differs').toBeLessThanOrEqual(1);
      }
    };

    const baseline = await measure();
    expectUniformCards(baseline, 6);
    const baselineNextTop = await nextSectionTop();

    await page.getByTestId('gallery-category-tiles').click();
    await expect(dusk.locator('[data-testid^="gallery-card-"]')).toHaveCount(3);
    const tiles = await measure();
    expectUniformCards(tiles, 3);
    expect(Math.abs(tiles.gridHeight - baseline.gridHeight), 'grid height jumped on Tiles').toBeLessThanOrEqual(1);
    expect(Math.abs((await nextSectionTop()) - baselineNextTop), 'page below gallery jumped on Tiles').toBeLessThanOrEqual(1);

    await page.getByTestId('gallery-category-stats').click();
    await expect(dusk.locator('[data-testid^="gallery-card-"]')).toHaveCount(6);
    const stats = await measure();
    expectUniformCards(stats, 6);
    expect(Math.abs(stats.gridHeight - baseline.gridHeight), 'grid height jumped on Stats').toBeLessThanOrEqual(1);
    expect(Math.abs((await nextSectionTop()) - baselineNextTop), 'page below gallery jumped on Stats').toBeLessThanOrEqual(1);

    await page.getByTestId('gallery-category-stats').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('gallery-category-repos')).toHaveAttribute('aria-selected', 'true');
    await expect(dusk.locator('[data-testid^="gallery-card-"]')).toHaveCount(6);
    await expect(dusk.locator('[data-testid="gallery-card-repo-data-analytics-core"]')).toBeVisible();
    const repos = await measure();
    expectUniformCards(repos, 6);
    expect(Math.abs(repos.gridHeight - baseline.gridHeight), 'grid height jumped on Repositories').toBeLessThanOrEqual(1);
    expect(Math.abs((await nextSectionTop()) - baselineNextTop), 'page below gallery jumped on Repositories').toBeLessThanOrEqual(1);
  });

  test('switches gallery categories immediately with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const gallery = page.getByTestId('landing-gallery');
    await gallery.scrollIntoViewIfNeeded();
    // Wait for hydration to mount the Dusk and Paper wave layers before clicking a tab.
    await expect(gallery.locator('[data-testid="gallery-card-hero"]')).toHaveCount(2, { timeout: 10000 });
    await page.getByTestId('gallery-category-tiles').click();
    const dusk = gallery.locator('[data-theme="dusk"]');
    await expect(dusk.locator('[data-testid^="gallery-card-"]')).toHaveCount(3);
    const styles = await dusk.locator('[data-testid^="gallery-card-"]').evaluateAll((cards) =>
      cards.map((card) => {
        const style = getComputedStyle(card);
        return { opacity: style.opacity, transform: style.transform };
      }),
    );
    for (const style of styles) {
      expect(style.opacity).toBe('1');
      expect(style.transform).toBe('none');
    }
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
