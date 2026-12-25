import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ACTION_REF,
  PINNED_CHECKOUT_ACTION,
  buildCardsConfig,
  buildCardsWorkflow,
  serializeCardsConfig,
} from '../src/index.js';

describe('cards config and workflow generator', () => {
  it('builds a pull request config with a default head branch', () => {
    const config = buildCardsConfig({
      mode: 'pr',
      base: 'development',
      cards: [
        { name: 'Hero', slug: 'hero', themes: ['dusk', 'paper'], fonts: 'embedded' },
        { name: 'Stats', slug: 'stats', themes: ['dusk'], fonts: 'system' },
      ],
    });
    expect(config).toEqual({
      version: 1,
      project: 'cards.nocturne.json',
      out: 'cards',
      mode: 'pr',
      base: 'development',
      branch: 'feature/cards-update',
      cards: [
        { name: 'Hero', slug: 'hero', themes: ['dusk', 'paper'], fonts: 'embedded' },
        { name: 'Stats', slug: 'stats', themes: ['dusk'], fonts: 'system' },
      ],
    });
    const json = serializeCardsConfig(config);
    expect(json.endsWith('\n')).toBe(true);
    expect(JSON.parse(json)).toEqual(config);
  });

  it('normalizes paths and omits the pull request branch in direct mode', () => {
    const direct = buildCardsConfig({
      mode: 'direct',
      base: 'production',
      branch: 'feature/ignored',
      out: '/assets/cards///',
      project: './profile/cards.nocturne.json',
      cards: [],
    });
    expect(direct.mode).toBe('direct');
    expect(direct.branch).toBeNull();
    expect(direct.out).toBe('assets/cards');
    expect(direct.project).toBe('profile/cards.nocturne.json');
    expect(direct.cards[0]).toBeUndefined();
    const fallback = buildCardsConfig({ mode: 'pr', out: '  ', branch: '   ', cards: [] });
    expect(fallback.out).toBe('cards');
    expect(fallback.branch).toBe('feature/cards-update');
    expect(fallback.base).toBe('');
  });

  it('generates a direct workflow with contents write only', () => {
    const yaml = buildCardsWorkflow({ mode: 'direct', out: 'cards' });
    expect(yaml).toContain('name: Refresh cards');
    expect(yaml).toContain('cron: "17 6 * * *"');
    expect(yaml).toContain('workflow_dispatch:');
    expect(yaml).toContain('"cards.config.json"');
    expect(yaml).toContain('"cards.nocturne.json"');
    expect(yaml).toContain('permissions:\n  contents: write\n');
    expect(yaml).not.toContain('pull-requests: write');
    expect(yaml).toContain(PINNED_CHECKOUT_ACTION);
    expect(yaml).toContain('persist-credentials: false');
    expect(yaml).toContain(`uses: "${DEFAULT_ACTION_REF}"`);
    expect(yaml).toContain('config: "cards.config.json"');
    expect(yaml).toContain('out: "cards"');
    expect(yaml).toContain('token: "${{ secrets.GITHUB_TOKEN }}"');
    expect(yaml).not.toContain('CARDS_TOKEN');
    expect(yaml).not.toMatch(/main/);
    expect(yaml).not.toContain('\u2014');
    expect(yaml.endsWith('\n')).toBe(true);
  });

  it('generates a pull request workflow with pull request permissions and CARDS_TOKEN fallback', () => {
    const yaml = buildCardsWorkflow({ mode: 'pr', out: 'profile/cards', configPath: 'config/cards.json', projectPath: 'cards.nocturne.json' });
    expect(yaml).toContain('permissions:\n  contents: write\n  pull-requests: write\n');
    expect(yaml).toContain('config: "config/cards.json"');
    expect(yaml).toContain('out: "profile/cards"');
    expect(yaml).toContain('"config/cards.json"');
    expect(yaml).toContain('token: "${{ secrets.CARDS_TOKEN || secrets.GITHUB_TOKEN }}"');
    expect(yaml).not.toContain('\u2014');
  });

  it('accepts a custom action reference', () => {
    const yaml = buildCardsWorkflow({ mode: 'direct', actionRef: 'example/nocturne@v1' });
    expect(yaml).toContain('uses: "example/nocturne@v1"');
    expect(yaml).not.toContain(DEFAULT_ACTION_REF);
  });
});
