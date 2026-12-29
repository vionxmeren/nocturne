import { expect, test } from '@playwright/test';
import { addBlock, ensureTimelineVisible, gotoEditor, newBlankProject, screenshot, timelinePresetTrigger } from './helpers';

test.describe('editor shell and block editing', () => {
  test('loads the studio, adds a block, and undoes and redoes', async ({ page }, testInfo) => {
    await gotoEditor(page);
    await expect(page.getByTestId('topbar')).toBeVisible();
    await newBlankProject(page);
    await screenshot(page, testInfo, 'editor-empty');

    await addBlock(page, testInfo, 'badge');
    await expect(page.getByTestId('selection-overlay')).toBeVisible();
    await expect(page.getByTestId('card-svg')).toContainText(/badge/i);

    const topbar = page.getByTestId('topbar');
    await topbar.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByTestId('card-svg')).not.toContainText(/badge/i);
    await topbar.getByRole('button', { name: 'Redo' }).click();
    await expect(page.getByTestId('card-svg')).toContainText(/badge/i);

    await screenshot(page, testInfo, 'editor-with-block');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('adds the extra card blocks from the palette', async ({ page }, testInfo) => {
    await gotoEditor(page);
    await newBlankProject(page);
    const blocks: Array<[string, RegExp | null]> = [
      ['shape', null],
      ['icon', /Sparkles/],
      ['quote', /Quiet systems/],
      ['sparkline', /MOMENTUM/],
      ['progress', /Progress/],
    ];
    for (const [type, text] of blocks) {
      await addBlock(page, testInfo, type);
      await expect(page.getByTestId('selection-overlay')).toBeVisible();
      if (text) await expect(page.getByTestId('card-svg')).toContainText(text);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('edits keyframes, drags a key, applies a preset, and plays the card', async ({ page }, testInfo) => {
    await gotoEditor(page);
    await newBlankProject(page);
    await addBlock(page, testInfo, 'badge');
    const dock = await ensureTimelineVisible(page, testInfo);

    const pause = dock.getByRole('button', { name: 'Pause' });
    if (await pause.isVisible().catch(() => false)) await pause.click();
    await dock.getByRole('button', { name: 'Stop' }).click();
    await dock.getByTestId('timeline-expand-badge').click();
    await expect(dock.getByTestId('timeline-track-badge-opacity')).toBeVisible();

    await dock.getByTestId('timeline-add-key-badge-opacity').click();
    const bar = page.getByTestId('keyframe-bar');
    await expect(bar).toBeVisible();
    await expect(dock.getByTestId('timeline-key-badge-opacity-0')).toBeVisible();

    const valueInput = bar.getByLabel('Value');
    await valueInput.fill('0.4');
    await valueInput.press('Enter');
    await expect(valueInput).toHaveValue('0.4');

    const timeInput = bar.getByLabel('Time');
    await timeInput.fill('1.5');
    await timeInput.press('Enter');
    await expect(timeInput).toHaveValue('1.5');

    // Drag the keyframe to the right on the lane and confirm it retimes.
    const key = dock.getByTestId('timeline-key-badge-opacity-0');
    await key.scrollIntoViewIfNeeded();
    const box = await key.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await page.mouse.move(box!.x + box!.width / 2 + 90, box!.y + box!.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect.poll(async () => Number(await bar.getByLabel('Time').inputValue())).toBeGreaterThan(1.6);

    const presetTrigger = await timelinePresetTrigger(page, dock);
    await presetTrigger.click();
    await page.getByRole('menuitem', { name: /Pop/ }).click();
    await expect(dock.getByTestId('timeline-track-badge-scale')).toBeVisible();
    await expect(page.getByText('Applied Pop to 1 layers').first()).toBeVisible();

    // Replay drives the compiled SVG animation from the playhead.
    await dock.getByRole('button', { name: 'Replay' }).click();
    await expect
      .poll(
        async () => {
          const text = await dock.getByTestId('timeline-time').innerText();
          return Number.parseFloat(text.split('/')[0] ?? '0');
        },
        { timeout: 4000 },
      )
      .toBeGreaterThan(0.1);
    await screenshot(page, testInfo, 'timeline-editing');
  });
});
