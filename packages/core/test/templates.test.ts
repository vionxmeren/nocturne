import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
import { parseCardDoc } from '../src/schema.js';
import { renderCard } from '../src/renderCard.js';
import { FIXTURE_DATA } from '../src/data/fixtures.js';
import { TEMPLATES, createStarterProfileProject } from '../src/templates.js';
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

  it('matches the starter hero snapshot', () => {
    const hero = TEMPLATES.find((entry) => entry.id === 'hero')!.build()[0]!;
    expect(renderCard(hero, { dataOverride: FIXTURE_DATA, themeOverride: 'dusk' })).toMatchSnapshot();
  });
});
