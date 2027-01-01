import { describe, expect, it } from 'vitest';
import { FIXTURE_SNAPSHOT } from '../src/data/fixtures.js';
import { generateStarterProject, STARTER_CARD_SETS, STARTER_DENSITIES, STARTER_TEMPLATES } from '../src/generators.js';
import { remixThemeVariant } from '../src/remix.js';
import { renderCard } from '../src/renderCard.js';
import { parseCardDoc } from '../src/schema.js';
import { createAsciiPortraitDoc } from '../src/templates.js';
import { contrastChecksForTheme } from '../src/tokens.js';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('theme remix', () => {
  it('is deterministic per theme and seed and keeps WCAG AA contrast', () => {
    for (const theme of ['dusk', 'paper'] as const) {
      const a = remixThemeVariant(theme, 1);
      const b = remixThemeVariant(theme, 1);
      const c = remixThemeVariant(theme, 2);
      expect(a).toEqual(b);
      expect(a).not.toEqual(c);
      for (const seed of [0, 1, 2, 3, 4, 5, 18, 99]) {
        const tokens = remixThemeVariant(theme, seed);
        const checks = contrastChecksForTheme({ preset: theme, tokens });
        for (const check of checks) expect(check.passesAA, `${theme}:${seed}:${check.foreground}`).toBe(true);
        for (const value of Object.values(tokens)) expect(value).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
  });
});

describe('starter generator', () => {
  it('builds valid, renderable projects for every combination', () => {
    for (const template of STARTER_TEMPLATES) {
      for (const density of STARTER_DENSITIES) {
        for (const cardSet of STARTER_CARD_SETS) {
          for (const theme of ['dusk', 'paper'] as const) {
            const project = generateStarterProject(FIXTURE_SNAPSHOT, { theme, density, cardSet, template, seed: 7 });
            expect(project.theme).toBe(theme);
            expect(project.cards.length, `${template}/${cardSet}`).toBeGreaterThanOrEqual(cardSet === 'compact' ? 6 : 9);
            const names = new Set<string>();
            for (const doc of project.cards) {
              expect(names.has(doc.name), doc.name).toBe(false);
              names.add(doc.name);
              expect(() => parseCardDoc(doc), `${template}/${density}/${cardSet}/${doc.name}`).not.toThrow();
              const svg = renderCard(doc, { dataOverride: { github: FIXTURE_SNAPSHOT }, themeOverride: theme });
              expect(svg).toContain('<svg');
              expect(svg.length).toBeLessThan(160000);
            }
          }
        }
      }
    }
  });

  it('is deterministic per username and seed', () => {
    const options = { theme: 'dusk' as const, density: 'comfortable' as const, cardSet: 'full' as const, template: 'starter' as const, seed: 4 };
    const first = generateStarterProject(FIXTURE_SNAPSHOT, options);
    const second = generateStarterProject(FIXTURE_SNAPSHOT, options);
    expect(first).toEqual(second);
    const otherSeed = generateStarterProject(FIXTURE_SNAPSHOT, { ...options, seed: 5 });
    expect(JSON.stringify(first)).not.toBe(JSON.stringify(otherSeed));
    const otherUser = generateStarterProject(
      { ...FIXTURE_SNAPSHOT, user: { ...FIXTURE_SNAPSHOT.user, login: 'grace', name: 'Grace Hopper' } },
      options,
    );
    expect(JSON.stringify(first)).not.toBe(JSON.stringify(otherUser));
  });

  it('switches card sets and density heights', () => {
    const base = { theme: 'dusk' as const, density: 'comfortable' as const, template: 'starter' as const, seed: 1 };
    expect(generateStarterProject(FIXTURE_SNAPSHOT, { ...base, cardSet: 'compact' }).cards.map((card) => card.name)).toEqual([
      'hero',
      'build',
      'brand',
      'learn',
      'stats-panel',
      'activity',
    ]);
    const essential = generateStarterProject(FIXTURE_SNAPSHOT, { ...base, cardSet: 'essential' });
    expect(essential.cards.map((card) => card.name)).toEqual([
      'hero',
      'build',
      'brand',
      'learn',
      'title-dark',
      'repo-1',
      'repo-2',
      'repo-3',
      'stats-panel',
    ]);
    expect(essential.cards.map((card) => card.name)).not.toContain('heatmap');
    const full = generateStarterProject(FIXTURE_SNAPSHOT, { ...base, cardSet: 'full' });
    expect(full.cards.map((card) => card.name)).toEqual([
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
      'languages',
    ]);
    const compact = generateStarterProject(FIXTURE_SNAPSHOT, { ...base, density: 'compact', cardSet: 'full' });
    const comfortable = generateStarterProject(FIXTURE_SNAPSHOT, { ...base, density: 'comfortable', cardSet: 'full' });
    expect(compact.cards.find((card) => card.name === 'hero')!.canvas.height).toBeLessThan(
      comfortable.cards.find((card) => card.name === 'hero')!.canvas.height,
    );
    expect(compact.cards.find((card) => card.name === 'hero')!.canvas.height).toBeGreaterThanOrEqual(400);
  });

  it('keeps full-bleed tile backgrounds matched to their recolored fill', () => {
    const colors = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const project = generateStarterProject(FIXTURE_SNAPSHOT, {
        theme: 'dusk',
        density: 'comfortable',
        cardSet: 'compact',
        template: 'starter',
        seed,
      });
      for (const card of project.cards) {
        const tile = card.layers.find((layer) => layer.type === 'tile');
        if (!tile || tile.type !== 'tile') continue;
        expect(card.canvas.background, `${card.name}/${seed}`).toBe(tile.props.color);
        colors.add(String(tile.props.color));
      }
    }
    expect(colors.size).toBeGreaterThan(1);
  });

  it('uses a safe avatar only for the portrait template', () => {
    const options = { theme: 'dusk' as const, density: 'comfortable' as const, cardSet: 'compact' as const, seed: 1, avatarDataUrl: PNG };
    const portrait = generateStarterProject(FIXTURE_SNAPSHOT, { ...options, template: 'portrait' });
    const hero = portrait.cards.find((card) => card.name === 'hero')!;
    expect(hero.assets?.avatar).toBe(PNG);
    const avatar = hero.layers.find((layer) => layer.type === 'avatar')!;
    expect(avatar.type === 'avatar' ? avatar.props.mode : '').toBe('image');
    expect(renderCard(hero, { dataOverride: { github: FIXTURE_SNAPSHOT } })).toContain('data:image/png;base64');

    const starter = generateStarterProject(FIXTURE_SNAPSHOT, { ...options, template: 'starter' });
    const starterHero = starter.cards.find((card) => card.name === 'hero')!;
    expect(starterHero.assets).toBeUndefined();
    expect(starterHero.layers.find((layer) => layer.type === 'avatar')?.type).toBe('avatar');
    const unsafe = generateStarterProject(FIXTURE_SNAPSHOT, { ...options, template: 'portrait', avatarDataUrl: 'https://example.com/a.png' });
    expect(unsafe.cards[0]!.assets).toBeUndefined();

    const editorial = generateStarterProject(FIXTURE_SNAPSHOT, { ...options, template: 'editorial' });
    expect(editorial.cards[0]!.name).toBe('editorial');
    expect(editorial.name).toBe('Editorial starter');
  });

  it('writes live user and repo literals while keeping data bindings', () => {
    const snapshot = {
      ...FIXTURE_SNAPSHOT,
      user: { ...FIXTURE_SNAPSHOT.user, login: 'grace', name: 'Grace Hopper', bio: 'Compiler builder.', location: 'Arlington', company: 'Navy', blog: 'grace.example' },
      repos: [{ ...FIXTURE_SNAPSHOT.repos[0]!, name: 'compiler', description: 'A tiny compiler.', language: 'C', stars: 99, forks: 7 }],
    };
    const project = generateStarterProject(snapshot, {
      theme: 'dusk',
      density: 'comfortable',
      cardSet: 'essential',
      template: 'starter',
      seed: 2,
    });
    const hero = project.cards.find((card) => card.name === 'hero')!;
    const identity = hero.layers.find((layer) => layer.type === 'identity')!;
    expect(identity.type === 'identity' ? identity.props.first : '').toBe('Grace');
    expect(identity.type === 'identity' ? identity.props.last : '').toBe('Hopper');
    expect(identity.type === 'identity' ? identity.props.handle : '').toBe('grace');
    expect(identity.type === 'identity' ? identity.props.eyebrow : '').toBe('Arlington · Navy');
    expect(identity.bind?.first).toBe('github.user.name');
    const repos = project.cards.filter((card) => card.name.startsWith('repo-'));
    expect(repos).toHaveLength(3);
    const repoLayer = repos[0]!.layers.find((layer) => layer.type === 'repo-card')!;
    expect(repoLayer.type === 'repo-card' ? repoLayer.props.name : '').toBe('compiler');
    expect(repoLayer.bind?.name).toBe('github.repos.0.name');

    const editorial = generateStarterProject(snapshot, {
      theme: 'dusk',
      density: 'comfortable',
      cardSet: 'compact',
      template: 'editorial',
      seed: 2,
    });
    const editorialQuote = editorial.cards[0]!.layers.find((layer) => layer.type === 'quote')!;
    expect(editorialQuote.type === 'quote' ? editorialQuote.props.text : '').toBe('Compiler builder.');
    expect(editorialQuote.bind?.author).toBe('github.user.name');
    expect(editorialQuote.bind?.source).toBe('github.user.login');

    const single = generateStarterProject(
      { ...snapshot, user: { ...snapshot.user, name: 'Ada' } },
      { theme: 'dusk', density: 'comfortable', cardSet: 'compact', template: 'starter', seed: 2 },
    );
    const singleIdentity = single.cards[0]!.layers.find((layer) => layer.type === 'identity')!;
    expect(singleIdentity.type === 'identity' ? singleIdentity.props.first : '').toBe('Ada');
    expect(singleIdentity.type === 'identity' ? singleIdentity.props.last : 'unset').toBeUndefined();
  });

  it('renders bound full names once when the identity also keeps a literal last name', () => {
    const snapshot = {
      ...FIXTURE_SNAPSHOT,
      user: { ...FIXTURE_SNAPSHOT.user, login: 'grace', name: 'Grace Brewster Murray Hopper', bio: 'Compiler builder.' },
    };
    const project = generateStarterProject(snapshot, {
      theme: 'dusk',
      density: 'comfortable',
      cardSet: 'compact',
      template: 'starter',
      seed: 2,
    });
    const hero = project.cards[0]!;
    const heroIdentity = hero.layers.find((layer) => layer.type === 'identity')!;
    expect(heroIdentity.type === 'identity' ? heroIdentity.props.last : '').toBe('Hopper');
    expect(heroIdentity.bind?.first).toBe('github.user.name');
    const svg = renderCard(hero, { dataOverride: { github: snapshot }, themeOverride: 'dusk' });
    expect(svg).toContain('>Grace Brewster Murray</tspan>');
    expect(svg).toContain('>Hopper</tspan>');
    expect(svg).not.toMatch(/Hopper\s+Hopper/);

    // The ASCII portrait template keeps a literal Lovelace and binds the full name.
    const portrait = createAsciiPortraitDoc();
    const fixture = renderCard(portrait, { dataOverride: { github: FIXTURE_SNAPSHOT }, themeOverride: 'dusk' });
    expect(fixture).toContain('>Ada</tspan>');
    expect(fixture).toContain('>Lovelace</tspan>');
    const ada = renderCard(portrait, {
      dataOverride: { github: { ...FIXTURE_SNAPSHOT, user: { ...FIXTURE_SNAPSHOT.user, name: 'Ada Lovelace' } } },
      themeOverride: 'dusk',
    });
    expect(ada).toContain('>Ada</tspan>');
    expect(ada).toContain('>Lovelace</tspan>');
    expect(ada).not.toMatch(/Lovelace\s+Lovelace/);

    // Names that do not end in the literal last name and single-word names stay intact.
    const other = renderCard(portrait, {
      dataOverride: { github: { ...FIXTURE_SNAPSHOT, user: { ...FIXTURE_SNAPSHOT.user, name: 'Grace Hopper' } } },
      themeOverride: 'dusk',
    });
    expect(other).toContain('>Grace Hopper</tspan>');
    expect(other).toContain('>Lovelace</tspan>');
    const single = generateStarterProject(
      { ...snapshot, user: { ...snapshot.user, name: 'Grace' } },
      { theme: 'dusk', density: 'comfortable', cardSet: 'compact', template: 'starter', seed: 2 },
    );
    const singleSvg = renderCard(single.cards[0]!, {
      dataOverride: { github: { ...snapshot, user: { ...snapshot.user, name: 'Grace' } } },
      themeOverride: 'dusk',
    });
    expect(singleSvg).toContain('>Grace</tspan>');
    expect(singleSvg).not.toMatch(/Grace\s+Grace/);
  });
});
