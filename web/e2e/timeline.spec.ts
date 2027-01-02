import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  addBlock,
  ensureTimelineVisible,
  gotoEditor,
  newBlankProject,
  openTimelineSettings,
  projectName,
  screenshot,
} from './helpers';

async function headerMetrics(page: Page) {
  return page.getByTestId('timeline-header').evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return {
      overflow: el.scrollWidth - el.clientWidth,
      height: rect.height,
      left: rect.left,
      right: rect.right,
      vw: window.innerWidth,
    };
  });
}

async function expectHeaderFits(page: Page, label: string) {
  const m = await headerMetrics(page);
  expect(m.overflow, `${label} header horizontal overflow`).toBeLessThanOrEqual(1);
  expect(m.left, `${label} header left`).toBeGreaterThanOrEqual(-0.5);
  expect(m.right, `${label} header right`).toBeLessThanOrEqual(m.vw + 0.5);
  const dockOverflow = await page.getByTestId('timeline-dock').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(dockOverflow, `${label} dock overflow`).toBeLessThanOrEqual(1);
  return m;
}

async function selectLayer(dock: Locator, id: string) {
  const button = dock.getByRole('button', { name: id, exact: true });
  await button.scrollIntoViewIfNeeded();
  await button.click();
}

test.describe('timeline redesign', () => {
  test('header fits, collapse stays pinned, transport and settings work, presets apply', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await newBlankProject(page);
    await addBlock(page, testInfo, 'badge');
    const dock = await ensureTimelineVisible(page, testInfo);
    const metrics = await expectHeaderFits(page, mode);
    if (mode === 'phone') expect(metrics.height).toBeLessThanOrEqual(100);
    const header = page.getByTestId('timeline-header');
    if (mode !== 'phone') {
      // The resize strip lives above the dock border and never overlaps header labels or controls.
      const handleBox = (await page.getByTestId('timeline-resize-handle').boundingBox())!;
      const headerBox = (await header.boundingBox())!;
      expect(handleBox.y + handleBox.height).toBeLessThanOrEqual(headerBox.y + 0.5);
    }

    // Collapse and expand stay pinned in the header on desktop and tablet.
    if (mode !== 'phone') {
      const collapse = header.getByTestId('timeline-collapse-button');
      const box = await collapse.boundingBox();
      expect(box!.x + box!.width).toBeLessThanOrEqual(metrics.right + 0.5);
      expect(box!.x + box!.width).toBeGreaterThanOrEqual(metrics.right - 56);
      await collapse.click();
      await expect(collapse).toHaveAttribute('aria-label', 'Expand timeline');
      await expect(page.getByTestId('timeline-scroll')).toHaveCount(0);
      const collapsedBox = await collapse.boundingBox();
      expect(collapsedBox!.x + collapsedBox!.width).toBeLessThanOrEqual(metrics.right + 0.5);
      await collapse.click();
      await expect(page.getByTestId('timeline-scroll')).toBeVisible();
    }

    // Transport: Play toggles to Pause, Stop resets, Replay starts playing.
    const play = header.getByTestId('timeline-play');
    if ((await play.getAttribute('aria-label')) === 'Pause') await play.click();
    await expect(play).toHaveAttribute('aria-label', 'Play');
    await play.click();
    await expect(play).toHaveAttribute('aria-label', 'Pause');
    await play.click();
    await dock.getByRole('button', { name: 'Stop' }).click();
    await expect(dock.getByTestId('timeline-time')).toContainText('0.00s');
    await dock.getByRole('button', { name: 'Replay' }).click();
    await expect
      .poll(async () => Number.parseFloat((await dock.getByTestId('timeline-time').innerText()).split('s')[0]!), { timeout: 4000 })
      .toBeGreaterThan(0.1);

    const loop = header.getByRole('button', { name: 'Loop' });
    await expect(loop).toHaveAttribute('aria-pressed', 'false');
    await loop.click();
    await expect(loop).toHaveAttribute('aria-pressed', 'true');
    await loop.click();
    await expect(loop).toHaveAttribute('aria-pressed', 'false');

    // Settings popover: duration, speed, static and snap.
    await dock.getByRole('button', { name: 'Stop' }).click();
    const popover = await openTimelineSettings(page, dock);
    const popoverDuration = popover.getByTestId('timeline-duration-input');
    if ((await popoverDuration.count()) > 0) {
      await popoverDuration.fill('4.5');
      await popoverDuration.press('Enter');
      await expect(dock.getByTestId('timeline-time')).toContainText('/ 4.5s');
      const speed = popover.getByTestId('timeline-speed-1.5');
      await speed.click();
      await expect(speed).toHaveAttribute('aria-pressed', 'true');
      const zoomIn = popover.getByRole('button', { name: 'Zoom timeline in', exact: true });
      await zoomIn.click();
      await expect(popover.getByRole('button', { name: /Fit timeline/ })).toContainText('125%');
      await popover.getByRole('button', { name: /Fit timeline/ }).click();
      await expect(popover.getByRole('button', { name: /Fit timeline/ })).toContainText('100%');
    } else {
      await page.keyboard.press('Escape');
      await expect(popover).toBeHidden();
      const inlineDuration = header.getByTestId('timeline-duration-input');
      await inlineDuration.fill('4.5');
      await inlineDuration.press('Enter');
      await expect(dock.getByTestId('timeline-time')).toContainText('/ 4.5s');
      await openTimelineSettings(page, dock);
    }
    const activePopover = page.getByTestId('timeline-settings-popover');
    const staticSwitch = activePopover.getByRole('switch', { name: 'Static', exact: true });
    await expect(staticSwitch).not.toBeChecked();
    await staticSwitch.click();
    await expect(staticSwitch).toBeChecked();
    await staticSwitch.click();
    await expect(staticSwitch).not.toBeChecked();
    const snapSwitch = activePopover.getByRole('switch', { name: 'Snap', exact: true });
    await expect(snapSwitch).toBeChecked();
    await snapSwitch.click();
    await expect(snapSwitch).not.toBeChecked();
    await snapSwitch.click();
    await page.keyboard.press('Escape');
    await expect(activePopover).toBeHidden();

    // Presets apply to the selected layer from the header or compact settings menu.
    await selectLayer(dock, 'badge');
    if ((await page.getByTestId('timeline-preset-button').count()) === 0) {
      await openTimelineSettings(page, dock);
    }
    await page.getByTestId('timeline-preset-button').click();
    await page.getByRole('menuitem', { name: 'Fade', exact: true }).click();
    await expect(page.getByText('Applied Fade to 1 layers').first()).toBeVisible();
    await expect(dock.getByTestId('timeline-track-badge-opacity')).toBeVisible();
    await expectHeaderFits(page, `${mode} after preset`);
    await screenshot(page, testInfo, 'timeline-preset-applied');
  });

  test('edits tracks and keys, curve popover, drag tooltip, context menu and marquee', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await newBlankProject(page);
    await addBlock(page, testInfo, 'badge');
    const dock = await ensureTimelineVisible(page, testInfo);
    await dock.getByRole('button', { name: 'Stop', exact: true }).click();

    await dock.getByTestId('timeline-expand-badge').click();
    await expect(dock.getByTestId('timeline-track-badge-opacity')).toBeVisible();
    await dock.getByTestId('timeline-add-key-badge-opacity').click();
    const bar = page.getByTestId('keyframe-bar');
    await expect(bar).toBeVisible();
    await expect(dock.getByTestId('timeline-key-badge-opacity-0')).toBeVisible();

    // Add property X at the playhead and remove its track from the lane menu.
    await dock.getByTestId('timeline-add-property-badge').click();
    await page.getByRole('menuitem', { name: 'X', exact: true }).click();
    await expect(dock.getByTestId('timeline-track-badge-x')).toBeVisible();
    await expect(dock.getByTestId('timeline-key-badge-x-0')).toBeVisible();

    // Edit time, value and easing on the Opacity key.
    await dock.getByTestId('timeline-key-badge-opacity-0').click();
    const timeInput = bar.getByTestId('keyframe-time-input');
    await timeInput.fill('0.6');
    await timeInput.press('Enter');
    await expect(timeInput).toHaveValue('0.6');
    const valueInput = bar.getByLabel('Value', { exact: true });
    await valueInput.fill('0.4');
    await valueInput.press('Enter');
    await expect(valueInput).toHaveValue('0.4');
    const easing = bar.getByRole('button', { name: /^Easing/ });
    await easing.click();
    await page.getByRole('option', { name: 'Ease in', exact: true }).click();
    await expect(easing).toContainText('Ease in');

    // Curve popover holds the bezier fields and resets to linear.
    await bar.getByTestId('timeline-curve-button').click();
    const curve = page.getByTestId('curve-editor');
    await expect(curve).toBeVisible();
    const x1 = curve.getByTestId('curve-x1');
    await x1.fill('0.25');
    await x1.press('Enter');
    const y1 = curve.getByTestId('curve-y1');
    await y1.fill('1');
    await y1.press('Enter');
    await page.keyboard.press('Escape');
    await expect(curve).toBeHidden();
    await bar.getByTestId('timeline-curve-button').click();
    await expect(curve.getByTestId('curve-x1')).toHaveValue('0.25');
    await curve.getByRole('button', { name: 'Reset curve', exact: true }).click();
    await expect(curve.getByTestId('curve-x1')).toHaveValue('0');
    await curve.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(curve).toBeHidden();

    // Drag with a live time tooltip.
    const key = dock.getByTestId('timeline-key-badge-opacity-0');
    await key.scrollIntoViewIfNeeded();
    const keyBox = (await key.boundingBox())!;
    await page.mouse.move(keyBox.x + keyBox.width / 2, keyBox.y + keyBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(keyBox.x + keyBox.width / 2 + 36, keyBox.y + keyBox.height / 2, { steps: 5 });
    const tip = page.getByTestId('timeline-drag-tooltip');
    await expect(tip).toBeVisible();
    await expect(tip).toContainText('Opacity');
    await page.mouse.up();
    await expect(tip).toHaveCount(0);
    await expect.poll(async () => Number(await timeInput.inputValue())).toBeGreaterThan(0.6);

    // Context menu: duplicate, then delete the copy.
    await key.click({ button: 'right' });
    const menu = page.getByTestId('timeline-context-menu');
    await expect(menu).toBeVisible();
    await menu.getByTestId('timeline-menu-duplicate').click();
    await expect(dock.getByTestId('timeline-key-badge-opacity-1')).toBeVisible();
    await dock.getByTestId('timeline-key-badge-opacity-1').click({ button: 'right' });
    await page.getByTestId('timeline-context-menu').getByTestId('timeline-menu-delete').click();
    await expect(dock.getByTestId('timeline-key-badge-opacity-1')).toHaveCount(0);

    // Marquee selects both Opacity keys without adding a new key.
    await dock.getByTestId('timeline-add-key-badge-opacity').click();
    const lane = dock.getByTestId('timeline-lane-badge-opacity');
    await lane.scrollIntoViewIfNeeded();
    const laneBox = (await lane.boundingBox())!;
    await page.mouse.move(laneBox.x + 4, laneBox.y + laneBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(laneBox.x + laneBox.width * 0.96, laneBox.y + laneBox.height / 2, { steps: 6 });
    await expect(page.getByTestId('timeline-marquee')).toBeVisible();
    await page.mouse.up();
    await expect(page.getByTestId('timeline-marquee')).toHaveCount(0);
    await expect(bar).toContainText('2 keyframes selected');

    // Key editor never scrolls horizontally on any tier.
    const barOverflow = await bar.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(barOverflow, `${mode} key editor overflow`).toBeLessThanOrEqual(1);

    // Remove the X track from its lane context menu; selection clears and the bar closes.
    const xLane = dock.getByTestId('timeline-lane-badge-x');
    await xLane.scrollIntoViewIfNeeded();
    await xLane.click({ button: 'right' });
    await page.getByTestId('timeline-context-menu').getByTestId('timeline-menu-remove-track').click();
    await expect(dock.getByTestId('timeline-track-badge-x')).toHaveCount(0);
    await expect(bar).toHaveCount(0);
    await expectHeaderFits(page, `${mode} after key editing`);
    await screenshot(page, testInfo, 'timeline-key-edited');
  });

  test('filters to selected layers, removes tracks and resizes the dock from the keyboard', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await newBlankProject(page);
    await addBlock(page, testInfo, 'text');
    await addBlock(page, testInfo, 'badge');
    const dock = await ensureTimelineVisible(page, testInfo);
    await dock.getByRole('button', { name: 'Stop', exact: true }).click();

    // Selected-only filter hides the unselected layer.
    await selectLayer(dock, 'badge');
    const filter = page.getByTestId('timeline-filter-selected');
    await filter.click();
    await expect(filter).toHaveAttribute('aria-pressed', 'true');
    await expect(dock.getByTestId('timeline-layer-badge')).toBeVisible();
    await expect(dock.getByTestId('timeline-layer-text')).toHaveCount(0);
    if (mode !== 'phone') {
      // Escape clears the layer selection on desktop and tablet; on phone it closes the sheet first.
      await page.keyboard.press('Escape');
      await expect(dock.getByTestId('timeline-filter-empty')).toBeVisible();
    }
    await filter.click();
    await expect(dock.getByTestId('timeline-layer-text')).toBeVisible();

    if (mode !== 'phone') {
      const handle = page.getByTestId('timeline-resize-handle');
      await expect(handle).toHaveAttribute('role', 'separator');
      const before = (await dock.boundingBox())!.height;
      await handle.focus();
      await page.keyboard.press('ArrowUp');
      await expect.poll(async () => Math.round((await dock.boundingBox())!.height)).toBe(Math.round(before) + 12);
      await handle.dblclick();
      await expect.poll(async () => Math.round((await dock.boundingBox())!.height)).toBe(224);
      await page.keyboard.press('Home');
      await expect.poll(async () => Math.round((await dock.boundingBox())!.height)).toBe(140);
      await page.keyboard.press('End');
      await expect.poll(async () => Math.round((await dock.boundingBox())!.height)).toBe(480);
      await handle.dblclick();
      await expect.poll(async () => Math.round((await dock.boundingBox())!.height)).toBe(224);
    }

    // Remove a track from the row context menu; Opacity stays available.
    await selectLayer(dock, 'badge');
    await dock.getByTestId('timeline-expand-badge').click();
    await dock.getByTestId('timeline-add-key-badge-opacity').click();
    await expect(dock.getByTestId('timeline-key-badge-opacity-0')).toBeVisible();
    const row = dock.getByTestId('timeline-track-badge-opacity');
    await row.scrollIntoViewIfNeeded();
    await row.click({ button: 'right', position: { x: 24, y: 14 } });
    await page.getByTestId('timeline-context-menu').getByTestId('timeline-menu-remove-track').click();
    await expect(dock.getByTestId('timeline-key-badge-opacity-0')).toHaveCount(0);
    await expect(dock.getByTestId('timeline-track-badge-opacity')).toBeVisible();
    await expectHeaderFits(page, `${mode} after filter and resize`);
  });

  test('320px phone sheet settings, presets, key editor and curve popover fit', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'phone', '320 px phone timeline check runs on the phone project');
    await gotoEditor(page);
    await newBlankProject(page);
    await addBlock(page, testInfo, 'badge');
    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(300);
    const dock = await ensureTimelineVisible(page, testInfo);
    await dock.getByRole('button', { name: 'Stop', exact: true }).click();
    await selectLayer(dock, 'badge');
    const metrics = await expectHeaderFits(page, 'phone 320');
    expect(metrics.height).toBeLessThanOrEqual(100);
    await expect(page.getByTestId('timeline-collapse-button')).toHaveCount(0);

    const popover = await openTimelineSettings(page, dock);
    const box = (await popover.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320.5);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(640.5);
    expect(await popover.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    const duration = popover.getByTestId('timeline-duration-input');
    await duration.fill('4.2');
    await duration.press('Enter');
    await expect(dock.getByTestId('timeline-time')).toContainText('/ 4.2s');
    await popover.getByTestId('timeline-speed-1.5').click();
    await expect(popover.getByTestId('timeline-speed-1.5')).toHaveAttribute('aria-pressed', 'true');
    await popover.getByRole('switch', { name: 'Static', exact: true }).click();
    await expect(popover.getByRole('switch', { name: 'Static', exact: true })).toBeChecked();
    await popover.getByRole('switch', { name: 'Static', exact: true }).click();
    await popover.getByTestId('timeline-preset-button').click();
    await page.getByRole('menuitem', { name: 'Fade', exact: true }).click();
    await expect(popover).toBeHidden();
    await expect(page.getByText('Applied Fade to 1 layers').first()).toBeVisible();
    await screenshot(page, testInfo, 'timeline-phone-320-settings');
    await dock.getByRole('button', { name: 'Stop', exact: true }).click();

    // Expanded tracks and one key on the 320 px sheet. Presets auto-expand the selected layer.
    const expander = dock.getByTestId('timeline-expand-badge');
    if ((await expander.getAttribute('aria-expanded')) !== 'true') await expander.click();
    await expect(expander).toHaveAttribute('aria-expanded', 'true');
    await dock.getByTestId('timeline-add-key-badge-opacity').click();
    const bar = page.getByTestId('keyframe-bar');
    await expect(bar).toBeVisible();
    expect(await bar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(130);
    await bar.getByTestId('timeline-curve-button').click();
    const curve = page.getByTestId('curve-editor');
    await expect(curve).toBeVisible();
    const curveBox = (await curve.boundingBox())!;
    expect(curveBox.x).toBeGreaterThanOrEqual(0);
    expect(curveBox.x + curveBox.width).toBeLessThanOrEqual(320.5);
    expect(curveBox.y).toBeGreaterThanOrEqual(0);
    expect(curveBox.y + curveBox.height).toBeLessThanOrEqual(640.5);
    await curve.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(curve).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  });
});
