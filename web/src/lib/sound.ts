import { createUISFX, type CueName, type PackName, type UISFXPlayer } from 'uisfx';

export const SOUND_STORAGE_KEY = 'nocturne.sound.v1';

export interface SoundSettings {
  enabled: boolean;
  pack: PackName;
  volume: number;
}

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  enabled: false,
  pack: 'studio',
  volume: 0.7,
};

/** Editor actions mapped onto cues from UI SFX. Cues only play after an explicit opt-in. */
export const CUE_MAP = {
  open: 'open',
  close: 'close',
  expand: 'expand',
  collapse: 'collapse',
  select: 'select',
  deselect: 'deselect',
  toggleOn: 'toggle-on',
  toggleOff: 'toggle-off',
  check: 'check',
  uncheck: 'uncheck',
  dragStart: 'drag-start',
  drop: 'drop',
  snap: 'snap',
  reorder: 'reorder',
  invalidDrop: 'invalid-drop',
  copy: 'copy',
  paste: 'paste',
  undo: 'undo',
  redo: 'redo',
  delete: 'delete',
  play: 'play',
  pause: 'pause',
  seek: 'seek',
  tick: 'checkpoint',
  success: 'success',
  error: 'error',
  warning: 'warning',
  refresh: 'retry',
} as const satisfies Record<string, CueName>;

export type SoundCue = keyof typeof CUE_MAP;

export const SOUND_PACKS: PackName[] = [
  'studio',
  'minimal',
  'soft',
  'glass',
  'mechanical',
  'organic',
  'dreamy',
  'scifi',
  'rubber',
  'cinematic',
  'arcade',
  'zen',
];

const PACK_NAMES = new Set<string>(SOUND_PACKS);

type Listener = () => void;

let settings: SoundSettings = { ...DEFAULT_SOUND_SETTINGS };
let player: UISFXPlayer | null = null;
let hydrated = false;
let unlocked = false;
let gestureBound = false;
const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SOUND_SETTINGS.volume;
  return Math.min(1, Math.max(0, value));
}

function readStorage(): SoundSettings {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_SOUND_SETTINGS };
    const raw = localStorage.getItem(SOUND_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SOUND_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<SoundSettings>;
    const pack = typeof parsed.pack === 'string' && PACK_NAMES.has(parsed.pack) ? (parsed.pack as PackName) : DEFAULT_SOUND_SETTINGS.pack;
    return {
      enabled: parsed.enabled === true,
      pack,
      volume: clampVolume(Number(parsed.volume ?? DEFAULT_SOUND_SETTINGS.volume)),
    };
  } catch {
    return { ...DEFAULT_SOUND_SETTINGS };
  }
}

function persist(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SOUND_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be blocked or full; settings still apply for this session.
  }
}

function ensurePlayer(): UISFXPlayer | null {
  if (typeof window === 'undefined') return null;
  if (!player) {
    player = createUISFX({
      pack: settings.pack,
      volume: settings.volume,
      enabled: settings.enabled,
    });
  }
  return player;
}

async function unlockPlayer(): Promise<boolean> {
  const current = ensurePlayer();
  if (!current) return false;
  try {
    unlocked = await current.unlock();
  } catch {
    unlocked = false;
  }
  return unlocked;
}

function bindFirstGesture(): void {
  if (gestureBound || typeof window === 'undefined') return;
  gestureBound = true;
  const onGesture = () => {
    if (settings.enabled) void unlockPlayer();
    window.removeEventListener('pointerdown', onGesture, true);
    window.removeEventListener('keydown', onGesture, true);
  };
  window.addEventListener('pointerdown', onGesture, true);
  window.addEventListener('keydown', onGesture, true);
}

export function hydrateSound(): void {
  if (hydrated || typeof window === 'undefined') return;
  hydrated = true;
  settings = readStorage();
  bindFirstGesture();
}

export function getSoundSettings(): SoundSettings {
  hydrateSound();
  return settings;
}

export function subscribeSound(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setSoundEnabled(enabled: boolean): void {
  hydrateSound();
  settings = { ...settings, enabled };
  ensurePlayer()?.setEnabled(enabled);
  if (enabled) {
    // The toggle click is a user gesture, so unlocking here is allowed.
    void unlockPlayer();
  } else {
    player?.stopAll();
  }
  persist();
  notify();
}

export function setSoundPack(pack: PackName): void {
  hydrateSound();
  if (!PACK_NAMES.has(pack)) return;
  settings = { ...settings, pack };
  ensurePlayer()?.setPack(pack);
  persist();
  notify();
}

export function setSoundVolume(volume: number): void {
  hydrateSound();
  settings = { ...settings, volume: clampVolume(volume) };
  ensurePlayer()?.setVolume(settings.volume);
  persist();
  notify();
}

/** Plays a semantic cue. Silent while sound is off or no audio gesture has happened yet. */
export function playSound(cue: SoundCue, options: { volume?: number } = {}): void {
  hydrateSound();
  if (!settings.enabled) return;
  const current = ensurePlayer();
  if (!current) return;
  const cueName = CUE_MAP[cue];
  if (!unlocked) {
    void unlockPlayer().then((ok) => {
      if (ok && settings.enabled) current.play(cueName, options);
    });
    return;
  }
  current.play(cueName, options);
}

/** Plays a short preview from the settings dialog. Only audible while sound is enabled. */
export function previewSound(cue: SoundCue = 'drop'): void {
  playSound(cue);
}

/** Test helper: restores defaults without touching a live AudioContext beyond stopping playback. */
export function resetSoundStateForTests(): void {
  player?.stopAll();
  player = null;
  settings = { ...DEFAULT_SOUND_SETTINGS };
  hydrated = false;
  unlocked = false;
  gestureBound = false;
  listeners.clear();
}
