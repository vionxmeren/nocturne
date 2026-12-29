import { expect, test, type Locator, type Page } from '@playwright/test';
import { addBlock, clickTopbarExport, editorRoot, gotoEditor, newBlankProject, projectName } from './helpers';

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
  test('landing, docs, editor and dialogs stay inside the viewport', async ({ page }, testInfo) => {
    for (const path of ['/', '/ja/', '/zh-cn/', '/docs/', '/docs/guide/publish/']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoOverflow(page, path);
    }

    await gotoEditor(page);
    await expect(editorRoot(page)).toBeVisible();
    await expectNoOverflow(page, '/editor/');

    await clickTopbarExport(page, testInfo);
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

  test('key landing and editor controls meet target sizes', async ({ page }, testInfo) => {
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
    const mode = projectName(testInfo);
    // The command bar no longer carries zoom; the stage HUD owns it on every tier.
    await expect(topbar.getByTestId('zoom-trigger')).toHaveCount(0);
    await expect(topbar.getByRole('button', { name: /^Zoom / })).toHaveCount(0);
    await expect(page.getByTestId('zoom-hud')).toBeVisible();
    if (coarse) {
      await expectMinSize(page.getByTestId('project-menu-trigger'), 44, 44, 'project menu');
      await expectMinSize(topbar.getByRole('button', { name: 'Publish', exact: true }), 44, 44, 'publish button');
      await expectMinSize(topbar.getByRole('button', { name: 'Undo', exact: true }), 44, 44, 'undo button');
      await expectMinSize(topbar.getByRole('button', { name: 'Redo', exact: true }), 44, 44, 'redo button');
      await expectMinSize(topbar.getByRole('button', { name: 'More', exact: true }), 44, 44, 'more button');
      if (mode !== 'phone') {
        await expectMinSize(topbar.getByRole('button', { name: 'Export', exact: true }), 44, 44, 'export button');
      }
      if (mode === 'tablet') {
        await expectMinSize(topbar.getByRole('button', { name: 'View', exact: true }), 44, 44, 'view button');
      }
      if (mode === 'phone') {
        await topbar.getByRole('button', { name: 'More', exact: true }).click();
        await expectMinSize(page.getByRole('menuitem', { name: 'Export', exact: true }), 44, 44, 'more export item');
        await expectMinSize(page.getByRole('menuitemcheckbox', { name: /Focus mode/ }), 44, 44, 'more focus mode item');
        await expectMinSize(page.getByRole('menuitemradio', { name: 'Dusk', exact: true }), 44, 44, 'more theme item');
        await page.keyboard.press('Escape');
        await expect(page.getByRole('menu')).toHaveCount(0);
      }
      await expectMinSize(page.getByRole('button', { name: 'Select tool' }), 44, 44, 'select tool');
      await expectMinSize(page.getByRole('button', { name: 'Hand tool' }), 44, 44, 'hand tool');
    }

    await clickTopbarExport(page, testInfo);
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

  test('left panel stays inside the viewport and meets target sizes', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    const coarse = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
    let panel: Locator;
    if (mode === 'desktop') {
      panel = page.getByTestId('left-panel');
      await expect(panel).toBeVisible();
    } else if (mode === 'tablet') {
      await page.getByTestId('topbar').getByRole('button', { name: 'View', exact: true }).click();
      await page.getByRole('menuitemcheckbox', { name: /Left panel/ }).click();
      panel = page.getByTestId('tablet-drawer-left');
      await expect(panel).toBeVisible();
      await page.waitForTimeout(350);
    } else {
      await page.getByRole('button', { name: 'Layers', exact: true }).click();
      panel = page.getByTestId('bottom-sheet');
      await expect(panel).toBeVisible();
      await page.waitForTimeout(450);
    }

    const expectPanelFit = async (label: string) => {
      const result = await panel.evaluate((el) => {
        const root = el.getBoundingClientRect();
        const scrollers = Array.from(el.querySelectorAll<HTMLElement>('[data-testid="blocks-scroll"], [data-testid="templates-scroll"], [data-testid="layers-tree"], [data-testid="cards-list"]'));
        return {
          panelOverflow: el.scrollWidth - el.clientWidth,
          rootRight: root.right,
          vw: window.innerWidth,
          scrollerOverflows: scrollers
            .filter((node) => node.scrollWidth > node.clientWidth + 1)
            .map((node) => node.getAttribute('data-testid') ?? node.className.slice(0, 40)),
        };
      });
      expect(result.panelOverflow, `${label} panel overflow`).toBeLessThanOrEqual(1);
      expect(result.rootRight, `${label} panel right edge`).toBeLessThanOrEqual(result.vw + 1);
      expect(result.scrollerOverflows, `${label} horizontal scroll regions`).toEqual([]);
      await expectNoOverflow(page, `${label} document`);
    };

    const expectHeights = async (locator: Locator, min: number, label: string) => {
      const count = await locator.count();
      expect(count, `${label} count`).toBeGreaterThan(0);
      const heights = await locator.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().height)));
      expect(Math.min(...heights), `${label} height`).toBeGreaterThanOrEqual(min);
    };

    const expectWidths = async (locator: Locator, min: number, label: string) => {
      const count = await locator.count();
      expect(count, `${label} count`).toBeGreaterThan(0);
      const widths = await locator.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().width)));
      expect(Math.min(...widths), `${label} width`).toBeGreaterThanOrEqual(min);
    };

    // Blocks tab.
    await panel.getByRole('tab', { name: 'Blocks', exact: true }).click();
    const tabs = panel.getByRole('tab');
    await expectHeights(tabs, coarse ? 44 : 32, 'left panel tabs');
    await expectWidths(tabs, 44, 'left panel tabs');
    const tabRowOverflow = await panel.getByRole('tablist').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(tabRowOverflow, 'tablist overflow').toBeLessThanOrEqual(1);
    await expectHeights(panel.locator('[data-testid^="block-item-"]'), coarse ? 44 : 32, 'block rows');
    await expectHeights(panel.locator('[data-testid^="block-category-"]'), coarse ? 44 : 28, 'block chips');
    await expectHeights(panel.getByTestId('blocks-search'), coarse ? 44 : 32, 'blocks search');
    await expect(panel.locator('[data-testid^="block-item-"]')).toHaveCount(21);
    await expectPanelFit(`${mode} blocks`);

    // Layers tab with a selection.
    await panel.getByRole('tab', { name: 'Layers', exact: true }).click();
    await expectHeights(panel.locator('[role="treeitem"]'), coarse ? 44 : 32, 'layer rows');
    await expectHeights(panel.locator('[data-testid^="card-row-"]:not([data-testid^="card-row-handle"])'), coarse ? 44 : 32, 'card rows');
    await expectHeights(panel.getByTestId('cards-add'), coarse ? 44 : 32, 'card add');
    await expectHeights(panel.getByRole('textbox', { name: 'Rename card', exact: true }), coarse ? 44 : 32, 'card rename');
    await panel.locator('[role="treeitem"]').first().click({ position: { x: 50, y: 14 } });
    const bar = panel.getByTestId('layers-selection-bar');
    await expect(bar).toBeVisible();
    const barButtons = bar.locator('button');
    await expectHeights(barButtons, coarse ? 44 : 28, 'selection bar buttons');
    await expectWidths(barButtons, coarse ? 44 : 28, 'selection bar buttons');
    const buttonRows = await barButtons.evaluateAll((nodes) => new Set(nodes.map((node) => Math.round(node.getBoundingClientRect().top))).size);
    expect(buttonRows, 'selection bar rows').toBe(1);
    const rowButtons = panel.locator('[role="treeitem"]').first().locator('button');
    await expectHeights(rowButtons, coarse ? 44 : 28, 'row action buttons');
    await expectWidths(rowButtons, coarse ? 44 : 28, 'row action buttons');
    await expectPanelFit(`${mode} layers`);

    // Templates tab.
    await panel.getByRole('tab', { name: 'Templates', exact: true }).click();
    await expectHeights(panel.getByTestId('templates-search'), coarse ? 44 : 32, 'templates search');
    await expectHeights(panel.locator('[data-testid^="template-category-"]'), coarse ? 44 : 28, 'template chips');
    await expectHeights(panel.locator('[data-testid^="template-item-"] button'), coarse ? 44 : 32, 'template actions');
    await expectHeights(panel.locator('[data-testid="templates-prev"], [data-testid="templates-next"]'), coarse ? 44 : 32, 'template pager');
    await expect(panel.locator('[data-testid^="template-item-"]')).toHaveCount(4);
    await expectPanelFit(`${mode} templates`);

    if (mode === 'tablet') await page.getByTestId('tablet-drawer-left').getByRole('button', { name: 'Close' }).click();
    if (mode === 'phone') await page.getByTestId('bottom-sheet').getByRole('button', { name: 'Close', exact: true }).click();
  });

  test('inspector stays inside the viewport and meets target sizes', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    const coarse = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
    let inspector: Locator;
    if (mode === 'desktop') {
      inspector = page.getByTestId('inspector');
      await expect(inspector).toBeVisible();
    } else if (mode === 'tablet') {
      await page.getByTestId('topbar').getByRole('button', { name: 'View', exact: true }).click();
      await page.getByRole('menuitemcheckbox', { name: /Right panel/ }).click();
      inspector = page.getByTestId('tablet-drawer-right').getByTestId('inspector');
      await expect(inspector).toBeVisible();
      await page.waitForTimeout(550);
    } else {
      await page.getByRole('button', { name: 'Inspector', exact: true }).click();
      inspector = page.getByTestId('bottom-sheet').getByTestId('inspector');
      await expect(inspector).toBeVisible();
      await page.waitForTimeout(450);
    }

    const expectInspectorFit = async (label: string) => {
      const result = await inspector.evaluate((el) => {
        const root = el.getBoundingClientRect();
        const scrollers = Array.from(el.querySelectorAll<HTMLElement>('.n-scroll'));
        return {
          overflow: el.scrollWidth - el.clientWidth,
          scrollerOverflows: scrollers.map((node) => node.scrollWidth - node.clientWidth).filter((value) => value > 1),
          right: root.right,
          vw: window.innerWidth,
        };
      });
      expect(result.overflow, `${label} overflow`).toBeLessThanOrEqual(1);
      expect(result.scrollerOverflows, `${label} scroller overflow`).toEqual([]);
      expect(result.right, `${label} right edge`).toBeLessThanOrEqual(result.vw + 2);
    };
    const expectControls = async (label: string) => {
      const controls: Array<[Locator, number, string]> = [
        [inspector.getByLabel('Card name', { exact: true }), coarse ? 44 : 32, 'card name'],
        [inspector.getByLabel('Width', { exact: true }), coarse ? 44 : 32, 'width'],
        [inspector.getByRole('button', { name: /^Background:/ }), coarse ? 44 : 32, 'background select'],
        [inspector.getByRole('button', { name: /Pick color for Background/ }), coarse ? 44 : 32, 'background swatch'],
        [inspector.getByRole('button', { name: 'Embedded', exact: true }), coarse ? 44 : 32, 'font embedded'],
        [inspector.getByRole('button', { name: /^Canvas/ }), coarse ? 44 : 36, 'canvas section'],
      ];
      if (coarse) controls.push([inspector.getByRole('switch', { name: 'Loop', exact: true }), 44, 'loop switch']);
      for (const [locator, min, name] of controls) {
        const size = await locator.evaluate((element) => ({ height: element.getBoundingClientRect().height }));
        expect(size.height, `${label} ${name} height`).toBeGreaterThanOrEqual(min - 0.5);
      }
    };

    await expectInspectorFit(`${mode} inspector`);
    await expectControls(`${mode} inspector`);

    if (mode === 'phone') {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.waitForTimeout(450);
      if (!(await page.getByTestId('bottom-sheet').isVisible().catch(() => false))) {
        await page.getByRole('button', { name: 'Inspector', exact: true }).click();
      }
      inspector = page.getByTestId('bottom-sheet').getByTestId('inspector');
      await expect(inspector).toBeVisible();
      await expectInspectorFit('320px inspector');
      await expectControls('320px inspector');
      await expectNoOverflow(page, '320px inspector sheet');
    }
  });

  test('left panel fits a 320px phone width', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'phone', 'Phone width check');
    await gotoEditor(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(editorRoot(page)).toHaveAttribute('data-breakpoint', 'phone');
    await page.getByRole('button', { name: 'Blocks', exact: true }).click();
    const sheet = page.getByTestId('bottom-sheet');
    await expect(sheet).toBeVisible();
    const fit = await sheet.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const within = (node: HTMLElement) => {
        const box = node.getBoundingClientRect();
        return box.left >= rect.left - 1 && box.right <= rect.right + 1;
      };
      const tabs = Array.from(el.querySelectorAll<HTMLElement>('[role="tab"]'));
      const chips = Array.from(el.querySelectorAll<HTMLElement>('[data-testid^="block-category-"]'));
      const rows = Array.from(el.querySelectorAll<HTMLElement>('[data-testid^="block-item-"]'));
      const list = el.querySelector('[role="tablist"]') as HTMLElement;
      return {
        left: rect.left,
        right: rect.right,
        vw: window.innerWidth,
        tabOverflow: list.scrollWidth - list.clientWidth,
        tabsWithin: tabs.every(within),
        rowsWithin: rows.every(within),
        rowsHeight: Math.min(...rows.map((row) => row.getBoundingClientRect().height)),
        chipsWithin: chips.every(within),
        scrollOverflow: (el.querySelector('[data-testid="blocks-scroll"]') as HTMLElement).scrollWidth - (el.querySelector('[data-testid="blocks-scroll"]') as HTMLElement).clientWidth,
      };
    });
    expect(fit.left).toBeGreaterThanOrEqual(-0.5);
    expect(fit.right).toBeLessThanOrEqual(fit.vw + 0.5);
    expect(fit.tabOverflow).toBeLessThanOrEqual(1);
    expect(fit.tabsWithin).toBe(true);
    expect(fit.rowsWithin).toBe(true);
    expect(fit.rowsHeight).toBeGreaterThanOrEqual(44);
    expect(fit.chipsWithin).toBe(true);
    expect(fit.scrollOverflow).toBeLessThanOrEqual(1);
    await expectNoOverflow(page, '320px blocks sheet');

    await sheet.getByRole('tab', { name: 'Layers', exact: true }).click();
    const layersFit = await sheet.evaluate((el) => {
      const rows = Array.from(el.querySelectorAll<HTMLElement>('[role="treeitem"]'));
      const tree = el.querySelector('[data-testid="layers-tree"]') as HTMLElement;
      return {
        rowsHeight: Math.min(...rows.map((row) => row.getBoundingClientRect().height)),
        treeOverflow: tree.scrollWidth - tree.clientWidth,
      };
    });
    expect(layersFit.rowsHeight).toBeGreaterThanOrEqual(44);
    expect(layersFit.treeOverflow).toBeLessThanOrEqual(1);
    await expectNoOverflow(page, '320px layers sheet');

    await sheet.getByRole('tab', { name: 'Templates', exact: true }).click();
    const templatesFit = await sheet.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const within = (node: HTMLElement) => {
        const box = node.getBoundingClientRect();
        return box.left >= rect.left - 1 && box.right <= rect.right + 1;
      };
      const chips = Array.from(el.querySelectorAll<HTMLElement>('[data-testid^="template-category-"]'));
      const buttons = Array.from(el.querySelectorAll<HTMLElement>('[data-testid^="template-item-"] button'));
      const scroll = el.querySelector('[data-testid="templates-scroll"]') as HTMLElement;
      return {
        chipsWithin: chips.every(within),
        buttonsWithin: buttons.every(within),
        buttonsHeight: Math.min(...buttons.map((button) => button.getBoundingClientRect().height)),
        scrollOverflow: scroll.scrollWidth - scroll.clientWidth,
      };
    });
    expect(templatesFit.chipsWithin).toBe(true);
    expect(templatesFit.buttonsWithin).toBe(true);
    expect(templatesFit.buttonsHeight).toBeGreaterThanOrEqual(44);
    expect(templatesFit.scrollOverflow).toBeLessThanOrEqual(1);
    await expectNoOverflow(page, '320px templates sheet');
  });

  test('editor toolbar fits a 320px phone width without clipping', async ({ page }) => {
    await gotoEditor(page);
    await page.setViewportSize({ width: 320, height: 700 });
    await expect(editorRoot(page)).toHaveAttribute('data-breakpoint', 'phone');
    const topbar = page.getByTestId('topbar');
    await expect(topbar).toHaveAttribute('data-tier', 'phone');
    await expect(topbar).toHaveAttribute('data-density', 'touch');
    const barOverflow = await topbar.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(barOverflow, 'toolbar internal overflow').toBeLessThanOrEqual(0);
    await expectNoOverflow(page, 'editor toolbar at 320px');

    const controls = await topbar.evaluate((el) => {
      const bar = el.getBoundingClientRect();
      return Array.from(el.querySelectorAll('button, a[href]'))
        .filter((node) => node.getBoundingClientRect().width > 0)
        .map((node) => {
          const rect = node.getBoundingClientRect();
          return {
            name: node.getAttribute('aria-label') ?? node.textContent?.trim() ?? '',
            left: rect.left,
            right: rect.right,
            width: rect.width,
            height: rect.height,
            barLeft: bar.left,
            barRight: bar.right,
          };
        });
    });
    expect(controls.length).toBeGreaterThanOrEqual(5);
    for (const control of controls) {
      expect(control.left, `${control.name} left edge`).toBeGreaterThanOrEqual(control.barLeft - 0.5);
      expect(control.right, `${control.name} right edge`).toBeLessThanOrEqual(control.barRight + 0.5);
      expect(control.width, `${control.name} width`).toBeGreaterThanOrEqual(44);
      expect(control.height, `${control.name} height`).toBeGreaterThanOrEqual(44);
    }

    // Phone keeps Project, Undo, Redo, the save dot, Publish and More. Export moves into More, and zoom stays in the stage HUD.
    await expect(topbar.getByRole('button', { name: 'Publish', exact: true })).toBeVisible();
    await expect(topbar.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0);
    await expect(topbar.getByRole('button', { name: /^Zoom / })).toHaveCount(0);
    await expect(topbar.getByTestId('zoom-trigger')).toHaveCount(0);
    await expect(topbar.getByTestId('save-status')).toHaveAttribute('role', 'status');
    await expect(topbar.getByTestId('save-status')).toHaveAttribute('aria-live', 'polite');
    const project = await topbar.getByTestId('project-menu-trigger').boundingBox();
    expect(project).not.toBeNull();
    expect(project!.width).toBeGreaterThanOrEqual(44);
    expect(project!.x + project!.width).toBeLessThanOrEqual(320);

    await topbar.getByRole('button', { name: 'More', exact: true }).click();
    const exportItem = page.getByRole('menuitem', { name: 'Export', exact: true });
    await expect(exportItem).toBeVisible();
    const menuBox = await page.getByRole('menu').boundingBox();
    expect(menuBox).not.toBeNull();
    expect(menuBox!.x).toBeGreaterThanOrEqual(0);
    expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(320);
    await exportItem.click();
    await expect(page.getByRole('dialog', { name: 'Export' })).toBeVisible();
  });
});

test.describe('stage chrome responsive', () => {
  test('tool rail, zoom HUD, focus exit and selection toolbar fit the stage', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    const coarse = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
    const overlap = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
      Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
      Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
    const stage = (await page.getByTestId('stage-viewport').boundingBox())!;
    const rail = page.getByRole('toolbar', { name: 'Canvas tools' });
    const hud = page.getByTestId('zoom-hud');
    const railBox = (await rail.boundingBox())!;
    const hudBox = (await hud.boundingBox())!;
    for (const [label, box] of [['rail', railBox], ['hud', hudBox]] as const) {
      expect(box.x, `${label} left`).toBeGreaterThanOrEqual(stage.x - 0.5);
      expect(box.y, `${label} top`).toBeGreaterThanOrEqual(stage.y - 0.5);
      expect(box.x + box.width, `${label} right`).toBeLessThanOrEqual(stage.x + stage.width + 0.5);
      expect(box.y + box.height, `${label} bottom`).toBeLessThanOrEqual(stage.y + stage.height + 0.5);
    }
    expect(overlap(railBox, hudBox), 'rail and HUD overlap').toBe(0);
    if (coarse) {
      for (const name of ['Zoom out', 'Zoom in', 'Fit card to stage', 'Zoom to selection']) {
        await expectMinSize(hud.getByRole('button', { name }), 44, 44, `hud ${name}`);
      }
      await expectMinSize(hud.getByTestId('zoom-reset'), 44, 44, 'hud reset');
      await expectMinSize(rail.getByRole('button', { name: 'Select tool' }), 44, 44, 'rail select');
      await expectMinSize(rail.getByRole('button', { name: 'Hand tool' }), 44, 44, 'rail hand');
    }

    await page.keyboard.press('f');
    const exit = page.getByTestId('focus-exit');
    await expect(exit).toBeVisible();
    const exitBox = (await exit.boundingBox())!;
    const focusHudBox = (await hud.boundingBox())!;
    const focusRailBox = (await rail.boundingBox())!;
    expect(overlap(exitBox, focusHudBox), 'focus exit overlaps HUD').toBe(0);
    expect(overlap(exitBox, focusRailBox), 'focus exit overlaps rail').toBe(0);
    expect(exitBox.x).toBeGreaterThanOrEqual(0);
    expect(exitBox.x + exitBox.width).toBeLessThanOrEqual(stage.x + stage.width + 0.5);
    if (coarse) await expectMinSize(exit, 44, 44, 'focus exit');
    await page.keyboard.press('Escape');
    await expect(exit).toHaveCount(0);

    await page.keyboard.press('Control+a');
    const toolbar = page.getByTestId('selection-toolbar');
    await expect(toolbar).toBeVisible();
    await page.waitForTimeout(450);
    const bar = (await toolbar.boundingBox())!;
    expect(bar.x, 'toolbar left').toBeGreaterThanOrEqual(stage.x + 7);
    expect(bar.y, 'toolbar top').toBeGreaterThanOrEqual(stage.y + 7);
    expect(bar.x + bar.width, 'toolbar right').toBeLessThanOrEqual(stage.x + stage.width - 7);
    expect(bar.y + bar.height, 'toolbar bottom').toBeLessThanOrEqual(stage.y + stage.height - 7);
    const overflow = await toolbar.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow, 'toolbar horizontal scroll').toBeLessThanOrEqual(1);
    if (coarse) {
      for (const name of ['Duplicate', 'Group selection', 'Lock', 'Delete']) {
        await expectMinSize(toolbar.getByRole('button', { name, exact: true }), 44, 44, `toolbar ${name}`);
      }
    }
    if (mode !== 'desktop') await expectMinSize(toolbar.getByTestId('selection-arrange'), 44, 44, 'arrange trigger');
  });

  test('stage chrome fits a 320 px phone width', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'phone', '320 px stage check runs on the phone project');
    await gotoEditor(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
    await page.waitForTimeout(550);
    await expectNoOverflow(page, 'stage at 320px');
    const overlap = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
      Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
      Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
    const stage = (await page.getByTestId('stage-viewport').boundingBox())!;
    const rail = page.getByRole('toolbar', { name: 'Canvas tools' });
    const hud = page.getByTestId('zoom-hud');
    const railBox = (await rail.boundingBox())!;
    const hudBox = (await hud.boundingBox())!;
    expect(hudBox.x).toBeGreaterThanOrEqual(stage.x);
    expect(hudBox.x + hudBox.width).toBeLessThanOrEqual(stage.x + stage.width);
    expect(hudBox.y + hudBox.height).toBeLessThanOrEqual(stage.y + stage.height);
    expect(overlap(railBox, hudBox), 'rail and HUD overlap at 320').toBe(0);
    for (const name of ['Zoom out', 'Zoom in', 'Fit card to stage', 'Zoom to selection']) {
      await expectMinSize(hud.getByRole('button', { name }), 44, 44, `320 hud ${name}`);
    }
    await expectMinSize(hud.getByTestId('zoom-reset'), 44, 44, '320 hud reset');

    await page.keyboard.press('f');
    const exit = page.getByTestId('focus-exit');
    await expect(exit).toBeVisible();
    const exitBox = (await exit.boundingBox())!;
    expect(exitBox.x).toBeGreaterThanOrEqual(0);
    expect(exitBox.x + exitBox.width).toBeLessThanOrEqual(320);
    expect(overlap(exitBox, (await hud.boundingBox())!), '320 exit overlaps HUD').toBe(0);
    expect(overlap(exitBox, (await rail.boundingBox())!), '320 exit overlaps rail').toBe(0);
    await page.keyboard.press('Escape');
    await expect(exit).toHaveCount(0);

    await page.keyboard.press('Control+a');
    const toolbar = page.getByTestId('selection-toolbar');
    await expect(toolbar).toBeVisible();
    await page.waitForTimeout(450);
    const bar = (await toolbar.boundingBox())!;
    expect(bar.x, '320 toolbar left').toBeGreaterThanOrEqual(stage.x + 7);
    expect(bar.x + bar.width, '320 toolbar right').toBeLessThanOrEqual(stage.x + stage.width - 7);
    expect(bar.y, '320 toolbar top').toBeGreaterThanOrEqual(stage.y + 7);
    expect(bar.y + bar.height, '320 toolbar bottom').toBeLessThanOrEqual(stage.y + stage.height - 7);
    expect(await toolbar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await expectMinSize(toolbar.getByTestId('selection-arrange'), 44, 44, '320 arrange trigger');
  });
});

test.describe('timeline responsive', () => {
  test('timeline header never scrolls, keeps collapse pinned and meets target sizes', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    const coarse = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
    await gotoEditor(page);
    if (mode === 'phone') {
      await page.getByRole('button', { name: 'Timeline', exact: true }).click();
      await expect(page.getByTestId('bottom-sheet')).toBeVisible();
      await page.waitForTimeout(450);
    }
    const dock = page.getByTestId('timeline-dock');
    const header = page.getByTestId('timeline-header');
    await expect(header).toBeVisible();
    await expect(dock).toBeVisible();

    const metrics = await header.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return {
        scroll: el.scrollWidth - el.clientWidth,
        height: rect.height,
        left: rect.left,
        right: rect.right,
        vw: window.innerWidth,
      };
    });
    expect(metrics.scroll, `${mode} timeline header horizontal overflow`).toBeLessThanOrEqual(1);
    expect(metrics.left).toBeGreaterThanOrEqual(-0.5);
    expect(metrics.right).toBeLessThanOrEqual(metrics.vw + 0.5);
    if (mode === 'phone') expect(metrics.height, `${mode} timeline header rows`).toBeLessThanOrEqual(100);
    const dockOverflow = await dock.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(dockOverflow, `${mode} timeline dock overflow`).toBeLessThanOrEqual(1);
    await expectNoOverflow(page, `${mode} timeline`);

    if (mode !== 'phone') {
      const collapse = header.getByTestId('timeline-collapse-button');
      await expect(collapse).toBeVisible();
      const box = await collapse.boundingBox();
      expect(box!.x + box!.width).toBeLessThanOrEqual(metrics.right + 0.5);
      expect(box!.x + box!.width).toBeGreaterThanOrEqual(metrics.right - 56);
    }

    const headerTargets = header.locator('button, input, [role="switch"]');
    const targetCount = await headerTargets.count();
    expect(targetCount).toBeGreaterThanOrEqual(5);
    for (let index = 0; index < targetCount; index += 1) {
      const target = headerTargets.nth(index);
      if (!(await target.isVisible().catch(() => false))) continue;
      const size = await target.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return { width: rect.width, height: rect.height, label: el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '' };
      });
      const minimum = coarse ? 44 : 24;
      expect(size.width, `${mode} header ${size.label} width`).toBeGreaterThanOrEqual(minimum);
      expect(size.height, `${mode} header ${size.label} height`).toBeGreaterThanOrEqual(minimum);
    }

    // Expanded tracks and one keyframe keep every hit target reachable.
    const expander = dock.locator('[data-testid^="timeline-expand-"]').first();
    await expander.scrollIntoViewIfNeeded();
    if ((await expander.getAttribute('aria-expanded')) !== 'true') await expander.click();
    const addKey = dock.locator('[data-testid^="timeline-add-key-"]').first();
    await addKey.scrollIntoViewIfNeeded();
    await addKey.click();
    await expect(page.getByTestId('keyframe-bar')).toBeVisible();
    const key = dock.locator('[data-testid^="timeline-key-"]').first();
    await key.scrollIntoViewIfNeeded();
    await expectMinSize(key, coarse ? 44 : 24, coarse ? 44 : 24, `${mode} keyframe hit target`);
    if (coarse) await expectMinSize(expander, 44, 44, `${mode} layer expand target`);
    if (coarse) await expectMinSize(addKey, 44, 44, `${mode} add key target`);

    const keyBar = page.getByTestId('keyframe-bar');
    const keyBarOverflow = await keyBar.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(keyBarOverflow, `${mode} key editor horizontal overflow`).toBeLessThanOrEqual(1);
    if (coarse) {
      const keyBarTargets = keyBar.locator('button, input');
      const count = await keyBarTargets.count();
      for (let index = 0; index < count; index += 1) {
        const target = keyBarTargets.nth(index);
        if (!(await target.isVisible().catch(() => false))) continue;
        const height = await target.evaluate((el) => el.getBoundingClientRect().height);
        expect(height, `${mode} key editor target ${index}`).toBeGreaterThanOrEqual(44);
      }
    }
    await expectNoOverflow(page, `${mode} timeline with key`);
  });

  test('timeline fits a 320px phone sheet and settings popover', async ({ page }, testInfo) => {
    test.skip(projectName(testInfo) !== 'phone', '320 px timeline check runs on the phone project');
    await gotoEditor(page);
    await newBlankProject(page);
    await addBlock(page, testInfo, 'badge');
    await page.setViewportSize({ width: 320, height: 640 });
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Timeline', exact: true }).click();
    await expect(page.getByTestId('bottom-sheet')).toBeVisible();
    await page.waitForTimeout(450);
    const dock = page.getByTestId('timeline-dock');
    const header = page.getByTestId('timeline-header');

    const fit = await dock.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { left: rect.left, right: rect.right, vw: window.innerWidth, overflow: el.scrollWidth - el.clientWidth };
    });
    expect(fit.left).toBeGreaterThanOrEqual(-0.5);
    expect(fit.right).toBeLessThanOrEqual(320.5);
    expect(fit.overflow).toBeLessThanOrEqual(0);
    const headerFit = await header.evaluate((el) => ({ overflow: el.scrollWidth - el.clientWidth, height: el.getBoundingClientRect().height }));
    expect(headerFit.overflow).toBeLessThanOrEqual(0);
    expect(headerFit.height).toBeLessThanOrEqual(100);
    await expectNoOverflow(page, '320px timeline sheet');

    await dock.getByTestId('timeline-settings-button').click();
    const popover = page.getByTestId('timeline-settings-popover');
    await expect(popover).toBeVisible();
    const popBox = await popover.boundingBox();
    expect(popBox!.x).toBeGreaterThanOrEqual(0);
    expect(popBox!.x + popBox!.width).toBeLessThanOrEqual(320.5);
    expect(popBox!.y).toBeGreaterThanOrEqual(0);
    expect(popBox!.y + popBox!.height).toBeLessThanOrEqual(640.5);
    const popScroll = await popover.evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(popScroll).toBeLessThanOrEqual(1);
    await expectMinSize(popover.getByTestId('timeline-duration-input'), 44, 44, '320 settings duration');
    await expectMinSize(popover.getByTestId('timeline-speed-1'), 44, 44, '320 settings speed');
    await expectMinSize(popover.getByTestId('timeline-preset-button'), 44, 44, '320 settings presets');
    await expectMinSize(popover.getByRole('switch', { name: 'Static' }), 44, 44, '320 settings static');
    await expectMinSize(popover.getByRole('switch', { name: 'Snap' }), 44, 44, '320 settings snap');
    await page.keyboard.press('Escape');

    const expander = dock.getByTestId('timeline-expand-badge');
    await expander.scrollIntoViewIfNeeded();
    await expander.click();
    const addKey = dock.getByTestId('timeline-add-key-badge-opacity');
    await addKey.scrollIntoViewIfNeeded();
    await addKey.click();
    const keyBar = page.getByTestId('keyframe-bar');
    await expect(keyBar).toBeVisible();
    expect(await keyBar.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await keyBar.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThanOrEqual(130);
    await expectMinSize(keyBar.getByTestId('keyframe-time-input'), 44, 44, '320 key time');
    await expectMinSize(keyBar.getByTestId('keyframe-value-input'), 44, 44, '320 key value');
    await expectMinSize(dock.getByTestId('timeline-key-badge-opacity-0'), 44, 44, '320 key hit target');
    await expectNoOverflow(page, '320px timeline with key');
  });
});
