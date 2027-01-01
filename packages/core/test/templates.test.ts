import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
import { parseCardDoc } from '../src/schema.js';
import { renderCard } from '../src/renderCard.js';
import { FIXTURE_DATA, FIXTURE_REPOS, FIXTURE_SNAPSHOT } from '../src/data/fixtures.js';
import { generateStarterProject } from '../src/generators.js';
import { TEMPLATES, createRepoDocs, createSectionTitleDocs, createStarterProfileProject, createTileDocs } from '../src/templates.js';
import { contrastRatio, resolveTheme } from '../src/tokens.js';
import type { CardDoc } from '../src/types.js';

const here = dirname(fileURLToPath(import.meta.url));
const templatesDir = join(here, '..', 'templates');

function assertValidSvg(svg: string) {
  const errors: string[] = [];
  const parser = new DOMParser({
    errorHandler: {
      warning: (message: string) => errors.push(message),
      error: (message: string) => errors.push(message),
      fatalError: (message: string) => errors.push(message),
    },
  });
  const document = parser.parseFromString(svg, 'image/svg+xml');
  expect(errors).toEqual([]);
  const root = document.documentElement;
  expect(root?.getAttribute('role')).toBe('img');
  const rootChildren = Array.from(root?.childNodes ?? [])
    .filter((node) => node.nodeType === 1)
    .map((node) => node.nodeName);
  expect(rootChildren.filter((name) => name === 'title')).toHaveLength(1);
  expect(rootChildren.filter((name) => name === 'desc')).toHaveLength(1);
  expect(document.getElementsByTagName('script')).toHaveLength(0);
  expect(svg).not.toMatch(/javascript:/i);
  expect(svg).not.toMatch(/\shref\s*=\s*["'](?!data:image\/)/i);
  expect(svg).not.toMatch(/url\(\s*['"]?(?!#|data:font\/woff2;base64,)/i);
}

describe('templates', () => {
  it('covers all 21 block types', () => {
    const types = new Set<string>();
    for (const entry of TEMPLATES) {
      for (const doc of entry.build()) {
        for (const layer of doc.layers) types.add(layer.type);
      }
    }
    expect([...types].sort()).toEqual(
      [
        'avatar',
        'badge',
        'bar-chart',
        'divider',
        'group',
        'heatmap',
        'icon',
        'identity',
        'language-bar',
        'lines',
        'panel',
        'progress',
        'quote',
        'repo-card',
        'section-title',
        'shape',
        'sparkline',
        'stat',
        'stats-panel',
        'text',
        'tile',
      ].sort(),
    );
  });

  it('renders every template from fixtures within the size budget', () => {
    let count = 0;
    for (const entry of TEMPLATES) {
      for (const doc of entry.build()) {
        const parsed = parseCardDoc(doc);
        const svg = renderCard(parsed, { dataOverride: FIXTURE_DATA });
        assertValidSvg(svg);
        expect(svg.length, `${entry.id}/${doc.name}`).toBeLessThan(160000);
        count += 1;
      }
    }
    expect(count).toBeGreaterThanOrEqual(15);
  });

  it('ships committed JSON templates that validate and render', () => {
    const files = readdirSync(templatesDir).filter((name) => name.endsWith('.json'));
    expect(files.length).toBe(19);
    for (const file of files) {
      const raw = JSON.parse(readFileSync(join(templatesDir, file), 'utf8'));
      const doc = parseCardDoc(raw) as CardDoc;
      const svg = renderCard(doc, { dataOverride: FIXTURE_DATA });
      assertValidSvg(svg);
    }
    const project = createStarterProfileProject();
    expect(project.cards).toHaveLength(11);
    expect(project.cards.map((doc) => doc.name)).toEqual([
      'hero',
      'build',
      'brand',
      'learn',
      'stats-panel',
      'activity',
      'heatmap',
      'title-dark',
      'repo-1',
      'repo-2',
      'repo-3',
    ]);
    for (const doc of project.cards) {
      assertValidSvg(renderCard(doc, { dataOverride: FIXTURE_DATA }));
    }
    const committed = JSON.parse(readFileSync(join(templatesDir, 'projects', 'starter-profile.json'), 'utf8'));
    expect(committed.cards).toHaveLength(11);
    expect(committed.theme).toBe('dusk');
  });

  it('binds real fixture data into repo, activity, heatmap and stats templates', () => {
    const repo = TEMPLATES.find((entry) => entry.id === 'repo-data-analytics-core')!.build()[0]!;
    const repoSvg = renderCard(repo, { dataOverride: FIXTURE_DATA });
    expect(repoSvg).toContain('data-analytics-core');
    expect(repoSvg).toContain('TypeScript');

    const activity = TEMPLATES.find((entry) => entry.id === 'activity')!.build()[0]!;
    const activitySvg = renderCard(activity, { dataOverride: FIXTURE_DATA });
    expect(activitySvg).toContain('>Jan<');
    expect(activitySvg).toContain('CURRENT STREAK');

    const heatmap = TEMPLATES.find((entry) => entry.id === 'heatmap')!.build()[0]!;
    const heatmapSvg = renderCard(heatmap, { dataOverride: FIXTURE_DATA });
    expect((heatmapSvg.match(/<title>/g) ?? []).length).toBeGreaterThan(360);

    const stats = TEMPLATES.find((entry) => entry.id === 'stats-panel')!.build()[0]!;
    const statsSvg = renderCard(stats, { dataOverride: FIXTURE_DATA });
    expect(statsSvg).toContain('Contribution summary');
    expect(statsSvg).not.toContain('NaN');
  });

  it('keeps section title dark and light variants structurally aligned', () => {
    const [dark, light] = TEMPLATES.filter((entry) => entry.id.startsWith('title-')).map((entry) => entry.build()[0]!);
    const darkSvg = renderCard(dark!, { dataOverride: FIXTURE_DATA });
    const lightSvg = renderCard(light!, { dataOverride: FIXTURE_DATA });
    const strip = (svg: string) => svg.replace(/#[0-9a-fA-F]{6}/g, '#COLOR');
    expect(strip(lightSvg)).not.toBe(strip(darkSvg));
    expect(lightSvg).toContain('#ECECF8');
    expect(darkSvg).toContain('#13131E');
  });

  it('backs tile templates with their own fill so the entrance never flashes the canvas background', () => {
    for (const id of ['build', 'brand', 'learn']) {
      const doc = TEMPLATES.find((entry) => entry.id === id)!.build()[0]!;
      const tile = doc.layers[0]!;
      expect(tile.type).toBe('tile');
      if (tile.type !== 'tile') throw new Error('expected tile layer');
      expect(doc.canvas.background, id).toBe(tile.props.color);
      expect(doc.layers.every((layer) => layer.motion?.tracks.length === 3), id).toBe(true);
      for (const theme of ['dusk', 'paper'] as const) {
        const fill = resolveTheme(theme).color(String(tile.props.color));
        const backgroundRect = new RegExp(`<rect x="0" y="0" width="[^"]+" height="222" rx="0" fill="${fill}"/>`);
        const svg = renderCard(doc, { themeOverride: theme, dataOverride: FIXTURE_DATA });
        assertValidSvg(svg);
        expect(svg, `${id}/${theme}`).toMatch(backgroundRect);
        expect(svg, `${id}/${theme}`).toContain('translateY(22px)');
        expect(svg, `${id}/${theme}`).toContain('scale(0.92)');
        expect(svg, `${id}/${theme}`).toContain('transform-origin: 146.67px 111px; transform-box: view-box;');
        expect(svg, `${id}/${theme}`).not.toContain('transform-box: fill-box;');
        const sheen = /<rect class="[^"]+-sheen" x="([^"]+)" y="0" width="([^"]+)"/.exec(svg);
        expect(sheen, `${id}/${theme}`).not.toBeNull();
        const sheenLeft = Number(sheen![1]);
        const sheenWidth = Number(sheen![2]);
        expect(sheenLeft, `${id}/${theme}`).toBeGreaterThanOrEqual(0);
        expect(sheenLeft + sheenWidth, `${id}/${theme}`).toBeLessThanOrEqual(doc.canvas.width);
        const staticSvg = renderCard(doc, { themeOverride: theme, static: true, dataOverride: FIXTURE_DATA });
        assertValidSvg(staticSvg);
        expect(staticSvg, `${id}/${theme}`).toMatch(backgroundRect);
        expect(staticSvg, `${id}/${theme}`).not.toContain('@keyframes');
        expect(svg, `${id}/${theme}`).toContain(`-tile-sheen-kf ${doc.timeline!.duration}s linear 0s infinite both;`);
      }
    }
  });

  it('renders the metric triptych with poster indexes, serif labels and AA copy in both themes', () => {
    const indexes = ['01', '02', '03'];
    const labels = ['Repositories', 'Stars', 'Followers'];
    createTileDocs().forEach((doc, index) => {
      const tile = doc.layers[0]!;
      if (tile.type !== 'tile') throw new Error('expected tile layer');
      expect(tile.props).toMatchObject({ variant: 'solid', index: indexes[index], label: labels[index], radius: 0 });
      expect(tile.props.arrow).toBe(true);
      for (const theme of ['dusk', 'paper'] as const) {
        const svg = renderCard(doc, { themeOverride: theme, dataOverride: FIXTURE_DATA });
        assertValidSvg(svg);
        expect(svg, `${doc.name}/${theme}`).toContain(`>${indexes[index]}<`);
        expect(svg, `${doc.name}/${theme}`).toContain(`>${labels[index]}<`);
        const fill = resolveTheme(theme).color(String(tile.props.color));
        for (const text of [labels[index]!, tile.props.blurb!]) {
          const match = new RegExp(`<text[^>]*fill="(#[0-9A-F]{6})"[^>]*>${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<`).exec(svg);
          expect(match, `${doc.name}/${theme} ${text}`).not.toBeNull();
          expect(contrastRatio(match![1]!, fill), `${doc.name}/${theme} ${text}`).toBeGreaterThanOrEqual(4.5);
        }
        expect(svg, `${doc.name}/${theme}`).toContain(`fill="${fill}" stroke="${fill}"`);
      }
    });
  });

  it('renders all six repository cards as flat editorial catalog cards', () => {
    const docs = createRepoDocs();
    expect(docs).toHaveLength(6);
    docs.forEach((doc, index) => {
      expect(doc.canvas.radius).toBe(0);
      const layer = doc.layers[0]!;
      expect(layer.type).toBe('repo-card');
      if (layer.type !== 'repo-card') throw new Error('expected repo-card layer');
      expect(layer.bind).toMatchObject({
        name: `github.repos.${index}.name`,
        description: `github.repos.${index}.description`,
        language: `github.repos.${index}.language`,
        stars: `github.repos.${index}.stars`,
        forks: `github.repos.${index}.forks`,
      });
      const repo = FIXTURE_REPOS[index]!;
      for (const theme of ['dusk', 'paper'] as const) {
        const svg = renderCard(doc, { themeOverride: theme, dataOverride: FIXTURE_DATA });
        assertValidSvg(svg);
        expect(svg, `${doc.name}/${theme}`).toContain(`>${repo.name}<`);
        expect(svg, `${doc.name}/${theme}`).toContain(`>${repo.language}<`);
        expect(svg, `${doc.name}/${theme}`).toContain(`>${repo.stars}<`);
        expect(svg, `${doc.name}/${theme}`).toContain(`${repo.forks} forks`);
        expect(svg, `${doc.name}/${theme}`).toContain('height="3"');
        expect(svg, `${doc.name}/${theme}`).not.toContain('rx="14"');
      }
    });
  });

  it('renders the stats panel as a magazine infographic without boxed panels', () => {
    const statsDoc = TEMPLATES.find((entry) => entry.id === 'stats-panel')!.build()[0]!;
    expect(statsDoc.canvas.radius).toBe(0);
    const stats = statsDoc.layers.find((layer) => layer.id === 'stats')!;
    expect(stats.type).toBe('stats-panel');
    expect(stats).toMatchObject({ x: 0, y: 0, w: 880, h: 196 });
    for (const theme of ['dusk', 'paper'] as const) {
      const svg = renderCard(statsDoc, { themeOverride: theme, dataOverride: FIXTURE_DATA });
      assertValidSvg(svg);
      expect(svg, theme).toContain('>936<');
      expect(svg, theme).toContain('font-size="92"');
      expect(svg, theme).toContain('>CURRENT STREAK<');
      expect(svg, theme).toContain('>ACTIVE DAYS<');
      expect(svg, theme).toContain('>BEST DAY<');
      expect(svg, theme).toContain('>Contribution summary<');
      expect(svg, theme).toContain('>Active days goal<');
      expect(svg, theme).toContain('Days with at least one contribution.');
      expect(svg, theme).not.toContain('rx="14"');
      expect(svg, theme).not.toContain('NaN');
    }
  });

  it('renders bold typographic section dividers with running head and accent baseline', () => {
    const [dark, light] = createSectionTitleDocs();
    expect(dark!.canvas.radius).toBe(0);
    expect(light!.canvas.radius).toBe(0);
    for (const [doc, ground] of [
      [dark!, '#13131E'],
      [light!, '#ECECF8'],
    ] as const) {
      const own = renderCard(doc);
      assertValidSvg(own);
      expect(own, doc.name).toContain(`fill="${ground}"`);
      for (const theme of ['dusk', 'paper'] as const) {
        const svg = renderCard(doc, { themeOverride: theme });
        assertValidSvg(svg);
        expect(svg, `${doc.name}/${theme}`).toContain('>01<');
        expect(svg, `${doc.name}/${theme}`).toContain('>PROJECTS<');
        expect(svg, `${doc.name}/${theme}`).toContain('>Selected</tspan>');
        expect(svg, `${doc.name}/${theme}`).toContain('font-size="44"');
        expect(svg, `${doc.name}/${theme}`).toContain('y="62" width="792" height="2"');
        expect(svg, `${doc.name}/${theme}`).toContain('stroke-width="1"');
      }
    }
    const longTitle = {
      ...dark!,
      layers: [{ ...dark!.layers[0]!, props: { title: 'Selected work and long-form field notes from the studio', accent: 'archive', index: '07', subtitle: 'Projects' } }],
    } as CardDoc;
    const longSvg = renderCard(longTitle);
    assertValidSvg(longSvg);
    const size = Number(/<text x="[^"]+" y="[^"]+" font-family="Fraunces[^"]*" font-size="([^"]+)" font-weight="500"/.exec(longSvg)?.[1]);
    expect(size).toBeGreaterThanOrEqual(16);
    expect(size).toBeLessThan(44);
  });

  it('renders the editorial version panel in both themes', () => {
    const editorial = TEMPLATES.find((entry) => entry.id === 'editorial')!.build()[0]!;
    const panel = editorial.layers.find((layer) => layer.id === 'side-panel')!;
    expect(panel.type).toBe('panel');
    if (panel.type !== 'panel') throw new Error('expected panel layer');
    expect(panel.x).toBe(616);
    expect(panel.y).toBe(252);
    expect(panel.w).toBe(220);
    expect(panel.h).toBe(148);
    expect(panel.props).toMatchObject({
      variant: 'soft',
      eyebrow: 'Version',
      title: 'v1.0.0',
      caption: 'Nocturne field notes',
      radius: 16,
    });
    for (const theme of ['dusk', 'paper'] as const) {
      const svg = renderCard(editorial, { themeOverride: theme, dataOverride: FIXTURE_DATA });
      assertValidSvg(svg);
      expect(svg, theme).toContain('>VERSION<');
      expect(svg, theme).toContain('>v1.0.0<');
      expect(svg, theme).toContain('>Nocturne field notes<');
      expect(svg, theme).not.toContain('Quiet type, lots of air.');
      expect(svg, theme).toContain('rx="16"');
    }
  });

  it('sets the hero cover with a stacked masthead and a contrast-safe accent field', () => {
    const hero = TEMPLATES.find((entry) => entry.id === 'hero')!.build()[0]!;
    expect(hero.canvas.radius).toBe(0);
    const identity = hero.layers.find((layer) => layer.id === 'identity')!;
    expect(identity.type).toBe('identity');
    if (identity.type !== 'identity') throw new Error('expected identity layer');
    expect(identity.props).toMatchObject({ layout: 'stacked', first: 'Ada', last: 'Lovelace' });
    expect(identity.props.size).toBeUndefined();
    const field = hero.layers.find((layer) => layer.id === 'cover-field')!;
    expect(field.type).toBe('group');
    expect(field.motion?.tracks.some((track) => track.property === 'x')).toBe(true);
    for (const theme of ['dusk', 'paper'] as const) {
      const resolved = resolveTheme(theme);
      const svg = renderCard(hero, { themeOverride: theme, dataOverride: FIXTURE_DATA });
      assertValidSvg(svg);
      const accent = resolved.color('accent');
      const ink = resolved.color('onAccent');
      expect(svg, theme).toContain(`fill="${accent}"`);
      expect(svg, theme).toContain(`fill="${ink}"`);
      expect(contrastRatio(ink, accent), theme).toBeGreaterThanOrEqual(4.5);
      expect(svg, theme).toMatch(/<tspan x="0" y="[^"]+" font-style="italic" fill="url\(#[^)]+\)">Lovelace<\/tspan>/);
      expect(svg, theme).toContain('Cards that compose themselves.');
    }
    const staticSvg = renderCard(hero, { themeOverride: 'dusk', dataOverride: FIXTURE_DATA, static: true });
    expect(staticSvg).not.toContain('@keyframes');
  });

  it('fits a long stacked identity name inside its layer width', () => {
    const snapshot = {
      ...FIXTURE_SNAPSHOT,
      user: { ...FIXTURE_SNAPSHOT.user, login: 'grace', name: 'Grace Brewster Murray Hopper' },
    };
    const project = generateStarterProject(snapshot, {
      theme: 'dusk',
      density: 'comfortable',
      cardSet: 'compact',
      template: 'starter',
      seed: 2,
    });
    const hero = project.cards[0]!;
    const svg = renderCard(hero, { themeOverride: 'dusk', dataOverride: { github: snapshot } });
    assertValidSvg(svg);
    expect(svg).toContain('>Grace Brewster Murray</tspan>');
    expect(svg).toContain('>Hopper</tspan>');
    expect(svg).not.toMatch(/Hopper\s+Hopper/);
    const nameSize = Number(/<text x="0" y="[^"]+" font-family="Fraunces[^"]*" font-size="([^"]+)" font-weight="500" fill="#DDDDF5"><tspan x="0"/.exec(svg)?.[1]);
    expect(nameSize).toBeGreaterThan(26);
    expect(nameSize).toBeLessThan(112);
  });

  it('clamps identity bio lines to the space above the footer', () => {
    const hero = TEMPLATES.find((entry) => entry.id === 'hero')!.build()[0]!;
    const longBio = {
      ...FIXTURE_DATA,
      github: {
        ...FIXTURE_DATA.github,
        user: { ...FIXTURE_DATA.github.user, bio: 'インフラストラクチャと機械学習に取り組む創業者。バイオミメティクス、フォトニクス、量子コンピューティング、バイオフィジックスに関心がある。' },
      },
    };
    const svg = renderCard(hero, { themeOverride: 'dusk', dataOverride: longBio });
    assertValidSvg(svg);
    const bioLines = Array.from(svg.matchAll(/<text x="0" y="([^"]+)" font-family="Inter[^"]*" font-size="15" fill="#8E90B8">([^<]*)<\/text>/g));
    expect(bioLines.length).toBeGreaterThan(0);
    expect(bioLines.length).toBeLessThanOrEqual(2);
    expect(bioLines[bioLines.length - 1]![2]).toMatch(/…$/);
    for (const line of bioLines) expect(Number(line[1])).toBeLessThan(316 - 16);
  });

  it('sets the ascii portrait as a poster plate with stacked name and onAccent halftone', () => {
    const portrait = TEMPLATES.find((entry) => entry.id === 'ascii-portrait')!.build()[0]!;
    expect(portrait.canvas.radius).toBe(0);
    expect(portrait.layers.some((layer) => layer.type === 'badge')).toBe(false);
    const panel = portrait.layers.find((layer) => layer.id === 'portrait-panel')!;
    expect(panel.type).toBe('group');
    expect(panel.motion?.tracks.some((track) => track.property === 'x')).toBe(true);
    const identity = portrait.layers.find((layer) => layer.id === 'identity')!;
    expect(identity.type === 'identity' && identity.props).toMatchObject({ layout: 'stacked', size: 96, first: 'Ada', last: 'Lovelace' });
    for (const theme of ['dusk', 'paper'] as const) {
      const resolved = resolveTheme(theme);
      const svg = renderCard(portrait, { themeOverride: theme, dataOverride: FIXTURE_DATA });
      assertValidSvg(svg);
      const accent = resolved.color('accent');
      const ink = resolved.color('onAccent');
      expect(svg, theme).toContain(`fill="${accent}"`);
      expect(svg, theme).toContain(`fill="${ink}"`);
      expect(contrastRatio(ink, accent), theme).toBeGreaterThanOrEqual(4.5);
      expect(svg, theme).toContain('>FIG. 01<');
      expect(svg, theme).toContain('>HALFTONE IN MONOSPACE<');
      expect(svg, theme).toMatch(/<tspan x="0" y="[^"]+" font-style="italic" fill="url\(#[^)]+\)">Lovelace<\/tspan>/);
      expect(svg, theme).toContain('>PROFILE IN TYPE<');
    }
  });

  it('renders the language mix as a designed data line with a percent-first aligned legend', () => {
    const doc = TEMPLATES.find((entry) => entry.id === 'languages')!.build()[0]!;
    expect(doc.canvas.radius).toBe(0);
    const bar = doc.layers.find((layer) => layer.id === 'bar')!;
    expect(bar).toMatchObject({ type: 'language-bar', x: 44, y: 0, w: 792, h: 168 });
    expect(bar.bind).toEqual({ languages: 'github.languages' });
    for (const theme of ['dusk', 'paper'] as const) {
      const svg = renderCard(doc, { themeOverride: theme, dataOverride: FIXTURE_DATA });
      assertValidSvg(svg);
      expect(svg, theme).toContain('>Language mix<');
      expect(svg, theme).toContain('>LANGUAGES BY SHARE<');
      expect(svg, theme).toContain('>33%<');
      expect(svg, theme).toContain('>17%<');
      for (const name of ['TypeScript', 'Python', 'Rust', 'JavaScript']) expect(svg, `${theme} ${name}`).toContain(`>${name}<`);
      expect((svg.match(/<rect x="[^"]+" y="58" width="[^"]+" height="14"/g) ?? []).length, theme).toBe(4);
      expect(svg, theme).toContain('<line x1="0" y1="84"');
      // The first legend entry starts at the left edge and the third under the third segment start.
      expect(svg, theme).toMatch(/<text x="0" y="120" font-family="Fraunces[^"]*" font-size="24" font-weight="500" fill="#[0-9A-F]{6}">33%<\/text>/);
    }
  });

  it('keeps the blank template as a clean empty 880 x 300 canvas', () => {
    const blank = TEMPLATES.find((entry) => entry.id === 'blank')!.build()[0]!;
    expect(blank.layers).toEqual([]);
    expect(blank.canvas).toMatchObject({ width: 880, height: 300 });
    expect(blank.timeline).toEqual({ duration: 2.0, loop: false });
    for (const theme of ['dusk', 'paper'] as const) {
      const svg = renderCard(blank, { themeOverride: theme });
      assertValidSvg(svg);
      expect(svg, theme).toContain('width="880" height="300"');
      expect(svg, theme).not.toContain('data-layer=');
    }
  });

  it('matches the starter hero snapshot', () => {
    const hero = TEMPLATES.find((entry) => entry.id === 'hero')!.build()[0]!;
    expect(renderCard(hero, { dataOverride: FIXTURE_DATA, themeOverride: 'dusk' })).toMatchSnapshot();
  });
});
