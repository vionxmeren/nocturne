import { readFileSync } from 'node:fs';
import { expect, test, type Route } from '@playwright/test';
import { editorRoot, gotoEditor, openMenuItem } from './helpers';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, x-github-api-version, accept',
};

async function handlePreflight(route: Route): Promise<boolean> {
  if (route.request().method() !== 'OPTIONS') return false;
  await route.fulfill({ status: 204, headers: CORS });
  return true;
}

test.describe('cross-browser checks', () => {
  test('loads the landing page and trilingual docs', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('hero-svg-dusk')).toBeVisible();
    await page.getByTestId('hero-theme-paper').click();
    await expect(page.getByTestId('hero-svg-paper')).toBeVisible();
    await expect(page.getByTestId('hero-svg-dusk')).toBeHidden();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    await page.goto('/docs/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Nocturne');
    await page.goto('/docs/guide/publish/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Publish and share');
    expect(errors).toEqual([]);
  });

  test('boots the editor, adds a block and plays the timeline', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await gotoEditor(page);
    await openMenuItem(page, 'Blank project');
    await expect(page.getByTestId('card-svg')).not.toContainText('Ada Lovelace');
    await page.getByTestId('block-item-badge').click();
    await expect(page.getByTestId('card-svg')).toContainText(/badge/i);
    const dock = page.getByTestId('timeline-dock');
    await expect(dock).toBeVisible();
    await dock.getByRole('button', { name: 'Replay' }).click();
    await expect
      .poll(
        async () => {
          const text = await dock.getByTestId('timeline-time').innerText();
          return Number.parseFloat(text.split('/')[0] ?? '0');
        },
        { timeout: 5000 },
      )
      .toBeGreaterThan(0.1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test('exports an SVG pair and rasterizes a 2x PNG', async ({ page }) => {
    await page.goto('/editor/?template=hero');
    await expect(editorRoot(page)).toBeVisible();
    await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
    await page.getByTestId('topbar').getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('export-preview').locator('svg')).toBeVisible();

    const downloads: Array<{ name: string; content: string }> = [];
    const onDownload = async (download: import('@playwright/test').Download) => {
      const filePath = await download.path();
      downloads.push({ name: download.suggestedFilename(), content: readFileSync(filePath, 'utf8') });
    };
    const listener = (download: import('@playwright/test').Download) => {
      void onDownload(download);
    };
    page.on('download', listener);
    await dialog.getByTestId('export-download-svg').click();
    await expect.poll(() => downloads.length, { timeout: 10000 }).toBe(2);
    page.off('download', listener);
    expect(downloads.map((item) => item.name).sort()).toEqual(['hero-dusk.svg', 'hero-paper.svg']);
    const dusk = downloads.find((item) => item.name === 'hero-dusk.svg')!.content;
    const paper = downloads.find((item) => item.name === 'hero-paper.svg')!.content;
    expect(dusk).toContain('<svg');
    expect(dusk).not.toBe(paper);
    const size = /<svg[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"/.exec(dusk);
    expect(size).not.toBeNull();
    const width = Number(size![1]);
    const height = Number(size![2]);

    await dialog.getByRole('tab', { name: 'Static', exact: true }).click();
    await dialog.getByTestId('export-themes').getByRole('tab', { name: 'Dusk', exact: true }).click();
    const [pngDownload] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByTestId('export-download-png').click(),
    ]);
    expect(pngDownload.suggestedFilename()).toBe('hero-dusk.png');
    const png = readFileSync(await pngDownload.path());
    expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    expect(png.readUInt32BE(16)).toBe(width * 2);
    expect(png.readUInt32BE(20)).toBe(height * 2);
  });

  test('round-trips share links and publishes through a mocked GitHub API', async ({ page }) => {
    await page.goto('/editor/?template=hero');
    await expect(editorRoot(page)).toBeVisible();
    await page.getByTestId('topbar').getByRole('button', { name: 'Export', exact: true }).click();
    let dialog = page.getByRole('dialog', { name: 'Export' });
    await dialog.getByRole('tab', { name: 'Share', exact: true }).click();
    const shareUrl = await dialog.getByTestId('export-share-url').inputValue();
    expect(shareUrl).toMatch(/#doc=.+/);
    await page.goto(shareUrl);
    await expect(page.getByText('Shared project loaded').first()).toBeVisible();
    await expect(page).not.toHaveURL(/#doc=/);
    await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();

    const owner = 'grace';
    const repo = 'cards-demo';
    const branches = new Map<string, string>([
      ['production', 'base-production'],
      ['development', 'base-development'],
    ]);
    const files = new Map<string, { content: string; sha: string }>();
    const pulls: Array<{ number: number; html_url: string; head: string; base: string }> = [];
    let shaCounter = 0;
    const reply = (route: Route, status: number, data: unknown) =>
      route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(data) });

    await page.route('https://api.github.com/**', async (route) => {
      if (await handlePreflight(route)) return;
      const request = route.request();
      const url = new URL(request.url());
      const method = request.method().toUpperCase();
      const body = request.postData() ? (request.postDataJSON() as Record<string, unknown>) : undefined;
      if (url.pathname === '/user') return reply(route, 200, { login: 'grace' });
      if (url.pathname === `/repos/${owner}/${repo}`) {
        return reply(route, 200, {
          full_name: `${owner}/${repo}`,
          default_branch: 'production',
          html_url: `https://github.com/${owner}/${repo}`,
          private: false,
          permissions: { push: true, admin: false, maintain: false, pull: true },
        });
      }
      if (url.pathname === `/repos/${owner}/${repo}/branches`) return reply(route, 200, [...branches.keys()].map((name) => ({ name })));
      const refMatch = new RegExp(`^/repos/${owner}/${repo}/git/ref/heads/(.+)$`).exec(url.pathname);
      if (refMatch && method === 'GET') {
        const branch = refMatch[1]!.split('/').map((part) => decodeURIComponent(part)).join('/');
        const sha = branches.get(branch);
        return sha ? reply(route, 200, { object: { sha } }) : reply(route, 404, { message: 'Not Found' });
      }
      if (url.pathname === `/repos/${owner}/${repo}/git/refs` && method === 'POST') {
        const ref = String(body?.ref ?? '');
        const branch = ref.replace(/^refs\/heads\//, '');
        if (branches.has(branch)) return reply(route, 422, { message: 'Reference already exists' });
        branches.set(branch, String(body?.sha ?? ''));
        return reply(route, 201, {});
      }
      const contentsPrefix = `/repos/${owner}/${repo}/contents/`;
      if (url.pathname.startsWith(contentsPrefix)) {
        const path = url.pathname
          .slice(contentsPrefix.length)
          .split('/')
          .map((part) => decodeURIComponent(part))
          .join('/');
        if (method === 'GET') {
          const branch = url.searchParams.get('ref') ?? 'production';
          const file = files.get(`${branch}:${path}`);
          return file
            ? reply(route, 200, { sha: file.sha, encoding: 'base64', content: Buffer.from(file.content, 'utf8').toString('base64') })
            : reply(route, 404, { message: 'Not Found' });
        }
        if (method === 'PUT') {
          const branch = String(body?.branch ?? 'production');
          const existing = files.get(`${branch}:${path}`);
          if (existing && body?.sha !== existing.sha) return reply(route, 409, { message: 'sha does not match' });
          shaCounter += 1;
          const sha = `sha-${shaCounter}`;
          files.set(`${branch}:${path}`, { content: Buffer.from(String(body?.content ?? ''), 'base64').toString('utf8'), sha });
          return reply(route, existing ? 200 : 201, { content: { sha }, commit: { sha: `commit-${shaCounter}` } });
        }
      }
      if (url.pathname === `/repos/${owner}/${repo}/pulls` && method === 'GET') return reply(route, 200, []);
      if (url.pathname === `/repos/${owner}/${repo}/pulls` && method === 'POST') {
        const number = pulls.length + 1;
        const pull = { number, html_url: `https://github.com/${owner}/${repo}/pull/${number}`, head: String(body?.head ?? ''), base: String(body?.base ?? '') };
        pulls.push(pull);
        return reply(route, 201, { number: pull.number, html_url: pull.html_url });
      }
      return reply(route, 404, { message: `Unhandled ${method} ${url.pathname}` });
    });

    await page.getByTestId('topbar').getByRole('button', { name: 'Publish', exact: true }).click();
    dialog = page.getByRole('dialog', { name: 'Publish to GitHub' });
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('publish-repo').fill(`${owner}/${repo}`);
    await dialog.getByTestId('publish-token').fill('github_pat_cross_browser');
    await dialog.getByTestId('publish-verify').click();
    await expect(dialog.getByTestId('publish-repo-summary')).toHaveText(`${owner}/${repo}`);
    await expect(dialog.getByRole('tab', { name: 'Pull request', exact: true })).toHaveAttribute('aria-selected', 'true');
    await dialog.getByTestId('publish-submit').click();
    await expect(dialog.getByTestId('publish-result-summary')).toContainText(`Published 5 files to ${owner}/${repo}`, { timeout: 30000 });
    await expect(dialog.getByTestId('publish-pr-link')).toHaveAttribute('href', `https://github.com/${owner}/${repo}/pull/1`);
    expect(branches.get('feature/cards-update')).toBe('base-development');
    expect(files.get('feature/cards-update:cards/hero-dusk.svg')?.content).toContain('<svg');
    expect(pulls).toHaveLength(1);
    const storage = await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage));
    expect(storage).not.toContain('github_pat_cross_browser');
  });
});
