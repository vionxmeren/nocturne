import { expect, test, type Page, type Route } from '@playwright/test';
import { gotoEditor, openMenuItem, screenshot } from './helpers';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type',
};

async function handlePreflight(route: Route): Promise<boolean> {
  if (route.request().method() !== 'OPTIONS') return false;
  await route.fulfill({ status: 204, headers: CORS });
  return true;
}

async function mockGitHub(page: Page) {
  await page.route('https://api.github.com/**', async (route) => {
    if (await handlePreflight(route)) return;
    const url = route.request().url();
    if (url.endsWith('/users/grace')) {
      return route.fulfill({
        headers: CORS,
        json: {
          login: 'grace',
          name: 'Grace Hopper',
          bio: 'Compiler builder.',
          location: 'Arlington',
          company: 'Navy',
          blog: 'grace.example',
          avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
          followers: 12,
          public_repos: 2,
        },
      });
    }
    if (url.includes('/users/grace/repos')) {
      return route.fulfill({
        headers: CORS,
        json: [
          {
            name: 'compiler',
            description: 'A tiny compiler.',
            language: 'C',
            stargazers_count: 99,
            forks_count: 7,
            pushed_at: '2026-12-01T00:00:00Z',
            html_url: 'https://github.com/grace/compiler',
            topics: ['compilers'],
          },
          {
            name: 'notes',
            description: 'Notes on debugging.',
            language: 'TypeScript',
            stargazers_count: 4,
            forks_count: 1,
            pushed_at: '2026-11-10T00:00:00Z',
            html_url: 'https://github.com/grace/notes',
            topics: [],
          },
        ],
      });
    }
    if (url.endsWith('/graphql')) {
      expect(route.request().headers()['authorization']).toBe('Bearer ghp_test_token');
      return route.fulfill({
        headers: CORS,
        json: {
          data: {
            user: {
              contributionsCollection: {
                contributionCalendar: {
                  weeks: [
                    {
                      contributionDays: [
                        { date: '2026-12-20', contributionCount: 2, contributionLevel: 'FIRST_QUARTILE' },
                        { date: '2026-12-21', contributionCount: 5, contributionLevel: 'FOURTH_QUARTILE' },
                        { date: '2026-12-22', contributionCount: 0, contributionLevel: 'NONE' },
                      ],
                    },
                  ],
                },
              },
            },
          },
        },
      });
    }
    return route.fulfill({ status: 404, headers: CORS, body: 'not found' });
  });
  await page.route('https://avatars.githubusercontent.com/**', async (route) => {
    return route.fulfill({
      status: 200,
      headers: { ...CORS, 'content-type': 'image/png' },
      body: PNG_1X1,
    });
  });
}

test.describe('GitHub starter flow', () => {
  test('connects with a token, previews options, and creates an avatar portrait project', async ({ page }, testInfo) => {
    await mockGitHub(page);
    await gotoEditor(page);
    await openMenuItem(page, 'From starter profile');

    const dialog = page.getByRole('dialog', { name: 'Start with GitHub' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('starter-checklist-1')).toHaveAttribute('data-state', 'current');
    await screenshot(page, testInfo, 'starter-connect');

    await dialog.getByTestId('starter-handle').fill('@grace');
    await dialog.getByTestId('starter-token').fill('ghp_test_token');
    await dialog.getByTestId('starter-continue').click();

    await expect(dialog.getByTestId('starter-step-2')).toBeVisible();
    await expect(dialog.getByTestId('starter-contributions-badge')).toHaveText('Live contributions');
    await expect(dialog.getByTestId('starter-template-portrait')).toContainText('ASCII portrait');
    await expect(dialog.getByTestId('starter-checklist-1')).toHaveAttribute('data-state', 'done');
    await screenshot(page, testInfo, 'starter-design');

    await dialog.getByTestId('starter-template-portrait').click();
    await dialog.getByTestId('starter-theme-paper').click();
    await dialog.getByTestId('starter-set-full').click();
    await dialog.getByTestId('starter-density-compact').click();
    await dialog.getByTestId('starter-shuffle').click();
    await expect(dialog.getByTestId('starter-seed')).toHaveValue('2');
    await expect(dialog.getByTestId('starter-set-full')).toHaveAttribute('aria-checked', 'true');
    await dialog.getByTestId('starter-next').click();

    await expect(dialog.getByTestId('starter-step-3')).toBeVisible();
    await expect(dialog.getByTestId('starter-checklist-3')).toHaveAttribute('data-state', 'current');
    await expect(dialog.getByText(/12 cards/).first()).toBeVisible();
    await screenshot(page, testInfo, 'starter-review');
    await dialog.getByTestId('starter-create').click();

    await expect(page.getByText('Created a starter project with 12 cards').first()).toBeVisible();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
    await expect(page.getByTestId('card-svg').locator('image')).toHaveCount(1);
    const projectName = await page.getByRole('button', { name: 'Project', exact: true }).innerText();
    expect(projectName.toLowerCase()).toContain('starter');
    // Token stays in memory and is never persisted to localStorage.
    const stored = await page.evaluate(() => JSON.stringify(localStorage));
    expect(stored).not.toContain('ghp_test_token');
    const cached = await page.evaluate(() => localStorage.getItem('nocturne.github.cache.v1') ?? '');
    expect(cached).toContain('grace');
    await screenshot(page, testInfo, 'starter-created');
  });

  test('offers sample data after a missing user and still creates a project', async ({ page }, testInfo) => {
    await page.route('https://api.github.com/**', async (route) => {
      if (await handlePreflight(route)) return;
      return route.fulfill({ status: 404, headers: CORS, body: 'not found' });
    });
    await gotoEditor(page);
    await openMenuItem(page, 'From starter profile');
    const dialog = page.getByRole('dialog', { name: 'Start with GitHub' });
    await dialog.getByTestId('starter-handle').fill('nobody');
    await dialog.getByTestId('starter-continue').click();
    await expect(dialog.getByTestId('starter-error')).toContainText('No GitHub user found with that handle.');

    await dialog.getByTestId('starter-sample').click();
    await expect(dialog.getByTestId('starter-step-2')).toBeVisible();
    await expect(dialog.getByTestId('starter-contributions-badge')).toHaveText('Sample contributions');
    await dialog.getByTestId('starter-set-compact').click();
    await dialog.getByTestId('starter-next').click();
    await expect(dialog.getByTestId('starter-step-3')).toBeVisible();
    await screenshot(page, testInfo, 'starter-sample-review');
    await dialog.getByTestId('starter-create').click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Project', exact: true })).toContainText(/starter/i);
    await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
    await expect(page.getByTestId('card-svg')).toContainText(/ada/i);
  });
});
