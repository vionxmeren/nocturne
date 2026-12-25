import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { createBlankProject, createProjectFromTemplate, emptyThemeOverrides } from '../src/editor/project';
import {
  buildProjectFiles,
  buildReadmeSnippet,
  cardSlugs,
  formatBytes,
  isValidBranchName,
  normalizeOutDir,
  renderCardFiles,
  renderProjectCardSvg,
  themesForChoice,
  zipFiles,
} from '../src/lib/export';

const settings = { mode: 'pr' as const, base: 'development', branch: 'feature/cards-update', outDir: 'cards' };

describe('card export helpers', () => {
  it('creates unique lowercase card slugs', () => {
    const cards = createBlankProject().cards;
    const names = ['My Card', 'my-card', '!!!', 'Hero'];
    const docs = names.map((name, index) => ({ ...cards[0]!, name, layers: index === 0 ? [] : cards[0]!.layers }));
    expect(cardSlugs(docs)).toEqual(['my-card', 'my-card-2', 'nocturne', 'hero']);
  });

  it('normalizes output folders and validates branches', () => {
    expect(normalizeOutDir('')).toBe('cards');
    expect(normalizeOutDir('/assets/cards///')).toBe('assets/cards');
    expect(normalizeOutDir('./profile/cards/')).toBe('profile/cards');
    expect(normalizeOutDir('assets\\cards')).toBe('assets/cards');
    expect(normalizeOutDir('../outside')).toBe('cards');
    expect(normalizeOutDir('a/../b')).toBe('cards');
    expect(isValidBranchName('feature/cards-update')).toBe(true);
    expect(isValidBranchName('development')).toBe(true);
    expect(isValidBranchName('')).toBe(false);
    expect(isValidBranchName('bad branch')).toBe(false);
    expect(isValidBranchName('feature/..')).toBe(false);
    expect(isValidBranchName('/leading')).toBe(false);
    expect(isValidBranchName('trailing.lock')).toBe(false);
    expect(isValidBranchName('a..b')).toBe(false);
    expect(isValidBranchName('-dash')).toBe(false);
  });

  it('renders Dusk and Paper SVG pairs with the chosen fonts and mode', () => {
    const project = createProjectFromTemplate('hero')!;
    const embedded = renderProjectCardSvg(project, project.cards[0]!, 'dusk', { fonts: 'embedded' });
    const system = renderProjectCardSvg(project, project.cards[0]!, 'dusk', { fonts: 'system' });
    expect(embedded).toContain('<svg');
    expect(embedded).toContain('data:font/woff2;base64,');
    expect(system).not.toContain('data:font/woff2;base64,');
    const animated = renderProjectCardSvg(project, project.cards[0]!, 'dusk', { mode: 'animated', fonts: 'embedded' });
    const still = renderProjectCardSvg(project, project.cards[0]!, 'dusk', { mode: 'static', fonts: 'embedded' });
    expect(animated).not.toBe(still);

    const pair = renderCardFiles(project, [0], { themes: 'both', mode: 'animated', fonts: 'embedded' }, 'profile/cards/');
    expect(pair.map((file) => file.path)).toEqual(['profile/cards/hero-dusk.svg', 'profile/cards/hero-paper.svg']);
    expect(pair[0]!.content).not.toBe(pair[1]!.content);
    expect(pair.every((file) => file.kind === 'svg')).toBe(true);

    const single = renderCardFiles(project, [0], { themes: 'paper', mode: 'static', fonts: 'system' });
    expect(single.map((file) => file.path)).toEqual(['cards/hero-paper.svg']);
    expect(themesForChoice('both')).toEqual(['dusk', 'paper']);
    expect(themesForChoice('dusk')).toEqual(['dusk']);
  });

  it('uses project snapshot data when rendering bound layers', () => {
    const project = createProjectFromTemplate('hero')!;
    const original = renderProjectCardSvg(project, project.cards[0]!, 'dusk', { fonts: 'system' });
    const changed = JSON.parse(JSON.stringify(project));
    changed.github.snapshot.user.name = 'Grace Hopper';
    changed.github.snapshot.user.login = 'grace';
    const updated = renderProjectCardSvg(changed, changed.cards[0]!, 'dusk', { fonts: 'system' });
    expect(updated).not.toBe(original);
    expect(updated).toContain('Grace Hopper');
    expect(original).not.toContain('Grace Hopper');
  });

  it('builds README snippets for theme pairs, single themes and percentage widths', () => {
    const project = createProjectFromTemplate('hero')!;
    project.cards[0]!.name = 'Hero <A & "B">';
    const pair = buildReadmeSnippet(project, [0], { themes: 'both' }, '100%');
    expect(pair).toBe(
      '<picture><source media="(prefers-color-scheme: dark)" srcset="cards/hero-a-b-dusk.svg"><source media="(prefers-color-scheme: light)" srcset="cards/hero-a-b-paper.svg"><img src="cards/hero-a-b-paper.svg" alt="Hero &lt;A &amp; &quot;B&quot;&gt;" width="100%"></picture>',
    );
    const third = buildReadmeSnippet(project, [0], { themes: 'dusk' }, '33.333%', '/profile/cards/');
    expect(third).toBe('<img src="profile/cards/hero-a-b-dusk.svg" alt="Hero &lt;A &amp; &quot;B&quot;&gt;" width="33.333%">');
    expect(third).not.toContain('<picture>');
    expect(third).not.toMatch(/>\s+</);

    const two = JSON.parse(JSON.stringify(project));
    two.cards.push({ ...two.cards[0], name: 'Second' });
    const row = buildReadmeSnippet(two, [0, 1], { themes: 'both' }, '33.333%');
    expect((row.match(/<picture>/g) ?? []).length).toBe(2);
    expect(row).not.toMatch(/>\s+</);
    expect(row).toContain('cards/second-paper.svg');
  });

  it('builds the default project bundle with config, workflow and SVG pairs', () => {
    const project = createProjectFromTemplate('hero')!;
    const files = buildProjectFiles(project, settings);
    expect(files.map((file) => file.path)).toEqual([
      'cards.nocturne.json',
      'cards.config.json',
      '.github/workflows/cards.yml',
      'cards/hero-dusk.svg',
      'cards/hero-paper.svg',
    ]);
    const config = JSON.parse(files.find((file) => file.path === 'cards.config.json')!.content);
    expect(config).toEqual({
      version: 1,
      project: 'cards.nocturne.json',
      out: 'cards',
      mode: 'pr',
      base: 'development',
      branch: 'feature/cards-update',
      cards: [{ name: 'hero', slug: 'hero', themes: ['dusk', 'paper'], fonts: 'embedded' }],
    });
    const workflow = files.find((file) => file.kind === 'workflow')!.content;
    expect(workflow).toContain('uses: "vionxmeren/nocturne@v1"');
    expect(workflow).toContain('pull-requests: write');
    expect(workflow).toContain('out: "cards"');
    expect(workflow).toContain('"cards.nocturne.json"');
    const backup = JSON.parse(files.find((file) => file.kind === 'project')!.content);
    expect(backup.kind).toBe('nocturne-project');
    expect(backup.project.cards).toHaveLength(1);
    for (const svg of files.filter((file) => file.kind === 'svg')) {
      expect(svg.content).toContain('<svg');
      expect(svg.content).not.toContain('<script');
    }
  });

  it('uses direct settings and stores the system font choice in config', () => {
    const project = createProjectFromTemplate('hero')!;
    project.cards[0]!.export = { fonts: 'system' };
    const files = buildProjectFiles(project, { mode: 'direct', base: 'production', branch: 'ignored', outDir: '/assets/cards/' });
    const config = JSON.parse(files.find((file) => file.kind === 'config')!.content);
    expect(config.mode).toBe('direct');
    expect(config.branch).toBeNull();
    expect(config.out).toBe('assets/cards');
    expect(config.cards[0].fonts).toBe('system');
    expect(files.some((file) => file.path === 'assets/cards/hero-dusk.svg')).toBe(true);
    const workflow = files.find((file) => file.kind === 'workflow')!.content;
    expect(workflow).not.toContain('pull-requests: write');
    expect(workflow).toContain('token: "${{ secrets.GITHUB_TOKEN }}"');
    expect(workflow).toContain('out: "assets/cards"');
  });

  it('zips the bundle with the exact expected files', () => {
    const project = createProjectFromTemplate('hero')!;
    const files = buildProjectFiles(project, settings);
    const zipped = zipFiles(files);
    const unpacked = unzipSync(zipped);
    expect(Object.keys(unpacked).sort()).toEqual(files.map((file) => file.path).sort());
    for (const file of files) {
      expect(strFromU8(unpacked[file.path]!)).toBe(file.content);
    }
  });

  it('formats byte sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.00 MB');
  });

  it('keeps theme overrides intact in exported renders', () => {
    const project = createBlankProject('Empty');
    project.themeOverrides = { dusk: { iris: '#00FF00' }, paper: { violet: '#112233' } };
    expect(emptyThemeOverrides()).toEqual({ dusk: {}, paper: {} });
    const projectWithText = createProjectFromTemplate('hero')!;
    projectWithText.themeOverrides = project.themeOverrides;
    const custom = renderProjectCardSvg(projectWithText, projectWithText.cards[0]!, 'dusk', { fonts: 'system' });
    const preset = renderProjectCardSvg(projectWithText, projectWithText.cards[0]!, 'paper', { fonts: 'system' });
    expect(custom).toContain('#00FF00');
    expect(preset).toContain('#112233');
  });
});
