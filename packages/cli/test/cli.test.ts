import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FIXTURE_SNAPSHOT, TEMPLATES } from '@nocturne/core';
import {
  buildPreviewHtml,
  cardSlugs,
  loadProjectConfig,
  parseCardsConfig,
  parseProjectBackup,
  renderProjectCards,
  resolveSnapshot,
  runCli,
  sanitizeRepoPath,
  startPreviewServer,
  type CardsConfig,
} from '../src/index.js';

function makeProject(overrides: Record<string, unknown> = {}) {
  const card = TEMPLATES.find((template) => template.id === 'hero')!.build()[0]!;
  return {
    kind: 'nocturne-project',
    version: 1,
    exportedAt: '2026-12-25T00:00:00.000Z',
    project: {
      version: 1,
      id: 'project-test',
      name: 'Test project',
      theme: 'dusk',
      themeOverrides: { dusk: {}, paper: {} },
      cards: [card],
      github: { username: 'grace', snapshot: JSON.parse(JSON.stringify(FIXTURE_SNAPSHOT)) },
      layerState: {},
      remixSeed: 0,
      createdAt: '2026-12-25T00:00:00.000Z',
      updatedAt: '2026-12-25T00:00:00.000Z',
      ...overrides,
    },
  };
}

function makeConfig(overrides: Record<string, unknown> = {}) {
  return {
    version: 1,
    project: 'cards.nocturne.json',
    out: 'cards',
    mode: 'pr',
    base: 'development',
    branch: 'feature/cards-update',
    cards: [{ name: 'hero', slug: 'hero', themes: ['dusk', 'paper'], fonts: 'embedded' }],
    ...overrides,
  };
}

async function makeWorkspace(config = makeConfig(), project = makeProject()) {
  const dir = await mkdtemp(path.join(tmpdir(), 'nocturne-cli-'));
  await writeFile(path.join(dir, 'cards.config.json'), JSON.stringify(config, null, 2));
  await writeFile(path.join(dir, 'cards.nocturne.json'), JSON.stringify(project, null, 2));
  return dir;
}

const cleanup: string[] = [];
afterEach(async () => {
  await Promise.all(cleanup.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('config and project parsing', () => {
  it('validates cards config, paths and overrides', () => {
    const config = parseCardsConfig(makeConfig());
    expect(config).toMatchObject({
      version: 1,
      project: 'cards.nocturne.json',
      out: 'cards',
      mode: 'pr',
      base: 'development',
      branch: 'feature/cards-update',
    });
    expect(config.cards).toEqual([{ name: 'hero', slug: 'hero', themes: ['dusk', 'paper'], fonts: 'embedded' }]);

    const direct = parseCardsConfig(makeConfig({ mode: 'direct', base: 'production', branch: 'feature/ignored' }), {
      out: './assets/cards///',
      mode: 'direct',
      base: 'release',
      branch: 'ignored',
    });
    expect(direct.mode).toBe('direct');
    expect(direct.branch).toBeNull();
    expect(direct.out).toBe('assets/cards');
    expect(direct.base).toBe('release');

    const defaults = parseCardsConfig({
      version: 1,
      project: 'cards.nocturne.json',
      base: '',
      cards: [{ name: 'Hero', slug: 'hero' }],
    });
    expect(defaults.mode).toBe('pr');
    expect(defaults.out).toBe('cards');
    expect(defaults.branch).toBe('feature/cards-update');
    expect(defaults.cards[0]).toEqual({ name: 'Hero', slug: 'hero', themes: ['dusk', 'paper'], fonts: 'embedded' });
  });

  it('rejects unsafe paths, invalid branches and duplicate slugs', () => {
    expect(sanitizeRepoPath(' ./cards\\sub/ ', 'Output')).toBe('cards/sub');
    expect(() => sanitizeRepoPath('../outside', 'Output')).toThrow(/\.\./);
    expect(() => sanitizeRepoPath('/abs', 'Output')).toThrow(/relative/);
    expect(() => parseCardsConfig(makeConfig({ project: '../project.json' }))).toThrow(/\.\./);
    expect(() => parseCardsConfig(makeConfig({ version: 2 }))).toThrow(/Invalid cards config/);
    expect(() => parseCardsConfig(makeConfig({ cards: [] }))).toThrow(/Invalid cards config/);
    expect(() => parseCardsConfig(makeConfig({ cards: [{ name: 'Hero', slug: 'Bad Slug' }] }))).toThrow(/Slug/);
    expect(() =>
      parseCardsConfig(
        makeConfig({
          cards: [
            { name: 'Hero', slug: 'hero', themes: ['dusk'], fonts: 'embedded' },
            { name: 'Hero 2', slug: 'hero', themes: ['dusk'], fonts: 'embedded' },
          ],
        }),
      ),
    ).toThrow(/Duplicate card slug/);
    expect(() => parseCardsConfig(makeConfig({ branch: 'bad branch' }))).toThrow(/Invalid pull request branch/);
    expect(() => parseCardsConfig(makeConfig({ branch: 'development' }))).toThrow(/must differ/);
    expect(() => parseCardsConfig(makeConfig({ mode: 'direct', base: 'bad branch' }))).toThrow(/Invalid target branch/);
  });

  it('validates project backups, cards, snapshots and theme overrides', () => {
    const project = parseProjectBackup(makeProject({ themeOverrides: { dusk: { iris: '#aabbcc', bogus: '#fff', mist: 'url(javascript:alert(1))' } } }));
    expect(project.name).toBe('Test project');
    expect(project.cards).toHaveLength(1);
    expect(project.github.username).toBe('grace');
    expect(project.github.snapshot?.user.login).toBe(FIXTURE_SNAPSHOT.user.login);
    expect(project.themeOverrides).toEqual({ dusk: { iris: '#AABBCC' }, paper: {} });

    const bare = makeProject().project;
    expect(parseProjectBackup(bare).cards).toHaveLength(1);
    expect(() => parseProjectBackup(null)).toThrow(/Invalid project/);
    expect(() => parseProjectBackup({ version: 1, cards: [] })).toThrow(/at least one card/);
    expect(() => parseProjectBackup({ version: 1, cards: [{ id: 'bad' }], github: { username: 'grace' } })).toThrow(/Invalid card/);
    expect(() => parseProjectBackup({ version: 1, cards: [makeProject().project.cards[0]], github: {} })).toThrow(/username/);
    const noSnapshot = parseProjectBackup({ version: 1, cards: [makeProject().project.cards[0]], github: { username: 'grace', snapshot: { nope: true } } });
    expect(noSnapshot.github.snapshot).toBeUndefined();
  });

  it('loads config and project relative to the config directory', async () => {
    const dir = await makeWorkspace();
    cleanup.push(dir);
    const loaded = await loadProjectConfig('cards.config.json', { cwd: dir });
    expect(loaded.project.cards).toHaveLength(1);
    expect(loaded.loadedConfig.outPath).toBe(path.join(dir, 'cards'));
    await expect(loadProjectConfig('missing.json', { cwd: dir })).rejects.toMatchObject({ code: 'config_missing' });
  });
});

describe('rendering and snapshots', () => {
  it('renders configured themes, slugs and font modes', () => {
    const projectDoc = makeProject();
    const project = parseProjectBackup(projectDoc);
    const config = parseCardsConfig(makeConfig({ cards: [{ name: 'hero', slug: 'hero', themes: ['paper'], fonts: 'system' }] }));
    const first = makeConfig();
    const firstCard = projectDoc.project.cards[0]!;
    const embedded = renderProjectCards({
      config: parseCardsConfig(first),
      project,
      snapshot: FIXTURE_SNAPSHOT,
    });
    expect(embedded.map((file) => file.path)).toEqual(['cards/hero-dusk.svg', 'cards/hero-paper.svg']);
    expect(embedded[0]!.content).toContain('data:font/woff2;base64,');
    expect(embedded[0]!.content).not.toBe(embedded[1]!.content);

    const system = renderProjectCards({ config, project, snapshot: FIXTURE_SNAPSHOT });
    expect(system.map((file) => file.path)).toEqual(['cards/hero-paper.svg']);
    expect(system[0]!.content).not.toContain('data:font/woff2;base64,');
    expect(system[0]!.slug).toBe('hero');
    expect(firstCard.name).toBe('hero');
  });

  it('uses live snapshot data for bound layers and unique card slugs', () => {
    const projectDoc = makeProject();
    projectDoc.project.cards = [projectDoc.project.cards[0]!, { ...projectDoc.project.cards[0]!, name: 'hero' }];
    const project = parseProjectBackup(projectDoc);
    expect(cardSlugs(project.cards)).toEqual(['hero', 'hero-2']);
    const config = parseCardsConfig(makeConfig({ cards: [{ name: 'hero', slug: 'hero-2', themes: ['dusk'], fonts: 'system' }] }));
    const snapshot = JSON.parse(JSON.stringify(FIXTURE_SNAPSHOT));
    snapshot.user.name = 'Grace Hopper';
    const files = renderProjectCards({ config, project, snapshot });
    expect(files).toHaveLength(1);
    expect(files[0]!.path).toBe('cards/hero-2-dusk.svg');
    expect(files[0]!.content).toContain('Grace Hopper');
    expect(files[0]!.content).not.toContain('Ada Lovelace');
    expect(() =>
      renderProjectCards({ config: parseCardsConfig(makeConfig({ cards: [{ name: 'Missing', slug: 'missing', themes: ['dusk'], fonts: 'system' }] })), project, snapshot }),
    ).toThrow(/was not found in the project/);
  });

  it('resolves snapshots from files, offline project data and live GitHub fetches', async () => {
    const dir = await makeWorkspace();
    cleanup.push(dir);
    const project = parseProjectBackup(makeProject());
    const offline = await resolveSnapshot({ project, offline: true });
    expect(offline.source).toBe('offline');
    expect(offline.snapshot.user.login).toBe(FIXTURE_SNAPSHOT.user.login);

    const custom = JSON.parse(JSON.stringify(FIXTURE_SNAPSHOT));
    custom.user.login = 'from-file';
    const dataPath = path.join(dir, 'snapshot.json');
    await writeFile(dataPath, JSON.stringify({ github: custom }));
    const fromData = await resolveSnapshot({ project, dataPath });
    expect(fromData.source).toBe('data');
    expect(fromData.snapshot.user.login).toBe('from-file');

    await writeFile(dataPath, JSON.stringify({ nope: true }));
    await expect(resolveSnapshot({ project, dataPath })).rejects.toMatchObject({ code: 'snapshot_invalid' });
    await expect(resolveSnapshot({ project, dataPath: path.join(dir, 'missing.json') })).rejects.toMatchObject({ code: 'snapshot_missing' });
    await expect(resolveSnapshot({ project: { ...project, github: { username: 'grace' } }, offline: true })).rejects.toMatchObject({
      code: 'offline_no_snapshot',
    });

    const calls: Array<{ url: string; auth: string | null }> = [];
    const fetchImpl: typeof fetch = async (input, init = {}) => {
      const url = new URL(String(input));
      const headers = new Headers(init.headers);
      calls.push({ url: `${url.pathname}${url.search}`, auth: headers.get('authorization') });
      const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
      if (url.pathname === '/users/grace') return json({ login: 'grace', name: 'Grace Hopper', followers: 3, public_repos: 1 });
      if (url.pathname === '/users/grace/repos') {
        return json([{ name: 'one', description: 'First', language: 'TypeScript', stargazers_count: 7, forks_count: 1, pushed_at: '2026-12-01T00:00:00Z', html_url: 'https://github.com/grace/one', topics: [] }]);
      }
      if (url.pathname === '/graphql') {
        return json({
          data: {
            user: {
              contributionsCollection: {
                contributionCalendar: {
                  weeks: [{ contributionDays: [{ date: '2026-12-20', contributionCount: 4, contributionLevel: 'THIRD_QUARTILE' }] }],
                },
              },
            },
          },
        });
      }
      return new Response('not found', { status: 404 });
    };

    const live = await resolveSnapshot({ project, token: 'ghp_test', fetchImpl, baseUrl: 'https://api.example.test', now: '2026-12-25T00:00:00.000Z' });
    expect(live.source).toBe('live');
    expect(live.snapshot.user.name).toBe('Grace Hopper');
    expect(live.snapshot.source).toBe('action');
    expect(live.snapshot.totals.stars).toBe(7);
    expect(live.snapshot.contributions.total).toBe(4);
    expect(calls.some((call) => call.url === '/graphql')).toBe(true);
    expect(calls.every((call) => call.auth === 'Bearer ghp_test')).toBe(true);

    calls.length = 0;
    const publicOnly = await resolveSnapshot({ project, fetchImpl, baseUrl: 'https://api.example.test' });
    expect(calls.some((call) => call.url === '/graphql')).toBe(false);
    expect(publicOnly.snapshot.contributions.total).toBe(0);
  });
});

describe('CLI commands', () => {
  it('renders offline, reports unchanged files, supports --json and --check', async () => {
    const dir = await makeWorkspace();
    cleanup.push(dir);
    const out: string[] = [];
    const err: string[] = [];
    const runtime = { cwd: dir, env: {}, stdout: (text: string) => out.push(text), stderr: (text: string) => err.push(text) };

    expect(await runCli(['render', '--config', 'cards.config.json', '--offline'], runtime)).toBe(0);
    expect(out.join('')).toContain('Rendered 2 files (2 written, 0 unchanged) in cards using offline data.');
    const dusk = await readFile(path.join(dir, 'cards', 'hero-dusk.svg'), 'utf8');
    expect(dusk).toContain('<svg');
    expect(dusk).toContain('data:font/woff2;base64,');

    out.length = 0;
    expect(await runCli(['render', '--offline'], runtime)).toBe(0);
    expect(out.join('')).toContain('Rendered 2 files (0 written, 2 unchanged)');
    out.length = 0;
    expect(await runCli(['render', '--offline', '--check'], runtime)).toBe(0);
    expect(out.join('')).toContain('2 files up to date.');

    await writeFile(path.join(dir, 'cards', 'hero-paper.svg'), '<svg>stale</svg>');
    err.length = 0;
    expect(await runCli(['render', '--offline', '--check'], runtime)).toBe(1);
    expect(err.join('')).toContain('1 file(s) missing or stale: cards/hero-paper.svg');
    err.length = 0;
    expect(await runCli(['render', '--offline', '--check', '--json'], runtime)).toBe(1);
    expect(JSON.parse(out[out.length - 1]!)).toMatchObject({ ok: false, stale: ['cards/hero-paper.svg'], source: 'offline' });

    out.length = 0;
    expect(await runCli(['render', '--offline', '--out', 'custom/cards', '--json'], runtime)).toBe(0);
    const summary = JSON.parse(out[out.length - 1]!);
    expect(summary).toMatchObject({ ok: true, outDir: 'custom/cards', source: 'offline', filesCount: 2 });
    expect(await readFile(path.join(dir, 'custom', 'cards', 'hero-dusk.svg'), 'utf8')).toContain('<svg');
  });

  it('uses --data snapshots and validates conflicting or unknown options', async () => {
    const dir = await makeWorkspace();
    cleanup.push(dir);
    const custom = JSON.parse(JSON.stringify(FIXTURE_SNAPSHOT));
    custom.user.name = 'Snapshot Person';
    await writeFile(path.join(dir, 'snap.json'), JSON.stringify(custom));
    const out: string[] = [];
    const err: string[] = [];
    const runtime = { cwd: dir, env: {}, stdout: (text: string) => out.push(text), stderr: (text: string) => err.push(text) };
    expect(await runCli(['render', '--data', 'snap.json'], runtime)).toBe(0);
    expect(await readFile(path.join(dir, 'cards', 'hero-dusk.svg'), 'utf8')).toContain('Snapshot Person');
    expect(await runCli(['render', '--offline', '--data', 'snap.json'], runtime)).toBe(1);
    expect(err.join('')).toContain('Use either --offline or --data');
    expect(await runCli(['render', '--bogus'], runtime)).toBe(1);
    expect(err.join('')).toContain('Unknown option --bogus');
    expect(await runCli(['nope'], runtime)).toBe(1);
    expect(err.join('')).toContain('Unknown command: nope');
    expect(await runCli(['--help'], runtime)).toBe(0);
    expect(out.join('')).toContain('nocturne render');
    expect(await runCli(['--version'], runtime)).toBe(0);
    expect(out[out.length - 1]).toBe('0.1.0\n');
  });

  it('fetches snapshots through the CLI with and without a token', async () => {
    const dir = await makeWorkspace();
    cleanup.push(dir);
    const calls: string[] = [];
    const fetchImpl: typeof fetch = async (input, init = {}) => {
      const url = new URL(String(input));
      calls.push(`${url.pathname}${new Headers(init.headers).get('authorization') ? ' auth' : ''}`);
      const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
      if (url.pathname === '/users/grace') return json({ login: 'grace', name: 'Grace Hopper', followers: 1, public_repos: 0 });
      if (url.pathname === '/users/grace/repos') return json([]);
      if (url.pathname === '/graphql') {
        return json({
          data: { user: { contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: [{ date: '2026-12-20', contributionCount: 2, contributionLevel: 'FIRST_QUARTILE' }] }] } } } },
        });
      }
      return new Response('no', { status: 404 });
    };
    const out: string[] = [];
    const err: string[] = [];
    const runtime = { cwd: dir, env: {}, stdout: (text: string) => out.push(text), stderr: (text: string) => err.push(text), fetchImpl, apiBase: 'https://api.example.test' };
    expect(await runCli(['fetch', '--user', '@grace', '--out', 'snapshots/grace.json'], runtime)).toBe(0);
    expect(out.join('')).toContain('Wrote snapshot for @grace to snapshots/grace.json.');
    const saved = JSON.parse(await readFile(path.join(dir, 'snapshots', 'grace.json'), 'utf8'));
    expect(saved.user.login).toBe('grace');
    expect(calls.some((call) => call.includes('/graphql'))).toBe(false);

    calls.length = 0;
    out.length = 0;
    expect(await runCli(['fetch', '--user', 'grace', '--token', 'ghp_test'], runtime)).toBe(0);
    const printed = JSON.parse(out.join(''));
    expect(printed.contributions.total).toBe(2);
    expect(calls).toContain('/graphql auth');
    expect(out.join('')).not.toContain('ghp_test');
    expect(err).toEqual([]);
    expect(await runCli(['fetch'], runtime)).toBe(1);
    expect(err.join('')).toContain('--user');
  });

  it('serves a preview page and SVG files over HTTP', async () => {
    const project = parseProjectBackup(makeProject());
    const config = parseCardsConfig(makeConfig());
    const files = renderProjectCards({ config, project, snapshot: FIXTURE_SNAPSHOT });
    const html = buildPreviewHtml(files, 'Test <project>');
    expect(html).toContain('Test &lt;project&gt;');
    expect(html).toContain('<img src="/files/cards/hero-dusk.svg"');
    expect(html).not.toContain('Test <project>');

    const handle = await startPreviewServer({ files, title: 'Test project', port: 0 });
    try {
      const page = await fetch(handle.url);
      expect(page.status).toBe(200);
      expect(await page.text()).toContain('Nocturne preview');
      const svg = await fetch(`${handle.url}files/cards/hero-paper.svg`);
      expect(svg.status).toBe(200);
      expect(svg.headers.get('content-type')).toContain('image/svg+xml');
      expect(await svg.text()).toContain('<svg');
      const missing = await fetch(`${handle.url}files/cards/nope.svg`);
      expect(missing.status).toBe(404);
      const post = await fetch(handle.url, { method: 'POST' });
      expect(post.status).toBe(405);
    } finally {
      await handle.close();
    }
  });
});

describe('cards config types', () => {
  it('keeps the public config shape usable from TypeScript', () => {
    const config: CardsConfig = parseCardsConfig(makeConfig());
    expect(config.version).toBe(1);
  });
});
