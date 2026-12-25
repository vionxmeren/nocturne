import { FIXTURE_SNAPSHOT, fetchGitHubSnapshot, type GitHubSnapshot } from '@nocturne/core';

export const GITHUB_CACHE_KEY = 'nocturne.github.cache.v1';
export const GITHUB_TOKEN_KEY = 'nocturne.github.token.v1';
export const GITHUB_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
export const GITHUB_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/;
const DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export type GitHubErrorCode = 'invalid' | 'not_found' | 'rate_limit' | 'auth' | 'network';

export class GitHubFetchError extends Error {
  code: GitHubErrorCode;
  status?: number;

  constructor(code: GitHubErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'GitHubFetchError';
    this.code = code;
    if (status !== undefined) this.status = status;
  }
}

export interface GitHubLoadResult {
  username: string;
  snapshot: GitHubSnapshot;
  fromCache: boolean;
  stale: boolean;
  contributionsAreSample: boolean;
}

interface CachedEntry {
  username: string;
  snapshot: GitHubSnapshot;
  cachedAt: number;
  contributionsAreSample: boolean;
}

interface CacheFile {
  version: 1;
  entries: Record<string, CachedEntry>;
}

export interface LoadGitHubOptions {
  token?: string;
  force?: boolean;
  fetchImpl?: typeof fetch;
  now?: number;
}

let memoryToken = '';

function storageAvailable(): boolean {
  return typeof localStorage !== 'undefined' && typeof sessionStorage !== 'undefined';
}

/** Token kept in memory, and optionally in sessionStorage for this tab only. Never localStorage. */
export function getGitHubToken(): string {
  if (memoryToken) return memoryToken;
  try {
    if (typeof sessionStorage !== 'undefined') memoryToken = sessionStorage.getItem(GITHUB_TOKEN_KEY) ?? '';
  } catch {
    // Session storage can be blocked.
  }
  return memoryToken;
}

export function setGitHubToken(token: string, persistInSession = false): void {
  memoryToken = token.trim();
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (persistInSession && memoryToken) sessionStorage.setItem(GITHUB_TOKEN_KEY, memoryToken);
    else sessionStorage.removeItem(GITHUB_TOKEN_KEY);
  } catch {
    // Token still lives in memory for this page.
  }
}

export function clearGitHubToken(): void {
  memoryToken = '';
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(GITHUB_TOKEN_KEY);
  } catch {
    // ignore blocked storage
  }
}

export function normalizeUsername(input: string): string {
  return input.trim().replace(/^@+/, '');
}

export function isValidGitHubUsername(input: string): boolean {
  const username = normalizeUsername(input);
  return GITHUB_USERNAME_RE.test(username) && !username.startsWith('-') && !username.endsWith('-');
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

function readCacheFile(): CacheFile {
  try {
    if (typeof localStorage === 'undefined') return { version: 1, entries: {} };
    const raw = localStorage.getItem(GITHUB_CACHE_KEY);
    if (!raw) return { version: 1, entries: {} };
    const parsed = JSON.parse(raw) as Partial<CacheFile>;
    if (parsed.version !== 1 || !parsed.entries || typeof parsed.entries !== 'object') return { version: 1, entries: {} };
    const entries: Record<string, CachedEntry> = {};
    for (const [key, value] of Object.entries(parsed.entries)) {
      if (!value || typeof value !== 'object') continue;
      const entry = value as Partial<CachedEntry>;
      if (typeof entry.username !== 'string' || typeof entry.cachedAt !== 'number') continue;
      if (!isSnapshotLike(entry.snapshot)) continue;
      entries[key] = {
        username: entry.username,
        snapshot: entry.snapshot as GitHubSnapshot,
        cachedAt: entry.cachedAt,
        contributionsAreSample: entry.contributionsAreSample === true,
      };
    }
    return { version: 1, entries };
  } catch {
    return { version: 1, entries: {} };
  }
}

function writeCacheFile(file: CacheFile): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const now = Date.now();
    for (const [key, entry] of Object.entries(file.entries)) {
      if (now - entry.cachedAt > 7 * 24 * 60 * 60 * 1000) delete file.entries[key];
    }
    localStorage.setItem(GITHUB_CACHE_KEY, JSON.stringify(file));
  } catch {
    // Cache is best effort; a full quota must never block the editor.
  }
}

export function readCachedSnapshot(username: string, now = Date.now()): CachedEntry | null {
  const entry = readCacheFile().entries[username.toLowerCase()];
  if (!entry) return null;
  if (now - entry.cachedAt > GITHUB_CACHE_TTL_MS) return null;
  return entry;
}

export function clearGitHubCache(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(GITHUB_CACHE_KEY);
  } catch {
    // ignore
  }
}

function cacheSnapshot(username: string, snapshot: GitHubSnapshot, contributionsAreSample: boolean, now = Date.now()): void {
  const file = readCacheFile();
  file.entries[username.toLowerCase()] = {
    username,
    snapshot,
    cachedAt: now,
    contributionsAreSample,
  };
  writeCacheFile(file);
}

function errorFromUnknown(error: unknown): GitHubFetchError {
  if (error instanceof GitHubFetchError) return error;
  const message = error instanceof Error ? error.message : String(error);
  const statusMatch = /failed:\s*(\d{3})/.exec(message);
  const status = statusMatch ? Number(statusMatch[1]) : undefined;
  if (status === 404) return new GitHubFetchError('not_found', 'GitHub user not found', status);
  if (status === 403 || status === 429 || /rate limit/i.test(message)) return new GitHubFetchError('rate_limit', 'GitHub rate limit reached', status);
  if (status === 401 || /bad credentials|GraphQL error/i.test(message)) return new GitHubFetchError('auth', 'GitHub rejected the token or request', status);
  return new GitHubFetchError('network', message || 'Network request failed', status);
}

/**
 * Loads a GitHub snapshot for the starter flow. Uses a fresh 6 hour cache when
 * present, falls back to a stale cached snapshot on failure, and uses sample
 * contribution activity when no token is supplied (GraphQL needs a token).
 */
export async function loadGitHubSnapshot(input: string, options: LoadGitHubOptions = {}): Promise<GitHubLoadResult> {
  const username = normalizeUsername(input);
  if (!isValidGitHubUsername(username)) {
    throw new GitHubFetchError('invalid', 'Enter a valid GitHub username');
  }
  const now = options.now ?? Date.now();
  const file = readCacheFile();
  const cached = file.entries[username.toLowerCase()];
  if (!options.force && cached && now - cached.cachedAt <= GITHUB_CACHE_TTL_MS) {
    return {
      username: cached.username,
      snapshot: cached.snapshot,
      fromCache: true,
      stale: false,
      contributionsAreSample: cached.contributionsAreSample,
    };
  }

  const token = (options.token ?? getGitHubToken()).trim();
  try {
    const fetched = await fetchGitHubSnapshot(username, {
      ...(token ? { token } : {}),
      fetchImpl: options.fetchImpl,
      source: 'browser',
      now: new Date(now).toISOString(),
    });
    const contributionsAreSample = !token;
    const snapshot: GitHubSnapshot = contributionsAreSample
      ? { ...fetched, contributions: JSON.parse(JSON.stringify(FIXTURE_SNAPSHOT.contributions)) }
      : fetched;
    cacheSnapshot(username, snapshot, contributionsAreSample, now);
    return { username, snapshot, fromCache: false, stale: false, contributionsAreSample };
  } catch (error) {
    const mapped = errorFromUnknown(error);
    if (cached) {
      return {
        username: cached.username,
        snapshot: cached.snapshot,
        fromCache: true,
        stale: true,
        contributionsAreSample: cached.contributionsAreSample,
      };
    }
    throw mapped;
  }
}

/** Sample data offered when a live GitHub fetch fails without a cache. */
export function sampleGitHubResult(username?: string): GitHubLoadResult {
  const login = username && isValidGitHubUsername(username) ? normalizeUsername(username) : FIXTURE_SNAPSHOT.user.login;
  const snapshot: GitHubSnapshot = JSON.parse(JSON.stringify(FIXTURE_SNAPSHOT));
  snapshot.user.login = login;
  return { username: login, snapshot, fromCache: false, stale: false, contributionsAreSample: true };
}

/** Fetches an avatar and returns a safe data URI, or undefined when unavailable. */
export async function fetchAvatarDataUrl(avatarUrl: string, fetchImpl: typeof fetch = fetch): Promise<string | undefined> {
  try {
    const parsed = new URL(avatarUrl);
    if (parsed.protocol !== 'https:' || !/(^|\.)githubusercontent\.com$/i.test(parsed.hostname)) return undefined;
    const response = await fetchImpl(parsed.href);
    if (!response.ok) return undefined;
    const blob = await response.blob();
    if (!/^image\/(?:png|jpeg|webp|gif)$/.test(blob.type)) return undefined;
    if (blob.size > 1_500_000) return undefined;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('avatar read failed'));
      reader.readAsDataURL(blob);
    });
    return DATA_IMAGE_RE.test(dataUrl) ? await downscaleAvatarDataUrl(dataUrl) : undefined;
  } catch {
    return undefined;
  }
}

async function downscaleAvatarDataUrl(dataUrl: string, maxSize = 384): Promise<string> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return dataUrl;
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('avatar image failed'));
      element.src = dataUrl;
    });
    const scale = Math.min(1, maxSize / Math.max(image.naturalWidth || maxSize, image.naturalHeight || maxSize));
    const width = Math.max(1, Math.round((image.naturalWidth || maxSize) * scale));
    const height = Math.max(1, Math.round((image.naturalHeight || maxSize) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return dataUrl;
    context.drawImage(image, 0, 0, width, height);
    const resized = canvas.toDataURL('image/png');
    return DATA_IMAGE_RE.test(resized) ? resized : dataUrl;
  } catch {
    return dataUrl;
  }
}

export { storageAvailable as githubStorageAvailable };
