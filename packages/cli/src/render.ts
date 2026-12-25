import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  fetchGitHubSnapshot,
  renderCard,
  type CardDoc,
  type GitHubSnapshot,
  type ThemeName,
} from '@nocturne/core';
import {
  projectDataOverride,
  projectThemeConfig,
  validateSnapshot,
  type CardsConfig,
  type LoadedProject,
} from './config.js';
import { NocturneError, errorMessage } from './errors.js';

export interface RenderedCardFile {
  path: string;
  slug: string;
  theme: ThemeName;
  content: string;
}

export interface RenderProjectOptions {
  config: CardsConfig;
  project: LoadedProject;
  snapshot: GitHubSnapshot;
  outDir?: string;
}

export interface SnapshotResolutionOptions {
  project: LoadedProject;
  dataPath?: string;
  offline?: boolean;
  token?: string;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  now?: string;
}

export type SnapshotSource = 'live' | 'data' | 'offline';

/** Matches the slug rules used by the web editor so config slugs resolve to project cards. */
export function slugifyCardName(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'nocturne'
  );
}

/** Unique lowercase slugs for every card in project order. */
export function cardSlugs(cards: CardDoc[]): string[] {
  const used = new Set<string>();
  return cards.map((card, index) => {
    const base = slugifyCardName(card.name || `card-${index + 1}`);
    let slug = base;
    let counter = 2;
    while (used.has(slug)) {
      slug = `${base}-${counter}`;
      counter += 1;
    }
    used.add(slug);
    return slug;
  });
}

export function renderProjectCards(options: RenderProjectOptions): RenderedCardFile[] {
  const { config, project, snapshot } = options;
  const outDir = (options.outDir ?? config.out).replace(/^\.?\/+|\/+$/g, '') || 'cards';
  const slugs = cardSlugs(project.cards);
  const cardsBySlug = new Map<string, CardDoc>();
  slugs.forEach((slug, index) => cardsBySlug.set(slug, project.cards[index]!));
  const data = projectDataOverride(snapshot);
  const files: RenderedCardFile[] = [];
  for (const entry of config.cards) {
    const card = cardsBySlug.get(entry.slug);
    if (!card) {
      throw new NocturneError(
        'card_missing',
        `Card "${entry.name}" (${entry.slug}) was not found in the project. Available slugs: ${slugs.join(', ')}`,
      );
    }
    for (const theme of entry.themes) {
      const content = renderCard(card, {
        themeOverride: projectThemeConfig(project, theme),
        dataOverride: data,
        fonts: entry.fonts,
      });
      files.push({
        path: `${outDir}/${entry.slug}-${theme}.svg`,
        slug: entry.slug,
        theme,
        content,
      });
    }
  }
  return files;
}

/** Resolves the snapshot from a data file, the project snapshot, or live GitHub. */
export async function resolveSnapshot(options: SnapshotResolutionOptions): Promise<{ snapshot: GitHubSnapshot; source: SnapshotSource }> {
  if (options.dataPath) {
    let text: string;
    try {
      text = await readFile(options.dataPath, 'utf8');
    } catch (error) {
      throw new NocturneError('snapshot_missing', `Cannot read snapshot at ${options.dataPath}: ${errorMessage(error)}`);
    }
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch (error) {
      throw new NocturneError('snapshot_invalid', `Invalid JSON in snapshot: ${errorMessage(error)}`);
    }
    // Accept both a bare snapshot and the nested `{ github: snapshot }` data shape.
    const unwrapped =
      raw && typeof raw === 'object' && !Array.isArray(raw) && (raw as { github?: unknown }).github
        ? (raw as { github: unknown }).github
        : raw;
    return { snapshot: validateSnapshot(unwrapped, `snapshot at ${options.dataPath}`), source: 'data' };
  }
  if (options.offline) {
    if (!options.project.github.snapshot) {
      throw new NocturneError(
        'offline_no_snapshot',
        'The project file has no embedded GitHub snapshot. Run online once or pass --data snapshot.json.',
      );
    }
    return { snapshot: options.project.github.snapshot, source: 'offline' };
  }
  try {
    const snapshot = await fetchGitHubSnapshot(options.project.github.username, {
      ...(options.token ? { token: options.token } : {}),
      ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
      ...(options.baseUrl ? { baseUrl: options.baseUrl } : {}),
      ...(options.now ? { now: options.now } : {}),
      source: 'action',
      includeContributions: Boolean(options.token),
    });
    return { snapshot, source: 'live' };
  } catch (error) {
    throw new NocturneError(
      'api_error',
      `Could not load GitHub data for @${options.project.github.username}: ${errorMessage(error, options.token)}`,
    );
  }
}

export interface CompareResult {
  changed: string[];
  missing: string[];
  unchanged: string[];
}

/** Compares generated files with the files currently on disk under baseDir. */
export async function compareRenderedFiles(files: RenderedCardFile[], baseDir: string): Promise<CompareResult> {
  const changed: string[] = [];
  const missing: string[] = [];
  const unchanged: string[] = [];
  for (const file of files) {
    const absolute = path.join(baseDir, ...file.path.split('/'));
    let existing: string | null = null;
    try {
      existing = await readFile(absolute, 'utf8');
    } catch {
      existing = null;
    }
    if (existing === null) missing.push(file.path);
    else if (existing !== file.content) changed.push(file.path);
    else unchanged.push(file.path);
  }
  return { changed, missing, unchanged };
}

export interface WriteResult {
  written: string[];
  unchanged: string[];
}

/** Writes only files whose content changed. */
export async function writeRenderedFiles(files: RenderedCardFile[], baseDir: string): Promise<WriteResult> {
  const written: string[] = [];
  const unchanged: string[] = [];
  for (const file of files) {
    const absolute = path.join(baseDir, ...file.path.split('/'));
    let existing: string | null = null;
    try {
      existing = await readFile(absolute, 'utf8');
    } catch {
      existing = null;
    }
    if (existing === file.content) {
      unchanged.push(file.path);
      continue;
    }
    try {
      await mkdir(path.dirname(absolute), { recursive: true });
      await writeFile(absolute, file.content, 'utf8');
    } catch (error) {
      throw new NocturneError('write_failed', `Could not write ${file.path}: ${errorMessage(error)}`);
    }
    written.push(file.path);
  }
  return { written, unchanged };
}
