import { expect, test, type Locator, type Page } from '@playwright/test';
import { editorRoot, gotoEditor, newBlankProject, projectName, screenshot } from './helpers';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlapArea(a: Box, b: Box): number {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return width * height;
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Element has no bounding box');
  return box;
}

async function stagePoint(page: Page, needle: string): Promise<{ x: number; y: number } | null> {
  return page.evaluate((text) => {
    const stage = document.querySelector('[data-testid="stage-viewport"]')?.getBoundingClientRect();
    if (!stage) return null;
    const nodes = Array.from(document.querySelectorAll('[data-testid="card-svg"] svg text'));
    const target = nodes.find((node) => (node.textContent ?? '').includes(text) && node.getBoundingClientRect().width > 4);
    if (!target) return null;
    const rect = target.getBoundingClientRect();
    return {
      x: Math.min(stage.right - 6, Math.max(stage.left + 6, rect.x + Math.min(rect.width / 2, 40))),
      y: Math.min(stage.bottom - 6, Math.max(stage.top + 6, rect.y + rect.height / 2)),
    };
  }, needle);
}

const SETTLED_TRANSFORM = /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/;

/** Waits for an animated container to reach its rest transform. */
async function waitForTransformSettled(target: Locator, label: string): Promise<void> {
  await expect
    .poll(async () => target.evaluate((el) => getComputedStyle(el).transform), {
      message: `${label} transform settles`,
      timeout: 5000,
    })
    .toMatch(SETTLED_TRANSFORM);
}

/**
 * beUI dropdown panels open with a 0.94 to 1 scale over about 200 ms, and
 * getBoundingClientRect includes that transform. Poll until the panel is at its
 * rest transform and every row reaches its full layout height before measuring.
 */
async function waitForMenuSettled(menu: Locator, label: string): Promise<void> {
  await expect
    .poll(
      async () =>
        menu.evaluate((el) => {
          const transform = getComputedStyle(el).transform;
          const identity = transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)';
          const items = Array.from(el.querySelectorAll<HTMLElement>('[role="menuitem"]'));
          const minHeight = items.length > 0 ? Math.min(...items.map((item) => item.getBoundingClientRect().height)) : 0;
          return { settled: identity && minHeight >= 44, transform, minHeight: Math.round(minHeight * 100) / 100 };
        }),
      { message: `${label} opening animation settles`, timeout: 5000 },
    )
    .toMatchObject({ settled: true });
}

test.describe('canvas stage', () => {
  test('stage chrome exposes labelled toolbars, real HUD buttons and a transient fine-pointer hint', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    if (mode === 'desktop') {
      await page.goto('/editor/');
      const hint = page.getByTestId('stage-pan-hint');
      // Client-only hydration can take a moment under parallel load; the hint
      // stays for four seconds after mount, so a longer wait is safe.
      await expect(hint).toBeVisible({ timeout: 15_000 });
      await expect(hint).toContainText('Two-finger drag or hold Space to pan');
      await expect(hint).not.toContainText('%');
      await expect(editorRoot(page)).toBeVisible();
      await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
    } else {
      await gotoEditor(page);
      await expect(page.getByTestId('stage-pan-hint')).toHaveCount(0);
    }

    const rail = page.getByRole('toolbar', { name: 'Canvas tools' });
    await expect(rail).toBeVisible();
    const select = rail.getByRole('button', { name: 'Select tool' });
    const hand = rail.getByRole('button', { name: 'Hand tool' });
    await expect(select).toHaveAttribute('aria-pressed', 'true');
    await expect(hand).toHaveAttribute('aria-pressed', 'false');
    await hand.click();
    await expect(hand).toHaveAttribute('aria-pressed', 'true');
    await expect(select).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('v');
    await expect(select).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('h');
    await expect(hand).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('h');
    await expect(hand).toHaveAttribute('aria-pressed', 'false');

    const hud = page.getByTestId('zoom-hud');
    await expect(hud).toHaveAttribute('role', 'toolbar');
    await expect(hud).toHaveAttribute('aria-label', 'Zoom controls');
    const fit = hud.getByRole('button', { name: 'Fit card to stage' });
    for (const name of ['Zoom out', 'Zoom in', 'Fit card to stage', 'Zoom to selection']) {
      const button = hud.getByRole('button', { name });
      await expect(button).toBeVisible();
      await expect(button).toBeEnabled();
    }
    const reset = hud.getByTestId('zoom-reset');
    await expect(reset).toHaveAccessibleName(/Reset zoom to 100%/);
    await expect(reset).toHaveText(/\d+%/);
    await expect(hud.locator('button:disabled')).toHaveCount(0);

    const coarse = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
    for (const button of await hud.getByRole('button').all()) {
      const box = await boxOf(button);
      if (coarse) {
        expect(box.width, 'HUD target width').toBeGreaterThanOrEqual(44);
        expect(box.height, 'HUD target height').toBeGreaterThanOrEqual(44);
      } else {
        expect(box.width, 'HUD pointer target width').toBeGreaterThanOrEqual(24);
        expect(box.height, 'HUD pointer target height').toBeGreaterThanOrEqual(24);
      }
    }
    for (const button of [select, hand]) {
      const box = await boxOf(button);
      if (coarse) {
        expect(box.width, 'tool target width').toBeGreaterThanOrEqual(44);
        expect(box.height, 'tool target height').toBeGreaterThanOrEqual(44);
      }
    }

    const stage = page.getByTestId('stage-viewport');
    const stageBox = await boxOf(stage);
    const hudBox = await boxOf(hud);
    const railBox = await boxOf(rail);
    for (const box of [hudBox, railBox]) {
      expect(box.x).toBeGreaterThanOrEqual(stageBox.x);
      expect(box.y).toBeGreaterThanOrEqual(stageBox.y);
      expect(box.x + box.width).toBeLessThanOrEqual(stageBox.x + stageBox.width + 0.5);
      expect(box.y + box.height).toBeLessThanOrEqual(stageBox.y + stageBox.height + 0.5);
    }

    if (mode === 'desktop') {
      // Move off the pressed tool first so hovering it fires a fresh pointerenter.
      await page.mouse.move(stageBox.x + stageBox.width / 2, stageBox.y + stageBox.height - 24);
      await hand.hover();
      await expect(page.getByRole('tooltip')).toContainText('two-finger drag');
      await fit.hover();
      const tooltip = page.getByRole('tooltip');
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toContainText('Fit card to stage');
      await expect(tooltip).toContainText('Shift');
      const tipBox = await boxOf(tooltip);
      const fitBox = await boxOf(fit);
      expect(tipBox.y + tipBox.height, 'HUD tooltip opens upward').toBeLessThanOrEqual(fitBox.y + 1);
      await page.mouse.move(stageBox.x + stageBox.width / 2, stageBox.y + 24);
      await page.mouse.wheel(0, 40);
      await expect(page.getByTestId('stage-pan-hint')).toHaveCount(0);
    }
  });

  test('focus mode exit stays clear of the tool rail and zoom HUD on every viewport', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    const checkFocus = async (label: string) => {
      const exit = page.getByTestId('focus-exit');
      await expect(exit).toBeVisible();
      const exitBox = await boxOf(exit);
      const railBox = await boxOf(page.getByRole('toolbar', { name: 'Canvas tools' }));
      const hudBox = await boxOf(page.getByTestId('zoom-hud'));
      expect(overlapArea(exitBox, railBox), `${label}: exit overlaps tool rail`).toBe(0);
      expect(overlapArea(exitBox, hudBox), `${label}: exit overlaps zoom HUD`).toBe(0);
      const viewport = page.viewportSize()!;
      expect(exitBox.x).toBeGreaterThanOrEqual(0);
      expect(exitBox.x + exitBox.width).toBeLessThanOrEqual(viewport.width);
      if (viewport.width < 768) expect(exitBox.y, `${label}: phone exit sits under the top bar`).toBeLessThan(120);
      await expect(page.getByTestId('timeline-dock')).toHaveCount(0);
    };

    await gotoEditor(page);
    await page.keyboard.press('f');
    await checkFocus(mode);
    await screenshot(page, testInfo, 'stage-focus');
    await page.getByTestId('focus-exit').click();
    await expect(page.getByTestId('focus-exit')).toHaveCount(0);

    if (mode === 'phone') {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.reload();
      await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
      await page.waitForTimeout(600);
      await page.keyboard.press('f');
      await checkFocus('320');
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('focus-exit')).toHaveCount(0);
    }
  });

  test('selection toolbar stays inside the stage and keeps every action reachable', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await page.keyboard.press('Control+a');
    const toolbar = page.getByTestId('selection-toolbar');
    await expect(toolbar).toBeVisible();
    await expect(toolbar).not.toHaveAttribute('data-placement', 'pending');
    await waitForTransformSettled(toolbar, 'selection toolbar');
    const stage = await boxOf(page.getByTestId('stage-viewport'));

    const checkInside = async (label: string) => {
      const bar = await boxOf(toolbar);
      expect(bar.x, `${label}: left`).toBeGreaterThanOrEqual(stage.x + 7);
      expect(bar.y, `${label}: top`).toBeGreaterThanOrEqual(stage.y + 7);
      expect(bar.x + bar.width, `${label}: right`).toBeLessThanOrEqual(stage.x + stage.width - 7);
      expect(bar.y + bar.height, `${label}: bottom`).toBeLessThanOrEqual(stage.y + stage.height - 7);
      const metrics = await toolbar.evaluate((el) => ({ scrollW: el.scrollWidth, clientW: el.clientWidth }));
      expect(metrics.scrollW - metrics.clientW, `${label}: horizontal scroll`).toBeLessThanOrEqual(1);
      for (const name of ['Duplicate', 'Group selection', 'Lock', 'Delete']) {
        await expect(toolbar.getByRole('button', { name, exact: true })).toBeVisible();
      }
      expect(overlapArea(bar, await boxOf(page.getByTestId('zoom-hud'))), `${label}: toolbar overlaps HUD`).toBe(0);
      expect(overlapArea(bar, await boxOf(page.getByRole('toolbar', { name: 'Canvas tools' }))), `${label}: toolbar overlaps rail`).toBe(0);
    };

    await checkInside('multi');
    expect(await toolbar.getAttribute('data-compact')).toBe(mode === 'desktop' ? 'false' : 'true');

    if (mode === 'desktop') {
      await expect(toolbar.getByRole('button', { name: 'Align left' })).toBeVisible();
    } else {
      for (const name of ['Duplicate', 'Group selection', 'Lock', 'Delete']) {
        const box = await boxOf(toolbar.getByRole('button', { name, exact: true }));
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      const arrange = toolbar.getByTestId('selection-arrange');
      await expect(arrange).toHaveAccessibleName('Arrange');
      expect((await boxOf(arrange)).width).toBeGreaterThanOrEqual(44);
      await arrange.click();
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      for (const name of ['Bring forward', 'Send backward', 'Align', 'Distribute']) {
        await expect(menu.getByRole('menuitem', { name, exact: true })).toBeVisible();
      }
      // Wait out the beUI opening scale before reading rendered geometry.
      await waitForMenuSettled(menu, 'Arrange menu');
      const menuBox = await boxOf(menu);
      expect(menuBox.y).toBeGreaterThanOrEqual(stage.y + 7);
      expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(stage.y + stage.height - 7);
      expect(overlapArea(menuBox, await boxOf(page.getByTestId('zoom-hud'))), 'arrange menu overlaps HUD').toBe(0);
      for (const item of await menu.getByRole('menuitem').all()) {
        const box = await boxOf(item);
        expect(box.height, 'arrange row height').toBeGreaterThanOrEqual(44);
        expect(box.width, 'arrange row width').toBeGreaterThanOrEqual(44);
      }
      await screenshot(page, testInfo, 'stage-arrange-menu');
      await menu.getByRole('menuitem', { name: 'Align', exact: true }).click();
      const alignLeft = page.getByRole('menuitem', { name: 'Align left', exact: true });
      await expect(alignLeft).toBeVisible();
      const alignMenu = page.locator('[role="menu"]').filter({ has: alignLeft });
      await waitForMenuSettled(alignMenu, 'Align submenu');
      for (const item of await alignMenu.getByRole('menuitem').all()) {
        const box = await boxOf(item);
        expect(box.height, 'align submenu row height').toBeGreaterThanOrEqual(44);
        expect(box.width, 'align submenu row width').toBeGreaterThanOrEqual(44);
      }
      await alignLeft.click();
      await expect(page.getByRole('menu')).toHaveCount(0);
    }

    const center = { x: stage.x + stage.width / 2, y: stage.y + 24 };
    await page.mouse.move(center.x, center.y);
    await page.mouse.wheel(0, 260);
    await page.waitForTimeout(450);
    await checkInside('panned up');

    await page.mouse.move(center.x, center.y);
    await page.mouse.wheel(0, -520);
    await page.waitForTimeout(450);
    await checkInside('panned down');

    await page.keyboard.press('Escape');
    await page.keyboard.press('Shift+1');
    await page.waitForTimeout(500);
    const point = await stagePoint(page, 'Cards that compose');
    expect(point, 'quote layer point').not.toBeNull();
    await page.mouse.click(point!.x, point!.y);
    await expect(toolbar).toBeVisible();
    await waitForTransformSettled(toolbar, 'single selection toolbar');
    await checkInside('single');
  });

  test('context menu stays inside the stage, flips up and scrolls at 320', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    const openAndCheck = async (label: string, expectScroll: boolean) => {
      const point = await stagePoint(page, 'Cards that compose');
      expect(point).not.toBeNull();
      await page.mouse.click(point!.x, point!.y, { button: 'right' });
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await expect(menu).toHaveAttribute('data-morph-ready', 'true');
      await waitForTransformSettled(menu, 'context menu');
      const portal = page.locator('[data-context-menu-portal]');
      const portalBox = await boxOf(portal);
      const stageBox = await boxOf(page.getByTestId('stage-viewport'));
      expect(portalBox.x, `${label}: left`).toBeGreaterThanOrEqual(stageBox.x + 7);
      expect(portalBox.y, `${label}: top`).toBeGreaterThanOrEqual(stageBox.y + 7);
      expect(portalBox.x + portalBox.width, `${label}: right`).toBeLessThanOrEqual(stageBox.x + stageBox.width - 7);
      expect(portalBox.y + portalBox.height, `${label}: bottom`).toBeLessThanOrEqual(stageBox.y + stageBox.height - 7);
      expect(overlapArea(portalBox, await boxOf(page.getByTestId('zoom-hud'))), `${label}: covers HUD`).toBe(0);
      expect(overlapArea(portalBox, await boxOf(page.getByRole('toolbar', { name: 'Canvas tools' }))), `${label}: covers rail`).toBe(0);
      const style = await menu.evaluate((el) => {
        const computed = getComputedStyle(el);
        return { overflowY: computed.overflowY, scrollable: el.scrollHeight > el.clientHeight + 1, items: el.querySelectorAll('[role="menuitem"]').length };
      });
      expect(style.overflowY).toBe('auto');
      expect(style.items).toBeGreaterThanOrEqual(4);
      expect(style.scrollable, `${label}: scrollable when capped`).toBe(expectScroll);
      await screenshot(page, testInfo, `stage-context-${label}`);
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menu')).toHaveCount(0);
    };

    await gotoEditor(page);
    await page.waitForTimeout(600);
    await openAndCheck(mode, false);

    if (mode === 'phone') {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.reload();
      await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
      await page.waitForTimeout(650);
      await openAndCheck('320', true);
    }
  });

  test('hover outline and cursor follow the topmost layer', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'desktop', 'Hover outline needs a fine pointer');
    await gotoEditor(page);
    await page.waitForTimeout(600);
    const stage = page.getByTestId('stage-viewport');
    const outline = page.getByTestId('stage-hover-outline');
    const point = await stagePoint(page, 'Ada');
    expect(point).not.toBeNull();

    await page.mouse.move(point!.x, point!.y);
    await expect(outline).toBeVisible();
    await expect(stage).toHaveCSS('cursor', 'move');
    await screenshot(page, testInfo, 'stage-hover');

    const stageBox = await boxOf(stage);
    await page.mouse.move(stageBox.x + stageBox.width / 2, stageBox.y + 24);
    await expect(outline).toHaveCount(0);
    await expect(stage).toHaveCSS('cursor', 'default');

    await page.getByRole('toolbar', { name: 'Canvas tools' }).getByRole('button', { name: 'Hand tool' }).click();
    await page.mouse.move(point!.x, point!.y);
    await expect(stage).toHaveCSS('cursor', 'grab');
    await expect(outline).toHaveCount(0);
    await page.keyboard.press('v');
    await expect(stage).toHaveCSS('cursor', 'default');
  });

  test('wheel and diagonal trackpad drag pan, Shift+wheel pans horizontally, Ctrl+wheel zooms and Ctrl+0 resets', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await page.waitForTimeout(650);
    const frame = page.getByTestId('card-frame');
    const stage = page.getByTestId('stage-viewport');
    const stageBox = await boxOf(stage);
    const start = await boxOf(frame);
    const cursor = { x: stageBox.x + stageBox.width / 2, y: stageBox.y + 24 };

    await page.mouse.move(cursor.x, cursor.y);
    await page.mouse.wheel(0, 80);
    await expect.poll(async () => (await boxOf(frame)).y).toBeLessThan(start.y - 12);
    const afterPan = await boxOf(frame);

    // Diagonal two-finger trackpad drag moves both axes without changing zoom.
    // Mobile emulation drops deltaX from mouse.wheel, so dispatch the same wheel event there.
    if (mode === 'phone') {
      await stage.evaluate(
        (el, detail) => {
          el.dispatchEvent(
            new WheelEvent('wheel', {
              bubbles: true,
              cancelable: true,
              deltaX: detail.dx,
              deltaY: detail.dy,
              clientX: detail.x,
              clientY: detail.y,
            }),
          );
        },
        { dx: 40, dy: 36, x: cursor.x, y: cursor.y },
      );
    } else {
      await page.mouse.wheel(40, 36);
    }
    await expect.poll(async () => (await boxOf(frame)).x).toBeLessThan(afterPan.x - 20);
    await expect.poll(async () => (await boxOf(frame)).y).toBeLessThan(afterPan.y - 20);
    const afterDiagonal = await boxOf(frame);
    expect(Math.abs(afterDiagonal.width - afterPan.width), 'diagonal pan keeps zoom').toBeLessThan(1);
    const beforeShift = await boxOf(frame);

    await page.keyboard.down('Shift');
    await page.mouse.wheel(0, 60);
    await page.keyboard.up('Shift');
    await expect.poll(async () => (await boxOf(frame)).x).toBeLessThan(beforeShift.x - 10);
    await expect.poll(async () => Math.abs((await boxOf(frame)).y - beforeShift.y)).toBeLessThan(1);
    const beforeZoom = await boxOf(frame);
    const resetBefore = await page.getByTestId('zoom-reset').getAttribute('aria-label');

    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -240);
    await page.keyboard.up('Control');
    await expect.poll(async () => (await boxOf(frame)).width).toBeGreaterThan(beforeZoom.width + 20);
    await expect(page.getByTestId('zoom-reset')).not.toHaveAttribute('aria-label', resetBefore ?? '');

    // Wheel over the HUD is left to the overlay and never pans the card.
    const beforeHud = await boxOf(frame);
    const hudBox = await boxOf(page.getByTestId('zoom-hud'));
    await page.mouse.move(hudBox.x + hudBox.width / 2, hudBox.y + hudBox.height / 2);
    await page.mouse.wheel(0, 80);
    await page.waitForTimeout(200);
    const afterHud = await boxOf(frame);
    expect(Math.abs(afterHud.x - beforeHud.x)).toBeLessThan(1);
    expect(Math.abs(afterHud.y - beforeHud.y)).toBeLessThan(1);

    await page.keyboard.press('Control+0');
    await expect(page.getByTestId('zoom-reset')).toHaveText('100%');
    await expect(page.getByTestId('zoom-reset')).toHaveAccessibleName(/Reset zoom to 100%/);
    expect(Math.round((await boxOf(frame)).width)).toBe(880);
  });

  test('two-finger touch drag pans without selecting or marquee selection, and pinch still zooms', async ({ page }) => {
    await gotoEditor(page);
    await page.waitForTimeout(650);
    const stage = page.getByTestId('stage-viewport');
    const frame = page.getByTestId('card-frame');
    const stageBox = await boxOf(stage);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('selection-overlay')).toHaveCount(0);
    const before = await boxOf(frame);
    const center = { x: stageBox.x + stageBox.width / 2, y: stageBox.y + stageBox.height / 2 };
    // Dispatch each gesture as one synchronous batch so both fingers land together,
    // matching real multi-touch and never racing the long-press timer under load.
    const dispatchPointers = async (
      events: Array<{ type: 'pointerdown' | 'pointermove' | 'pointerup'; pointerId: number; clientX: number; clientY: number }>,
    ) => {
      await stage.evaluate((el, list) => {
        for (const detail of list) {
          el.dispatchEvent(
            new PointerEvent(detail.type, {
              bubbles: true,
              cancelable: true,
              pointerId: detail.pointerId,
              pointerType: 'touch',
              isPrimary: detail.pointerId === 11 || detail.pointerId === 21,
              button: 0,
              buttons: detail.type === 'pointerup' ? 0 : 1,
              clientX: detail.clientX,
              clientY: detail.clientY,
            }),
          );
        }
      }, events);
    };

    // Two fingers start on the card, then translate together by 30 x 24 without changing distance.
    await dispatchPointers([
      { type: 'pointerdown', pointerId: 11, clientX: center.x, clientY: center.y },
      { type: 'pointerdown', pointerId: 12, clientX: center.x + 80, clientY: center.y },
      { type: 'pointermove', pointerId: 11, clientX: center.x + 30, clientY: center.y + 24 },
      { type: 'pointermove', pointerId: 12, clientX: center.x + 110, clientY: center.y + 24 },
    ]);
    await expect.poll(async () => (await boxOf(frame)).x).toBeGreaterThan(before.x + 20);
    await expect.poll(async () => (await boxOf(frame)).y).toBeGreaterThan(before.y + 15);
    const afterPan = await boxOf(frame);
    expect(afterPan.x).toBeCloseTo(before.x + 30, 0);
    expect(afterPan.y).toBeCloseTo(before.y + 24, 0);
    expect(Math.abs(afterPan.width - before.width), 'two-finger pan keeps zoom').toBeLessThan(1);
    await expect(page.getByTestId('marquee')).toHaveCount(0);
    await expect(page.getByTestId('selection-overlay')).toHaveCount(0);
    // Holding two fingers must not open the long-press context menu or select a layer.
    await page.waitForTimeout(650);
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(page.getByTestId('selection-overlay')).toHaveCount(0);

    await dispatchPointers([
      { type: 'pointerup', pointerId: 11, clientX: center.x + 30, clientY: center.y + 24 },
      { type: 'pointerup', pointerId: 12, clientX: center.x + 110, clientY: center.y + 24 },
    ]);
    await expect(page.getByTestId('marquee')).toHaveCount(0);
    await expect(page.getByTestId('selection-overlay')).toHaveCount(0);

    // Spreading two fingers still zooms around their midpoint.
    await page.keyboard.press('Control+0');
    await expect(page.getByTestId('zoom-reset')).toHaveText('100%');
    const beforePinch = await boxOf(frame);
    await dispatchPointers([
      { type: 'pointerdown', pointerId: 21, clientX: center.x - 50, clientY: center.y },
      { type: 'pointerdown', pointerId: 22, clientX: center.x + 50, clientY: center.y },
      { type: 'pointermove', pointerId: 21, clientX: center.x - 70, clientY: center.y },
      { type: 'pointermove', pointerId: 22, clientX: center.x + 70, clientY: center.y },
    ]);
    await expect.poll(async () => (await boxOf(frame)).width).toBeGreaterThan(beforePinch.width + 100);
    await dispatchPointers([
      { type: 'pointerup', pointerId: 21, clientX: center.x - 70, clientY: center.y },
      { type: 'pointerup', pointerId: 22, clientX: center.x + 70, clientY: center.y },
    ]);
  });

  test('inline editor stays readable at low zoom and commits edits', async ({ page }, testInfo) => {
    await gotoEditor(page);
    await page.waitForTimeout(650);
    const point = await stagePoint(page, 'Cards that compose');
    expect(point).not.toBeNull();
    await page.mouse.dblclick(point!.x, point!.y);
    const editor = page.getByTestId('inline-text-editor');
    await expect(editor).toBeVisible();
    await expect(editor).toHaveAccessibleName('Edit Text');
    await expect(editor).toHaveCSS('font-size', '15px');
    await expect(editor).toHaveCSS('line-height', '20px');
    const geometry = await editor.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const stage = document.querySelector('[data-testid="stage-viewport"]')!.getBoundingClientRect();
      return {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        right: rect.right,
        bottom: rect.bottom,
        stage: { x: stage.x, y: stage.y, right: stage.right, bottom: stage.bottom },
      };
    });
    expect(geometry.height).toBeGreaterThanOrEqual(52);
    expect(geometry.width).toBeGreaterThanOrEqual(160);
    expect(geometry.x).toBeGreaterThanOrEqual(geometry.stage.x + 7);
    expect(geometry.y).toBeGreaterThanOrEqual(geometry.stage.y + 7);
    expect(geometry.right).toBeLessThanOrEqual(geometry.stage.right - 7);
    expect(geometry.bottom).toBeLessThanOrEqual(geometry.stage.bottom - 7);
    await screenshot(page, testInfo, 'stage-inline');
    await editor.fill('Edited on the stage');
    await editor.press('Escape');
    await expect(editor).toHaveCount(0);
    await expect(page.getByTestId('card-svg')).toContainText('Edited on the stage');
    // Edits persist through a 200 ms debounce. Save synchronously with Ctrl+S
    // and wait for the saved status before resizing and reloading, otherwise
    // the reload can beat the pending timer and load the old text.
    await page.keyboard.press('Control+s');
    await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved');

    if (projectName(testInfo) === 'phone') {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.reload();
      await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
      await page.waitForTimeout(650);
      const small = await stagePoint(page, 'Edited on the stage');
      expect(small).not.toBeNull();
      await page.mouse.dblclick(small!.x, small!.y);
      const editor320 = page.getByTestId('inline-text-editor');
      await expect(editor320).toBeVisible();
      const box = await editor320.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const stage = document.querySelector('[data-testid="stage-viewport"]')!.getBoundingClientRect();
        return { height: rect.height, width: rect.width, right: rect.right, bottom: rect.bottom, stageRight: stage.right, stageBottom: stage.bottom };
      });
      expect(box.height).toBeGreaterThanOrEqual(52);
      expect(box.width).toBeGreaterThanOrEqual(160);
      expect(box.right).toBeLessThanOrEqual(box.stageRight - 7);
      expect(box.bottom).toBeLessThanOrEqual(box.stageBottom - 7);
      await editor320.press('Escape');
    }
  });

  test('empty stage action opens Blocks on every tier', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await newBlankProject(page);
    const action = page.getByTestId('stage-empty-action');
    await expect(action).toBeVisible();
    await expect(action).toHaveAccessibleName('Add your first block');
    await expect(page.getByTestId('stage-empty-state')).toContainText('Drop a block here to get started.');
    await screenshot(page, testInfo, 'stage-empty');
    await action.click();

    if (mode === 'desktop') {
      const panel = page.getByTestId('left-panel');
      await expect(panel).toBeVisible();
      await expect(panel.getByRole('tab', { name: 'Blocks', exact: true })).toHaveAttribute('aria-selected', 'true');
      await expect(panel.getByTestId('block-item-text')).toBeVisible();
    } else if (mode === 'tablet') {
      const drawer = page.getByTestId('tablet-drawer-left');
      await expect(drawer).toBeVisible();
      await expect(drawer.getByRole('tab', { name: 'Blocks', exact: true })).toHaveAttribute('aria-selected', 'true');
      await expect(drawer.getByTestId('block-item-text')).toBeVisible();
    } else {
      const sheet = page.getByTestId('bottom-sheet');
      await expect(sheet).toBeVisible();
      await expect(sheet.getByRole('tab', { name: 'Blocks', exact: true })).toHaveAttribute('aria-selected', 'true');
      await expect(sheet.getByTestId('block-item-text')).toBeVisible();
    }
  });

  test('stage backdrop and card frame separate Dusk and Paper previews', async ({ page }) => {
    await gotoEditor(page);
    const stage = page.getByTestId('stage-viewport');
    const frame = page.getByTestId('card-frame');
    const background = await stage.evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(background).toContain('0.26');
    const shadowDusk = await frame.evaluate((el) => getComputedStyle(el).boxShadow);
    expect(shadowDusk).toContain('rgba(221, 221, 245, 0.1)');
    expect(shadowDusk).toContain('rgba(0, 0, 0, 0.8)');
    const radius = await frame.evaluate((el) => getComputedStyle(el).borderRadius);
    // Round 2 templates use square editorial corners; the frame follows the card radius.
    expect(parseFloat(radius)).toBe(0);

    const before = await page.getByTestId('card-svg').innerHTML();
    await page.keyboard.press('t');
    await expect.poll(async () => page.getByTestId('card-svg').innerHTML()).not.toBe(before);
    expect(await frame.evaluate((el) => getComputedStyle(el).boxShadow)).toBe(shadowDusk);
    expect(await stage.evaluate((el) => getComputedStyle(el).backgroundImage)).toBe(background);
  });
});
