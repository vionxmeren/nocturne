import { readFileSync } from 'node:fs';
import { expect, test, type Page, type Route } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { editorRoot, screenshot } from './helpers';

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

async function openTemplate(page: Page, template: string): Promise<void> {
  await page.goto(`/editor/?template=${template}`);
  await expect(editorRoot(page)).toBeVisible();
  await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
  await expect(page).toHaveURL(/\/editor\/$/);
}

test.describe('export, sharing and publish', () => {
  test.describe.configure({ timeout: 90_000 });

  test('exports SVG pairs, a 2x PNG, README snippets and the project bundle', async ({ page }, testInfo) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await openTemplate(page, 'hero');
    await page.getByTestId('topbar').getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('export-preview').locator('svg')).toBeVisible();
    await screenshot(page, testInfo, 'export-cards');

    // Two animated theme files, downloaded from one click.
    const downloads: Array<{ name: string; content: string }> = [];
    const onDownload = async (download: import('@playwright/test').Download) => {
      const filePath = await download.path();
      downloads.push({ name: download.suggestedFilename(), content: readFileSync(filePath, 'utf8') });
    };
    const downloadListener = (download: import('@playwright/test').Download) => {
      void onDownload(download);
    };
    page.on('download', downloadListener);
    await dialog.getByTestId('export-download-svg').click();
    await expect.poll(() => downloads.length, { timeout: 8000 }).toBe(2);
    page.off('download', downloadListener);
    const names = downloads.map((item) => item.name).sort();
    expect(names).toEqual(['hero-dusk.svg', 'hero-paper.svg']);
    const duskSvg = downloads.find((item) => item.name === 'hero-dusk.svg')!.content;
    const paperSvg = downloads.find((item) => item.name === 'hero-paper.svg')!.content;
    expect(duskSvg).toContain('<svg');
    expect(paperSvg).toContain('<svg');
    expect(duskSvg).not.toBe(paperSvg);
    const svgSize = /<svg[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"/.exec(duskSvg);
    expect(svgSize).not.toBeNull();
    const svgWidth = Number(svgSize![1]);
    const svgHeight = Number(svgSize![2]);

    // Static single-theme PNG at 2x resolution.
    await dialog.getByRole('tab', { name: 'Static', exact: true }).click();
    await dialog.getByTestId('export-themes').getByRole('tab', { name: 'Dusk', exact: true }).click();
    const [pngDownload] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByTestId('export-download-png').click(),
    ]);
    expect(pngDownload.suggestedFilename()).toBe('hero-dusk.png');
    const pngBytes = readFileSync(await pngDownload.path());
    expect(pngBytes.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    expect(pngBytes.readUInt32BE(16)).toBe(svgWidth * 2);
    expect(pngBytes.readUInt32BE(20)).toBe(svgHeight * 2);

    // README snippet for 33.333% rows with theme pair and clipboard copy.
    await dialog.getByTestId('export-themes').getByRole('tab', { name: 'Dusk and Paper', exact: true }).click();
    await dialog.getByTestId('export-width').getByRole('tab', { name: '33.333% row', exact: true }).click();
    const snippet = (await dialog.getByTestId('export-snippet').textContent()) ?? '';
    expect(snippet).toContain('<picture>');
    expect(snippet).toContain('srcset="cards/hero-dusk.svg"');
    expect(snippet).toContain('srcset="cards/hero-paper.svg"');
    expect(snippet).toContain('width="33.333%"');
    expect(snippet).not.toMatch(/>\s+</);
    await dialog.getByTestId('export-copy-snippet').click();
    await expect(dialog.getByTestId('export-copy-snippet')).toContainText('Snippet copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(snippet);

    // Project tab: Action mode changes the generated config and workflow.
    await dialog.getByRole('tab', { name: 'Project', exact: true }).click();
    await expect(dialog.getByTestId('export-file-config-path')).toHaveText('cards.config.json');
    await expect(dialog.getByTestId('export-file-workflow-path')).toHaveText('.github/workflows/cards.yml');
    await expect(dialog.getByTestId('export-config-preview')).toContainText('"mode": "pr"');
    await expect(dialog.getByTestId('export-config-preview')).toContainText('"base": "development"');
    await expect(dialog.getByTestId('export-workflow-preview')).toContainText('pull-requests: write');
    await dialog.getByTestId('export-action-mode').getByRole('tab', { name: 'Direct commit', exact: true }).click();
    await dialog.getByTestId('export-base-branch').fill('production');
    await expect(dialog.getByTestId('export-config-preview')).toContainText('"mode": "direct"');
    await expect(dialog.getByTestId('export-config-preview')).toContainText('"branch": null');
    await expect(dialog.getByTestId('export-config-preview')).toContainText('"base": "production"');
    await expect(dialog.getByTestId('export-workflow-preview')).not.toContainText('pull-requests: write');
    await screenshot(page, testInfo, 'export-project');

    const [zipDownload] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByTestId('export-download-zip').click(),
    ]);
    expect(zipDownload.suggestedFilename()).toBe('hero-nocturne-cards.zip');
    const zipBytes = new Uint8Array(readFileSync(await zipDownload.path()));
    const unpacked = unzipSync(zipBytes);
    expect(Object.keys(unpacked).sort()).toEqual([
      '.github/workflows/cards.yml',
      'cards.config.json',
      'cards.nocturne.json',
      'cards/hero-dusk.svg',
      'cards/hero-paper.svg',
    ]);
    const config = JSON.parse(strFromU8(unpacked['cards.config.json']!));
    expect(config.mode).toBe('direct');
    expect(config.base).toBe('production');
    expect(config.branch).toBeNull();
    const workflow = strFromU8(unpacked['.github/workflows/cards.yml']!);
    expect(workflow).toContain('uses: "vionxmeren/nocturne@v1"');
    expect(workflow).not.toContain('pull-requests: write');
    expect(strFromU8(unpacked['cards/hero-dusk.svg']!)).toContain('<svg');
    expect(JSON.parse(strFromU8(unpacked['cards.nocturne.json']!)).kind).toBe('nocturne-project');
  });

  test('share link loads the project as a new local project and clears the hash', async ({ page }, testInfo) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await openTemplate(page, 'hero');
    const projectsCount = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('nocturne.projects.v1') ?? '{"projects":[]}').projects.length);
    let initialCount = 0;
    await expect
      .poll(async () => {
        initialCount = await projectsCount();
        return initialCount;
      })
      .toBeGreaterThan(0);

    await page.getByTestId('topbar').getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export' });
    await dialog.getByRole('tab', { name: 'Share', exact: true }).click();
    const shareUrl = await dialog.getByTestId('export-share-url').inputValue();
    expect(shareUrl).toMatch(/\/editor\/#doc=.+/);
    await expect(dialog.getByTestId('export-share-length')).toContainText(`${shareUrl.length} characters`);
    await expect(dialog.getByTestId('export-share-too-long')).toHaveCount(0);
    await screenshot(page, testInfo, 'export-share');
    await dialog.getByTestId('export-copy-link').click();
    await expect(dialog.getByTestId('export-copy-link')).toContainText('Share link copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(shareUrl);

    await page.goto(shareUrl);
    await expect(editorRoot(page)).toBeVisible();
    await expect(page.getByText('Shared project loaded').first()).toBeVisible();
    await expect(page).not.toHaveURL(/#doc=/);
    await expect(page.getByTestId('card-svg').locator('svg')).toBeVisible();
    const storedState = () =>
      page.evaluate(() => {
        const raw = JSON.parse(localStorage.getItem('nocturne.projects.v1') ?? '{"projects":[],"activeProjectId":""}');
        return { count: raw.projects.length, active: raw.activeProjectId, ids: raw.projects.map((project: { id: string }) => project.id) };
      });
    // Persistence is debounced by 200 ms after the import, so wait for the stored copy.
    await expect.poll(async () => (await storedState()).count).toBe(initialCount + 1);
    const state = await storedState();
    expect(state.count).toBe(initialCount + 1);
    expect(new Set(state.ids).size).toBe(initialCount + 1);
    expect(state.ids).toContain(state.active);

    await page.goto('/editor/#doc=not-a-valid-share-token');
    await expect(editorRoot(page)).toBeVisible();
    await expect(page.getByText('This share link is invalid or damaged').first()).toBeVisible();
    await expect(page).not.toHaveURL(/#doc=/);
    await expect.poll(projectsCount).toBe(initialCount + 1);
  });

  test('publishes files through a mocked GitHub API without leaking the token', async ({ page }, testInfo) => {
    const token = 'github_pat_e2e_secret';
    const branches = new Map<string, string>([
      ['production', 'base-production'],
      ['development', 'base-development'],
    ]);
    const files = new Map<string, { content: string; sha: string }>();
    const pulls: Array<{ number: number; html_url: string; head: string; base: string; title: string; body: string }> = [];
    const requests: Array<{ method: string; url: string; authorization: string | undefined; body: Record<string, unknown> | undefined }> = [];
    const consoleMessages: string[] = [];
    page.on('console', (message) => consoleMessages.push(message.text()));
    let shaCounter = 0;
    let commitCounter = 0;

    await page.route('https://api.github.com/**', async (route: Route) => {
      if (await handlePreflight(route)) return;
      const reply = (status: number, data: unknown) =>
        route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(data) });
      const request = route.request();
      const url = new URL(request.url());
      const method = request.method().toUpperCase();
      const body = request.postData() ? (request.postDataJSON() as Record<string, unknown>) : undefined;
      requests.push({ method, url: request.url(), authorization: request.headers()['authorization'], body });
      const owner = 'grace';
      const repo = 'cards-demo';

      if (url.pathname === '/user') return reply(200, { login: 'grace', avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' });
      if (url.pathname === `/repos/${owner}/${repo}`) {
        return reply(200, {
          full_name: `${owner}/${repo}`,
          name: repo,
          owner: { login: owner },
          default_branch: 'production',
          html_url: `https://github.com/${owner}/${repo}`,
          private: false,
          permissions: { push: true, admin: false, maintain: false, pull: true },
        });
      }
      if (url.pathname === `/repos/${owner}/${repo}/branches`) {
        return reply(200, [...branches.keys()].map((name) => ({ name })));
      }
      const refMatch = new RegExp(`^/repos/${owner}/${repo}/git/ref/heads/(.+)$`).exec(url.pathname);
      if (refMatch && method === 'GET') {
        const branch = refMatch[1]!.split('/').map((part) => decodeURIComponent(part)).join('/');
        const sha = branches.get(branch);
        return sha ? reply(200, { ref: `refs/heads/${branch}`, object: { sha } }) : reply(404, { message: 'Not Found' });
      }
      if (url.pathname === `/repos/${owner}/${repo}/git/refs` && method === 'POST') {
        const ref = String(body?.ref ?? '');
        const name = ref.replace(/^refs\/heads\//, '');
        if (branches.has(name)) return reply(422, { message: 'Reference already exists' });
        branches.set(name, String(body?.sha ?? ''));
        return reply(201, { ref, object: { sha: String(body?.sha ?? '') } });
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
          if (!file) return reply(404, { message: 'Not Found' });
          return reply(200, { type: 'file', sha: file.sha, encoding: 'base64', content: Buffer.from(file.content, 'utf8').toString('base64') });
        }
        if (method === 'PUT') {
          const branch = String(body?.branch ?? 'production');
          const existing = files.get(`${branch}:${path}`);
          if (existing && body?.sha !== existing.sha) return reply(409, { message: 'sha does not match' });
          shaCounter += 1;
          commitCounter += 1;
          const sha = `sha-${shaCounter}`;
          files.set(`${branch}:${path}`, { content: Buffer.from(String(body?.content ?? ''), 'base64').toString('utf8'), sha });
          return reply(existing ? 200 : 201, { content: { sha, path }, commit: { sha: `commit-${commitCounter}` } });
        }
      }
      if (url.pathname === `/repos/${owner}/${repo}/pulls` && method === 'GET') {
        const head = (url.searchParams.get('head') ?? '').replace(`${owner}:`, '');
        const base = url.searchParams.get('base') ?? '';
        return reply(
          200,
          pulls.filter((pr) => pr.head === head && pr.base === base).map((pr) => ({ number: pr.number, html_url: pr.html_url })),
        );
      }
      if (url.pathname === `/repos/${owner}/${repo}/pulls` && method === 'POST') {
        const number = pulls.length + 1;
        const pr = {
          number,
          html_url: `https://github.com/${owner}/${repo}/pull/${number}`,
          head: String(body?.head ?? ''),
          base: String(body?.base ?? ''),
          title: String(body?.title ?? ''),
          body: String(body?.body ?? ''),
        };
        pulls.push(pr);
        return reply(201, { number: pr.number, html_url: pr.html_url });
      }
      return reply(404, { message: `Unhandled ${method} ${url.pathname}` });
    });

    await openTemplate(page, 'hero');
    await expect
      .poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('nocturne.projects.v1') ?? '{"projects":[]}').projects.length))
      .toBeGreaterThan(0);
    await page.getByTestId('topbar').getByRole('button', { name: 'Publish', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Publish to GitHub' });
    await expect(dialog).toBeVisible();
    await screenshot(page, testInfo, 'publish-connect');

    await dialog.getByTestId('publish-repo').fill('not-a-repo');
    await dialog.getByTestId('publish-token').fill(token);
    await dialog.getByTestId('publish-verify').click();
    await expect(dialog.getByTestId('publish-connect-error')).toContainText('owner/repo');
    expect(requests).toHaveLength(0);

    await dialog.getByTestId('publish-repo').fill('https://github.com/grace/cards-demo');
    await dialog.getByTestId('publish-verify').click();
    await expect(dialog.getByTestId('publish-step-files')).toHaveAttribute('data-state', 'current');
    await expect(dialog.getByTestId('publish-repo-summary')).toHaveText('grace/cards-demo');
    await expect(dialog.getByText('Connected as @grace')).toBeVisible();
    await expect(dialog.getByRole('tab', { name: 'Pull request', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(dialog.locator('button[aria-haspopup="listbox"]')).toContainText('development');
    await expect(dialog.getByTestId('publish-head-branch')).toHaveValue('feature/cards-update');
    await expect(dialog.getByTestId('publish-files-count')).toHaveText('5 of 5 files selected');
    await dialog.getByRole('checkbox', { name: 'cards/hero-paper.svg' }).click();
    await expect(dialog.getByTestId('publish-files-count')).toHaveText('4 of 5 files selected');
    await dialog.getByRole('checkbox', { name: 'cards/hero-paper.svg' }).click();
    await expect(dialog.getByTestId('publish-files-count')).toHaveText('5 of 5 files selected');
    await screenshot(page, testInfo, 'publish-files');

    await dialog.getByTestId('publish-submit').click();
    await expect(dialog.getByTestId('publish-step-result')).toHaveAttribute('data-state', 'current', { timeout: 30000 });
    await expect(dialog.getByTestId('publish-result-summary')).toContainText('Published 5 files to grace/cards-demo');
    await expect(dialog.getByTestId('publish-pr-summary')).toContainText('Opened pull request #1');
    await expect(dialog.getByTestId('publish-pr-link')).toHaveAttribute('href', 'https://github.com/grace/cards-demo/pull/1');
    const resultRows = dialog.getByTestId('publish-result-file');
    await expect(resultRows).toHaveCount(5);
    for (let index = 0; index < 5; index += 1) {
      await expect(resultRows.nth(index)).toHaveAttribute('data-status', 'created');
    }
    await screenshot(page, testInfo, 'publish-result');

    expect(branches.get('feature/cards-update')).toBe('base-development');
    expect(files.get('feature/cards-update:cards/hero-dusk.svg')?.content).toContain('<svg');
    expect(files.get('feature/cards-update:cards/hero-paper.svg')?.content).toContain('<svg');
    expect(files.get('feature/cards-update:cards.config.json')?.content).toContain('"mode": "pr"');
    expect(files.get('feature/cards-update:cards.config.json')?.content).toContain('"base": "development"');
    expect(files.get('feature/cards-update:.github/workflows/cards.yml')?.content).toContain('vionxmeren/nocturne@v1');
    expect(files.has('development:cards/hero-dusk.svg')).toBe(false);
    expect(pulls).toHaveLength(1);
    expect(pulls[0]).toMatchObject({ head: 'feature/cards-update', base: 'development', title: 'chore(cards): update profile cards' });
    expect(pulls[0]!.body).toContain('cards/hero-dusk.svg');
    expect(requests.some((request) => request.url.includes('auto_merge') || request.url.includes('/merge'))).toBe(false);
    expect(requests.every((request) => request.authorization === `Bearer ${token}`)).toBe(true);

    // Token never reaches storage or URLs, and never appears in console output.
    const storage = await page.evaluate(() => ({
      local: JSON.stringify(localStorage),
      session: JSON.stringify(sessionStorage),
    }));
    expect(storage.local).not.toContain(token);
    expect(storage.session).not.toContain(token);
    expect(requests.every((request) => !request.url.includes(token))).toBe(true);
    expect(consoleMessages.every((message) => !message.includes(token))).toBe(true);

    // Direct mode writes to the selected base branch and does not create a new PR.
    await dialog.getByTestId('publish-again').click();
    await dialog.getByRole('tab', { name: 'Direct commit', exact: true }).click();
    await expect(dialog.getByTestId('publish-pr-title')).toHaveCount(0);
    await dialog.getByTestId('publish-submit').click();
    await expect(dialog.getByTestId('publish-step-result')).toHaveAttribute('data-state', 'current', { timeout: 30000 });
    await expect(dialog.getByTestId('publish-result-summary')).toContainText('Committed to development');
    await expect(dialog.getByTestId('publish-pr-link')).toHaveCount(0);
    const directRows = dialog.getByTestId('publish-result-file');
    await expect(directRows).toHaveCount(5);
    for (let index = 0; index < 5; index += 1) {
      await expect(directRows.nth(index)).toHaveAttribute('data-status', 'created');
    }
    expect(files.get('development:cards/hero-dusk.svg')?.content).toContain('<svg');
    expect(pulls).toHaveLength(1);
    await dialog.getByTestId('publish-done').click();
    await expect(dialog).toBeHidden();
  });
});
