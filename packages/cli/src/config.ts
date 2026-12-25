import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import {
  DEFAULT_OUT_DIR,
  DEFAULT_PR_BRANCH,
  validateCardDoc,
  type CardDoc,
  type GitHubSnapshot,
  type ThemeName,
} from '@nocturne/core';
import { NocturneError } from './errors.js';

export type CardsActionMode = 'direct' | 'pr';

export interface CardsConfigCard {
  name: string;
  slug: string;
  themes: ThemeName[];
  fonts: 'embedded' | 'system';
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

export interface ThemeOverrides {
  dusk: Record<string, string>;
  paper: Record<string, string>;
}

export interface LoadedProject {
  name: string;
  cards: CardDoc[];
  github: {
    username: string;
    snapshot?: GitHubSnapshot;
  };
  themeOverrides: ThemeOverrides;
}

export interface LoadedConfig {
  config: CardsConfig;
  configPath: string;
  baseDir: string;
  projectPath: string;
  outDir: string;
  outPath: string;
}

export interface ConfigOverrides {
  out?: string;
  mode?: CardsActionMode;
  base?: string;
  branch?: string;
}

const SAFE_COLOR_RE =
  /^(?:[a-zA-Z][a-zA-Z0-9-]*|#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgb|rgba|hsl|hsla)\([^);]*\))$/;

export const THEME_TOKEN_KEYS: Record<ThemeName, string[]> = {
  dusk: ['void', 'ink', 'dusk', 'plum', 'orchid', 'iris', 'lilac', 'mist', 'fog'],
  paper: ['paper', 'cloud', 'line', 'graphite', 'haze', 'violet', 'iris-lt', 'lilac'],
};

const slugSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'Slug must use lowercase letters, digits and hyphens');

const cardsConfigSchema = z.object({
  version: z.literal(1),
  project: z.string().min(1),
  out: z.string().min(1).optional(),
  mode: z.enum(['direct', 'pr']).optional(),
  base: z.string().optional(),
  branch: z.string().nullable().optional(),
  cards: z
    .array(
      z.object({
        name: z.string().min(1),
        slug: slugSchema,
        themes: z.array(z.enum(['dusk', 'paper'])).min(1).optional(),
        fonts: z.enum(['embedded', 'system']).optional(),
      }),
    )
    .min(1),
});

/** Rejects absolute paths and parent traversal, then returns a clean POSIX path. */
export function sanitizeRepoPath(value: string, label: string): string {
  const raw = value.trim().replace(/\\/g, '/');
  if (!raw) throw new NocturneError('config_invalid', `${label} cannot be empty`);
  if (raw.startsWith('/') || /^[A-Za-z]:/.test(raw) || raw.includes('\0')) {
    throw new NocturneError('config_invalid', `${label} must be a relative path inside the repository`);
  }
  const parts: string[] = [];
  for (const part of raw.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') throw new NocturneError('config_invalid', `${label} cannot contain .. segments`);
    parts.push(part);
  }
  if (parts.length === 0) throw new NocturneError('config_invalid', `${label} cannot be empty`);
  return parts.join('/');
}

export function isValidBranchName(value: string): boolean {
  const branch = value.trim();
  if (!branch || branch.length > 200) return false;
  if (branch.startsWith('/') || branch.endsWith('/') || branch.endsWith('.lock') || branch.includes('..')) return false;
  if (branch.startsWith('-') || branch.endsWith('.') || branch.includes('//') || branch.includes('@{')) return false;
  return !/[\s~^:?*[\\\]\x00-\x1f]/.test(branch);
}

export function normalizeOutDir(value: string | undefined): string {
  if (!value || !value.trim()) return DEFAULT_OUT_DIR;
  return sanitizeRepoPath(value, 'Output folder');
}

/** Validates a cards.config.json document and applies CLI or Action overrides. */
export function parseCardsConfig(raw: unknown, overrides: ConfigOverrides = {}): CardsConfig {
  const parsed = cardsConfigSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
    throw new NocturneError('config_invalid', `Invalid cards config: ${where}${issue?.message ?? 'invalid document'}`);
  }
  const data = parsed.data;
  const project = sanitizeRepoPath(data.project, 'Project path');
  const out = normalizeOutDir(overrides.out?.trim() || data.out || DEFAULT_OUT_DIR);
  const mode: CardsActionMode = overrides.mode ?? data.mode ?? 'pr';
  const base = (overrides.base ?? data.base ?? '').trim();
  const rawBranch = overrides.branch ?? data.branch ?? '';
  const branch = mode === 'pr' ? rawBranch.trim() || DEFAULT_PR_BRANCH : null;
  if (mode === 'pr') {
    if (!isValidBranchName(branch!)) throw new NocturneError('branch_invalid', `Invalid pull request branch: ${branch}`);
    if (base && base === branch) {
      throw new NocturneError('same_branch', 'The pull request branch must differ from the base branch');
    }
  } else if (base && !isValidBranchName(base)) {
    throw new NocturneError('branch_invalid', `Invalid target branch: ${base}`);
  }
  const seen = new Set<string>();
  const cards: CardsConfigCard[] = [];
  for (const card of data.cards) {
    if (seen.has(card.slug)) {
      throw new NocturneError('card_duplicate', `Duplicate card slug in config: ${card.slug}`);
    }
    seen.add(card.slug);
    cards.push({
      name: card.name,
      slug: card.slug,
      themes: card.themes ? [...card.themes] : ['dusk', 'paper'],
      fonts: card.fonts ?? 'embedded',
    });
  }
  return { version: 1, project, out, mode, base, branch, cards };
}

function isSnapshotLike(value: unknown): value is GitHubSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Partial<GitHubSnapshot>;
  return (
    Boolean(snapshot.user && typeof snapshot.user === 'object' && typeof snapshot.user.login === 'string') &&
    Boolean(snapshot.totals && typeof snapshot.totals === 'object') &&
    Boolean(snapshot.contributions && typeof snapshot.contributions === 'object' && Array.isArray(snapshot.contributions.days)) &&
    Array.isArray(snapshot.repos) &&
    Array.isArray(snapshot.languages)
  );
}

export function validateSnapshot(raw: unknown, label = 'snapshot'): GitHubSnapshot {
  if (!isSnapshotLike(raw)) {
    throw new NocturneError('snapshot_invalid', `Invalid ${label}: expected user, repos, totals, languages and contributions.days`);
  }
  return raw;
}

function sanitizeThemeOverrides(raw: unknown): ThemeOverrides {
  const result: ThemeOverrides = { dusk: {}, paper: {} };
  if (!raw || typeof raw !== 'object') return result;
  const record = raw as Record<string, unknown>;
  for (const theme of ['dusk', 'paper'] as const) {
    const tokens = record[theme];
    if (!tokens || typeof tokens !== 'object' || Array.isArray(tokens)) continue;
    const allowed = new Set(THEME_TOKEN_KEYS[theme]);
    for (const [key, value] of Object.entries(tokens as Record<string, unknown>)) {
      if (!allowed.has(key) || typeof value !== 'string') continue;
      const trimmed = value.trim();
      if (!SAFE_COLOR_RE.test(trimmed)) continue;
      result[theme][key] = trimmed.startsWith('#') ? trimmed.toUpperCase() : trimmed;
    }
  }
  return result;
}

/** Validates a project backup or bare project document from .nocturne.json. */
export function parseProjectBackup(raw: unknown): LoadedProject {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new NocturneError('project_invalid', 'Invalid project file: expected a JSON object');
  }
  const record = raw as Record<string, unknown>;
  const candidate =
    record.kind === 'nocturne-project' && record.project && typeof record.project === 'object'
      ? (record.project as Record<string, unknown>)
      : record;
  if (candidate.version !== 1 || !Array.isArray(candidate.cards) || candidate.cards.length === 0) {
    throw new NocturneError('project_invalid', 'Invalid project file: version 1 and at least one card are required');
  }
  const cards: CardDoc[] = [];
  candidate.cards.forEach((entry, index) => {
    const result = validateCardDoc(entry);
    if (!result.success || !result.doc) {
      throw new NocturneError('project_invalid', `Invalid card ${index + 1} in project: ${result.issues.join('; ') || 'schema validation failed'}`);
    }
    cards.push(result.doc);
  });
  const github = (candidate.github && typeof candidate.github === 'object' ? candidate.github : {}) as Record<string, unknown>;
  const snapshot = isSnapshotLike(github.snapshot) ? github.snapshot : undefined;
  const username =
    typeof github.username === 'string' && github.username.trim()
      ? github.username.trim()
      : snapshot?.user.login ?? '';
  if (!username) {
    throw new NocturneError('project_invalid', 'Project github.username is required to fetch live data');
  }
  return {
    name: typeof candidate.name === 'string' && candidate.name.trim() ? candidate.name : 'Nocturne project',
    cards,
    github: { username, ...(snapshot ? { snapshot } : {}) },
    themeOverrides: sanitizeThemeOverrides(candidate.themeOverrides),
  };
}

async function readJsonFile(filePath: string, code: 'config_missing' | 'project_missing', label: string): Promise<unknown> {
  let text: string;
  try {
    text = await readFile(filePath, 'utf8');
  } catch (error) {
    const reason = (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'file not found' : error instanceof Error ? error.message : String(error);
    throw new NocturneError(code, `Cannot read ${label} at ${filePath}: ${reason}`);
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new NocturneError(code === 'config_missing' ? 'config_invalid' : 'project_invalid', `Invalid JSON in ${label}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Loads cards.config.json and the referenced project file. Paths resolve from the config directory. */
export async function loadProjectConfig(
  configPath: string,
  options: { cwd?: string; overrides?: ConfigOverrides } = {},
): Promise<{ loadedConfig: LoadedConfig; project: LoadedProject }> {
  const absoluteConfig = path.resolve(options.cwd ?? process.cwd(), configPath);
  const rawConfig = await readJsonFile(absoluteConfig, 'config_missing', 'cards config');
  const config = parseCardsConfig(rawConfig, options.overrides);
  const baseDir = path.dirname(absoluteConfig);
  const projectPath = path.join(baseDir, ...config.project.split('/'));
  const rawProject = await readJsonFile(projectPath, 'project_missing', 'project file');
  const project = parseProjectBackup(rawProject);
  const outPath = path.join(baseDir, ...config.out.split('/'));
  return {
    loadedConfig: {
      config,
      configPath: absoluteConfig,
      baseDir,
      projectPath,
      outDir: config.out,
      outPath,
    },
    project,
  };
}

export function projectThemeConfig(project: LoadedProject, theme: ThemeName): ThemeName | { preset: ThemeName; tokens: Record<string, string> } {
  const tokens = project.themeOverrides[theme];
  if (!tokens || Object.keys(tokens).length === 0) return theme;
  return { preset: theme, tokens };
}

export function projectDataOverride(snapshot: GitHubSnapshot): Record<string, unknown> {
  return { github: snapshot };
}
