import {
  FIXTURE_SNAPSHOT,
  TEMPLATES,
  createStarterProfileProject,
  validateCardDoc,
  type CardDoc,
  type GitHubSnapshot,
  type ThemeName,
} from '@nocturne/core';

export interface LayerUiState {
  locked?: boolean;
  hidden?: boolean;
}

export interface NocturneProject {
  version: 1;
  id: string;
  name: string;
  theme: ThemeName;
  cards: CardDoc[];
  github: {
    username: string;
    snapshot: GitHubSnapshot;
  };
  layerState: Record<string, Record<string, LayerUiState>>;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectBackup {
  kind: 'nocturne-project';
  version: 1;
  exportedAt: string;
  project: NocturneProject;
}

export const STORAGE_KEY = 'nocturne.projects.v1';

export interface TemplateMeta {
  id: string;
  category: 'profile' | 'tiles' | 'stats' | 'repos' | 'titles' | 'utility';
  labelKey: string;
  categoryKey: string;
}

const CATEGORY_KEYS: Record<TemplateMeta['category'], string> = {
  profile: 'templates.categoryProfile',
  tiles: 'templates.categoryTiles',
  stats: 'templates.categoryStats',
  repos: 'templates.categoryRepos',
  titles: 'templates.categoryTitles',
  utility: 'templates.categoryUtility',
};

const TEMPLATE_LABELS: Record<string, string> = {
  'starter-profile': 'left.templateStarter',
  hero: 'left.templateHero',
  build: 'left.templateBuild',
  brand: 'left.templateBrand',
  learn: 'left.templateLearn',
  activity: 'left.templateActivity',
  heatmap: 'left.templateHeatmap',
  'repo-data-analytics-core': 'left.templateRepo',
  'title-dark': 'left.templateTitleDark',
  'title-light': 'left.templateTitleLight',
  editorial: 'left.templateEditorial',
  'stats-panel': 'left.templateStatsPanel',
  'ascii-portrait': 'left.templateAscii',
  languages: 'left.templateLanguages',
  blank: 'left.templateBlank',
};

export const TEMPLATE_META: TemplateMeta[] = TEMPLATES.map((entry) => {
  const category: TemplateMeta['category'] =
    entry.id === 'starter-profile' || entry.id === 'hero' || entry.id === 'editorial' || entry.id === 'ascii-portrait'
      ? 'profile'
      : entry.id === 'build' || entry.id === 'brand' || entry.id === 'learn'
        ? 'tiles'
        : entry.id === 'activity' || entry.id === 'heatmap' || entry.id === 'stats-panel' || entry.id === 'languages'
          ? 'stats'
          : entry.id === 'repo-data-analytics-core'
            ? 'repos'
            : entry.id === 'title-dark' || entry.id === 'title-light'
              ? 'titles'
              : 'utility';
  return {
    id: entry.id,
    category,
    labelKey: TEMPLATE_LABELS[entry.id] ?? 'left.templateBlank',
    categoryKey: CATEGORY_KEYS[category],
  };
});

export function templateById(id: string) {
  return TEMPLATES.find((entry) => entry.id === id);
}

export function templateCardCount(id: string): number {
  const entry = templateById(id);
  return entry ? entry.build().length : 0;
}

export function projectData(project: NocturneProject): Record<string, unknown> {
  return { github: project.github.snapshot };
}

export function newId(prefix = 'project'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    // Fall through to the timestamp id.
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function cloneValue<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

function uniqueName(existing: string[], wanted: string): string {
  const base = wanted.trim() || 'card';
  if (!existing.includes(base)) return base;
  let index = 2;
  while (existing.includes(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}

export function uniqueCardName(cards: CardDoc[], wanted: string): string {
  return uniqueName(
    cards.map((card) => card.name),
    wanted,
  );
}

function themeOfCard(card: CardDoc | undefined): ThemeName {
  const theme = card?.theme as unknown;
  if (theme === 'paper') return 'paper';
  if (theme === 'dusk') return 'dusk';
  if (theme && typeof theme === 'object' && 'preset' in theme) {
    const preset = (theme as { preset?: unknown }).preset;
    if (preset === 'paper') return 'paper';
  }
  return 'dusk';
}

export interface CreateProjectOptions {
  id?: string;
  name?: string;
  theme?: ThemeName;
  cards?: CardDoc[];
  now?: string;
}

export function createProject(options: CreateProjectOptions = {}): NocturneProject {
  const now = options.now ?? new Date().toISOString();
  const cards = cloneValue(options.cards ?? [blankCard()]);
  return {
    version: 1,
    id: options.id ?? newId(),
    name: options.name ?? 'Untitled project',
    theme: options.theme ?? themeOfCard(cards[0]),
    cards,
    github: {
      username: FIXTURE_SNAPSHOT.user.login,
      snapshot: cloneValue(FIXTURE_SNAPSHOT),
    },
    layerState: {},
    createdAt: now,
    updatedAt: now,
  };
}

export function blankCard(name = 'card', width = 880, height = 300): CardDoc {
  return {
    version: 1,
    name,
    canvas: { width, height, background: 'card', radius: 14 },
    timeline: { duration: 3, loop: false },
    layers: [],
  };
}

export function createBlankProject(name = 'Untitled project'): NocturneProject {
  return createProject({ name, cards: [blankCard()] });
}

export function createStarterProject(): NocturneProject {
  const starter = createStarterProfileProject();
  return createProject({
    name: 'Starter profile',
    theme: starter.theme ?? 'dusk',
    cards: starter.cards,
  });
}

export function createProjectFromTemplate(templateId: string, projectName?: string): NocturneProject | null {
  const entry = templateById(templateId);
  if (!entry) return null;
  const cards = entry.build().map((card) => cloneValue(card));
  if (cards.length === 0) return null;
  const firstTheme = themeOfCard(cards[0]);
  return createProject({
    name: projectName ?? entry.name,
    theme: firstTheme,
    cards,
  });
}

export function appendTemplateCards(project: NocturneProject, templateId: string): CardDoc[] {
  const entry = templateById(templateId);
  if (!entry) return [];
  const existing = project.cards.map((card) => card.name);
  const added: CardDoc[] = [];
  for (const doc of entry.build()) {
    const card = cloneValue(doc);
    card.name = uniqueName([...existing, ...added.map((item) => item.name)], card.name);
    added.push(card);
  }
  return added;
}

export function normalizeCard(raw: unknown): CardDoc | null {
  const result = validateCardDoc(raw);
  if (result.success && result.doc) return cloneValue(result.doc);
  return null;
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

export function sanitizeProject(raw: unknown, now = new Date().toISOString()): NocturneProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const input = raw as Partial<NocturneProject>;
  if (input.version !== 1 || !Array.isArray(input.cards) || input.cards.length === 0) return null;
  const cards: CardDoc[] = [];
  const names = new Set<string>();
  for (const rawCard of input.cards) {
    const card = normalizeCard(rawCard);
    if (!card) return null;
    let name = card.name;
    let counter = 2;
    while (names.has(name)) {
      name = `${card.name}-${counter}`;
      counter += 1;
    }
    card.name = name;
    names.add(name);
    cards.push(card);
  }
  const theme: ThemeName = input.theme === 'paper' ? 'paper' : 'dusk';
  const snapshot = isSnapshotLike(input.github?.snapshot) ? cloneValue(input.github!.snapshot) : cloneValue(FIXTURE_SNAPSHOT);
  const username =
    typeof input.github?.username === 'string' && input.github.username.trim()
      ? input.github.username
      : snapshot.user.login;
  const layerState: NocturneProject['layerState'] = {};
  if (input.layerState && typeof input.layerState === 'object' && !Array.isArray(input.layerState)) {
    for (const [cardName, layers] of Object.entries(input.layerState)) {
      if (!layers || typeof layers !== 'object' || Array.isArray(layers)) continue;
      const clean: Record<string, LayerUiState> = {};
      for (const [layerId, state] of Object.entries(layers)) {
        if (!state || typeof state !== 'object') continue;
        const item: LayerUiState = {};
        if ((state as LayerUiState).locked === true) item.locked = true;
        if ((state as LayerUiState).hidden === true) item.hidden = true;
        if (Object.keys(item).length > 0) clean[layerId] = item;
      }
      if (Object.keys(clean).length > 0) layerState[cardName] = clean;
    }
  }
  return {
    version: 1,
    id: typeof input.id === 'string' && input.id ? input.id : newId(),
    name: typeof input.name === 'string' && input.name.trim() ? input.name : 'Untitled project',
    theme,
    cards,
    github: { username, snapshot },
    layerState,
    createdAt: typeof input.createdAt === 'string' ? input.createdAt : now,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : now,
  };
}

export function parseProjectBackup(raw: unknown): NocturneProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const candidate = record.kind === 'nocturne-project' && record.project ? record.project : raw;
  return sanitizeProject(candidate);
}

export function buildBackup(project: NocturneProject): string {
  const backup: ProjectBackup = {
    kind: 'nocturne-project',
    version: 1,
    exportedAt: new Date().toISOString(),
    project,
  };
  return JSON.stringify(backup, null, 2);
}

export interface StoredProjects {
  version: 1;
  projects: NocturneProject[];
  activeProjectId: string;
}

export function readStoredProjects(storage?: Pick<Storage, 'getItem'> | null): StoredProjects | null {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    const raw = store?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; projects?: unknown[]; activeProjectId?: string };
    if (parsed.version !== 1 || !Array.isArray(parsed.projects)) return null;
    const projects: NocturneProject[] = [];
    for (const item of parsed.projects) {
      const project = sanitizeProject(item);
      if (project) projects.push(project);
    }
    if (projects.length === 0) return null;
    const activeProjectId = projects.some((project) => project.id === parsed.activeProjectId)
      ? parsed.activeProjectId!
      : projects[0]!.id;
    return { version: 1, projects, activeProjectId };
  } catch {
    return null;
  }
}

export function writeStoredProjects(state: StoredProjects, storage?: Pick<Storage, 'setItem'> | null): boolean {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return false;
    store.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
