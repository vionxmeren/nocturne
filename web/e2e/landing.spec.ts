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

  test('clips the gallery theme wave to preview cards and starts it from the toggle', async ({ page }) => {
    await page.goto('/');
    const gallery = page.getByTestId('landing-gallery');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator('[data-testid="gallery-card-hero"]')).toHaveCount(2, { timeout: 10000 });

    const wave = page.getByTestId('gallery-wave');
    const stage = wave.locator(':scope > div.grid');
    const effect = wave.locator(':scope > div[aria-hidden="true"]');
    await expect(stage.locator('.n-landing-card')).toHaveCount(12);

    const paper = page.getByTestId('gallery-theme-paper');
    await paper.scrollIntoViewIfNeeded();
    const paperBox = await paper.boundingBox();
    expect(paperBox).not.toBeNull();
    const clickX = paperBox!.x + paperBox!.width * 0.3;
    const clickY = paperBox!.y + paperBox!.height * 0.35;
    await page.mouse.click(clickX, clickY);
    await expect(effect).toBeVisible();

    const pointer = await page.evaluate(
      ({ x, y }) => {
        const root = document.querySelector('[data-testid="gallery-wave"]') as HTMLElement;
        const stageEl = root.querySelector(':scope > div.grid') as HTMLElement;
        const effectEl = root.querySelector(':scope > div[aria-hidden="true"]') as HTMLElement;
        const layers = Array.from(stageEl.children) as HTMLElement[];
        const computed = (el: HTMLElement) => {
          const style = getComputedStyle(el);
          return { clip: style.clipPath, mask: style.maskImage, zIndex: style.zIndex };
        };
        const gather = effectEl.querySelector('.size-28') as HTMLElement | null;
        const rect = stageEl.getBoundingClientRect();
        const zoom = rect.width > 0 ? stageEl.offsetWidth / rect.width : 1;
        return {
          effect: computed(effectEl),
          layers: layers.map(computed),
          expected: { x: (x - rect.left) * zoom, y: (y - rect.top) * zoom },
          origin: gather ? { x: Number.parseFloat(gather.style.left), y: Number.parseFloat(gather.style.top) } : null,
        };
      },
      { x: clickX, y: clickY },
    );

    expect(pointer.effect.clip).toMatch(/^path\(/);
    expect(pointer.effect.clip.match(/M\s/g)).toHaveLength(6);
    expect(pointer.origin).not.toBeNull();
    expect(pointer.origin!.x).toBeCloseTo(pointer.expected.x, 0);
    expect(pointer.origin!.y).toBeCloseTo(pointer.expected.y, 0);
    const clipped = pointer.layers.filter((layer) => layer.clip === pointer.effect.clip);
    expect(clipped).toHaveLength(1);
    expect(clipped[0]!.mask).toContain('radial-gradient');
    expect(clipped[0]!.zIndex).toBe('1');
    const still = pointer.layers.find((layer) => layer.clip === 'none');
    expect(still).toBeDefined();
    expect(still!.mask).toBe('none');

    await expect(gallery.locator('[data-theme="dusk"]')).toBeHidden();

    const dusk = page.getByTestId('gallery-theme-dusk');
    await dusk.focus();
    await page.keyboard.press('Enter');
    await expect(effect).toBeVisible();
    const keyboard = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="gallery-wave"]') as HTMLElement;
      const stageEl = root.querySelector(':scope > div.grid') as HTMLElement;
      const effectEl = root.querySelector(':scope > div[aria-hidden="true"]') as HTMLElement;
      const button = document.querySelector('[data-testid="gallery-theme-dusk"]') as HTMLElement;
      const gather = effectEl.querySelector('.size-28') as HTMLElement | null;
      const rect = stageEl.getBoundingClientRect();
      const box = button.getBoundingClientRect();
      const zoom = rect.width > 0 ? stageEl.offsetWidth / rect.width : 1;
      return {
        expected: {
          x: (box.left + box.width / 2 - rect.left) * zoom,
          y: (box.top + box.height / 2 - rect.top) * zoom,
        },
        origin: gather ? { x: Number.parseFloat(gather.style.left), y: Number.parseFloat(gather.style.top) } : null,
      };
    });
    expect(keyboard.origin).not.toBeNull();
    expect(keyboard.origin!.x).toBeCloseTo(keyboard.expected.x, 0);
    expect(keyboard.origin!.y).toBeCloseTo(keyboard.expected.y, 0);
  });

  test('switches gallery themes without the wave when reduced motion is requested', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const gallery = page.getByTestId('landing-gallery');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator('[data-testid="gallery-card-hero"]')).toHaveCount(2, { timeout: 10000 });
    await page.getByTestId('gallery-theme-paper').click();
    await expect(gallery.locator('[data-theme="paper"]')).toBeVisible();
    await expect(gallery.locator('[data-theme="dusk"]')).toBeHidden();
    const wave = page.getByTestId('gallery-wave');
    await expect(wave.locator(':scope > div[aria-hidden="true"]')).toHaveCount(0);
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
