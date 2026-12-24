import { expect, test, type Download } from '@playwright/test';
import { addBlock, gotoEditor, newBlankProject, openMenuItem, screenshot } from './helpers';

test.describe('theme studio and remix', () => {
  test('customizes a theme token, checks contrast, downloads the pair, and remixes', async ({ page }, testInfo) => {
    await gotoEditor(page);
    await newBlankProject(page);
    await addBlock(page, testInfo, 'badge');
    await openMenuItem(page, 'Theme studio');

    const dialog = page.getByRole('dialog', { name: 'Theme studio' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('theme-contrast')).toContainText('All contrast checks pass AA.');
    await expect(dialog.getByTestId('theme-token-dusk-void')).toBeVisible();
    await screenshot(page, testInfo, 'theme-studio');

    const irisRow = dialog.getByTestId('theme-token-dusk-iris');
    const irisTrigger = irisRow.getByTestId('theme-color-trigger-dusk-iris');
    await expect(irisTrigger).toContainText('#8085C9');
    await irisTrigger.click();
    const irisPicker = irisRow.getByRole('dialog', { name: 'Color picker' });
    await expect(irisPicker).toBeVisible();
    const hexInput = irisPicker.getByLabel('Hex color');
    await hexInput.fill('FF88CC');
    await hexInput.press('Enter');
    await page.keyboard.press('Escape');
    await expect(irisPicker).toBeHidden();
    await expect(irisTrigger).toContainText('#FF88CC');
    await expect(irisRow).toContainText('Custom');

    await irisRow.getByTestId('theme-reset-token-dusk-iris').click();
    await expect(irisTrigger).toContainText('#8085C9');

    // Low contrast value produces a live warning.
    const mistRow = dialog.getByTestId('theme-token-dusk-mist');
    await mistRow.getByTestId('theme-color-trigger-dusk-mist').click();
    const mistPicker = mistRow.getByRole('dialog', { name: 'Color picker' });
    await expect(mistPicker).toBeVisible();
    await mistPicker.getByLabel('Hex color').fill('13131E');
    await mistPicker.getByLabel('Hex color').press('Enter');
    await page.keyboard.press('Escape');
    await expect(mistPicker).toBeHidden();
    await expect(dialog.getByTestId('theme-contrast')).toContainText('below 4.5:1');
    await dialog.getByTestId('theme-reset-all').click();
    await expect(dialog.getByTestId('theme-contrast')).toContainText('All contrast checks pass AA.');
    await expect(dialog.getByTestId('theme-token-dusk-void')).toBeVisible();

    await dialog.getByRole('tab', { name: 'Paper' }).click();
    await expect(dialog.getByTestId('theme-token-paper-violet')).toBeVisible();

    const downloads: Download[] = [];
    page.on('download', (download) => downloads.push(download));
    await dialog.getByTestId('theme-download-pair').click();
    await expect.poll(() => downloads.length).toBe(2);
    const names = downloads.map((download) => download.suggestedFilename()).join(' ');
    expect(names).toContain('-dusk.svg');
    expect(names).toContain('-paper.svg');
    await expect(page.getByText('Downloaded the Dusk and Paper SVGs').first()).toBeVisible();

    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();

    await openMenuItem(page, 'Remix style');
    await expect(page.getByText('Remixed style with seed 1').first()).toBeVisible();
    await openMenuItem(page, 'Theme studio');
    const themed = page.getByRole('dialog', { name: 'Theme studio' });
    await expect(themed.locator('[data-testid^="theme-token-"]').filter({ hasText: 'Custom' }).first()).toBeVisible();
    await screenshot(page, testInfo, 'theme-studio-remixed');
    await themed.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByTestId('card-svg')).toContainText(/badge/i);
  });
});
