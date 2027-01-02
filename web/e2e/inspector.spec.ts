import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { addBlock, gotoEditor, newBlankProject, projectName } from './helpers';

async function openInspector(page: Page, testInfo: TestInfo): Promise<Locator> {
  const mode = projectName(testInfo);
  if (mode === 'desktop') {
    const inspector = page.getByTestId('inspector');
    await expect(inspector).toBeVisible();
    return inspector;
  }
  if (mode === 'tablet') {
    const drawer = page.getByTestId('tablet-drawer-right');
    // Let the breakpoint effect settle before reading the initial drawer state.
    await page.waitForTimeout(120);
    if (!(await drawer.isVisible().catch(() => false))) {
      await page.getByTestId('topbar').getByRole('button', { name: 'View', exact: true }).click();
      const rightPanel = page.getByRole('menuitemcheckbox', { name: /Right panel/ });
      if ((await rightPanel.getAttribute('aria-checked')) === 'true') {
        await page.keyboard.press('Escape');
      } else {
        await rightPanel.click();
      }
    }
    await expect(drawer).toBeVisible();
    await page.waitForTimeout(420);
    return drawer.getByTestId('inspector');
  }
  const sheet = page.getByTestId('bottom-sheet');
  if (await sheet.isVisible().catch(() => false)) {
    if ((await sheet.getByTestId('inspector').count()) === 0) {
      await sheet.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(sheet).toBeHidden();
    }
  }
  if (!(await page.getByTestId('bottom-sheet').isVisible().catch(() => false))) {
    await page.getByRole('button', { name: 'Inspector', exact: true }).click();
  }
  await expect(page.getByTestId('bottom-sheet').getByTestId('inspector')).toBeVisible();
  await page.waitForTimeout(450);
  return page.getByTestId('bottom-sheet').getByTestId('inspector');
}

async function closeInspector(page: Page, testInfo: TestInfo): Promise<void> {
  const mode = projectName(testInfo);
  if (mode === 'tablet') {
    const drawer = page.getByTestId('tablet-drawer-right');
    if (await drawer.isVisible().catch(() => false)) {
      await drawer.getByRole('button', { name: 'Close' }).click();
      await expect(drawer).toBeHidden();
    }
  } else if (mode === 'phone') {
    const sheet = page.getByTestId('bottom-sheet');
    if (await sheet.isVisible().catch(() => false)) {
      await sheet.getByRole('button', { name: 'Close', exact: true }).click();
      await expect(sheet).toBeHidden();
    }
  }
}

async function inspectorWithBlock(page: Page, testInfo: TestInfo, type: string): Promise<Locator> {
  await closeInspector(page, testInfo);
  await addBlock(page, testInfo, type);
  return openInspector(page, testInfo);
}

async function setPreviewTheme(page: Page, theme: 'Dusk' | 'Paper'): Promise<void> {
  const topbar = page.getByTestId('topbar');
  const tab = topbar.getByRole('tab', { name: theme, exact: true });
  if ((await tab.count()) > 0) {
    await tab.click();
    return;
  }
  await topbar.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('menuitemradio', { name: theme, exact: true }).click();
  await expect(page.getByRole('menu')).toBeHidden();
}

async function expectMinHeight(locator: Locator, min: number, label: string): Promise<void> {
  const box = await locator.boundingBox();
  expect(box, `${label} box`).not.toBeNull();
  expect(box!.height, `${label} height`).toBeGreaterThanOrEqual(min - 0.5);
}

async function expectNoHorizontalOverflow(inspector: Locator): Promise<void> {
  const metrics = await inspector.evaluate((el) => ({ scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
  expect(metrics.scrollWidth, 'inspector horizontal overflow').toBeLessThanOrEqual(metrics.clientWidth + 1);
}

async function expectToastClearOfInspector(page: Page, inspector: Locator): Promise<void> {
  const toastStack = page.locator('div.fixed.z-\\[200\\]').filter({ hasText: 'Added Text' }).first();
  await expect(toastStack).toBeVisible();
  const toastBox = await toastStack.boundingBox();
  const inspectorBox = await inspector.boundingBox();
  expect(toastBox).not.toBeNull();
  expect(inspectorBox).not.toBeNull();
  const overlaps =
    toastBox!.x < inspectorBox!.x + inspectorBox!.width &&
    toastBox!.x + toastBox!.width > inspectorBox!.x &&
    toastBox!.y < inspectorBox!.y + inspectorBox!.height &&
    toastBox!.y + toastBox!.height > inspectorBox!.y;
  expect(overlaps, 'toast overlaps the Inspector').toBe(false);
}

async function expectFitsViewport(page: Page, inspector: Locator): Promise<void> {
  const box = await inspector.boundingBox();
  const viewport = page.viewportSize()!;
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-0.5);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
  await expectNoHorizontalOverflow(inspector);
}

test.describe('inspector refactor', () => {
  test('card mode: compact chrome, sections, snapshot, footer, color picker and fit', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await newBlankProject(page);
    const inspector = await openInspector(page, testInfo);
    await expect(inspector).toHaveAttribute('aria-label', 'Inspector');
    const heading = inspector.getByRole('heading', { name: 'Inspector' });
    if (mode === 'desktop') {
      await expect(heading).toBeVisible();
    } else {
      await expect(heading).toHaveCount(0);
      const host = mode === 'tablet' ? page.getByTestId('tablet-drawer-right') : page.getByTestId('bottom-sheet');
      await expect(host.getByText('Inspector', { exact: true }).first()).toBeVisible();
    }
    const nav = inspector.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(nav).toContainText('Project');
    await expect(nav).toContainText('card');
    await expect(nav).toContainText('Card');
    await expect(inspector.getByRole('button', { name: 'Show hidden paths' })).toHaveCount(0);

    for (const name of [/^Canvas/, /^Playback/, /^Export/, /^Data snapshot/]) {
      await expect(inspector.getByRole('button', { name })).toBeVisible();
    }
    await expect(inspector.getByText('Preview theme')).toHaveCount(0);
    const triggerStyle = await inspector.getByRole('button', { name: /^Canvas/ }).evaluate((el) => {
      const style = getComputedStyle(el);
      return { transform: style.textTransform, size: style.fontSize };
    });
    expect(triggerStyle.transform).toBe('none');
    expect(triggerStyle.size).toBe('13px');

    const footer = inspector.getByTestId('inspector-footer');
    await expect(footer).toContainText(/\d+ layers · 880 × 300/);
    await inspector.locator('.n-scroll').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const footerBefore = await footer.boundingBox();
    const inspectorBox = await inspector.boundingBox();
    expect(footerBefore!.y + footerBefore!.height).toBeLessThanOrEqual(inspectorBox!.y + inspectorBox!.height + 1);
    await inspector.locator('.n-scroll').evaluate((el) => {
      el.scrollTop = 0;
    });
    const footerAfter = await footer.boundingBox();
    expect(Math.abs(footerAfter!.y - footerBefore!.y)).toBeLessThanOrEqual(1);

    await inspector.locator('.n-scroll').evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    await inspector.getByRole('button', { name: /^Data snapshot/ }).click();
    const snapshot = inspector.getByTestId('inspector-section-snapshot');
    for (const label of ['Account', 'Source', 'Fetched', 'Repositories', 'Contribution days']) {
      await expect(snapshot.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(snapshot).not.toContainText(/\brepos\b|\bdays\b/);

    await inspector.locator('.n-scroll').evaluate((el) => {
      el.scrollTop = 0;
    });
    const width = inspector.getByLabel('Width', { exact: true });
    await width.fill('900');
    await width.press('Enter');
    await expect(width).toHaveValue('900');
    const radius = inspector.getByLabel('Radius', { exact: true });
    await expect(radius).toHaveValue('14');

    const swatch = inspector.getByRole('button', { name: /Pick color for Background/ });
    await swatch.click();
    const dialog = page.getByRole('dialog', { name: 'Color picker' });
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    const box = await inspector.boundingBox();
    const viewport = page.viewportSize()!;
    expect(dialogBox!.x).toBeGreaterThanOrEqual(box!.x - 1);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(box!.x + box!.width + 1);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(viewport.width + 1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expectNoHorizontalOverflow(inspector);
    await expectFitsViewport(page, inspector);

    if (mode !== 'desktop') {
      const coarse = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
      expect(coarse).toBe(true);
      const controls: Array<[Locator, string]> = [
        [inspector.getByLabel('Card name', { exact: true }), 'card name'],
        [inspector.getByLabel('Width', { exact: true }), 'width'],
        [inspector.getByLabel('Height', { exact: true }), 'height'],
        [inspector.getByLabel('Radius', { exact: true }), 'radius'],
        [inspector.getByRole('button', { name: /^Background:/ }), 'background select'],
        [inspector.getByRole('button', { name: /Pick color for Background/ }), 'background swatch'],
        [inspector.getByRole('button', { name: 'Embedded', exact: true }), 'font embedded'],
        [inspector.getByRole('button', { name: 'System', exact: true }), 'font system'],
        [inspector.getByRole('switch', { name: 'Loop', exact: true }), 'loop switch'],
        [inspector.getByRole('button', { name: /^Canvas/ }), 'canvas section'],
        [inspector.getByRole('button', { name: /^Playback/ }), 'playback section'],
        [inspector.getByRole('button', { name: /^Export/ }), 'export section'],
        [inspector.getByRole('button', { name: /^Data snapshot/ }), 'snapshot section'],
      ];
      for (const [locator, label] of controls) await expectMinHeight(locator, 44, label);
    }
  });

  test('layer controls: text, sparkline draft, progress and repository card', async ({ page }, testInfo) => {
    await gotoEditor(page);
    await newBlankProject(page);
    let inspector = await inspectorWithBlock(page, testInfo, 'text');
    await expectToastClearOfInspector(page, inspector);
    const nav = inspector.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(nav).toContainText('Text');
    await expect(inspector.getByLabel('Layer name', { exact: true })).toHaveValue('text');
    await expect(inspector.getByRole('button', { name: 'Visible', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(inspector.getByRole('button', { name: 'Locked', exact: true })).toHaveAttribute('aria-pressed', 'false');
    const x = inspector.getByLabel('X', { exact: true });
    await expect(x).toHaveAttribute('type', 'text');
    await expect(x).toHaveAttribute('inputmode', 'decimal');
    await expect(inspector.getByRole('button', { name: 'Heading', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await inspector.getByRole('button', { name: 'Body', exact: true }).click();
    await expect(inspector.getByRole('button', { name: 'Body', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await inspector.getByRole('button', { name: 'Reset Size to default' }).click();
    await expect(inspector.getByLabel('Size', { exact: true })).toHaveValue('16');
    await inspector.getByRole('button', { name: 'Mono', exact: true }).click();
    await expect(inspector.getByLabel('Size', { exact: true })).toHaveValue('13');

    inspector = await inspectorWithBlock(page, testInfo, 'sparkline');
    const values = inspector.getByLabel('Values', { exact: true });
    await values.click();
    await values.press('Control+a');
    await values.pressSequentially('1, 2, 3', { delay: 25 });
    await expect(values).toHaveValue('1, 2, 3');
    await values.press('Enter');
    await expect(values).toHaveValue('1, 2, 3');
    await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();

    inspector = await inspectorWithBlock(page, testInfo, 'progress');
    const label = inspector.getByLabel('Label', { exact: true });
    await label.fill('Completion');
    const value = inspector.getByLabel('Value', { exact: true });
    await value.fill('80');
    await value.press('Enter');
    await expect(value).toHaveValue('80');
    await expect(page.getByTestId('card-svg')).toContainText('Completion');
    await expect(page.getByTestId('card-svg')).toContainText('80%');

    inspector = await inspectorWithBlock(page, testInfo, 'repo-card');
    await expect(inspector.getByLabel('Repository name', { exact: true }).first()).toBeVisible();
    await expect(inspector.getByLabel('Icon', { exact: true })).toHaveCount(0);
    await expect(inspector.getByLabel('Repository name', { exact: true }).first()).toBeDisabled();
    await expect(inspector.getByText('Bound').first()).toBeVisible();
  });

  test('conditional fields and icon picker: avatar, shape, group and icon', async ({ page }, testInfo) => {
    await gotoEditor(page);
    await newBlankProject(page);
    let inspector = await inspectorWithBlock(page, testInfo, 'avatar');
    await expect(inspector.getByLabel('ASCII text', { exact: true })).toBeVisible();
    await expect(inspector.getByLabel('ASCII size', { exact: true })).toBeVisible();
    await expect(inspector.getByText('Leave size empty to fit the ASCII art to the layer.')).toBeVisible();
    await expect(inspector.getByLabel('Image asset', { exact: true })).toHaveCount(0);
    await inspector.getByRole('button', { name: 'Image', exact: true }).click();
    await expect(inspector.getByLabel('Image asset', { exact: true })).toBeVisible();
    await expect(inspector.getByRole('button', { name: 'Choose image', exact: true })).toBeVisible();
    const assetZone = inspector.getByTestId('asset-dropzone');
    await expect(assetZone).toBeVisible();
    await expect(inspector.getByText('PNG, JPG, WebP or GIF · max 200 KB')).toBeVisible();
    await expect(inspector.getByText('No image selected')).toBeVisible();
    await assetZone.locator('input[type=file]').setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('hello'),
    });
    const assetAlert = inspector.getByRole('alert');
    await expect(assetAlert).toContainText('Could not use this image');
    await expect(assetAlert).toContainText('Image is too large or not supported. Use an image under 200 KB.');
    const alertFit = await assetAlert.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const zone = (el.closest('[data-testid="asset-dropzone"]') as HTMLElement).getBoundingClientRect();
      return {
        inside: box.left >= zone.left - 0.5 && box.right <= zone.right + 0.5 && box.bottom <= zone.bottom + 0.5,
        clipped: el.scrollWidth - el.clientWidth,
      };
    });
    expect(alertFit.inside).toBe(true);
    expect(alertFit.clipped).toBeLessThanOrEqual(1);
    await assetAlert.scrollIntoViewIfNeeded();
    await assetZone.locator('input[type=file]').setInputFiles({
      name: 'pixel.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      ),
    });
    await expect(inspector.getByRole('button', { name: 'Replace image', exact: true })).toBeVisible();
    await expect(inspector.getByText('Image attached')).toBeVisible();
    await expect(assetZone.locator('img')).toHaveCount(1);
    await inspector.getByRole('button', { name: 'Remove image', exact: true }).click();
    await expect(inspector.getByRole('button', { name: 'Choose image', exact: true })).toBeVisible();
    await expect(inspector.getByText('No image selected')).toBeVisible();
    await expect(inspector.getByRole('switch', { name: 'Duotone', exact: true })).toBeVisible();
    await expect(inspector.getByLabel('ASCII text', { exact: true })).toHaveCount(0);

    inspector = await inspectorWithBlock(page, testInfo, 'shape');
    await expect(inspector.getByRole('button', { name: /^Fill:/ })).toBeVisible();
    await expect(inspector.getByLabel('Radius', { exact: true })).toHaveValue('16');
    await inspector.getByRole('button', { name: 'Line', exact: true }).click();
    await expect(inspector.getByRole('button', { name: /^Fill:/ })).toHaveCount(0);
    await expect(inspector.getByLabel('Radius', { exact: true })).toHaveCount(0);
    await expect(inspector.getByRole('button', { name: /^Stroke:/ })).toBeVisible();
    await expect(inspector.getByLabel('Stroke width', { exact: true })).toBeVisible();
    await inspector.getByRole('button', { name: 'Ellipse', exact: true }).click();
    await expect(inspector.getByRole('button', { name: /^Fill:/ })).toBeVisible();
    await expect(inspector.getByLabel('Radius', { exact: true })).toHaveCount(0);

    inspector = await inspectorWithBlock(page, testInfo, 'group');
    await expect(inspector.getByText(/Plain groups only set bounds/)).toBeVisible();
    await expect(inspector.getByLabel('Label', { exact: true })).toHaveCount(0);
    await inspector.getByRole('button', { name: 'Frame', exact: true }).click();
    await expect(inspector.getByLabel('Label', { exact: true })).toBeVisible();
    await expect(inspector.getByText(/Plain groups only set bounds/)).toHaveCount(0);

    inspector = await inspectorWithBlock(page, testInfo, 'icon');
    const iconGroup = inspector.getByRole('group', { name: 'Icon', exact: true });
    await expect(iconGroup.getByRole('button')).toHaveCount(10);
    await iconGroup.getByRole('button', { name: 'Heart', exact: true }).click();
    await expect(iconGroup.getByRole('button', { name: 'Heart', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('card-svg').locator('[data-icon="heart"]')).toHaveCount(1);
    await expect(inspector.getByLabel('Accessible label', { exact: true })).toHaveValue('Sparkles');
    await inspector.getByRole('button', { name: 'Reset Accessible label to default' }).click();
    await expect(inspector.getByLabel('Accessible label', { exact: true })).toHaveValue('Heart');
  });

  test('color picker, binding, motion path, scrubbing and locked layer', async ({ page }, testInfo) => {
    await gotoEditor(page);
    await newBlankProject(page);
    let inspector = await inspectorWithBlock(page, testInfo, 'shape');
    const swatch = inspector.getByRole('button', { name: 'Pick color for Fill' });
    await swatch.scrollIntoViewIfNeeded();
    await swatch.click();
    let dialog = page.getByRole('dialog', { name: 'Color picker' });
    await expect(dialog).toBeVisible();
    const hex = dialog.getByLabel('Hex color');
    await hex.fill('00FF00');
    await hex.press('Enter');
    const svgMarkup = await page.getByTestId('card-svg').innerHTML();
    expect(svgMarkup.toLowerCase()).toContain('#00ff00');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await inspector.getByRole('button', { name: 'Reset Fill to default' }).click();
    await expect(inspector.getByRole('button', { name: /^Fill:/ })).toHaveText(/accent/);

    inspector = await inspectorWithBlock(page, testInfo, 'badge');
    await inspector.getByRole('button', { name: /^Data binding/ }).click();
    const binding = inspector.getByLabel('Label binding path', { exact: true });
    await binding.fill('github.user.name');
    await expect(inspector.getByText('Bound', { exact: true }).first()).toBeVisible();
    await expect(inspector.getByText(/This prop is driven by data binding/)).toBeVisible();
    await expect(inspector.getByLabel('Label', { exact: true })).toBeDisabled();
    await expect(inspector.getByLabel('Label', { exact: true })).toHaveValue('github.user.name');
    await inspector.getByRole('button', { name: 'Unbind Label', exact: true }).click();
    await expect(inspector.getByText('Not bound', { exact: true }).first()).toBeVisible();
    await expect(inspector.getByText(/This prop is driven by data binding/)).toHaveCount(0);

    inspector = await inspectorWithBlock(page, testInfo, 'badge');
    await inspector.getByRole('button', { name: /^Motion/ }).click();
    await inspector.getByRole('button', { name: 'Add motion path', exact: true }).click();
    const editor = inspector.getByTestId('motion-path-editor');
    await expect(editor).toBeVisible();
    await expect(editor.getByRole('img', { name: 'Motion path preview' })).toBeVisible();
    await expect(editor.locator('[data-testid^="motion-path-point-"]')).toHaveCount(2);
    const times = editor.getByLabel('Time', { exact: true });
    await times.nth(1).fill('2');
    await times.nth(1).press('Enter');
    await expect(editor.locator('[data-testid^="motion-path-point-"]')).toHaveCount(2);
    await editor.getByRole('button', { name: 'Add point', exact: true }).click();
    await expect(editor.locator('[data-testid^="motion-path-point-"]')).toHaveCount(3);
    await editor.getByRole('button', { name: 'Remove point', exact: true }).first().click();
    await expect(editor.locator('[data-testid^="motion-path-point-"]')).toHaveCount(2);
    await editor.getByRole('button', { name: 'Remove path', exact: true }).click();
    await expect(inspector.getByTestId('motion-path-editor')).toHaveCount(0);
    await expect(inspector.getByRole('button', { name: 'Add motion path', exact: true })).toBeVisible();

    inspector = await inspectorWithBlock(page, testInfo, 'text');
    const rotationLabel = inspector.locator('label').filter({ hasText: /^Rotation$/ }).first();
    await rotationLabel.scrollIntoViewIfNeeded();
    const rotationBox = await rotationLabel.boundingBox();
    expect(rotationBox).not.toBeNull();
    await page.mouse.move(rotationBox!.x + 10, rotationBox!.y + 6);
    await page.mouse.down();
    await page.mouse.move(rotationBox!.x + 50, rotationBox!.y + 6, { steps: 5 });
    await page.mouse.up();
    const rotation = inspector.getByLabel('Rotation', { exact: true });
    await expect(rotation).not.toHaveValue('0');
    await inspector.getByRole('button', { name: 'Reset Rotation to default' }).click();
    await expect(rotation).toHaveValue('0');

    inspector = await inspectorWithBlock(page, testInfo, 'badge');
    const lock = inspector.getByRole('button', { name: 'Locked', exact: true });
    await lock.click();
    await expect(lock).toHaveAttribute('aria-pressed', 'true');
    await expect(inspector.getByRole('status')).toContainText(/locked/i);
    await expect(inspector.getByLabel('X', { exact: true })).toBeDisabled();
    await expect(inspector.getByLabel('Label', { exact: true })).toBeDisabled();
    await expect(inspector.getByRole('button', { name: 'Visible', exact: true })).toBeEnabled();
    await lock.click();
    await expect(inspector.getByLabel('X', { exact: true })).toBeEnabled();
  });

  test('multi-selection mixed values and single-row arrange actions', async ({ page }, testInfo) => {
    await gotoEditor(page);
    await newBlankProject(page);
    await addBlock(page, testInfo, 'text');
    await addBlock(page, testInfo, 'badge');
    await addBlock(page, testInfo, 'shape');
    await page.keyboard.press('Control+a');
    const inspector = await openInspector(page, testInfo);
    await expect(inspector.getByText('3 layers selected', { exact: true })).toBeVisible();
    await expect(inspector.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('3 selected');
    const width = inspector.getByLabel('Width', { exact: true });
    await expect(width).toHaveAttribute('placeholder', 'Mixed');
    await width.fill('200');
    await width.press('Enter');
    await expect(width).toHaveValue('200');
    await expect(inspector.getByTestId('inspector-footer')).toContainText(/3 layers selected · \d+ × \d+/);
    const actions = inspector.getByRole('group', { name: 'Selection actions' });
    const buttons = actions.getByRole('button');
    await expect(buttons).toHaveCount(8);
    const tops = await buttons.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    await inspector.getByRole('button', { name: 'Align left', exact: true }).click();
    await expect(inspector.getByRole('button', { name: 'Duplicate', exact: true })).toBeVisible();
    await expect(inspector.getByRole('button', { name: 'Delete', exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(inspector);
    await expectFitsViewport(page, inspector);
  });

  test('card mode: background patterns, intensity, Dusk and Paper, badges and 320 fit', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await newBlankProject(page);
    let inspector = await openInspector(page, testInfo);
    const badges = inspector.getByTestId('inspector-section-badges');
    await expect(badges).toBeVisible();
    await expect(badges.getByText('No badges yet.')).toBeVisible();
    await expect(badges.locator('button button')).toHaveCount(0);

    const patternGroup = inspector.getByRole('group', { name: 'Background pattern' });
    await expect(patternGroup.getByRole('button')).toHaveCount(8);
    await expect(patternGroup.getByRole('button', { name: 'None', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(inspector.getByRole('slider', { name: 'Pattern intensity' })).toHaveCount(0);

    const stageSvg = page.getByTestId('card-svg');
    const patternRect = stageSvg.locator('svg > g > rect[fill^="url(#"]');
    await patternGroup.getByRole('button', { name: 'Grid', exact: true }).click();
    await expect(patternGroup.getByRole('button', { name: 'Grid', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(patternRect).toHaveCount(1);
    await expect(patternRect).toHaveAttribute('opacity', '0.16');
    expect(await stageSvg.innerHTML()).toContain('stroke="#8085C9"');
    const intensity = inspector.getByRole('slider', { name: 'Pattern intensity' });
    await expect(intensity).toBeVisible();
    await intensity.focus();
    await page.keyboard.press('ArrowRight');
    await expect(patternRect).toHaveAttribute('opacity', '0.17');
    await expect(inspector.getByText('17%', { exact: true })).toBeVisible();
    await inspector.getByRole('button', { name: 'Reset Pattern intensity to default' }).click();
    await expect(patternRect).toHaveAttribute('opacity', '0.16');

    await patternGroup.getByRole('button', { name: 'Crosshatch', exact: true }).click();
    await expect(patternGroup.getByRole('button', { name: 'Crosshatch', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await closeInspector(page, testInfo);
    await setPreviewTheme(page, 'Paper');
    expect(await stageSvg.innerHTML()).toContain('stroke="#4C51A0"');
    await setPreviewTheme(page, 'Dusk');
    expect(await stageSvg.innerHTML()).toContain('stroke="#8085C9"');

    inspector = await openInspector(page, testInfo);
    const groupAgain = inspector.getByRole('group', { name: 'Background pattern' });
    await groupAgain.getByRole('button', { name: 'Waves', exact: true }).click();
    await expect(patternRect).toHaveCount(1);
    await groupAgain.getByRole('button', { name: 'None', exact: true }).click();
    await expect(patternRect).toHaveCount(0);
    await expect(inspector.getByRole('slider', { name: 'Pattern intensity' })).toHaveCount(0);

    await badges.getByRole('button', { name: 'Add badge', exact: true }).click();
    await expect(inspector.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Badge');
    await expect(inspector.getByLabel('Label', { exact: true })).toHaveValue('Badge');
    await expect(stageSvg).toContainText('BADGE');
    await expect(stageSvg.locator('[data-layer="badge"]')).toHaveCount(1);
    await page.keyboard.press('Escape');
    if (mode === 'tablet') await expect(page.getByTestId('tablet-drawer-right')).toBeHidden();
    if (mode === 'phone') await expect(page.getByTestId('bottom-sheet')).toBeHidden();
    if (mode !== 'desktop') inspector = await openInspector(page, testInfo);
    await expect(inspector.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Card');
    const badgeRow = inspector.getByTestId('inspector-section-badges');
    await expect(badgeRow.getByRole('button', { name: 'Edit badge Badge', exact: true })).toBeVisible();
    await badgeRow.getByRole('button', { name: 'Remove badge Badge', exact: true }).click();
    await expect(stageSvg.locator('[data-layer="badge"]')).toHaveCount(0);
    await expect(badgeRow.getByText('No badges yet.')).toBeVisible();
    await page.keyboard.press('Control+z');
    await expect(stageSvg.locator('[data-layer="badge"]')).toHaveCount(1);
    await expect(inspector.getByTestId('inspector-section-badges').getByRole('button', { name: 'Edit badge Badge', exact: true })).toBeVisible();

    if (mode === 'phone') {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.waitForTimeout(450);
      inspector = await openInspector(page, testInfo);
      const fit = await inspector.evaluate((el) => {
        const root = el.getBoundingClientRect();
        const scroller = el.querySelector('.n-scroll') as HTMLElement;
        const patterns = Array.from(el.querySelectorAll<HTMLElement>('[data-pattern]'));
        const patternsWithin = patterns.every((node) => {
          const box = node.getBoundingClientRect();
          return box.left >= root.left - 1 && box.right <= root.right + 1 && box.height >= 43.5;
        });
        const badgeRow = el.querySelector('[data-testid="inspector-section-badges"] li');
        return {
          overflow: el.scrollWidth - el.clientWidth,
          scrollerOverflow: scroller.scrollWidth - scroller.clientWidth,
          right: root.right,
          vw: window.innerWidth,
          patternsWithin,
          badgeRowHeight: badgeRow ? badgeRow.getBoundingClientRect().height : 0,
        };
      });
      expect(fit.overflow).toBeLessThanOrEqual(1);
      expect(fit.scrollerOverflow).toBeLessThanOrEqual(1);
      expect(fit.right).toBeLessThanOrEqual(fit.vw + 2);
      expect(fit.patternsWithin).toBe(true);
      expect(fit.badgeRowHeight).toBeGreaterThanOrEqual(43.5);
    }
  });

  test('starter hero lists existing badges and selecting one opens the layer editor', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const inspector = await openInspector(page, testInfo);
    const section = inspector.getByTestId('inspector-section-badges');
    await expect(section.getByRole('button', { name: 'Edit badge Open source', exact: true })).toBeVisible();
    await expect(section.getByRole('button', { name: 'Remove badge Open source', exact: true })).toBeVisible();
    await expect(section.locator('button button')).toHaveCount(0);
    await section.getByRole('button', { name: 'Edit badge Open source', exact: true }).click();
    await expect(inspector.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Badge');
    await expect(inspector.getByLabel('Label', { exact: true })).toHaveValue('github.user.company');
    await expect(page.getByTestId('card-svg').locator('[data-layer="badge"]')).toHaveCount(1);
  });

  test('320px phone fit, color popover bounds and ja/zh-CN layout', async ({ page }) => {
    await gotoEditor(page);
    await newBlankProject(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(page.getByTestId('editor-root')).toHaveAttribute('data-breakpoint', 'phone');
    await page.getByRole('button', { name: 'Inspector', exact: true }).click();
    const sheet = page.getByTestId('bottom-sheet');
    await expect(sheet).toBeVisible();
    await page.waitForTimeout(450);
    let inspector = sheet.getByTestId('inspector');
    await expectFitsViewport(page, inspector);
    const swatch = inspector.getByRole('button', { name: /Pick color for Background/ });
    await swatch.scrollIntoViewIfNeeded();
    await swatch.click();
    const dialog = page.getByRole('dialog', { name: 'Color picker' });
    await expect(dialog).toBeVisible();
    const dialogBox = await dialog.boundingBox();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(-0.5);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(320.5);
    await expectNoHorizontalOverflow(inspector);
    await page.keyboard.press('Escape');
    await sheet.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(sheet).toBeHidden();

    for (const [locale, title] of [
      ['ja', 'インスペクター'],
      ['zh-CN', '检查器'],
    ] as const) {
      await page.evaluate((value) => localStorage.setItem('nocturne.locale.v1', value), locale);
      await page.reload();
      await expect(page.getByTestId('editor-root')).toHaveAttribute('data-breakpoint', 'phone');
      await page.getByRole('button', { name: title, exact: true }).click();
      await expect(page.getByTestId('bottom-sheet')).toBeVisible();
      await page.waitForTimeout(450);
      inspector = page.getByTestId('bottom-sheet').getByTestId('inspector');
      await expect(inspector).toHaveAttribute('aria-label', title);
      await expect(page.getByTestId('bottom-sheet').getByText(title, { exact: true }).first()).toBeVisible();
      await expectFitsViewport(page, inspector);
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('bottom-sheet')).toBeHidden();
    }
  });
});
