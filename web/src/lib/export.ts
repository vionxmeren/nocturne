import {
  buildCardsConfig,
  buildCardsWorkflow,
  DEFAULT_CONFIG_PATH,
  DEFAULT_OUT_DIR,
  DEFAULT_PR_BRANCH,
  DEFAULT_PROJECT_PATH,
  renderCard,
  type CardDoc,
  type CardsActionMode,
  type ThemeName,
} from '@nocturne/core';
import { strToU8, zipSync } from 'fflate';
import { buildBackup, projectData, projectThemeConfig, type NocturneProject } from '../editor/project';
import { slugifyFilePart } from './slug';

export type ExportThemeChoice = 'both' | 'dusk' | 'paper';
export type ExportMode = 'animated' | 'static';
export type ExportFontsChoice = 'card' | 'embedded' | 'system';
export type ReadmeWidth = '100%' | '33.333%';

export interface CardExportOptions {
  themes: ExportThemeChoice;
  mode: ExportMode;
  fonts: ExportFontsChoice;
}

export interface PublishSettings {
  mode: CardsActionMode;
  base: string;
  branch: string;
  outDir: string;
}

export interface ExportedFile {
  path: string;
  content: string;
  kind: 'svg' | 'project' | 'config' | 'workflow';
  cardIndex?: number;
  theme?: ThemeName;
}

export const WORKFLOW_PATH = '.github/workflows/cards.yml';

export function themesForChoice(choice: ExportThemeChoice): ThemeName[] {
  if (choice === 'dusk') return ['dusk'];
  if (choice === 'paper') return ['paper'];
  return ['dusk', 'paper'];
}

export function normalizeOutDir(value: string): string {
  const trimmed = value
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.?\/+/, '')
    .replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_OUT_DIR;
  const parts = trimmed.split('/');
  if (parts.some((part) => part === '' || part === '.' || part === '..')) return DEFAULT_OUT_DIR;
  return parts.join('/');
}

export function isValidBranchName(value: string): boolean {
  const branch = value.trim();
  if (!branch || branch.length > 200) return false;
  if (branch.startsWith('/') || branch.endsWith('/') || branch.endsWith('.lock') || branch.includes('..')) return false;
  if (branch.startsWith('-') || branch.endsWith('.') || branch.includes('//') || branch.includes('@{')) return false;
  return !/[\s~^:?*[\\\]\x00-\x1f]/.test(branch);
}

/** Unique lowercase slugs for every card in project order. */
export function cardSlugs(cards: CardDoc[]): string[] {
  const used = new Set<string>();
  return cards.map((card, index) => {
    const base = slugifyFilePart(card.name || `card-${index + 1}`);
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

export function projectCardSlugs(project: NocturneProject): string[] {
  return cardSlugs(project.cards);
}

export interface RenderSvgOptions {
  mode?: ExportMode;
  fonts?: ExportFontsChoice;
}

export function renderProjectCardSvg(
  project: NocturneProject,
  card: CardDoc,
  theme: ThemeName,
  options: RenderSvgOptions = {},
): string {
  return renderCard(card, {
    themeOverride: projectThemeConfig(project, theme),
    dataOverride: projectData(project),
    static: options.mode === 'static',
    ...(options.fonts && options.fonts !== 'card' ? { fonts: options.fonts } : {}),
  });
}

/** Renders SVG files for the selected cards using the chosen themes and settings. */
export function renderCardFiles(
  project: NocturneProject,
  cardIndexes: number[],
  options: CardExportOptions,
  outDir = DEFAULT_OUT_DIR,
): ExportedFile[] {
  const dir = normalizeOutDir(outDir);
  const slugs = cardSlugs(project.cards);
  const themes = themesForChoice(options.themes);
  const files: ExportedFile[] = [];
  for (const index of cardIndexes) {
    const card = project.cards[index];
    if (!card) continue;
    const slug = slugs[index] ?? `card-${index + 1}`;
    for (const theme of themes) {
      files.push({
        path: `${dir}/${slug}-${theme}.svg`,
        content: renderProjectCardSvg(project, card, theme, { mode: options.mode, fonts: options.fonts }),
        kind: 'svg',
        cardIndex: index,
        theme,
      });
    }
  }
  return files;
}

function escapeHtmlAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Builds copy-ready README HTML for GitHub. Theme pairs use <picture> so the
 * card follows the reader's light or dark theme. Tags are adjacent with no
 * whitespace so 33.333% cards sit in three-column rows.
 */
export function buildReadmeSnippet(
  project: NocturneProject,
  cardIndexes: number[],
  options: Pick<CardExportOptions, 'themes'>,
  width: ReadmeWidth,
  outDir = DEFAULT_OUT_DIR,
): string {
  const dir = normalizeOutDir(outDir);
  const slugs = cardSlugs(project.cards);
  const themes = themesForChoice(options.themes);
  const parts: string[] = [];
  for (const index of cardIndexes) {
    const card = project.cards[index];
    if (!card) continue;
    const slug = slugs[index] ?? `card-${index + 1}`;
    const alt = escapeHtmlAttribute(card.name);
    const pathFor = (theme: ThemeName) => `${dir}/${slug}-${theme}.svg`;
    if (themes.length === 2) {
      parts.push(
        `<picture><source media="(prefers-color-scheme: dark)" srcset="${pathFor('dusk')}"><source media="(prefers-color-scheme: light)" srcset="${pathFor('paper')}"><img src="${pathFor('paper')}" alt="${alt}" width="${width}"></picture>`,
      );
    } else {
      const theme = themes[0] ?? 'dusk';
      parts.push(`<img src="${pathFor(theme)}" alt="${alt}" width="${width}">`);
    }
  }
  return parts.join('');
}

/** All default project bundle files, including animated Dusk and Paper SVG pairs. */
export function buildProjectFiles(project: NocturneProject, settings: PublishSettings): ExportedFile[] {
  const outDir = normalizeOutDir(settings.outDir);
  const slugs = cardSlugs(project.cards);
  const config = buildCardsConfig({
    project: DEFAULT_PROJECT_PATH,
    out: outDir,
    mode: settings.mode,
    base: settings.base.trim(),
    branch: settings.mode === 'pr' ? settings.branch.trim() || DEFAULT_PR_BRANCH : null,
    cards: project.cards.map((card, index) => ({
      name: card.name,
      slug: slugs[index] ?? `card-${index + 1}`,
      themes: ['dusk', 'paper'],
      fonts: card.export?.fonts === 'system' ? 'system' : 'embedded',
    })),
  });
  const workflow = buildCardsWorkflow({
    mode: config.mode,
    out: outDir,
    configPath: DEFAULT_CONFIG_PATH,
    projectPath: DEFAULT_PROJECT_PATH,
  });
  const files: ExportedFile[] = [
    { path: DEFAULT_PROJECT_PATH, content: buildBackup(project), kind: 'project' },
    { path: DEFAULT_CONFIG_PATH, content: JSON.stringify(config, null, 2) + '\n', kind: 'config' },
    { path: WORKFLOW_PATH, content: workflow, kind: 'workflow' },
  ];
  const allIndexes = project.cards.map((_, index) => index);
  files.push(...renderCardFiles(project, allIndexes, { themes: 'both', mode: 'animated', fonts: 'card' }, outDir));
  return files;
}

export function zipFiles(files: Array<Pick<ExportedFile, 'path' | 'content'>>): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const file of files) entries[file.path] = strToU8(file.content);
  return zipSync(entries, { level: 6 });
}

function dataUriForSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Rasterizes an SVG string to a 2x PNG in the browser using an <img> data URI
 * and a canvas. Embedded font mode produces a self-contained SVG, so nothing
 * outside the document is loaded.
 */
export async function svgToPngBytes(svg: string, width: number, height: number, scale = 2): Promise<Uint8Array> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('PNG export requires a browser canvas');
  }
  const dataUri = dataUriForSvg(svg);
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.decoding = 'async';
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('Could not load the SVG for PNG export'));
    element.src = dataUri;
  });
  const canvas = document.createElement('canvas');
  const pixelWidth = Math.max(1, Math.round(width * scale));
  const pixelHeight = Math.max(1, Math.round(height * scale));
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  context.drawImage(image, 0, 0, pixelWidth, pixelHeight);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => (result ? resolve(result) : reject(new Error('Could not encode PNG'))), 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}

export async function renderCardPng(
  project: NocturneProject,
  cardIndex: number,
  theme: ThemeName,
  fonts: ExportFontsChoice = 'card',
  scale = 2,
): Promise<Uint8Array> {
  const card = project.cards[cardIndex];
  if (!card) throw new Error('Card not found');
  const svg = renderProjectCardSvg(project, card, theme, { mode: 'static', fonts });
  return svgToPngBytes(svg, card.canvas.width, card.canvas.height, scale);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
