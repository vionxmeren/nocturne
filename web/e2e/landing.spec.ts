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

  test('uses pointer cursors on enabled landing controls and not-allowed on disabled ones', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (const testId of ['hero-theme-dusk', 'hero-theme-paper', 'landing-start']) {
      await expect(page.getByTestId(testId), `${testId} cursor`).toHaveCSS('cursor', 'pointer');
    }
    await expect(
      page.getByRole('link', { name: 'Open the editor', exact: true }).first(),
      'hero link cursor',
    ).toHaveCSS('cursor', 'pointer');
    await expect(page.locator('[data-locale-switch="en"]'), 'locale link cursor').toHaveCSS('cursor', 'pointer');

    const gallery = page.getByTestId('landing-gallery');
    await gallery.scrollIntoViewIfNeeded();
    for (const testId of ['gallery-theme-dusk', 'gallery-theme-paper', 'gallery-category-all']) {
      await expect(page.getByTestId(testId), `${testId} cursor`).toHaveCSS('cursor', 'pointer');
    }
    await expect(gallery.getByRole('button', { name: 'Previous page' }), 'disabled pagination cursor').toHaveCSS(
      'cursor',
      'not-allowed',
    );
    const ctaStart = page.getByRole('button', { name: 'Start with GitHub' }).last();
    await expect(ctaStart, 'CTA button cursor').toHaveCSS('cursor', 'pointer');
  });

  test('does not pull the page down when overscrolling at the top', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const measure = () =>
      page.evaluate(() => {
        const header = document.querySelector('header');
        const hero = document.querySelector('main section');
        return {
          scrollY: window.scrollY,
          scrollHeight: document.documentElement.scrollHeight,
          headerTop: header?.getBoundingClientRect().top ?? null,
          heroTop: hero?.getBoundingClientRect().top ?? null,
          bodyOverscrollY: getComputedStyle(document.body).overscrollBehaviorY,
          rootOverscrollY: getComputedStyle(document.documentElement).overscrollBehaviorY,
        };
      });
    const before = await measure();
    expect(before.bodyOverscrollY).toBe('none');
    expect(before.rootOverscrollY).toBe('none');

    await page.mouse.move(200, 240);
    await page.mouse.wheel(0, -800);
    await page.waitForTimeout(250);
    const overscrolled = await measure();
    expect(overscrolled.scrollY).toBe(0);
    expect(overscrolled.scrollHeight).toBe(before.scrollHeight);
    expect(overscrolled.headerTop).toBe(before.headerTop);
    expect(overscrolled.heroTop).toBe(before.heroTop);

    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(250);
    expect((await measure()).scrollY).toBeGreaterThan(0);
    await page.mouse.wheel(0, -2000);
    await page.waitForTimeout(250);
    const backAtTop = await measure();
    expect(backAtTop.scrollY).toBe(0);
    expect(backAtTop.headerTop).toBe(before.headerTop);
    expect(backAtTop.heroTop).toBe(before.heroTop);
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

  test('clips the gallery theme wave to preview cards and starts it from the toggle', async ({ page }) => {
    await page.goto('/');
    const gallery = page.getByTestId('landing-gallery');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator('[data-testid="gallery-card-hero"]')).toHaveCount(2, { timeout: 10000 });

    const wave = page.getByTestId('gallery-wave');
    const stage = wave.locator(':scope > div.grid');
    const effect = wave.locator(':scope > div[aria-hidden="true"]');
    await expect(stage.locator('.n-landing-card[data-gallery-preview]')).toHaveCount(12);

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

    await expect(gallery.locator('[data-theme="paper"]')).toBeHidden();
    await page.getByTestId('gallery-category-tiles').click();
    await expect(gallery.locator('[data-theme="dusk"] [data-testid^="gallery-card-"]')).toHaveCount(3);
    await page.waitForTimeout(400);
    await expect(stage.locator('.n-landing-card:not([data-gallery-preview])')).toHaveCount(6);
    await paper.click();
    await expect(effect).toBeVisible();
    const tileClip = await page.evaluate(() => {
      const effectEl = document.querySelector('[data-testid="gallery-wave"] > div[aria-hidden="true"]') as HTMLElement;
      return getComputedStyle(effectEl).clipPath;
    });
    expect(tileClip).toMatch(/^path\(/);
    expect(tileClip.match(/M\s/g)).toHaveLength(3);
  });

  test('keeps the first gallery card corner outside the wave wrapper clip', async ({ page }) => {
    await page.goto('/');
    const gallery = page.getByTestId('landing-gallery');
    const wave = page.getByTestId('gallery-wave');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator('[data-testid="gallery-card-hero"]')).toHaveCount(2, { timeout: 10000 });
    const card = wave.locator('[data-theme="dusk"] [data-testid^="gallery-card-"]').first();
    await card.scrollIntoViewIfNeeded();

    const corner = await card.evaluate((element) => {
      const cardEl = element as HTMLElement;
      const waveEl = cardEl.closest('[data-testid="gallery-wave"]') as HTMLElement;
      const cardRect = cardEl.getBoundingClientRect();
      const waveRect = waveEl.getBoundingClientRect();
      const cardRadius = Number.parseFloat(getComputedStyle(cardEl).borderTopLeftRadius) || 0;
      const waveRadius = Number.parseFloat(getComputedStyle(waveEl).borderTopLeftRadius) || 0;
      // A point just inside the card's rounded corner along its diagonal. A wrapper
      // clip with a larger radius cuts through this point and removes the border.
      const inset = cardRadius * (1 - Math.SQRT1_2) + 1.5;
      const hit = document.elementFromPoint(cardRect.left + inset, cardRect.top + inset);
      return {
        cardRadius,
        waveRadius,
        sameCorner: Math.abs(cardRect.left - waveRect.left) < 1 && Math.abs(cardRect.top - waveRect.top) < 1,
        hitInsideCard: Boolean(hit && cardEl.contains(hit)),
      };
    });

    expect(corner.sameCorner).toBe(true);
    expect(corner.waveRadius).toBeLessThanOrEqual(corner.cardRadius);
    expect(corner.hitInsideCard).toBe(true);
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

  test('keeps portrait gallery previews inset from the top and bottom frame edges', async ({ page }) => {
    await page.goto('/');
    const gallery = page.getByTestId('landing-gallery');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator('[data-testid="gallery-card-hero"]')).toHaveCount(2, { timeout: 10000 });
    const dusk = gallery.locator('[data-theme="dusk"]');
    const measure = () =>
      dusk.evaluate((element) => {
        const cards = Array.from(element.querySelectorAll<HTMLElement>('[data-testid^="gallery-card-"]'));
        return cards.map((card) => {
          const frame = card.querySelector<HTMLElement>('[data-gallery-preview]')!;
          const svg = frame.querySelector<SVGSVGElement>('svg')!;
          const box = frame.getBoundingClientRect();
          const style = getComputedStyle(frame);
          const borderTop = Number.parseFloat(style.borderTopWidth);
          const borderBottom = Number.parseFloat(style.borderBottomWidth);
          const borderLeft = Number.parseFloat(style.borderLeftWidth);
          const borderRight = Number.parseFloat(style.borderRightWidth);
          const paddingTop = Number.parseFloat(style.paddingTop);
          const paddingBottom = Number.parseFloat(style.paddingBottom);
          const paddingLeft = Number.parseFloat(style.paddingLeft);
          const paddingRight = Number.parseFloat(style.paddingRight);
          const innerWidth = box.width - borderLeft - borderRight - paddingLeft - paddingRight;
          const innerHeight = box.height - borderTop - borderBottom - paddingTop - paddingBottom;
          const [, , viewWidth, viewHeight] = (svg.getAttribute('viewBox') ?? '0 0 1 1')
            .split(/\s+/)
            .map(Number) as [number, number, number, number];
          const scale = Math.min(innerWidth / viewWidth, innerHeight / viewHeight);
          const drawnWidth = viewWidth * scale;
          const drawnHeight = viewHeight * scale;
          return {
            id: card.getAttribute('data-testid') ?? '',
            top: borderTop + paddingTop + (innerHeight - drawnHeight) / 2,
            bottom: borderBottom + paddingBottom + (innerHeight - drawnHeight) / 2,
            left: borderLeft + paddingLeft + (innerWidth - drawnWidth) / 2,
            right: borderRight + paddingRight + (innerWidth - drawnWidth) / 2,
          };
        });
      });
    const expectInset = (preview: { id: string; top: number; bottom: number; left: number; right: number }) => {
      expect(preview.top, `${preview.id} top gap`).toBeGreaterThanOrEqual(12);
      expect(preview.bottom, `${preview.id} bottom gap`).toBeGreaterThanOrEqual(12);
      expect(Math.abs(preview.top - preview.bottom), `${preview.id} vertical balance`).toBeLessThanOrEqual(0.5);
      expect(preview.left, `${preview.id} left gap`).toBeGreaterThan(preview.top);
      expect(Math.abs(preview.left - preview.right), `${preview.id} horizontal balance`).toBeLessThanOrEqual(0.5);
    };

    await page.getByTestId('gallery-category-tiles').click();
    await expect(dusk.locator('[data-testid^="gallery-card-"]')).toHaveCount(3);
    const tiles = await measure();
    expect(tiles.map((tile) => tile.id)).toEqual([
      'gallery-card-build',
      'gallery-card-brand',
      'gallery-card-learn',
    ]);
    for (const tile of tiles) expectInset(tile);

    await page.getByTestId('gallery-category-repos').click();
    await expect(dusk.locator('[data-testid^="gallery-card-"]')).toHaveCount(6);
    for (const repo of await measure()) expectInset(repo);

    await page.getByTestId('gallery-category-profile').click();
    await expect(dusk.locator('[data-testid="gallery-card-hero"]')).toHaveCount(1);
    const profile = await measure();
    const hero = profile.find((preview) => preview.id === 'gallery-card-hero');
    expect(hero).toBeDefined();
    expect(hero!.top, 'hero top gap').toBeLessThanOrEqual(2);
    expect(hero!.bottom, 'hero bottom gap').toBeLessThanOrEqual(2);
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

  test('counts the landing stats up from zero once visible without shifting the layout', async ({ page }) => {
    const viewport = page.viewportSize();
    if (viewport) await page.setViewportSize({ width: viewport.width, height: 420 });
    await page.goto('/');
    const stats = page.getByTestId('landing-stat');
    const values = stats.getByTestId('landing-stat-value');
    const numbers = stats.getByTestId('landing-stat-number');
    await expect(stats).toHaveCount(3);
    await expect(stats.getByTestId('landing-stat-final')).toHaveText(['19', '7', '3']);
    await expect(numbers).toHaveText(['19', '7', '3']);
    await expect(stats.getByTestId('landing-stat-label')).toHaveText(['Templates', 'Motion tracks', 'Languages']);
    await expect(numbers.first()).toHaveAttribute('aria-hidden', 'true');
    for (const value of await values.all()) await expect(value).toHaveAttribute('data-stat-state', 'idle');
    await page.evaluate(() => document.fonts.ready);

    await page.evaluate(() => {
      const probe = window as unknown as {
        __statSamples: string[][];
        __statLayouts: Array<Array<{ valueWidth: number; labelGap: number; cardWidth: number; cardHeight: number }>>;
        __statObserver?: MutationObserver;
      };
      const numberEls = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="landing-stat-number"]'));
      const measure = () =>
        numberEls.map((number) => {
          const value = number.closest<HTMLElement>('[data-testid="landing-stat-value"]')!;
          const label = value.nextElementSibling as HTMLElement;
          const card = number.closest<HTMLElement>('[data-testid="landing-stat"]')!;
          const valueRect = value.getBoundingClientRect();
          const labelRect = label.getBoundingClientRect();
          const cardRect = card.getBoundingClientRect();
          const round = (input: number) => Math.round(input * 10) / 10;
          return {
            valueWidth: round(valueRect.width),
            labelGap: round(labelRect.left - valueRect.right),
            cardWidth: round(cardRect.width),
            cardHeight: round(cardRect.height),
          };
        });
      probe.__statSamples = [];
      probe.__statLayouts = [measure()];
      const observer = new MutationObserver(() => {
        probe.__statSamples.push(numberEls.map((node) => node.textContent ?? ''));
        probe.__statLayouts.push(measure());
      });
      for (const node of numberEls) observer.observe(node, { childList: true, characterData: true, subtree: true });
      probe.__statObserver = observer;
    });

    await stats.first().scrollIntoViewIfNeeded();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __statSamples: string[][] }).__statSamples.length), {
        timeout: 10_000,
      })
      .toBeGreaterThan(0);
    for (let index = 0; index < 3; index += 1) {
      await expect(values.nth(index), `stat ${index} finishes counting`).toHaveAttribute('data-stat-state', 'done', {
        timeout: 10_000,
      });
    }
    await expect(numbers).toHaveText(['19', '7', '3']);

    const recorded = await page.evaluate(() => {
      const probe = window as unknown as {
        __statSamples: string[][];
        __statLayouts: Array<Array<{ valueWidth: number; labelGap: number; cardWidth: number; cardHeight: number }>>;
        __statObserver?: MutationObserver;
      };
      probe.__statObserver?.disconnect();
      return { samples: probe.__statSamples, layouts: probe.__statLayouts };
    });

    const finals = ['19', '7', '3'];
    for (let index = 0; index < finals.length; index += 1) {
      const column = recorded.samples.map((row) => row[index]!);
      const target = Number(finals[index]);
      expect(column[0], `stat ${index} starts at zero`).toBe('0');
      expect(column.at(-1), `stat ${index} ends on the final value`).toBe(finals[index]);
      expect(
        column.some((text) => Number(text) > 0 && Number(text) < target),
        `stat ${index} shows intermediate values`,
      ).toBe(true);
      expect(column.every((text) => /^\d+$/.test(text))).toBe(true);
    }
    expect(recorded.samples.length).toBeGreaterThan(3);
    const baseline = recorded.layouts[0]!;
    for (const layout of recorded.layouts) {
      expect(layout).toEqual(baseline);
    }
  });

  test('shows the landing stats immediately without counting when reduced motion is requested', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const viewport = page.viewportSize();
    if (viewport) await page.setViewportSize({ width: viewport.width, height: 420 });
    await page.goto('/');
    const stats = page.getByTestId('landing-stat');
    const values = stats.getByTestId('landing-stat-value');
    const numbers = stats.getByTestId('landing-stat-number');
    await expect(stats).toHaveCount(3);
    for (const value of await values.all()) await expect(value).toHaveAttribute('data-stat-state', 'idle');
    await page.evaluate(() => {
      const probe = window as unknown as { __statSamples: string[][]; __statObserver?: MutationObserver };
      const numberEls = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="landing-stat-number"]'));
      probe.__statSamples = [];
      const observer = new MutationObserver(() => {
        probe.__statSamples.push(numberEls.map((node) => node.textContent ?? ''));
      });
      for (const node of numberEls) observer.observe(node, { childList: true, characterData: true, subtree: true });
      probe.__statObserver = observer;
    });

    await stats.first().scrollIntoViewIfNeeded();
    for (let index = 0; index < 3; index += 1) {
      await expect(values.nth(index), `stat ${index} skips the count-up`).toHaveAttribute('data-stat-state', 'done', {
        timeout: 10_000,
      });
    }
    await expect(numbers).toHaveText(['19', '7', '3']);
    const recorded = await page.evaluate(() => {
      const probe = window as unknown as { __statSamples: string[][]; __statObserver?: MutationObserver };
      probe.__statObserver?.disconnect();
      return probe.__statSamples;
    });
    expect(recorded.length).toBe(0);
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

  test('rounds docs home cards and renders all six icons in every locale and theme', async ({ page }) => {
    const locales = [
      {
        path: '/docs/',
        titles: ['Editor', 'Blocks and data', 'Themes and fonts', 'Timeline', 'Starter flow', 'Stack and credits'],
      },
      {
        path: '/docs/ja/',
        titles: ['エディター', 'ブロックとデータ', 'テーマとフォント', 'タイムライン', 'スターターフロー', 'スタックとクレジット'],
      },
      {
        path: '/docs/zh-cn/',
        titles: ['编辑器', '区块与数据', '主题与字体', '时间轴', '入门流程', '技术栈与致谢'],
      },
    ];

    for (const theme of ['dark', 'light'] as const) {
      for (const locale of locales) {
        await page.goto(locale.path);
        await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
        const cards = page.locator('.card-grid > article.card');
        await expect(cards).toHaveCount(6);
        await expect(cards.locator('.title > span')).toHaveText(locale.titles);
        const cardStyles = await cards.evaluateAll((nodes) =>
          nodes.map((card) => {
            const icon = card.querySelector('svg.icon');
            const iconStyle = icon ? getComputedStyle(icon) : null;
            const iconRect = icon?.getBoundingClientRect();
            return {
              radius: getComputedStyle(card).borderRadius,
              iconShapes: icon?.childElementCount ?? 0,
              iconWidth: iconRect?.width ?? 0,
              iconHeight: iconRect?.height ?? 0,
              iconRadius: iconStyle?.borderRadius ?? '',
            };
          }),
        );
        for (const [index, style] of cardStyles.entries()) {
          const label = `${theme} ${locale.path} card ${index + 1}`;
          expect(style.radius, `${label} radius`).toBe('16px');
          expect(style.iconRadius, `${label} icon radius`).toBe('12px');
          expect(style.iconShapes, `${label} icon shapes`).toBeGreaterThan(0);
          expect(style.iconWidth, `${label} icon width`).toBeGreaterThan(0);
          expect(style.iconHeight, `${label} icon height`).toBeGreaterThan(0);
        }
      }
    }
  });
});

test.describe('landing stats without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the server-rendered final values and labels', async ({ page }) => {
    await page.goto('/');
    const stats = page.getByTestId('landing-stat');
    await expect(stats).toHaveCount(3);
    await expect(stats.getByTestId('landing-stat-final')).toHaveText(['19', '7', '3']);
    await expect(stats.getByTestId('landing-stat-number')).toHaveText(['19', '7', '3']);
    for (const number of await stats.getByTestId('landing-stat-number').all()) {
      await expect(number).toBeVisible();
    }
    for (const card of await stats.all()) {
      await expect(card.locator('xpath=..')).toHaveCSS('opacity', '1');
    }
    await expect(stats.getByTestId('landing-stat-label')).toHaveText(['Templates', 'Motion tracks', 'Languages']);
  });
});
