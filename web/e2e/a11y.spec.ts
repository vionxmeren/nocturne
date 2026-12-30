import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addBlock, clickTopbarExport, editorRoot, ensureTimelineVisible, gotoEditor, newBlankProject, projectName } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

interface AuditOptions {
  include?: string[];
  exclude?: string[];
}

async function audit(page: Page, label: string, options: AuditOptions = {}): Promise<void> {
  let builder = new AxeBuilder({ page }).withTags(TAGS);
  for (const selector of options.include ?? []) builder = builder.include(selector);
  for (const selector of options.exclude ?? []) builder = builder.exclude(selector);
  const results = await builder.analyze();
  const detail = results.violations
    .map((violation) => {
      const nodes = violation.nodes.slice(0, 4).map((node) => `    ${node.target.join(' ')}: ${node.failureSummary?.replace(/\s+/g, ' ')}`);
      return `  ${violation.id} [${violation.impact}] ${violation.help} (${violation.nodes.length} node(s))\n${nodes.join('\n')}`;
    })
    .join('\n');
  if (results.violations.length > 0) {
    console.log(
      `A11Y [${label}]\n${results.violations
        .map(
          (v) =>
            `  ${v.id} [${v.impact}] (${v.nodes.length})\n${v.nodes
              .slice(0, 8)
              .map((n) => `    TARGET ${n.target.join(' ')} :: ${n.html.replace(/\s+/g, ' ').slice(0, 190)} :: ${n.any.map((a) => a.message).join('; ')}`)
              .join('\n')}`,
        )
        .join('\n')}`,
    );
  }
  expect(results.violations, `${label} accessibility violations:\n${detail}`).toEqual([]);
}

test.describe('accessibility audits', () => {
  test.describe.configure({ timeout: 120_000 });

  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('landing page has no WCAG 2.2 AA violations', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Let lazy islands hydrate and reveal content before sampling contrast.
    await page.waitForTimeout(700);
    await audit(page, 'landing');
  });

  test('docs pages have no WCAG 2.2 AA violations', async ({ page }) => {
    await page.goto('/docs/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await audit(page, 'docs home');
    await page.goto('/docs/guide/publish/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await audit(page, 'docs publish guide');
  });

  test('editor has no WCAG 2.2 AA violations', async ({ page }) => {
    await gotoEditor(page);
    await expect(page.getByTestId('topbar')).toBeVisible();
    await audit(page, 'editor');
  });

  test('export, publish, theme and template picker dialogs have no WCAG 2.2 AA violations', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const topbar = page.getByTestId('topbar');

    await clickTopbarExport(page, testInfo);
    let dialog = page.getByRole('dialog', { name: 'Export' });
    await expect(dialog).toBeVisible();
    // Wait for the dialog opacity and layout transition to settle before sampling contrast.
    await page.waitForTimeout(700);
    await audit(page, 'export dialog', { include: ['[role="dialog"]'] });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await topbar.getByRole('button', { name: 'Publish', exact: true }).click();
    dialog = page.getByRole('dialog', { name: 'Publish to GitHub' });
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(700);
    await audit(page, 'publish dialog', { include: ['[role="dialog"]'] });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.getByTestId('project-menu-trigger').click();
    await page.getByRole('menuitem', { name: 'Theme studio' }).click();
    dialog = page.getByRole('dialog', { name: /Theme studio/i });
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(700);
    await audit(page, 'theme dialog', { include: ['[role="dialog"]'] });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.getByTestId('project-menu-trigger').click();
    await page.getByRole('menuitem', { name: /^From template/ }).click();
    dialog = page.getByRole('dialog', { name: 'Template picker' });
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(700);
    await audit(page, 'template picker dialog', { include: ['[role="dialog"]'] });
  });

  test('left panel tabs have no WCAG 2.2 AA violations', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const mode = projectName(testInfo);
    if (mode === 'tablet') {
      await page.getByTestId('topbar').getByRole('button', { name: 'View', exact: true }).click();
      await page.getByRole('menuitemcheckbox', { name: /Left panel/ }).click();
      await expect(page.getByTestId('tablet-drawer-left')).toBeVisible();
      await page.waitForTimeout(400);
    } else if (mode === 'phone') {
      await page.getByRole('button', { name: 'Layers', exact: true }).click();
      await expect(page.getByTestId('bottom-sheet')).toBeVisible();
      await page.waitForTimeout(450);
    }
    const panel =
      mode === 'desktop'
        ? page.getByTestId('left-panel')
        : mode === 'tablet'
          ? page.getByTestId('tablet-drawer-left')
          : page.getByTestId('bottom-sheet');
    const include =
      mode === 'desktop'
        ? ['[data-testid="left-panel"]']
        : mode === 'tablet'
          ? ['[data-testid="tablet-drawer-left"]']
          : ['[data-testid="bottom-sheet"]'];

    for (const name of ['Blocks', 'Layers', 'Templates']) {
      await panel.getByRole('tab', { name, exact: true }).click();
      await page.waitForTimeout(200);
      if (name === 'Layers') {
        await panel.locator('[role="treeitem"]').first().click({ position: { x: 50, y: 14 } });
        await page.waitForTimeout(150);
      }
      await audit(page, `${mode} left panel ${name}`, { include });
    }

    if (mode === 'tablet') await page.getByTestId('tablet-drawer-left').getByRole('button', { name: 'Close' }).click();
    if (mode === 'phone') await page.getByTestId('bottom-sheet').getByRole('button', { name: 'Close', exact: true }).click();
  });

  test('inspector surfaces have no WCAG 2.2 AA violations', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    const include = ['[data-testid="inspector"]'];
    const openInspector = async (): Promise<void> => {
      if (mode === 'desktop') {
        await expect(page.getByTestId('inspector')).toBeVisible();
        return;
      }
      if (mode === 'tablet') {
        const drawer = page.getByTestId('tablet-drawer-right');
        if (!(await drawer.isVisible().catch(() => false))) {
          await page.getByTestId('topbar').getByRole('button', { name: 'View', exact: true }).click();
          await page.getByRole('menuitemcheckbox', { name: /Right panel/ }).click();
        }
        await expect(drawer).toBeVisible();
        await page.waitForTimeout(420);
        return;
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
    };
    const closeInspector = async (): Promise<void> => {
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
    };

    await gotoEditor(page);
    await newBlankProject(page);
    await openInspector();
    await page.waitForTimeout(300);
    await audit(page, `${mode} inspector card mode`, { include });

    let inspector = page.getByTestId('inspector');
    await inspector.getByRole('group', { name: 'Background pattern' }).getByRole('button', { name: 'Grid', exact: true }).click();
    await page.waitForTimeout(250);
    await audit(page, `${mode} inspector card pattern`, { include });
    await inspector.getByTestId('inspector-section-badges').getByRole('button', { name: 'Add badge', exact: true }).click();
    await page.waitForTimeout(300);
    await audit(page, `${mode} inspector badge layer`, { include });
    await page.keyboard.press('Escape');
    if (mode === 'tablet') await expect(page.getByTestId('tablet-drawer-right')).toBeHidden();
    if (mode === 'phone') await expect(page.getByTestId('bottom-sheet')).toBeHidden();
    if (mode !== 'desktop') {
      await openInspector();
      inspector = page.getByTestId('inspector');
    }
    await page.waitForTimeout(250);
    await audit(page, `${mode} inspector badge list`, { include });
    await inspector.getByTestId('inspector-section-badges').getByRole('button', { name: 'Remove badge Badge', exact: true }).click();
    await expect(inspector.getByTestId('inspector-section-badges').getByText('No badges yet.')).toBeVisible();
    await inspector.getByRole('group', { name: 'Background pattern' }).getByRole('button', { name: 'None', exact: true }).click();
    await page.waitForTimeout(200);
    await inspector.getByRole('button', { name: /^Data snapshot/ }).click();
    await page.waitForTimeout(250);
    await audit(page, `${mode} inspector data snapshot`, { include });

    await closeInspector();
    await addBlock(page, testInfo, 'text');
    await openInspector();
    inspector = page.getByTestId('inspector');
    await page.waitForTimeout(300);
    await audit(page, `${mode} inspector single text layer`, { include });

    await inspector.getByRole('button', { name: /^Data binding/ }).click();
    await page.waitForTimeout(250);
    await audit(page, `${mode} inspector data binding`, { include });

    await inspector.getByRole('button', { name: /^Motion/ }).click();
    await page.waitForTimeout(250);
    await inspector.getByRole('button', { name: 'Add motion path' }).click();
    await page.waitForTimeout(400);
    await audit(page, `${mode} inspector motion path`, { include });

    await closeInspector();
    await addBlock(page, testInfo, 'badge');
    await page.keyboard.press('Control+a');
    await openInspector();
    inspector = page.getByTestId('inspector');
    await expect(inspector.getByText('2 layers selected', { exact: true })).toBeVisible();
    await page.waitForTimeout(350);
    await audit(page, `${mode} inspector multi selection`, { include });
  });

  test('toolbar View and More menus have no WCAG 2.2 AA violations', async ({ page }, testInfo) => {
    await gotoEditor(page);
    const topbar = page.getByTestId('topbar');

    if (projectName(testInfo) === 'phone') {
      await topbar.getByRole('button', { name: 'More', exact: true }).click();
    } else {
      await topbar.getByRole('button', { name: 'View', exact: true }).click();
    }
    let menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await page.waitForTimeout(450);
    await audit(page, 'view menu', { include: ['[role="menu"]'] });
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();

    if (projectName(testInfo) !== 'phone') {
      await topbar.getByRole('button', { name: 'More', exact: true }).click();
      menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await page.waitForTimeout(450);
      await audit(page, 'more menu', { include: ['[role="menu"]'] });
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
    }
  });
});

test.describe('timeline accessibility', () => {
  test('timeline surfaces, key editor, settings and curve popovers have no WCAG 2.2 AA violations', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await newBlankProject(page);
    await addBlock(page, testInfo, 'text');
    const dock = await ensureTimelineVisible(page, testInfo);
    await page.waitForTimeout(350);
    await audit(page, `${mode} timeline default`, { include: ['[data-testid="timeline-dock"]'] });

    const expander = dock.locator('[data-testid^="timeline-expand-"]').first();
    await expander.scrollIntoViewIfNeeded();
    await expander.click();
    const addKey = dock.locator('[data-testid^="timeline-add-key-"]').first();
    await addKey.scrollIntoViewIfNeeded();
    await addKey.click();
    await expect(page.getByTestId('keyframe-bar')).toBeVisible();
    await page.waitForTimeout(250);
    await audit(page, `${mode} timeline expanded with key selected`, { include: ['[data-testid="timeline-dock"]'] });

    if (mode === 'phone') {
      await dock.getByTestId('timeline-settings-button').click();
    } else {
      await page.getByTestId('timeline-time').click();
    }
    const settings = page.getByTestId('timeline-settings-popover');
    await expect(settings).toBeVisible();
    await page.waitForTimeout(300);
    await audit(page, `${mode} timeline settings popover`, { include: ['[data-testid="timeline-settings-popover"]'] });
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();

    await page.getByTestId('timeline-dock').getByTestId('timeline-curve-button').click();
    const curve = page.getByTestId('curve-editor');
    await expect(curve).toBeVisible();
    await page.waitForTimeout(300);
    await audit(page, `${mode} timeline curve popover`, { include: ['[data-testid="curve-editor"]'] });
    await page.keyboard.press('Escape');
    await expect(curve).toBeHidden();
  });
});

test.describe('stage accessibility', () => {
  async function quotePoint(page: Page): Promise<{ x: number; y: number } | null> {
    return page.evaluate(() => {
      const stage = document.querySelector('[data-testid="stage-viewport"]')?.getBoundingClientRect();
      if (!stage) return null;
      const nodes = Array.from(document.querySelectorAll('[data-testid="card-svg"] svg text'));
      const target = nodes.find((node) => (node.textContent ?? '').includes('Cards that compose') && node.getBoundingClientRect().width > 4);
      if (!target) return null;
      const rect = target.getBoundingClientRect();
      return {
        x: Math.min(stage.right - 6, Math.max(stage.left + 6, rect.x + Math.min(rect.width / 2, 40))),
        y: Math.min(stage.bottom - 6, Math.max(stage.top + 6, rect.y + rect.height / 2)),
      };
    });
  }

  test('stage controls, selection toolbar, Arrange menu, context menu, focus mode and empty state have no WCAG 2.2 AA violations', async ({ page }, testInfo) => {
    const mode = projectName(testInfo);
    await gotoEditor(page);
    await expect(page.getByTestId('stage-viewport')).toBeVisible();
    await audit(page, `${mode} stage chrome`, { include: ['[data-testid="stage-viewport"]'] });

    await page.keyboard.press('Control+a');
    await expect(page.getByTestId('selection-toolbar')).toBeVisible();
    await page.waitForTimeout(400);
    await audit(page, `${mode} stage selection toolbar`, { include: ['[data-testid="selection-toolbar"]'] });
    if (mode !== 'desktop') {
      await page.getByTestId('selection-arrange').click();
      const menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      await page.waitForTimeout(350);
      await audit(page, `${mode} stage arrange menu`, { include: ['[role="menu"]'] });
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
    }
    await page.keyboard.press('Escape');

    const point = await quotePoint(page);
    expect(point).not.toBeNull();
    await page.mouse.click(point!.x, point!.y, { button: 'right' });
    const contextMenu = page.getByRole('menu');
    await expect(contextMenu).toBeVisible();
    await page.waitForTimeout(350);
    await audit(page, `${mode} stage context menu`, { include: ['[role="menu"]'] });
    await page.keyboard.press('Escape');
    await expect(contextMenu).toHaveCount(0);

    await page.keyboard.press('f');
    await expect(page.getByTestId('focus-exit')).toBeVisible();
    await page.waitForTimeout(350);
    await audit(page, `${mode} stage focus mode`, { include: ['[data-testid="stage-viewport"]', '[data-testid="focus-exit"]'] });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('focus-exit')).toHaveCount(0);

    await newBlankProject(page);
    await expect(page.getByTestId('stage-empty-action')).toBeVisible();
    await page.waitForTimeout(250);
    await audit(page, `${mode} stage empty state`, { include: ['[data-testid="stage-empty-state"]'] });
  });
});
