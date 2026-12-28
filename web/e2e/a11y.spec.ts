import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { clickTopbarExport, editorRoot, gotoEditor, projectName } from './helpers';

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

  test('export, publish and theme dialogs have no WCAG 2.2 AA violations', async ({ page }, testInfo) => {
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
