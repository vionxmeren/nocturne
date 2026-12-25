import type { ThemeName } from './types.js';

export type CardsActionMode = 'direct' | 'pr';

export interface CardsConfigCard {
  name: string;
  slug: string;
  themes: ThemeName[];
  fonts: 'embedded' | 'system';
}

export interface CardsConfigInput {
  project?: string;
  out?: string;
  mode?: CardsActionMode;
  base?: string;
  branch?: string | null;
  cards: CardsConfigCard[];
}

export interface CardsConfig {
  version: 1;
  project: string;
  out: string;
  mode: CardsActionMode;
  base: string;
  branch: string | null;
  cards: CardsConfigCard[];
}

export interface CardsWorkflowOptions {
  mode: CardsActionMode;
  out?: string;
  configPath?: string;
  projectPath?: string;
  actionRef?: string;
}

export const DEFAULT_ACTION_REF = 'vionxmeren/nocturne@v1';
export const DEFAULT_CONFIG_PATH = 'cards.config.json';
export const DEFAULT_PROJECT_PATH = 'cards.nocturne.json';
export const DEFAULT_OUT_DIR = 'cards';
export const DEFAULT_PR_BRANCH = 'feature/cards-update';
// Pinned to the same actions/checkout release used by Nocturne workflows.
export const PINNED_CHECKOUT_ACTION = 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1';

function cleanPath(value: string | undefined, fallback: string): string {
  const trimmed = (value ?? '').trim().replace(/^\.?\/+/, '').replace(/\/+$/, '');
  return trimmed || fallback;
}

function quoteYaml(value: string): string {
  return JSON.stringify(value);
}

/** Builds the cards.config.json document shared by the editor, CLI and Action. */
export function buildCardsConfig(input: CardsConfigInput): CardsConfig {
  const mode: CardsActionMode = input.mode === 'direct' ? 'direct' : 'pr';
  const branch = mode === 'pr' ? (input.branch ?? '').trim() || DEFAULT_PR_BRANCH : null;
  return {
    version: 1,
    project: cleanPath(input.project, DEFAULT_PROJECT_PATH),
    out: cleanPath(input.out, DEFAULT_OUT_DIR),
    mode,
    base: (input.base ?? '').trim(),
    branch,
    cards: input.cards.map((card) => ({
      name: card.name,
      slug: card.slug,
      themes: card.themes.length > 0 ? [...card.themes] : ['dusk', 'paper'],
      fonts: card.fonts === 'system' ? 'system' : 'embedded',
    })),
  };
}

export function serializeCardsConfig(config: CardsConfig): string {
  return `${JSON.stringify(config, null, 2)}\n`;
}

/**
 * Builds the scheduled workflow for the Nocturne Action. Direct mode only needs
 * contents write. Pull request mode also needs pull-requests write, and uses
 * CARDS_TOKEN when present so CI runs on the pull request.
 */
export function buildCardsWorkflow(options: CardsWorkflowOptions): string {
  const mode: CardsActionMode = options.mode === 'direct' ? 'direct' : 'pr';
  const out = cleanPath(options.out, DEFAULT_OUT_DIR);
  const configPath = cleanPath(options.configPath, DEFAULT_CONFIG_PATH);
  const projectPath = cleanPath(options.projectPath, DEFAULT_PROJECT_PATH);
  const actionRef = (options.actionRef ?? '').trim() || DEFAULT_ACTION_REF;
  const token = mode === 'pr' ? '${{ secrets.CARDS_TOKEN || secrets.GITHUB_TOKEN }}' : '${{ secrets.GITHUB_TOKEN }}';
  const permissions = ['  contents: write', ...(mode === 'pr' ? ['  pull-requests: write'] : [])];
  return [
    'name: Refresh cards',
    '',
    'on:',
    '  schedule:',
    '    - cron: "17 6 * * *"',
    '  workflow_dispatch:',
    '  push:',
    '    paths:',
    `      - ${quoteYaml(configPath)}`,
    `      - ${quoteYaml(projectPath)}`,
    '',
    'permissions:',
    ...permissions,
    '',
    'concurrency:',
    '  group: cards-refresh',
    '  cancel-in-progress: false',
    '',
    'jobs:',
    '  cards:',
    '    runs-on: ubuntu-latest',
    '    timeout-minutes: 15',
    '    steps:',
    '      - name: Checkout repository',
    `        uses: ${PINNED_CHECKOUT_ACTION} # v7.0.1`,
    '        with:',
    '          persist-credentials: false',
    '      - name: Refresh cards',
    `        uses: ${quoteYaml(actionRef)}`,
    '        with:',
    `          config: ${quoteYaml(configPath)}`,
    `          out: ${quoteYaml(out)}`,
    `          token: ${quoteYaml(token)}`,
    '',
  ].join('\n');
}
