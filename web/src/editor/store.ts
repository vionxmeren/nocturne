import { create } from 'zustand';
import {
  applyMotionPreset,
  CANVAS_PATTERNS,
  createPrng,
  generateStarterProject,
  remixThemeVariant,
  type CanvasPattern,
  type CardDoc,
  type Easing,
  type GitHubSnapshot,
  type Layer,
  type LayerMotion,
  type MotionPath,
  type MotionPresetName,
  type MotionProperty,
  type StarterCardSet,
  type StarterDensity,
  type StarterTemplate,
  type ThemeName,
} from '@nocturne/core';
import { playSound } from '@/lib/sound';
import { applyOps, clone, createEntry, mergeEntries, pushHistory, type HistoryEntry } from './history';
import {
  BINDING_SUGGESTIONS,
  LAYER_TYPES,
  clampLayerToCanvas,
  createDefaultLayer,
  descendantIds,
  directChildren,
  expandSelectionWithDescendants,
  isDescendant,
  layersTopDown,
  orderedLayers,
  syncGroupBounds,
  uniqueLayerId,
} from './layerDefaults';
import { baseMotionValue, clampMotionValue, MOTION_PROPERTIES, roundTime, timelineDurationOf } from './motion';
import {
  THEME_TOKEN_KEYS,
  appendTemplateCards,
  blankCard,
  buildBackup,
  cloneValue,
  createBlankProject,
  createProject,
  createProjectFromTemplate,
  createStarterProject,
  isSafeThemeColor,
  parseProjectBackup,
  readStoredProjects,
  uniqueCardName,
  writeStoredProjects,
  type LayerUiState,
  type NocturneProject,
} from './project';

export type SaveStatus = 'saved' | 'saving' | 'error';
export type LeftTab = 'blocks' | 'layers' | 'templates';
export type MobilePanel = 'blocks' | 'layers' | 'inspector' | 'timeline' | null;
export type EditorModal = 'templates' | 'projects' | 'settings' | 'shortcuts' | 'starter' | 'theme' | 'export' | 'publish' | null;

export interface KeyframeRef {
  layerId: string;
  property: MotionProperty;
  index: number;
}

export interface StarterProjectOptions {
  username: string;
  snapshot: GitHubSnapshot;
  template: StarterTemplate;
  theme: ThemeName;
  density: StarterDensity;
  cardSet: StarterCardSet;
  seed?: number;
  avatarDataUrl?: string;
  name?: string;
}

export interface Guide {
  axis: 'x' | 'y';
  position: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export interface ProjectsSnapshot {
  projects: NocturneProject[];
  activeProjectId: string;
  activeCardIndex: number;
  previewTheme: ThemeName;
}

export type LayerLayoutPatch = Partial<Pick<Layer, 'x' | 'y' | 'w' | 'h' | 'z' | 'opacity' | 'rotate'>>;

export interface CardSettingsPatch {
  name?: string;
  canvas?: Partial<Omit<CardDoc['canvas'], 'background' | 'radius' | 'pattern' | 'patternOpacity'>> & {
    background?: string | null;
    radius?: number | null;
    pattern?: CanvasPattern | null;
    patternOpacity?: number | null;
  };
  timeline?: Partial<NonNullable<CardDoc['timeline']>>;
  export?: Partial<NonNullable<CardDoc['export']>>;
}

export interface EditorState {
  projects: NocturneProject[];
  activeProjectId: string;
  activeCardIndex: number;
  selectedLayerIds: string[];
  past: HistoryEntry[];
  future: HistoryEntry[];
  saveStatus: SaveStatus;
  lastSavedAt: number | null;
  previewTheme: ThemeName;
  zoom: number;
  pan: { x: number; y: number };
  viewport: Viewport;
  snapEnabled: boolean;
  guides: Guide[];
  leftTab: LeftTab;
  leftOpen: boolean;
  rightOpen: boolean;
  timelineOpen: boolean;
  /** UI-only focus mode hides panels and timeline; it is never persisted to a project. */
  focusMode: boolean;
  focusRestore: { leftOpen: boolean; rightOpen: boolean; timelineOpen: boolean; activeMobilePanel: MobilePanel } | null;
  editingLayerId: string | null;
  activeMobilePanel: MobilePanel;
  modal: EditorModal;
  commandOpen: boolean;
  handTool: boolean;
  /** One-time Space-to-pan hint; remembered for the browser session once dismissed. */
  stageHintDismissed: boolean;
  replayNonce: number;
  staticPreview: boolean;
  playhead: number;
  playing: boolean;
  playbackSpeed: number;
  timelineZoom: number;
  timelineHeight: number;
  keySelection: KeyframeRef[];
  expandedTimelineLayers: string[];

  replayCard: () => void;
  setStaticPreview: (value: boolean) => void;
  setPlayhead: (time: number) => void;
  setPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  setTimelineZoom: (zoom: number) => void;
  setTimelineHeight: (height: number) => void;
  setKeySelection: (refs: KeyframeRef[]) => void;
  toggleTimelineLayer: (layerId: string) => void;
  applyPresetToSelection: (name: MotionPresetName) => number;
  addKeyframe: (layerId: string, property: MotionProperty, time: number, value?: number | string, ease?: Easing | null) => KeyframeRef | null;
  updateKeyframe: (ref: KeyframeRef, patch: { time?: number; value?: number | string; ease?: Easing | null }, coalesceKey?: string) => KeyframeRef | null;
  deleteKeyframes: (refs?: KeyframeRef[]) => number;
  setKeyframeEase: (refs: KeyframeRef[], ease: Easing | null) => void;
  removeMotionTrack: (layerId: string, property: MotionProperty) => void;
  setLayerPath: (layerId: string, path: MotionPath | null, coalesceKey?: string) => void;

  updateThemeToken: (theme: ThemeName, token: string, value: string | null, coalesceKey?: string) => boolean;
  applyThemePalette: (palette: { dusk: Record<string, string>; paper: Record<string, string> }) => number;
  resetTheme: (theme: ThemeName) => void;
  remixProject: (seed?: number) => number;
  createProjectFromStarter: (options: StarterProjectOptions) => string;

  selectLayer: (id: string, mode?: 'replace' | 'toggle' | 'add') => void;
  setSelection: (ids: string[]) => void;
  clearSelection: () => void;
  selectAllLayers: () => void;

  openProject: (id: string) => boolean;
  createStarterProjectAction: (name?: string) => string;
  createBlankProjectAction: (name?: string) => string;
  openTemplateAsNewProject: (templateId: string, name?: string) => boolean;
  appendTemplate: (templateId: string) => number;
  renameProject: (name: string) => void;
  duplicateProject: (id?: string) => string | null;
  deleteProject: (id?: string) => ProjectsSnapshot | null;
  restoreProjects: (snapshot: ProjectsSnapshot) => void;
  importProjectFromJson: (json: string, options?: { freshId?: boolean }) => boolean;
  exportProjectJson: () => string | null;

  setActiveCard: (index: number) => void;
  addBlankCard: () => string;
  duplicateCard: (index?: number) => string | null;
  deleteCard: (index?: number) => number;
  renameCard: (index: number, name: string) => boolean;
  reorderCards: (from: number, to: number) => void;
  updateCardSettings: (patch: CardSettingsPatch, coalesceKey?: string) => void;
  setPreviewTheme: (theme: ThemeName) => void;

  addLayer: (type: Layer['type'], point?: { x: number; y: number }) => Layer;
  /** Adds a badge layer at the bottom-left of the active card and selects it for editing. */
  addBadge: () => Layer;
  updateLayer: (layerId: string, patch: LayerLayoutPatch, coalesceKey?: string) => void;
  updateLayerProps: (layerId: string, patch: Record<string, unknown>, coalesceKey?: string) => void;
  setLayerBind: (layerId: string, prop: string, path: string | null) => void;
  renameLayer: (layerId: string, newId: string) => boolean;
  deleteLayers: (ids?: string[]) => number;
  duplicateLayers: (ids?: string[]) => string[];
  copySelection: () => number;
  pasteClipboard: () => string[];
  toggleLayersLock: (ids?: string[]) => boolean;
  toggleLayerHidden: (layerId: string) => boolean;
  bringForward: (layerId?: string) => void;
  sendBackward: (layerId?: string) => void;
  bringToFront: (layerId?: string) => void;
  sendToBack: (layerId?: string) => void;
  moveLayerToDisplayIndex: (layerId: string, displayIndex: number) => void;
  nudgeSelection: (dx: number, dy: number) => void;
  setSelectionPosition: (x: number, y: number) => void;
  setSelectionOpacity: (opacity: number) => void;
  setSelectionSize: (width?: number, height?: number, coalesceKey?: string) => void;
  setSelectionRotation: (rotate: number, coalesceKey?: string) => void;
  setLayersHidden: (ids: string[] | undefined, hidden: boolean) => void;
  alignSelection: (edge: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom') => void;
  distributeSelection: (axis: 'x' | 'y') => void;
  groupLayers: (ids?: string[]) => string | null;
  ungroupLayers: (ids?: string[]) => number;
  setLayerParent: (layerId: string, parentId: string | null) => boolean;

  undo: () => boolean;
  redo: () => boolean;

  setStageViewport: (width: number, height: number) => void;
  setViewport: (zoom: number, pan: { x: number; y: number }) => void;
  setGuides: (guides: Guide[]) => void;
  setSnapEnabled: (enabled: boolean) => void;
  setLeftTab: (tab: LeftTab) => void;
  setLeftOpen: (open: boolean) => void;
  setRightOpen: (open: boolean) => void;
  setTimelineOpen: (open: boolean) => void;
  setFocusMode: (enabled: boolean) => void;
  toggleFocusMode: () => void;
  resetPanels: () => void;
  setEditingLayerId: (id: string | null) => void;
  setActiveMobilePanel: (panel: MobilePanel) => void;
  setModal: (modal: EditorModal) => void;
  setCommandOpen: (open: boolean) => void;
  setHandTool: (enabled: boolean) => void;
  fitStage: () => void;
  zoomToSelection: () => void;
  zoomBy: (factor: number) => void;
  resetZoom: () => void;
  dismissStageHint: () => void;

  persistNow: () => boolean;
}

interface GestureState {
  baseProjects: NocturneProject[];
  label: string;
}

let activeGesture: GestureState | null = null;
let clipboard: Layer[] = [];
let clipboardPastes = 0;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const STAGE_HINT_KEY = 'nocturne.stage.panHint.v1';

function readStageHintDismissed(): boolean {
  try {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(STAGE_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function initialWorkspace(): Pick<EditorState, 'projects' | 'activeProjectId' | 'previewTheme'> {
  const stored = readStoredProjects();
  if (stored) {
    const active = stored.projects.find((project) => project.id === stored.activeProjectId) ?? stored.projects[0]!;
    return { projects: stored.projects, activeProjectId: active.id, previewTheme: active.theme };
  }
  const starter = createStarterProject();
  return { projects: [starter], activeProjectId: starter.id, previewTheme: starter.theme };
}

export function activeProjectOf(state: EditorState): NocturneProject {
  return state.projects.find((project) => project.id === state.activeProjectId) ?? state.projects[0]!;
}

export function activeCardOf(state: EditorState): CardDoc {
  const project = activeProjectOf(state);
  return project.cards[Math.min(Math.max(0, state.activeCardIndex), project.cards.length - 1)] ?? project.cards[0]!;
}

export function selectedLayersOf(state: EditorState): Layer[] {
  const card = activeCardOf(state);
  const selected = new Set(state.selectedLayerIds);
  return card.layers.filter((layer) => selected.has(layer.id));
}

export function layerUiStateOf(project: NocturneProject, cardName: string, layerId: string): LayerUiState {
  return project.layerState[cardName]?.[layerId] ?? {};
}

export function visibleLayers(card: CardDoc, project: NocturneProject): Layer[] {
  const state = project.layerState[card.name] ?? {};
  const hidden = new Set(Object.entries(state).filter(([, value]) => value.hidden === true).map(([id]) => id));
  const byId = new Map(card.layers.map((layer) => [layer.id, layer]));
  const isVisible = (layer: Layer): boolean => {
    let current: Layer | undefined = layer;
    const seen = new Set<string>();
    while (current) {
      if (hidden.has(current.id)) return false;
      if (!current.parentId || seen.has(current.parentId)) break;
      seen.add(current.parentId);
      current = byId.get(current.parentId);
    }
    return true;
  };
  return orderedLayers(card).filter(isVisible);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeRotation(value: number): number {
  if (!Number.isFinite(value)) return 0;
  let next = value % 360;
  if (next > 180) next -= 360;
  if (next <= -180) next += 360;
  return Math.round(next * 100) / 100;
}

const REMIX_ENTRANCE: MotionPresetName[] = ['rise', 'fade', 'grow', 'pop', 'tilein', 'slidein', 'arrowin', 'roll'];
const REMIX_SOFT: MotionPresetName[] = ['fade', 'rise', 'grow', 'tilein'];
const REMIX_STRUCTURAL = new Set<Layer['type']>(['lines', 'heatmap', 'bar-chart', 'stats-panel', 'repo-card', 'panel']);

function remixPresetFor(layer: Layer, rng: () => number): MotionPresetName {
  const pool = REMIX_STRUCTURAL.has(layer.type) ? REMIX_SOFT : REMIX_ENTRANCE;
  return pool[Math.floor(rng() * pool.length) % pool.length]!;
}

const EASING_RE = /^(?:linear|ease|ease-in|ease-out|ease-in-out|cubic-bezier\(\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*\))$/;

function maxKeyTime(card: CardDoc): number {
  let max = 0;
  for (const layer of card.layers) {
    for (const track of layer.motion?.tracks ?? []) {
      for (const key of track.keys) max = Math.max(max, key.t);
    }
    // Motion path points are keyframes too: the schema and timelineDurationOf
    // both cap the timeline at the last path point, so the duration floor must
    // include them to keep documents valid.
    for (const point of layer.motion?.path?.points ?? []) max = Math.max(max, point.t);
  }
  return max;
}

function renameLayerStateKey(project: NocturneProject, oldName: string, newName: string): void {
  if (oldName === newName) return;
  const entry = project.layerState[oldName];
  if (entry) {
    project.layerState[newName] = entry;
    delete project.layerState[oldName];
  }
}

function getLayerOrThrow(card: CardDoc, layerId: string): Layer {
  const layer = card.layers.find((item) => item.id === layerId);
  if (!layer) throw new Error(`Unknown layer: ${layerId}`);
  return layer;
}

function translateTree(card: CardDoc, layerId: string, dx: number, dy: number): void {
  const ids = new Set([layerId, ...descendantIds(card, layerId)]);
  for (const layer of card.layers) {
    if (!ids.has(layer.id)) continue;
    layer.x = Math.round((layer.x + dx) * 100) / 100;
    layer.y = Math.round((layer.y + dy) * 100) / 100;
  }
}

function scaleTreeToBounds(card: CardDoc, layerId: string, from: { x: number; y: number; w: number; h: number }, to: { x: number; y: number; w: number; h: number }): void {
  const scaleX = to.w / Math.max(1, from.w);
  const scaleY = to.h / Math.max(1, from.h);
  const ids = new Set([layerId, ...descendantIds(card, layerId)]);
  for (const layer of card.layers) {
    if (!ids.has(layer.id)) continue;
    layer.x = Math.round((to.x + (layer.x - from.x) * scaleX) * 100) / 100;
    layer.y = Math.round((to.y + (layer.y - from.y) * scaleY) * 100) / 100;
    layer.w = Math.max(4, Math.round(layer.w * scaleX * 100) / 100);
    layer.h = Math.max(4, Math.round(layer.h * scaleY * 100) / 100);
  }
}

export const useEditorStore = create<EditorState>()((set, get) => {
  const initial = initialWorkspace();

  const persistNow = (): boolean => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    const state = get();
    const ok = writeStoredProjects({ version: 1, projects: state.projects, activeProjectId: state.activeProjectId });
    set({ saveStatus: ok ? 'saved' : 'error', lastSavedAt: ok ? Date.now() : state.lastSavedAt });
    return ok;
  };

  const schedulePersist = (): void => {
    set({ saveStatus: 'saving' });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      persistNow();
    }, 200);
  };

  const commit = (
    label: string,
    mutate: (context: { projects: NocturneProject[]; project: NocturneProject; card: CardDoc }) => void,
    options: { coalesceKey?: string; extra?: Partial<EditorState>; persist?: boolean } = {},
  ): boolean => {
    const state = get();
    const before = state.projects;
    const draft = cloneValue(before);
    const project = draft.find((item) => item.id === state.activeProjectId) ?? draft[0]!;
    const cardIndex = clamp(state.activeCardIndex, 0, project.cards.length - 1);
    const card = project.cards[cardIndex]!;
    mutate({ projects: draft, project, card });
    syncGroupBounds(card);
    const entry = createEntry(label, before, draft, Date.now(), options.coalesceKey);
    if (!entry) {
      if (options.extra) set(options.extra);
      return false;
    }
    project.updatedAt = new Date().toISOString();
    let past = state.past;
    const last = past[past.length - 1];
    if (options.coalesceKey && last && last.coalesceKey === options.coalesceKey && entry.at - last.at < 1100) {
      past = [...past.slice(0, -1), mergeEntries(last, entry)];
    } else {
      past = pushHistory(past, entry);
    }
    set({ projects: draft, past, future: [], ...options.extra });
    if (options.persist !== false) schedulePersist();
    return true;
  };

  const reconcile = (state: EditorState): Partial<EditorState> => {
    const project = activeProjectOf(state) ?? state.projects[0]!;
    const cards = project.cards;
    const cardIndex = clamp(state.activeCardIndex, 0, cards.length - 1);
    const card = cards[cardIndex]!;
    const ids = new Set(card.layers.map((layer) => layer.id));
    return {
      activeProjectId: project.id,
      activeCardIndex: cardIndex,
      selectedLayerIds: state.selectedLayerIds.filter((id) => ids.has(id)),
      editingLayerId: state.editingLayerId && ids.has(state.editingLayerId) ? state.editingLayerId : null,
      playhead: Math.min(state.playhead, timelineDurationOf(card)),
      playing: false,
      keySelection: [],
      expandedTimelineLayers: state.expandedTimelineLayers.filter((id) => ids.has(id)),
    };
  };

  const actions: EditorState = {
    projects: initial.projects,
    activeProjectId: initial.activeProjectId,
    activeCardIndex: 0,
    selectedLayerIds: [],
    past: [],
    future: [],
    saveStatus: 'saved',
    lastSavedAt: null,
    previewTheme: initial.previewTheme,
    zoom: 1,
    pan: { x: 0, y: 0 },
    viewport: { width: 1200, height: 800 },
    snapEnabled: true,
    guides: [],
    leftTab: 'blocks',
    leftOpen: true,
    rightOpen: true,
    timelineOpen: true,
    focusMode: false,
    focusRestore: null,
    editingLayerId: null,
    activeMobilePanel: null,
    modal: null,
    commandOpen: false,
    handTool: false,
    stageHintDismissed: readStageHintDismissed(),
    replayNonce: 0,
    staticPreview: false,
    playhead: 0,
    playing: true,
    playbackSpeed: 1,
    timelineZoom: 1,
    timelineHeight: 224,
    keySelection: [],
    expandedTimelineLayers: [],

    replayCard() {
      set((state) => ({
        replayNonce: state.replayNonce + 1,
        staticPreview: false,
        playhead: 0,
        playing: true,
        keySelection: [],
        editingLayerId: null,
      }));
    },

    setStaticPreview(value) {
      if (value) {
        set({ staticPreview: true, playing: false });
      } else {
        set({ staticPreview: false, playing: true, playhead: 0 });
      }
    },

    setPlayhead(time) {
      const duration = timelineDurationOf(activeCardOf(get()));
      const next = Number.isFinite(time) ? Math.min(duration, Math.max(0, roundTime(time))) : 0;
      set({ playhead: next });
    },

    setPlaying(playing) {
      const state = get();
      if (!playing) {
        set({ playing: false });
        return;
      }
      const duration = timelineDurationOf(activeCardOf(state));
      set({
        playing: true,
        staticPreview: false,
        playhead: state.playhead >= duration - 0.001 ? 0 : state.playhead,
      });
    },

    setPlaybackSpeed(speed) {
      set({ playbackSpeed: Math.min(2, Math.max(0.25, Number.isFinite(speed) ? speed : 1)) });
    },

    setTimelineZoom(zoom) {
      set({ timelineZoom: Math.min(4, Math.max(0.5, Number.isFinite(zoom) ? zoom : 1)) });
    },

    setTimelineHeight(height) {
      set({ timelineHeight: Math.min(480, Math.max(140, Number.isFinite(height) ? Math.round(height) : 224)) });
    },

    setKeySelection(refs) {
      set({ keySelection: refs });
    },

    toggleTimelineLayer(layerId) {
      const current = get().expandedTimelineLayers;
      set({
        expandedTimelineLayers: current.includes(layerId)
          ? current.filter((id) => id !== layerId)
          : [...current, layerId],
      });
    },

    applyPresetToSelection(name) {
      const state = get();
      const card = activeCardOf(state);
      const selected = selectedLayersOf(state);
      if (selected.length === 0) return 0;
      const duration = timelineDurationOf(card);
      const selectedIds = new Set(selected.map((layer) => layer.id));
      let applied = 0;
      commit(
        'Apply motion preset',
        ({ card: draftCard }) => {
          const start = Math.min(Math.max(0, state.playhead), Math.max(0, duration - 0.2));
          let index = 0;
          for (const layer of draftCard.layers) {
            if (!selectedIds.has(layer.id)) continue;
            const stagger = Math.min(index * 0.08, Math.max(0, duration - start - 0.2));
            const begin = start + stagger;
            const length = Math.max(0.08, Math.min(0.8, duration - begin));
            layer.motion = applyMotionPreset(layer.motion, name, { start: begin, duration: length });
            applied += 1;
            index += 1;
          }
        },
        { extra: { keySelection: [], playing: !state.staticPreview } },
      );
      return applied;
    },

    addKeyframe(layerId, property, time, value, ease) {
      const state = get();
      const card = activeCardOf(state);
      const layer = card.layers.find((item) => item.id === layerId);
      if (!layer || !MOTION_PROPERTIES.includes(property)) return null;
      const duration = timelineDurationOf(card);
      const t = roundTime(Math.min(duration, Math.max(0, time)));
      const motion: LayerMotion = layer.motion ? cloneValue(layer.motion) : { tracks: [] };
      let track = motion.tracks.find((item) => item.property === property);
      if (!track) {
        track = { property, keys: [] };
        motion.tracks.push(track);
      }
      const resolved = clampMotionValue(layer, property, value ?? baseMotionValue(layer, property));
      const existingIndex = track.keys.findIndex((key) => Math.abs(key.t - t) < 0.0005);
      let index: number;
      if (existingIndex >= 0) {
        const existing = track.keys[existingIndex]!;
        const nextKey = { ...existing, v: resolved };
        if (ease === null) delete nextKey.ease;
        else if (ease) nextKey.ease = ease;
        track.keys[existingIndex] = nextKey;
        index = existingIndex;
      } else {
        if (track.keys.length >= 240) return null;
        const key: { t: number; v: number | string; ease?: Easing } = { t, v: resolved };
        if (ease) key.ease = ease;
        track.keys.push(key);
        track.keys.sort((a, b) => a.t - b.t);
        index = track.keys.findIndex((item) => item.t === t && item.v === resolved);
        if (index < 0) return null;
      }
      const ref: KeyframeRef = { layerId, property, index };
      commit(
        'Add keyframe',
        ({ card: draftCard }) => {
          const target = draftCard.layers.find((item) => item.id === layerId);
          if (!target) return;
          target.motion = cloneValue(motion);
        },
        { extra: { keySelection: [ref], selectedLayerIds: [layerId], playing: false } },
      );
      return ref;
    },

    updateKeyframe(ref, patch, coalesceKey) {
      const state = get();
      const card = activeCardOf(state);
      const layer = card.layers.find((item) => item.id === ref.layerId);
      const track = layer?.motion?.tracks.find((item) => item.property === ref.property);
      if (!layer || !track || !track.keys[ref.index]) return null;
      const duration = timelineDurationOf(card);
      const motion = cloneValue(layer.motion!);
      const targetTrack = motion.tracks.find((item) => item.property === ref.property)!;
      const key = targetTrack.keys[ref.index]!;
      if (patch.time !== undefined) {
        key.t = roundTime(Math.min(duration, Math.max(0, Number.isFinite(patch.time) ? patch.time : key.t)));
      }
      if (patch.value !== undefined) key.v = clampMotionValue(layer, ref.property, patch.value);
      if (patch.ease !== undefined) {
        if (patch.ease === null) delete key.ease;
        else if (EASING_RE.test(patch.ease)) key.ease = patch.ease;
      }
      const sorted = [...targetTrack.keys].sort((a, b) => a.t - b.t);
      targetTrack.keys = sorted;
      const newIndex = sorted.indexOf(key);
      const newRef: KeyframeRef = { layerId: ref.layerId, property: ref.property, index: Math.max(0, newIndex) };
      commit(
        'Edit keyframe',
        ({ card: draftCard }) => {
          const target = draftCard.layers.find((item) => item.id === ref.layerId);
          if (!target) return;
          target.motion = cloneValue(motion);
        },
        {
          ...(coalesceKey ? { coalesceKey } : {}),
          extra: { keySelection: [newRef], playing: false },
        },
      );
      return newRef;
    },

    deleteKeyframes(refs) {
      const state = get();
      const targets = refs ?? state.keySelection;
      if (targets.length === 0) return 0;
      const card = activeCardOf(state);
      const duration = timelineDurationOf(card);
      const draftLayers = cloneValue(card.layers);
      let removed = 0;
      const byLayer = new Map<string, KeyframeRef[]>();
      for (const ref of targets) {
        if (!MOTION_PROPERTIES.includes(ref.property)) continue;
        const list = byLayer.get(ref.layerId) ?? [];
        list.push(ref);
        byLayer.set(ref.layerId, list);
      }
      for (const [layerId, list] of byLayer) {
        const layer = draftLayers.find((item) => item.id === layerId);
        if (!layer?.motion) continue;
        for (const ref of list) {
          const track = layer.motion.tracks.find((item) => item.property === ref.property);
          if (!track || !track.keys[ref.index]) continue;
          track.keys.splice(ref.index, 1);
          removed += 1;
        }
        layer.motion.tracks = layer.motion.tracks.filter((track) => track.keys.length > 0);
        if (layer.motion.tracks.length === 0) delete layer.motion;
      }
      if (removed === 0) return 0;
      commit(
        'Delete keyframes',
        ({ card: draftCard }) => {
          draftCard.layers = draftLayers;
        },
        { extra: { keySelection: [], playing: false, playhead: Math.min(state.playhead, duration) } },
      );
      return removed;
    },

    setKeyframeEase(refs, ease) {
      if (ease !== null && !EASING_RE.test(ease)) return;
      const state = get();
      const card = activeCardOf(state);
      const layers = cloneValue(card.layers);
      let changed = 0;
      for (const ref of refs) {
        const layer = layers.find((item) => item.id === ref.layerId);
        const track = layer?.motion?.tracks.find((item) => item.property === ref.property);
        const key = track?.keys[ref.index];
        if (!key) continue;
        if (ease === null) delete key.ease;
        else key.ease = ease;
        changed += 1;
      }
      if (changed === 0) return;
      commit(
        'Set keyframe easing',
        ({ card: draftCard }) => {
          draftCard.layers = layers;
        },
        { extra: { playing: false } },
      );
    },

    removeMotionTrack(layerId, property) {
      const state = get();
      const card = activeCardOf(state);
      const layer = card.layers.find((item) => item.id === layerId);
      if (!layer?.motion) return;
      commit(
        'Remove motion track',
        ({ card: draftCard }) => {
          const target = draftCard.layers.find((item) => item.id === layerId);
          if (!target?.motion) return;
          target.motion.tracks = target.motion.tracks.filter((track) => track.property !== property);
          if (target.motion.tracks.length === 0) delete target.motion;
        },
        { extra: { keySelection: [], playing: false } },
      );
      const remaining = (get().keySelection ?? []).filter((ref) => !(ref.layerId === layerId && ref.property === property));
      set({ keySelection: remaining });
    },

    setLayerPath(layerId, path, coalesceKey) {
      commit(
        'Edit motion path',
        ({ card }) => {
          const layer = card.layers.find((item) => item.id === layerId);
          if (!layer) return;
          const tracks = layer.motion?.tracks ?? [];
          if (!path || path.points.length < 2) {
            if (tracks.length === 0) delete layer.motion;
            else if (layer.motion) {
              delete layer.motion.path;
            }
            return;
          }
          const points = [...path.points]
            .map((point) => ({
              ...point,
              t: Math.round(clamp(point.t, 0, timelineDurationOf(card)) * 1000) / 1000,
              x: Math.round(point.x * 100) / 100,
              y: Math.round(point.y * 100) / 100,
            }))
            .sort((a, b) => a.t - b.t);
          layer.motion = { tracks: cloneValue(tracks), path: { points } };
        },
        coalesceKey ? { coalesceKey } : undefined,
      );
      const updatedDuration = timelineDurationOf(activeCardOf(get()));
      if (get().playhead > updatedDuration) set({ playhead: updatedDuration, playing: false });
    },

    updateThemeToken(theme, token, value, coalesceKey) {
      if (!THEME_TOKEN_KEYS[theme].includes(token)) return false;
      const cleaned = value === null ? null : value.trim();
      if (cleaned !== null && cleaned !== '' && !isSafeThemeColor(cleaned)) return false;
      const state = get();
      const project = activeProjectOf(state);
      const current = project.themeOverrides?.[theme]?.[token] ?? null;
      const nextValue = cleaned === null || cleaned === '' ? null : cleaned.startsWith('#') ? cleaned.toUpperCase() : cleaned;
      if (current === nextValue) return true;
      commit(
        'Edit theme',
        ({ project: draftProject }) => {
          const overrides = draftProject.themeOverrides ?? { dusk: {}, paper: {} };
          draftProject.themeOverrides = overrides;
          const tokens = { ...(overrides[theme] ?? {}) };
          if (nextValue === null) delete tokens[token];
          else tokens[token] = nextValue;
          overrides[theme] = tokens;
        },
        coalesceKey ? { coalesceKey } : undefined,
      );
      return true;
    },

    applyThemePalette(palette) {
      let applied = 0;
      commit('Apply palette from image', ({ project: draftProject }) => {
        const overrides = draftProject.themeOverrides ?? { dusk: {}, paper: {} };
        for (const theme of ['dusk', 'paper'] as ThemeName[]) {
          const source = palette[theme] ?? {};
          const tokens = { ...(overrides[theme] ?? {}) };
          for (const [token, raw] of Object.entries(source)) {
            if (!THEME_TOKEN_KEYS[theme].includes(token)) continue;
            if (typeof raw !== 'string' || !isSafeThemeColor(raw.trim())) continue;
            const trimmed = raw.trim();
            tokens[token] = trimmed.startsWith('#') ? trimmed.toUpperCase() : trimmed;
            applied += 1;
          }
          overrides[theme] = tokens;
        }
        draftProject.themeOverrides = overrides;
      });
      return applied;
    },

    resetTheme(theme) {
      const state = get();
      const project = activeProjectOf(state);
      if (Object.keys(project.themeOverrides?.[theme] ?? {}).length === 0) return;
      commit('Reset theme', ({ project: draftProject }) => {
        draftProject.themeOverrides = {
          dusk: { ...(draftProject.themeOverrides?.dusk ?? {}) },
          paper: { ...(draftProject.themeOverrides?.paper ?? {}) },
          [theme]: {},
        };
      });
    },

    remixProject(seed) {
      const state = get();
      const project = activeProjectOf(state);
      const nextSeed =
        seed !== undefined && Number.isFinite(seed) ? Math.max(0, Math.trunc(seed)) : Math.max(0, Math.trunc(project.remixSeed ?? 0)) + 1;
      commit(
        'Remix project',
        ({ project: draftProject }) => {
          const prng = createPrng(`nocturne-remix:${draftProject.id}:${nextSeed}`);
          draftProject.remixSeed = nextSeed;
          draftProject.themeOverrides = {
            dusk: remixThemeVariant('dusk', nextSeed),
            paper: remixThemeVariant('paper', nextSeed),
          };
          draftProject.cards.forEach((card, cardIndex) => {
            const duration = timelineDurationOf(card);
            // Texture seeds and counts.
            for (const layer of card.layers) {
              if (layer.type !== 'lines') continue;
              const count = typeof layer.props.count === 'number' ? layer.props.count : 5;
              (layer as unknown as { props: Record<string, unknown> }).props = {
                ...(layer.props as Record<string, unknown>),
                seed: `remix:${nextSeed}:${cardIndex}:${layer.id}`,
                count: Math.max(1, Math.min(400, Math.round(count * (0.85 + prng() * 0.35)))),
              };
            }
            // Seeded motion set, staggered in paint order.
            let motionIndex = 0;
            for (const layer of [...card.layers].sort((a, b) => (a.z ?? 0) - (b.z ?? 0))) {
              const preset = remixPresetFor(layer, prng);
              const delay = Math.min(motionIndex * 0.06 + prng() * 0.06, Math.max(0, duration - 0.25));
              const length = Math.max(0.08, Math.min(0.8, duration - delay));
              layer.motion = applyMotionPreset(layer.motion, preset, { start: delay, duration: length });
              motionIndex += 1;
            }
            // Slight seeded layout variation: rotate equal-size sibling slots and nudge light layers.
            const groups = new Map<string, Layer[]>();
            for (const layer of card.layers) {
              if (!['tile', 'repo-card', 'badge', 'section-title'].includes(layer.type)) continue;
              const key = `${layer.type}:${Math.round(layer.w)}x${Math.round(layer.h)}`;
              const list = groups.get(key) ?? [];
              list.push(layer);
              groups.set(key, list);
            }
            for (const group of groups.values()) {
              if (group.length < 2) continue;
              const slots = group.map((layer) => ({ x: layer.x, y: layer.y }));
              const shift = 1 + (Math.floor(prng() * (group.length - 1)) % Math.max(1, group.length - 1));
              group.forEach((layer, index) => {
                const slot = slots[(index + shift) % slots.length]!;
                layer.x = slot.x;
                layer.y = slot.y;
              });
            }
            for (const layer of card.layers) {
              if (!['text', 'badge', 'divider', 'stat'].includes(layer.type)) continue;
              const maxX = Math.max(0, card.canvas.width - layer.w);
              const maxY = Math.max(0, card.canvas.height - layer.h);
              const dx = Math.round((prng() * 2 - 1) * 6);
              const dy = Math.round((prng() * 2 - 1) * 4);
              layer.x = Math.round(Math.min(maxX, Math.max(0, layer.x + dx)) * 100) / 100;
              layer.y = Math.round(Math.min(maxY, Math.max(0, layer.y + dy)) * 100) / 100;
            }
          });
        },
        {
          extra: {
            playhead: 0,
            playing: !state.staticPreview,
            keySelection: [],
            editingLayerId: null,
            expandedTimelineLayers: [],
          },
        },
      );
      return nextSeed;
    },

    createProjectFromStarter(options) {
      const seed = Math.max(0, Math.trunc(options.seed ?? 1));
      const starter = generateStarterProject(options.snapshot, {
        theme: options.theme,
        density: options.density,
        cardSet: options.cardSet,
        template: options.template,
        seed,
        ...(options.avatarDataUrl ? { avatarDataUrl: options.avatarDataUrl } : {}),
      });
      const project = createProject({
        name: options.name?.trim() || starter.name,
        theme: options.theme,
        cards: starter.cards,
        github: { username: options.username, snapshot: options.snapshot },
        remixSeed: seed,
      });
      set((state) => ({
        projects: [...state.projects, project],
        activeProjectId: project.id,
        activeCardIndex: 0,
        selectedLayerIds: [],
        editingLayerId: null,
        past: [],
        future: [],
        previewTheme: options.theme,
        zoom: 1,
        pan: { x: 0, y: 0 },
        guides: [],
        modal: null,
        playhead: 0,
        playing: true,
        staticPreview: false,
        keySelection: [],
        expandedTimelineLayers: [],
      }));
      schedulePersist();
      return project.id;
    },

    selectLayer(id, mode = 'replace') {
      const card = activeCardOf(get());
      if (!card.layers.some((layer) => layer.id === id)) return;
      const current = get().selectedLayerIds;
      if (mode === 'toggle') {
        set({ selectedLayerIds: current.includes(id) ? current.filter((item) => item !== id) : [...current, id] });
      } else if (mode === 'add') {
        set({ selectedLayerIds: current.includes(id) ? current : [...current, id] });
      } else {
        set({ selectedLayerIds: [id] });
      }
    },

    setSelection(ids) {
      const card = activeCardOf(get());
      const existing = new Set(card.layers.map((layer) => layer.id));
      set({ selectedLayerIds: [...new Set(ids.filter((id) => existing.has(id)))] });
    },

    clearSelection() {
      set({ selectedLayerIds: [], editingLayerId: null });
    },

    selectAllLayers() {
      const state = get();
      const card = activeCardOf(state);
      const project = activeProjectOf(state);
      const ui = project.layerState[card.name] ?? {};
      set({ selectedLayerIds: card.layers.filter((layer) => ui[layer.id]?.locked !== true).map((layer) => layer.id) });
    },

    openProject(id) {
      const project = get().projects.find((item) => item.id === id);
      if (!project) return false;
      set({
        activeProjectId: project.id,
        activeCardIndex: 0,
        selectedLayerIds: [],
        editingLayerId: null,
        past: [],
        future: [],
        previewTheme: project.theme,
        zoom: 1,
        pan: { x: 0, y: 0 },
        guides: [],
        leftTab: 'blocks',
        modal: null,
        playhead: 0,
        playing: true,
        staticPreview: false,
        keySelection: [],
        expandedTimelineLayers: [],
      });
      schedulePersist();
      return true;
    },

    createStarterProjectAction(name) {
      const project = createStarterProject();
      if (name?.trim()) project.name = name.trim();
      set((state) => ({
        projects: [...state.projects, project],
        activeProjectId: project.id,
        activeCardIndex: 0,
        selectedLayerIds: [],
        editingLayerId: null,
        past: [],
        future: [],
        previewTheme: project.theme,
        zoom: 1,
        pan: { x: 0, y: 0 },
        guides: [],
        modal: null,
        playhead: 0,
        playing: true,
        staticPreview: false,
        keySelection: [],
        expandedTimelineLayers: [],
      }));
      schedulePersist();
      return project.id;
    },

    createBlankProjectAction(name) {
      const project = createBlankProject(name?.trim() || 'Untitled project');
      set((state) => ({
        projects: [...state.projects, project],
        activeProjectId: project.id,
        activeCardIndex: 0,
        selectedLayerIds: [],
        editingLayerId: null,
        past: [],
        future: [],
        previewTheme: project.theme,
        zoom: 1,
        pan: { x: 0, y: 0 },
        guides: [],
        modal: null,
        playhead: 0,
        playing: true,
        staticPreview: false,
        keySelection: [],
        expandedTimelineLayers: [],
      }));
      schedulePersist();
      return project.id;
    },

    openTemplateAsNewProject(templateId, name) {
      const project = createProjectFromTemplate(templateId, name);
      if (!project) return false;
      set((state) => ({
        projects: [...state.projects, project],
        activeProjectId: project.id,
        activeCardIndex: 0,
        selectedLayerIds: [],
        editingLayerId: null,
        past: [],
        future: [],
        previewTheme: project.theme,
        zoom: 1,
        pan: { x: 0, y: 0 },
        guides: [],
        modal: null,
        playhead: 0,
        playing: true,
        staticPreview: false,
        keySelection: [],
        expandedTimelineLayers: [],
      }));
      schedulePersist();
      return true;
    },

    appendTemplate(templateId) {
      let added = 0;
      const state = get();
      const project = activeProjectOf(state);
      const cards = appendTemplateCards(project, templateId);
      if (cards.length === 0) return 0;
      added = cards.length;
      commit(
        'Append template',
        ({ project: draftProject }) => {
          draftProject.cards.push(...cards.map((card) => cloneValue(card)));
        },
        {
          extra: {
            activeCardIndex: project.cards.length + cards.length - 1,
            selectedLayerIds: [],
            editingLayerId: null,
            modal: null,
          },
        },
      );
      return added;
    },

    renameProject(name) {
      const next = name.trim();
      const state = get();
      const project = activeProjectOf(state);
      if (!next || next === project.name) return;
      commit(
        'Rename project',
        ({ project: draftProject }) => {
          draftProject.name = next;
        },
        { coalesceKey: `rename-project:${project.id}` },
      );
    },

    duplicateProject(id) {
      const state = get();
      const source = id ? state.projects.find((project) => project.id === id) : activeProjectOf(state);
      if (!source) return null;
      const now = new Date().toISOString();
      const copy: NocturneProject = {
        ...cloneValue(source),
        id: `project-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        name: `${source.name} copy`,
        createdAt: now,
        updatedAt: now,
      };
      set({
        projects: [...state.projects, copy],
        activeProjectId: copy.id,
        activeCardIndex: 0,
        selectedLayerIds: [],
        editingLayerId: null,
        past: [],
        future: [],
        previewTheme: copy.theme,
        zoom: 1,
        pan: { x: 0, y: 0 },
        guides: [],
        modal: null,
        playhead: 0,
        playing: true,
        staticPreview: false,
        keySelection: [],
        expandedTimelineLayers: [],
      });
      schedulePersist();
      return copy.id;
    },

    deleteProject(id) {
      const state = get();
      const targetId = id ?? state.activeProjectId;
      if (!state.projects.some((project) => project.id === targetId)) return null;
      const snapshot: ProjectsSnapshot = {
        projects: cloneValue(state.projects),
        activeProjectId: state.activeProjectId,
        activeCardIndex: state.activeCardIndex,
        previewTheme: state.previewTheme,
      };
      let remaining = state.projects.filter((project) => project.id !== targetId);
      if (remaining.length === 0) remaining = [createBlankProject()];
      const active =
        targetId === state.activeProjectId
          ? remaining[0]!
          : remaining.find((project) => project.id === state.activeProjectId) ?? remaining[0]!;
      set({
        projects: remaining,
        activeProjectId: active.id,
        activeCardIndex: targetId === state.activeProjectId ? 0 : state.activeCardIndex,
        selectedLayerIds: [],
        editingLayerId: null,
        past: [],
        future: [],
        previewTheme: targetId === state.activeProjectId ? active.theme : state.previewTheme,
        zoom: 1,
        pan: { x: 0, y: 0 },
        guides: [],
        playhead: 0,
        playing: false,
        keySelection: [],
        expandedTimelineLayers: [],
      });
      schedulePersist();
      return snapshot;
    },

    restoreProjects(snapshot) {
      if (!snapshot.projects.some((project) => project.id === snapshot.activeProjectId)) return;
      const active = snapshot.projects.find((project) => project.id === snapshot.activeProjectId)!;
      set({
        projects: cloneValue(snapshot.projects),
        activeProjectId: snapshot.activeProjectId,
        activeCardIndex: clamp(snapshot.activeCardIndex, 0, active.cards.length - 1),
        previewTheme: snapshot.previewTheme,
        selectedLayerIds: [],
        editingLayerId: null,
        past: [],
        future: [],
        zoom: 1,
        pan: { x: 0, y: 0 },
        guides: [],
        playhead: 0,
        playing: true,
        staticPreview: false,
        keySelection: [],
        expandedTimelineLayers: [],
      });
      schedulePersist();
    },

    importProjectFromJson(json, options) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(json);
      } catch {
        return false;
      }
      const project = parseProjectBackup(parsed);
      if (!project) return false;
      const state = get();
      if (options?.freshId || state.projects.some((item) => item.id === project.id)) {
        project.id = `project-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      }
      set({
        projects: [...state.projects, project],
        activeProjectId: project.id,
        activeCardIndex: 0,
        selectedLayerIds: [],
        editingLayerId: null,
        past: [],
        future: [],
        previewTheme: project.theme,
        zoom: 1,
        pan: { x: 0, y: 0 },
        guides: [],
        modal: null,
        playhead: 0,
        playing: true,
        staticPreview: false,
        keySelection: [],
        expandedTimelineLayers: [],
      });
      schedulePersist();
      return true;
    },

    exportProjectJson() {
      const project = activeProjectOf(get());
      return buildBackup(project);
    },

    setActiveCard(index) {
      const state = get();
      const project = activeProjectOf(state);
      const next = clamp(index, 0, project.cards.length - 1);
      if (next === state.activeCardIndex) return;
      set({
        activeCardIndex: next,
        selectedLayerIds: [],
        editingLayerId: null,
        guides: [],
        playhead: 0,
        playing: !state.staticPreview,
        keySelection: [],
        expandedTimelineLayers: [],
      });
    },

    addBlankCard() {
      const state = get();
      const project = activeProjectOf(state);
      const name = uniqueCardName(project.cards, 'card');
      const card = blankCard(name);
      commit(
        'Add card',
        ({ project: draftProject }) => {
          draftProject.cards.push(card);
        },
        {
          extra: {
            activeCardIndex: project.cards.length,
            selectedLayerIds: [],
            editingLayerId: null,
            playhead: 0,
            playing: !state.staticPreview,
            keySelection: [],
            expandedTimelineLayers: [],
          },
        },
      );
      return name;
    },

    duplicateCard(index) {
      const state = get();
      const project = activeProjectOf(state);
      const sourceIndex = clamp(index ?? state.activeCardIndex, 0, project.cards.length - 1);
      const source = project.cards[sourceIndex]!;
      const copy = cloneValue(source);
      copy.name = uniqueCardName(project.cards, `${source.name}-copy`);
      const sourceState = project.layerState[source.name];
      commit(
        'Duplicate card',
        ({ project: draftProject }) => {
          draftProject.cards.splice(sourceIndex + 1, 0, copy);
          if (sourceState) draftProject.layerState[copy.name] = cloneValue(sourceState);
        },
        {
          extra: {
            activeCardIndex: sourceIndex + 1,
            selectedLayerIds: [],
            editingLayerId: null,
            playhead: 0,
            playing: !state.staticPreview,
            keySelection: [],
            expandedTimelineLayers: [],
          },
        },
      );
      return copy.name;
    },

    deleteCard(index) {
      const state = get();
      const project = activeProjectOf(state);
      if (project.cards.length <= 1) return 0;
      const targetIndex = clamp(index ?? state.activeCardIndex, 0, project.cards.length - 1);
      const target = project.cards[targetIndex]!;
      const nextActive = targetIndex === project.cards.length - 1 ? targetIndex - 1 : targetIndex;
      commit(
        'Delete card',
        ({ project: draftProject }) => {
          draftProject.cards.splice(targetIndex, 1);
          delete draftProject.layerState[target.name];
        },
        {
          extra: {
            activeCardIndex: nextActive,
            selectedLayerIds: [],
            editingLayerId: null,
            playhead: 0,
            playing: !state.staticPreview,
            keySelection: [],
            expandedTimelineLayers: [],
          },
        },
      );
      return 1;
    },

    renameCard(index, name) {
      const state = get();
      const project = activeProjectOf(state);
      const targetIndex = clamp(index, 0, project.cards.length - 1);
      const card = project.cards[targetIndex]!;
      const trimmed = name.trim();
      if (!trimmed || trimmed.length > 120) return false;
      if (trimmed !== card.name && project.cards.some((item, itemIndex) => itemIndex !== targetIndex && item.name === trimmed)) {
        return false;
      }
      if (trimmed === card.name) return true;
      const oldName = card.name;
      commit('Rename card', ({ project: draftProject }) => {
        draftProject.cards[targetIndex]!.name = trimmed;
        renameLayerStateKey(draftProject, oldName, trimmed);
      });
      return true;
    },

    reorderCards(from, to) {
      const state = get();
      const project = activeProjectOf(state);
      const length = project.cards.length;
      const source = clamp(from, 0, length - 1);
      const target = clamp(to, 0, length - 1);
      if (source === target) return;
      const active = state.activeCardIndex;
      let nextActive = active;
      if (active === source) nextActive = target;
      else if (source < active && target >= active) nextActive = active - 1;
      else if (source > active && target <= active) nextActive = active + 1;
      commit(
        'Reorder cards',
        ({ project: draftProject }) => {
          const [moved] = draftProject.cards.splice(source, 1);
          if (moved) draftProject.cards.splice(target, 0, moved);
        },
        { extra: { activeCardIndex: clamp(nextActive, 0, length - 1) } },
      );
    },

    updateCardSettings(patch, coalesceKey) {
      const state = get();
      const project = activeProjectOf(state);
      const card = activeCardOf(state);
      if (patch.name !== undefined) {
        const trimmed = patch.name.trim();
        if (trimmed && trimmed.length <= 120 && trimmed !== card.name) {
          const conflict = project.cards.some((item) => item.name === trimmed && item !== card);
          if (conflict) return;
        }
      }
      commit(
        'Edit card',
        ({ card: draftCard, project: draftProject }) => {
          if (patch.name !== undefined) {
            const trimmed = patch.name.trim();
            if (trimmed && trimmed.length <= 120 && trimmed !== draftCard.name && !draftProject.cards.some((item) => item !== draftCard && item.name === trimmed)) {
              const oldName = draftCard.name;
              draftCard.name = trimmed;
              renameLayerStateKey(draftProject, oldName, trimmed);
            }
          }
          if (patch.canvas) {
            if (typeof patch.canvas.width === 'number' && Number.isFinite(patch.canvas.width)) {
              draftCard.canvas.width = clamp(patch.canvas.width, 64, 4096);
            }
            if (typeof patch.canvas.height === 'number' && Number.isFinite(patch.canvas.height)) {
              draftCard.canvas.height = clamp(patch.canvas.height, 64, 4096);
            }
            if (patch.canvas.background === null) {
              delete draftCard.canvas.background;
            } else if (typeof patch.canvas.background === 'string' && patch.canvas.background.trim()) {
              draftCard.canvas.background = patch.canvas.background.trim();
            }
            if (patch.canvas.radius === null) {
              delete draftCard.canvas.radius;
            } else if (typeof patch.canvas.radius === 'number' && Number.isFinite(patch.canvas.radius)) {
              draftCard.canvas.radius = clamp(patch.canvas.radius, 0, 200);
            }
            if (patch.canvas.pattern === null) {
              delete draftCard.canvas.pattern;
              delete draftCard.canvas.patternOpacity;
            } else if (typeof patch.canvas.pattern === 'string' && CANVAS_PATTERNS.includes(patch.canvas.pattern as CanvasPattern)) {
              draftCard.canvas.pattern = patch.canvas.pattern as CanvasPattern;
            }
            if (patch.canvas.patternOpacity === null) {
              delete draftCard.canvas.patternOpacity;
            } else if (
              typeof patch.canvas.patternOpacity === 'number' &&
              Number.isFinite(patch.canvas.patternOpacity) &&
              patch.canvas.pattern !== null
            ) {
              draftCard.canvas.patternOpacity = Math.round(clamp(patch.canvas.patternOpacity, 0.05, 1) * 100) / 100;
            }
          }
          if (patch.timeline) {
            const timeline = draftCard.timeline ?? { duration: 3, loop: false };
            const floor = Math.max(0.1, maxKeyTime(draftCard));
            if (typeof patch.timeline.duration === 'number' && Number.isFinite(patch.timeline.duration)) {
              timeline.duration = Math.round(clamp(patch.timeline.duration, floor, 120) * 100) / 100;
            }
            if (typeof patch.timeline.loop === 'boolean') timeline.loop = patch.timeline.loop;
            draftCard.timeline = timeline;
          }
          if (patch.export) {
            const current = draftCard.export ?? {};
            const nextExport = { ...current };
            if (patch.export.fonts === 'embedded' || patch.export.fonts === 'system') nextExport.fonts = patch.export.fonts;
            if (typeof patch.export.themePair === 'boolean') nextExport.themePair = patch.export.themePair;
            draftCard.export = nextExport;
          }
        },
        coalesceKey ? { coalesceKey } : undefined,
      );
      if (patch.timeline) {
        const duration = timelineDurationOf(activeCardOf(get()));
        if (get().playhead > duration) set({ playhead: duration, playing: false });
      }
    },

    setPreviewTheme(theme) {
      set({ previewTheme: theme });
    },

    addLayer(type, point) {
      const state = get();
      const card = activeCardOf(state);
      const layer = createDefaultLayer(type, card, point);
      commit(
        'Add layer',
        ({ card: draftCard }) => {
          draftCard.layers.push(cloneValue(layer));
        },
        { extra: { selectedLayerIds: [layer.id], editingLayerId: null } },
      );
      return layer;
    },

    addBadge() {
      const state = get();
      const card = activeCardOf(state);
      const layer = createDefaultLayer('badge', card) as Extract<Layer, { type: 'badge' }>;
      layer.props = { label: 'Badge', dot: true };
      const margin = Math.max(12, Math.round(Math.min(36, card.canvas.width * 0.05, card.canvas.height * 0.06)));
      const step = 36;
      const existing = card.layers.filter((item) => item.type === 'badge');
      let x = margin;
      let y = Math.max(margin, card.canvas.height - margin - layer.h);
      const overlaps = (cx: number, cy: number) =>
        existing.some(
          (item) =>
            cx < item.x + item.w + 8 &&
            cx + layer.w + 8 > item.x &&
            cy < item.y + item.h + 8 &&
            cy + layer.h + 8 > item.y,
        );
      let attempts = 0;
      while (overlaps(x, y) && attempts < 60) {
        y -= step;
        if (y < margin) {
          y = Math.max(margin, card.canvas.height - margin - layer.h);
          x += layer.w + 8;
        }
        attempts += 1;
      }
      const placed = clampLayerToCanvas(card.canvas, x, y, layer.w, layer.h);
      layer.x = placed.x;
      layer.y = placed.y;
      const maxZ = card.layers.reduce((max, item) => Math.max(max, item.z ?? 0), 0);
      layer.z = Math.max(0, maxZ + 1);
      commit(
        'Add badge',
        ({ card: draftCard }) => {
          draftCard.layers.push(cloneValue(layer));
        },
        { extra: { selectedLayerIds: [layer.id], editingLayerId: null } },
      );
      return layer;
    },

    updateLayer(layerId, patch, coalesceKey) {
      commit(
        'Edit layer',
        ({ card }) => {
          const layer = card.layers.find((item) => item.id === layerId);
          if (!layer) return;
          const next: LayerLayoutPatch = {};
          if (typeof patch.x === 'number' && Number.isFinite(patch.x)) next.x = Math.round(patch.x * 100) / 100;
          if (typeof patch.y === 'number' && Number.isFinite(patch.y)) next.y = Math.round(patch.y * 100) / 100;
          if (typeof patch.w === 'number' && Number.isFinite(patch.w)) next.w = Math.max(4, Math.round(patch.w * 100) / 100);
          if (typeof patch.h === 'number' && Number.isFinite(patch.h)) next.h = Math.max(4, Math.round(patch.h * 100) / 100);
          if (typeof patch.z === 'number' && Number.isFinite(patch.z)) {
            next.z = clamp(Math.round(patch.z), -999, 999);
          }
          if (typeof patch.opacity === 'number' && Number.isFinite(patch.opacity)) next.opacity = clamp(patch.opacity, 0, 1);
          if (typeof patch.rotate === 'number' && Number.isFinite(patch.rotate)) {
            const rotate = normalizeRotation(patch.rotate);
            next.rotate = rotate === 0 ? undefined : rotate;
          }
          if (layer.type === 'group') {
            const from = { x: layer.x, y: layer.y, w: layer.w, h: layer.h };
            const to = { x: next.x ?? from.x, y: next.y ?? from.y, w: next.w ?? from.w, h: next.h ?? from.h };
            if (to.x !== from.x || to.y !== from.y || to.w !== from.w || to.h !== from.h) {
              scaleTreeToBounds(card, layer.id, from, to);
            }
            if (next.z !== undefined) layer.z = next.z;
            if (next.opacity !== undefined) layer.opacity = next.opacity;
            if (next.rotate !== undefined) layer.rotate = next.rotate;
            if (typeof patch.rotate === 'number' && next.rotate === undefined) delete layer.rotate;
            return;
          }
          Object.assign(layer, next);
          if (layer.rotate === undefined) delete layer.rotate;
        },
        coalesceKey ? { coalesceKey } : undefined,
      );
    },

    updateLayerProps(layerId, patch, coalesceKey) {
      commit(
        'Edit props',
        ({ card }) => {
          const layer = card.layers.find((item) => item.id === layerId);
          if (!layer) return;
          const current = { ...(layer.props as Record<string, unknown>) };
          for (const [key, value] of Object.entries(patch)) {
            if (value === undefined) delete current[key];
            else current[key] = value;
          }
          (layer as unknown as { props: Record<string, unknown> }).props = current;
        },
        coalesceKey ? { coalesceKey } : undefined,
      );
      const updatedDuration = timelineDurationOf(activeCardOf(get()));
      if (get().playhead > updatedDuration) set({ playhead: updatedDuration, playing: false });
    },

    setLayerBind(layerId, prop, path) {
      commit(
        'Bind data',
        ({ card }) => {
          const layer = card.layers.find((item) => item.id === layerId);
          if (!layer) return;
          const next = { ...(layer.bind ?? {}) };
          const trimmed = path?.trim() ?? '';
          if (trimmed) next[prop] = trimmed;
          else delete next[prop];
          if (Object.keys(next).length === 0) delete layer.bind;
          else layer.bind = next;
        },
        { coalesceKey: `bind:${layerId}:${prop}` },
      );
    },

    renameLayer(layerId, newId) {
      const trimmed = newId.trim();
      if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(trimmed)) return false;
      const state = get();
      const card = activeCardOf(state);
      const layer = card.layers.find((item) => item.id === layerId);
      if (!layer) return false;
      if (trimmed === layerId) return true;
      if (card.layers.some((item) => item.id === trimmed)) return false;
      commit(
        'Rename layer',
        ({ project, card: draftCard }) => {
          const target = draftCard.layers.find((item) => item.id === layerId);
          if (!target) return;
          target.id = trimmed;
          for (const child of draftCard.layers) {
            if (child.parentId === layerId) child.parentId = trimmed;
          }
          const cardState = project.layerState[draftCard.name];
          if (cardState?.[layerId]) {
            cardState[trimmed] = cardState[layerId]!;
            delete cardState[layerId];
          }
        },
        {
          extra: {
            selectedLayerIds: state.selectedLayerIds.map((id) => (id === layerId ? trimmed : id)),
            editingLayerId: state.editingLayerId === layerId ? trimmed : state.editingLayerId,
          },
        },
      );
      return true;
    },

    deleteLayers(ids) {
      const state = get();
      const card = activeCardOf(state);
      const initial = (ids ?? state.selectedLayerIds).filter((id) => card.layers.some((layer) => layer.id === id));
      const expanded = expandSelectionWithDescendants(card, initial);
      const targets = new Set(expanded);
      if (targets.size === 0) return 0;
      commit(
        'Delete layers',
        ({ project, card: draftCard }) => {
          draftCard.layers = draftCard.layers.filter((layer) => !targets.has(layer.id));
          const cardState = project.layerState[draftCard.name];
          if (cardState) {
            for (const id of targets) delete cardState[id];
            if (Object.keys(cardState).length === 0) delete project.layerState[draftCard.name];
          }
        },
        {
          extra: {
            selectedLayerIds: state.selectedLayerIds.filter((id) => !targets.has(id)),
            editingLayerId: state.editingLayerId && targets.has(state.editingLayerId) ? null : state.editingLayerId,
          },
        },
      );
      return targets.size;
    },

    duplicateLayers(ids) {
      const state = get();
      const card = activeCardOf(state);
      const requested = new Set(ids ?? state.selectedLayerIds);
      const roots = card.layers.filter(
        (layer) =>
          requested.has(layer.id) &&
          !card.layers.some((candidate) => requested.has(candidate.id) && isDescendant(card, layer.id, candidate.id)),
      );
      if (roots.length === 0) return [];
      const workingCard = cloneValue(card);
      const maxZ = card.layers.reduce((max, layer) => Math.max(max, layer.z ?? 0), 0);
      const createdRoots: Layer[] = [];
      const allCreated: Layer[] = [];
      let offsetIndex = 1;
      const cloneOne = (source: Layer, parentId: string | undefined, isRoot: boolean) => {
        const copy = cloneValue(source);
        copy.id = uniqueLayerId(workingCard, source.type);
        copy.x = Math.round((copy.x + 16) * 100) / 100;
        copy.y = Math.round((copy.y + 16) * 100) / 100;
        copy.z = Math.max(0, maxZ + offsetIndex);
        offsetIndex += 1;
        if (parentId === undefined) delete copy.parentId;
        else copy.parentId = parentId;
        workingCard.layers.push(copy);
        allCreated.push(copy);
        if (isRoot) createdRoots.push(copy);
        for (const child of directChildren(card, source.id)) cloneOne(child, copy.id, false);
      };
      for (const root of roots) cloneOne(root, root.parentId, true);
      commit(
        'Duplicate layers',
        ({ card: draftCard }) => {
          draftCard.layers.push(...allCreated.map((layer) => cloneValue(layer)));
        },
        { extra: { selectedLayerIds: createdRoots.map((layer) => layer.id), editingLayerId: null } },
      );
      return createdRoots.map((layer) => layer.id);
    },

    copySelection() {
      const state = get();
      const card = activeCardOf(state);
      const expanded = new Set(expandSelectionWithDescendants(card, state.selectedLayerIds));
      const layers = card.layers.filter((layer) => expanded.has(layer.id));
      clipboard = cloneValue(layers);
      clipboardPastes = 0;
      return clipboard.length;
    },

    pasteClipboard() {
      if (clipboard.length === 0) return [];
      const state = get();
      const card = activeCardOf(state);
      clipboardPastes += 1;
      const offset = 16 * clipboardPastes;
      const clipIds = new Set(clipboard.map((layer) => layer.id));
      const roots = clipboard.filter((layer) => !layer.parentId || !clipIds.has(layer.parentId));
      const workingCard = cloneValue(card);
      const maxZ = card.layers.reduce((max, layer) => Math.max(max, layer.z ?? 0), 0);
      const createdRoots: Layer[] = [];
      const allCreated: Layer[] = [];
      let index = 1;
      const cloneOne = (source: Layer, parentId: string | undefined, isRoot: boolean) => {
        const copy = cloneValue(source);
        copy.id = uniqueLayerId(workingCard, source.type);
        copy.x = Math.round((copy.x + offset) * 100) / 100;
        copy.y = Math.round((copy.y + offset) * 100) / 100;
        copy.z = Math.max(0, maxZ + index);
        index += 1;
        if (parentId === undefined) delete copy.parentId;
        else copy.parentId = parentId;
        workingCard.layers.push(copy);
        allCreated.push(copy);
        if (isRoot) createdRoots.push(copy);
        for (const child of clipboard.filter((layer) => layer.parentId === source.id)) cloneOne(child, copy.id, false);
      };
      for (const root of roots) {
        const parentId = root.parentId && card.layers.some((layer) => layer.id === root.parentId) ? root.parentId : undefined;
        cloneOne(root, parentId, true);
      }
      commit(
        'Paste layers',
        ({ card: draftCard }) => {
          draftCard.layers.push(...allCreated.map((layer) => cloneValue(layer)));
        },
        { extra: { selectedLayerIds: createdRoots.map((layer) => layer.id), editingLayerId: null } },
      );
      return createdRoots.map((layer) => layer.id);
    },

    toggleLayersLock(ids) {
      const state = get();
      const card = activeCardOf(state);
      const project = activeProjectOf(state);
      const targets = (ids ?? state.selectedLayerIds).filter((id) => card.layers.some((layer) => layer.id === id));
      if (targets.length === 0) return false;
      const currentlyLocked = targets.every((id) => layerUiStateOf(project, card.name, id).locked === true);
      const nextLocked = !currentlyLocked;
      commit(
        'Toggle lock',
        ({ project: draftProject }) => {
          const cardState = (draftProject.layerState[card.name] ??= {});
          for (const id of targets) {
            const ui = { ...(cardState[id] ?? {}) };
            if (nextLocked) ui.locked = true;
            else delete ui.locked;
            if (Object.keys(ui).length === 0) delete cardState[id];
            else cardState[id] = ui;
          }
          if (Object.keys(cardState).length === 0) delete draftProject.layerState[card.name];
        },
        { extra: nextLocked ? { editingLayerId: null } : undefined },
      );
      return nextLocked;
    },

    toggleLayerHidden(layerId) {
      const state = get();
      const card = activeCardOf(state);
      const project = activeProjectOf(state);
      if (!card.layers.some((layer) => layer.id === layerId)) return false;
      const currentlyHidden = layerUiStateOf(project, card.name, layerId).hidden === true;
      const nextHidden = !currentlyHidden;
      commit(
        'Toggle visibility',
        ({ project: draftProject }) => {
          const cardState = (draftProject.layerState[card.name] ??= {});
          const ui = { ...(cardState[layerId] ?? {}) };
          if (nextHidden) ui.hidden = true;
          else delete ui.hidden;
          if (Object.keys(ui).length === 0) delete cardState[layerId];
          else cardState[layerId] = ui;
          if (Object.keys(cardState).length === 0) delete draftProject.layerState[card.name];
        },
        {
          extra: nextHidden
            ? {
                selectedLayerIds: state.selectedLayerIds.filter((id) => id !== layerId),
                editingLayerId: state.editingLayerId === layerId ? null : state.editingLayerId,
              }
            : undefined,
        },
      );
      return nextHidden;
    },

    bringForward(layerId) {
      moveZ(layerId, 'forward');
    },
    sendBackward(layerId) {
      moveZ(layerId, 'backward');
    },
    bringToFront(layerId) {
      moveZ(layerId, 'front');
    },
    sendToBack(layerId) {
      moveZ(layerId, 'back');
    },

    moveLayerToDisplayIndex(layerId, displayIndex) {
      const state = get();
      const card = activeCardOf(state);
      const topDown = layersTopDown(card);
      const from = topDown.findIndex((layer) => layer.id === layerId);
      if (from < 0) return;
      const target = clamp(displayIndex, 0, topDown.length - 1);
      if (target === from) return;
      commit('Reorder layer', ({ card: draftCard }) => {
        const order = layersTopDown(draftCard).map((layer) => layer.id);
        const [moved] = order.splice(from, 1);
        if (!moved) return;
        order.splice(target, 0, moved);
        applyZOrder(draftCard, order.reverse());
      });
    },

    nudgeSelection(dx, dy) {
      const state = get();
      const project = activeProjectOf(state);
      const card = activeCardOf(state);
      const selected = selectedLayersOf(state).filter((layer) => !layerUiStateOf(project, card.name, layer.id).locked);
      if (selected.length === 0) return;
      const ids = selected.map((layer) => layer.id).join(',');
      commit(
        'Nudge',
        ({ card: draftCard }) => {
          for (const layer of selected) translateTree(draftCard, layer.id, dx, dy);
        },
        { coalesceKey: `nudge:${card.name}:${ids}` },
      );
    },

    setSelectionPosition(x, y) {
      const state = get();
      const selected = selectedLayersOf(state);
      if (selected.length === 0) return;
      const minX = Math.min(...selected.map((layer) => layer.x));
      const minY = Math.min(...selected.map((layer) => layer.y));
      const dx = x - minX;
      const dy = y - minY;
      if (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001) return;
      const ids = selected.map((layer) => layer.id).join(',');
      commit(
        'Move selection',
        ({ card }) => {
          for (const layer of selected) translateTree(card, layer.id, dx, dy);
        },
        { coalesceKey: `position:${ids}` },
      );
    },

    setSelectionOpacity(opacity) {
      const state = get();
      const selected = selectedLayersOf(state);
      if (selected.length === 0) return;
      const value = clamp(opacity, 0, 1);
      const ids = selected.map((layer) => layer.id).join(',');
      commit(
        'Set opacity',
        ({ card }) => {
          for (const layer of card.layers) {
            if (selected.some((item) => item.id === layer.id)) layer.opacity = value;
          }
        },
        { coalesceKey: `opacity:${ids}` },
      );
    },

    setSelectionSize(width, height, coalesceKey) {
      const state = get();
      const card = activeCardOf(state);
      const selected = selectedLayersOf(state);
      if (selected.length === 0) return;
      const nextW = typeof width === 'number' && Number.isFinite(width) ? Math.max(4, Math.round(width * 100) / 100) : undefined;
      const nextH = typeof height === 'number' && Number.isFinite(height) ? Math.max(4, Math.round(height * 100) / 100) : undefined;
      if (nextW === undefined && nextH === undefined) return;
      const roots = selected.filter(
        (layer) => !selected.some((other) => other.id !== layer.id && isDescendant(card, layer.id, other.id)),
      );
      const ids = selected.map((layer) => layer.id).join(',');
      commit(
        'Resize selection',
        ({ card: draftCard }) => {
          for (const item of roots) {
            const layer = draftCard.layers.find((candidate) => candidate.id === item.id);
            if (!layer) continue;
            const to = { x: layer.x, y: layer.y, w: nextW ?? layer.w, h: nextH ?? layer.h };
            if (layer.type === 'group') {
              scaleTreeToBounds(draftCard, layer.id, { x: layer.x, y: layer.y, w: layer.w, h: layer.h }, to);
            } else {
              layer.w = to.w;
              layer.h = to.h;
            }
          }
        },
        { coalesceKey: coalesceKey ?? `size:${ids}` },
      );
    },

    setSelectionRotation(rotate, coalesceKey) {
      const state = get();
      if (!Number.isFinite(rotate)) return;
      const selected = selectedLayersOf(state);
      if (selected.length === 0) return;
      const next = normalizeRotation(rotate);
      const ids = selected.map((layer) => layer.id).join(',');
      commit(
        'Rotate selection',
        ({ card }) => {
          for (const item of selected) {
            const layer = card.layers.find((candidate) => candidate.id === item.id);
            if (!layer) continue;
            if (next === 0) delete layer.rotate;
            else layer.rotate = next;
          }
        },
        { coalesceKey: coalesceKey ?? `rotate:${ids}` },
      );
    },

    setLayersHidden(ids, hidden) {
      const state = get();
      const card = activeCardOf(state);
      const targets = (ids ?? state.selectedLayerIds).filter((id) => card.layers.some((layer) => layer.id === id));
      if (targets.length === 0) return;
      commit(
        'Set visibility',
        ({ project: draftProject }) => {
          const cardState = (draftProject.layerState[card.name] ??= {});
          for (const id of targets) {
            const ui = { ...(cardState[id] ?? {}) };
            if (hidden) ui.hidden = true;
            else delete ui.hidden;
            if (Object.keys(ui).length === 0) delete cardState[id];
            else cardState[id] = ui;
          }
          if (Object.keys(cardState).length === 0) delete draftProject.layerState[card.name];
        },
        hidden
          ? {
              extra: {
                selectedLayerIds: state.selectedLayerIds.filter((id) => !targets.includes(id)),
                editingLayerId: state.editingLayerId && targets.includes(state.editingLayerId) ? null : state.editingLayerId,
              },
            }
          : undefined,
      );
    },

    alignSelection(edge) {
      const state = get();
      const selected = selectedLayersOf(state);
      if (selected.length < 2) return;
      const left = Math.min(...selected.map((layer) => layer.x));
      const right = Math.max(...selected.map((layer) => layer.x + layer.w));
      const top = Math.min(...selected.map((layer) => layer.y));
      const bottom = Math.max(...selected.map((layer) => layer.y + layer.h));
      const centerX = (left + right) / 2;
      const centerY = (top + bottom) / 2;
      const ids = selected.map((layer) => layer.id).join(',');
      commit(
        'Align layers',
        ({ card }) => {
          for (const item of selected) {
            const layer = card.layers.find((candidate) => candidate.id === item.id);
            if (!layer) continue;
            let dx = 0;
            let dy = 0;
            if (edge === 'left') dx = left - layer.x;
            else if (edge === 'right') dx = right - layer.w - layer.x;
            else if (edge === 'centerX') dx = centerX - layer.w / 2 - layer.x;
            else if (edge === 'top') dy = top - layer.y;
            else if (edge === 'bottom') dy = bottom - layer.h - layer.y;
            else dy = centerY - layer.h / 2 - layer.y;
            translateTree(card, layer.id, dx, dy);
          }
        },
        { coalesceKey: `align:${edge}:${ids}` },
      );
    },

    distributeSelection(axis) {
      const state = get();
      const selected = selectedLayersOf(state);
      if (selected.length < 3) return;
      const sorted = [...selected].sort((a, b) =>
        axis === 'x' ? a.x + a.w / 2 - (b.x + b.w / 2) : a.y + a.h / 2 - (b.y + b.h / 2),
      );
      const first = sorted[0]!;
      const last = sorted[sorted.length - 1]!;
      const start = axis === 'x' ? first.x + first.w / 2 : first.y + first.h / 2;
      const end = axis === 'x' ? last.x + last.w / 2 : last.y + last.h / 2;
      const step = (end - start) / (sorted.length - 1);
      const ids = selected.map((layer) => layer.id).join(',');
      commit(
        'Distribute layers',
        ({ card }) => {
          sorted.forEach((target, index) => {
            if (index === 0 || index === sorted.length - 1) return;
            const layer = card.layers.find((item) => item.id === target.id);
            if (!layer) return;
            const center = start + step * index;
            if (axis === 'x') translateTree(card, layer.id, center - layer.w / 2 - layer.x, 0);
            else translateTree(card, layer.id, 0, center - layer.h / 2 - layer.y);
          });
        },
        { coalesceKey: `distribute:${axis}:${ids}` },
      );
    },

    groupLayers(ids) {
      const state = get();
      const card = activeCardOf(state);
      const requested = new Set(ids ?? state.selectedLayerIds);
      const selected = card.layers.filter(
        (layer) =>
          requested.has(layer.id) &&
          !card.layers.some((candidate) => requested.has(candidate.id) && isDescendant(card, layer.id, candidate.id)),
      );
      if (selected.length === 0) return null;
      const left = Math.min(...selected.map((layer) => layer.x));
      const top = Math.min(...selected.map((layer) => layer.y));
      const right = Math.max(...selected.map((layer) => layer.x + layer.w));
      const bottom = Math.max(...selected.map((layer) => layer.y + layer.h));
      const maxZ = Math.max(...selected.map((layer) => layer.z ?? 0));
      const parentIds = new Set(selected.map((layer) => layer.parentId ?? null));
      const sharedParent = parentIds.size === 1 ? selected[0]!.parentId : undefined;
      const group: Layer = {
        id: uniqueLayerId(card, 'group'),
        type: 'group',
        x: Math.round(left * 100) / 100,
        y: Math.round(top * 100) / 100,
        w: Math.max(4, Math.round((right - left) * 100) / 100),
        h: Math.max(4, Math.round((bottom - top) * 100) / 100),
        z: maxZ,
        ...(sharedParent ? { parentId: sharedParent } : {}),
        props: { variant: 'plain', label: 'Group' },
      };
      commit(
        'Group layers',
        ({ card: draftCard }) => {
          const nextGroup = cloneValue(group);
          draftCard.layers.push(nextGroup);
          const selectedSet = new Set(selected.map((layer) => layer.id));
          for (const layer of draftCard.layers) {
            if (selectedSet.has(layer.id)) layer.parentId = nextGroup.id;
          }
        },
        { extra: { selectedLayerIds: [group.id], editingLayerId: null } },
      );
      return group.id;
    },

    ungroupLayers(ids) {
      const state = get();
      const card = activeCardOf(state);
      const requested = ids ?? state.selectedLayerIds;
      const groups = card.layers.filter((layer): layer is Extract<Layer, { type: 'group' }> => layer.type === 'group' && requested.includes(layer.id));
      if (groups.length === 0) return 0;
      const groupIds = new Set(groups.map((layer) => layer.id));
      const selectedChildren: string[] = [];
      commit(
        'Ungroup layers',
        ({ card: draftCard }) => {
          for (const group of groups) {
            const parentId = group.parentId;
            for (const child of draftCard.layers) {
              if (child.parentId !== group.id) continue;
              if (parentId) child.parentId = parentId;
              else delete child.parentId;
              if (groups.length === 1) selectedChildren.push(child.id);
            }
          }
          draftCard.layers = draftCard.layers.filter((layer) => !groupIds.has(layer.id));
        },
        { extra: { selectedLayerIds: groups.length === 1 ? selectedChildren : [], editingLayerId: null } },
      );
      return groups.length;
    },

    setLayerParent(layerId, parentId) {
      const state = get();
      const card = activeCardOf(state);
      const layer = card.layers.find((item) => item.id === layerId);
      if (!layer) return false;
      if (parentId === layer.id) return false;
      if (parentId !== null) {
        const parent = card.layers.find((item) => item.id === parentId);
        if (!parent || parent.type !== 'group') return false;
        if (isDescendant(card, parentId, layerId)) return false;
      }
      if ((layer.parentId ?? null) === parentId) return true;
      commit('Move layer into group', ({ card: draftCard }) => {
        const target = draftCard.layers.find((item) => item.id === layerId);
        if (!target) return;
        if (parentId === null) delete target.parentId;
        else target.parentId = parentId;
      });
      return true;
    },

    undo() {
      const state = get();
      const entry = state.past[state.past.length - 1];
      if (!entry) return false;
      const projects = applyOps(state.projects, entry.backward);
      const nextState: EditorState = {
        ...state,
        projects,
        past: state.past.slice(0, -1),
        future: [...state.future, entry],
      };
      set({ projects, ...reconcile(nextState), past: nextState.past, future: nextState.future, guides: [] });
      playSound('undo');
      schedulePersist();
      return true;
    },

    redo() {
      const state = get();
      const entry = state.future[state.future.length - 1];
      if (!entry) return false;
      const projects = applyOps(state.projects, entry.forward);
      const nextState: EditorState = {
        ...state,
        projects,
        past: pushHistory(state.past, entry),
        future: state.future.slice(0, -1),
      };
      set({ projects, ...reconcile(nextState), past: nextState.past, future: nextState.future, guides: [] });
      playSound('redo');
      schedulePersist();
      return true;
    },

    setStageViewport(width, height) {
      if (width <= 0 || height <= 0) return;
      const current = get().viewport;
      if (Math.abs(current.width - width) < 1 && Math.abs(current.height - height) < 1) return;
      set({ viewport: { width, height } });
    },

    setViewport(zoom, pan) {
      set({ zoom: clamp(zoom, 0.25, 4), pan });
    },

    setGuides(guides) {
      set({ guides });
    },

    setSnapEnabled(enabled) {
      set({ snapEnabled: enabled });
    },

    setLeftTab(tab) {
      set({ leftTab: tab });
    },

    setLeftOpen(open) {
      set({ leftOpen: open });
    },

    setRightOpen(open) {
      set({ rightOpen: open });
    },

    setTimelineOpen(open) {
      set({ timelineOpen: open });
    },

    setFocusMode(enabled) {
      const state = get();
      if (enabled === state.focusMode) return;
      if (enabled) {
        set({
          focusMode: true,
          focusRestore: {
            leftOpen: state.leftOpen,
            rightOpen: state.rightOpen,
            timelineOpen: state.timelineOpen,
            activeMobilePanel: state.activeMobilePanel,
          },
          leftOpen: false,
          rightOpen: false,
          timelineOpen: false,
          activeMobilePanel: null,
        });
        return;
      }
      const restore = state.focusRestore ?? {
        leftOpen: true,
        rightOpen: true,
        timelineOpen: true,
        activeMobilePanel: null as MobilePanel,
      };
      set({
        focusMode: false,
        focusRestore: null,
        leftOpen: restore.leftOpen,
        rightOpen: restore.rightOpen,
        timelineOpen: restore.timelineOpen,
        activeMobilePanel: restore.activeMobilePanel,
      });
    },

    toggleFocusMode() {
      get().setFocusMode(!get().focusMode);
    },

    resetPanels() {
      set({
        focusMode: false,
        focusRestore: null,
        leftOpen: true,
        rightOpen: true,
        timelineOpen: true,
        activeMobilePanel: null,
      });
    },

    setEditingLayerId(id) {
      set({ editingLayerId: id });
    },

    setActiveMobilePanel(panel) {
      // Opening Blocks or Layers from the dock or the View menu selects that
      // tab; the Templates tab stays reachable from the sheet tab row.
      const patch: Partial<EditorState> = { activeMobilePanel: panel };
      if (panel === 'blocks') patch.leftTab = 'blocks';
      else if (panel === 'layers') patch.leftTab = 'layers';
      set(patch);
    },

    setModal(modal) {
      set({ modal });
    },

    setCommandOpen(open) {
      set({ commandOpen: open });
    },

    setHandTool(enabled) {
      set({ handTool: enabled });
    },

    fitStage() {
      const state = get();
      const card = activeCardOf(state);
      const { width, height } = state.viewport;
      const padding = width < 640 ? 24 : 56;
      const zoom = clamp(Math.min((width - padding * 2) / card.canvas.width, (height - padding * 2) / card.canvas.height), 0.25, 4);
      set({
        zoom,
        pan: { x: (width - card.canvas.width * zoom) / 2, y: (height - card.canvas.height * zoom) / 2 },
      });
    },

    zoomToSelection() {
      const state = get();
      const selected = selectedLayersOf(state);
      if (selected.length === 0) {
        state.fitStage();
        return;
      }
      const left = Math.min(...selected.map((layer) => layer.x));
      const top = Math.min(...selected.map((layer) => layer.y));
      const right = Math.max(...selected.map((layer) => layer.x + layer.w));
      const bottom = Math.max(...selected.map((layer) => layer.y + layer.h));
      const width = Math.max(16, right - left);
      const height = Math.max(16, bottom - top);
      const padding = 96;
      const zoom = clamp(Math.min((state.viewport.width - padding * 2) / width, (state.viewport.height - padding * 2) / height), 0.25, 4);
      set({
        zoom,
        pan: {
          x: state.viewport.width / 2 - (left + width / 2) * zoom,
          y: state.viewport.height / 2 - (top + height / 2) * zoom,
        },
      });
    },

    zoomBy(factor) {
      const state = get();
      const zoom = clamp(state.zoom * factor, 0.25, 4);
      const cx = state.viewport.width / 2;
      const cy = state.viewport.height / 2;
      const worldX = (cx - state.pan.x) / state.zoom;
      const worldY = (cy - state.pan.y) / state.zoom;
      set({ zoom, pan: { x: cx - worldX * zoom, y: cy - worldY * zoom } });
    },

    resetZoom() {
      const state = get();
      const card = activeCardOf(state);
      set({
        zoom: 1,
        pan: {
          x: (state.viewport.width - card.canvas.width) / 2,
          y: (state.viewport.height - card.canvas.height) / 2,
        },
      });
    },

    dismissStageHint() {
      if (get().stageHintDismissed) return;
      set({ stageHintDismissed: true });
      try {
        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(STAGE_HINT_KEY, '1');
      } catch {
        // Storage can be blocked; the hint stays dismissed for this session.
      }
    },

    persistNow,
  };

  function moveZ(layerId: string | undefined, direction: 'forward' | 'backward' | 'front' | 'back'): void {
    const state = get();
    const card = activeCardOf(state);
    const targetId = layerId ?? (state.selectedLayerIds.length === 1 ? state.selectedLayerIds[0] : undefined);
    if (!targetId) return;
    const order = orderedLayers(card).map((layer) => layer.id);
    const index = order.indexOf(targetId);
    if (index < 0) return;
    let target = index;
    if (direction === 'forward') target = Math.min(order.length - 1, index + 1);
    else if (direction === 'backward') target = Math.max(0, index - 1);
    else if (direction === 'front') target = order.length - 1;
    else target = 0;
    if (target === index) return;
    const [moved] = order.splice(index, 1);
    if (!moved) return;
    order.splice(target, 0, moved);
    commit('Reorder layer', ({ card: draftCard }) => {
      applyZOrder(draftCard, order);
    });
  }

  function applyZOrder(card: CardDoc, bottomToTopIds: string[]): void {
    bottomToTopIds.forEach((id, index) => {
      const layer = card.layers.find((item) => item.id === id);
      if (layer) layer.z = index;
    });
  }

  return actions;
});

export function flushPendingSave(): boolean {
  return useEditorStore.getState().persistNow();
}

export { BINDING_SUGGESTIONS, LAYER_TYPES };

export function resetEditorForTests(): void {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  activeGesture = null;
  clipboard = [];
  clipboardPastes = 0;
  const project = createBlankProject();
  useEditorStore.setState({
    projects: [project],
    activeProjectId: project.id,
    activeCardIndex: 0,
    selectedLayerIds: [],
    past: [],
    future: [],
    saveStatus: 'saved',
    lastSavedAt: null,
    previewTheme: 'dusk',
    zoom: 1,
    pan: { x: 0, y: 0 },
    viewport: { width: 1200, height: 800 },
    snapEnabled: true,
    guides: [],
    leftTab: 'blocks',
    leftOpen: true,
    rightOpen: true,
    timelineOpen: true,
    focusMode: false,
    focusRestore: null,
    editingLayerId: null,
    activeMobilePanel: null,
    modal: null,
    commandOpen: false,
    handTool: false,
    stageHintDismissed: false,
    replayNonce: 0,
    staticPreview: false,
    playhead: 0,
    playing: false,
    playbackSpeed: 1,
    timelineZoom: 1,
    timelineHeight: 224,
    keySelection: [],
    expandedTimelineLayers: [],
  });
}

/** Gesture helpers live outside the store state so pointer moves do not re-create history entries. */
export function beginGesture(label: string): void {
  if (activeGesture) return;
  activeGesture = { baseProjects: cloneValue(useEditorStore.getState().projects), label };
}

export function updateGesture(mutator: (context: { projects: NocturneProject[]; project: NocturneProject; card: CardDoc }) => void): void {
  if (!activeGesture) return;
  const state = useEditorStore.getState();
  const draft = cloneValue(state.projects);
  const project = draft.find((item) => item.id === state.activeProjectId) ?? draft[0]!;
  const cardIndex = clamp(state.activeCardIndex, 0, project.cards.length - 1);
  const card = project.cards[cardIndex]!;
  mutator({ projects: draft, project, card });
  syncGroupBounds(card);
  useEditorStore.setState({ projects: draft });
}

export function endGesture(labelOverride?: string): void {
  if (!activeGesture) return;
  const gesture = activeGesture;
  activeGesture = null;
  const state = useEditorStore.getState();
  const draft = cloneValue(state.projects);
  const project = draft.find((item) => item.id === state.activeProjectId) ?? draft[0]!;
  project.updatedAt = new Date().toISOString();
  const entry = createEntry(labelOverride ?? gesture.label, gesture.baseProjects, draft, Date.now());
  if (!entry) return;
  useEditorStore.setState({ projects: draft, past: pushHistory(state.past, entry), future: [] });
  useEditorStore.getState().persistNow();
}

export function cancelGesture(): void {
  if (!activeGesture) return;
  const gesture = activeGesture;
  activeGesture = null;
  useEditorStore.setState({ projects: gesture.baseProjects, guides: [] });
}

export function isGestureActive(): boolean {
  return activeGesture !== null;
}

export { layersTopDown, orderedLayers, uniqueLayerId };
