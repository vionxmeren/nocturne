import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  GITHUB_CACHE_KEY,
  GITHUB_TOKEN_KEY,
  GitHubFetchError,
  clearGitHubCache,
  clearGitHubToken,
  fetchAvatarDataUrl,
  getGitHubToken,
  isValidGitHubUsername,
  loadGitHubSnapshot,
  normalizeUsername,
  readCachedSnapshot,
  sampleGitHubResult,
  setGitHubToken,
} from '../src/lib/github';

interface Call {
  url: string;
  init?: RequestInit;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function makeFetch(options: { status?: number; graphql?: boolean; calls?: Call[]; fail?: boolean } = {}): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    options.calls?.push({ url, init });
    if (options.fail) throw new Error('network down');
    if (options.status && options.status !== 200) return new Response('error', { status: options.status, statusText: 'Error' });
    if (url.endsWith('/users/grace')) {
      return jsonResponse({
        login: 'grace',
        name: 'Grace Hopper',
        bio: 'Compiler builder',
        location: 'Arlington',
        company: 'Navy',
        blog: 'grace.example',
        avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4',
        followers: 12,
        public_repos: 1,
      });
    }
    if (url.includes('/users/grace/repos')) {
      return jsonResponse([
        {
          name: 'compiler',
          description: 'A tiny compiler',
          language: 'C',
          stargazers_count: 99,
          forks_count: 7,
          pushed_at: '2026-12-01T00:00:00Z',
          html_url: 'https://github.com/grace/compiler',
          topics: ['compilers'],
        },
      ]);
    }
    if (url.endsWith('/graphql')) {
      const body = JSON.parse(String(init?.body ?? '{}')) as { query?: string };
      expect(body.query).toContain('contributionsCollection');
      return jsonResponse({
        data: {
          user: {
            contributionsCollection: {
              contributionCalendar: {
                weeks: [
                  {
                    contributionDays: [
                      { date: '2026-12-20', contributionCount: 2, contributionLevel: 'FIRST_QUARTILE' },
                      { date: '2026-12-21', contributionCount: 5, contributionLevel: 'FOURTH_QUARTILE' },
                    ],
                  },
                ],
              },
            },
          },
        },
      });
    }
    return new Response('not found', { status: 404, statusText: 'Not Found' });
  }) as typeof fetch;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  clearGitHubToken();
});

afterEach(() => {
  clearGitHubToken();
  clearGitHubCache();
});

describe('GitHub starter client', () => {
  it('validates and normalizes usernames', () => {
    expect(normalizeUsername('  @grace ')).toBe('grace');
    expect(isValidGitHubUsername('@grace')).toBe(true);
    expect(isValidGitHubUsername('grace-hopper')).toBe(true);
    expect(isValidGitHubUsername('a')).toBe(true);
    expect(isValidGitHubUsername('')).toBe(false);
    expect(isValidGitHubUsername('bad name')).toBe(false);
    expect(isValidGitHubUsername('-grace')).toBe(false);
    expect(isValidGitHubUsername('grace-')).toBe(false);
    expect(isValidGitHubUsername('x'.repeat(40))).toBe(false);
  });

  it('keeps tokens in memory or sessionStorage only, never localStorage', () => {
    setGitHubToken('ghp_secret', false);
    expect(getGitHubToken()).toBe('ghp_secret');
    expect(sessionStorage.getItem(GITHUB_TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(GITHUB_TOKEN_KEY)).toBeNull();
    setGitHubToken('ghp_tab', true);
    expect(sessionStorage.getItem(GITHUB_TOKEN_KEY)).toBe('ghp_tab');
    expect(localStorage.getItem(GITHUB_TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(GITHUB_CACHE_KEY)).toBeNull();
    clearGitHubToken();
    expect(getGitHubToken()).toBe('');
    expect(sessionStorage.getItem(GITHUB_TOKEN_KEY)).toBeNull();
  });

  it('fetches a live snapshot without a token and marks contributions as sample data', async () => {
    const calls: Call[] = [];
    const now = Date.parse('2026-12-24T12:00:00Z');
    const result = await loadGitHubSnapshot('@grace', { fetchImpl: makeFetch({ calls }), now });
    expect(result.username).toBe('grace');
    expect(result.fromCache).toBe(false);
    expect(result.contributionsAreSample).toBe(true);
    expect(result.snapshot.user.login).toBe('grace');
    expect(result.snapshot.totals.stars).toBe(99);
    expect(result.snapshot.contributions.total).toBeGreaterThan(0);
    // A sample contribution calendar was substituted, and no GraphQL call was made.
    expect(calls.some((call) => call.url.endsWith('/graphql'))).toBe(false);
    expect(calls.every((call) => !('authorization' in Object.fromEntries(new Headers(call.init?.headers).entries())))).toBe(true);
  });

  it('fetches live contributions with a token and caches results for six hours', async () => {
    const calls: Call[] = [];
    const fetchImpl = makeFetch({ calls });
    const now = Date.parse('2026-12-24T12:00:00Z');
    const live = await loadGitHubSnapshot('grace', { token: 'ghp_test', fetchImpl, now });
    expect(live.contributionsAreSample).toBe(false);
    expect(live.snapshot.contributions.days).toHaveLength(2);
    expect(live.snapshot.contributions.total).toBe(7);
    const graphCall = calls.find((call) => call.url.endsWith('/graphql'))!;
    expect(graphCall).toBeDefined();
    expect(new Headers(graphCall.init?.headers).get('authorization')).toBe('Bearer ghp_test');

    const cached = await loadGitHubSnapshot('grace', { fetchImpl: makeFetch({ calls: [] }), now: now + 60 * 60 * 1000 });
    expect(cached.fromCache).toBe(true);
    expect(cached.stale).toBe(false);
    expect(cached.snapshot.contributions.total).toBe(7);
    expect(readCachedSnapshot('GRACE', now + 60 * 60 * 1000)).not.toBeNull();

    const expiredNow = now + 7 * 60 * 60 * 1000;
    const refreshed = await loadGitHubSnapshot('grace', { token: 'ghp_test', fetchImpl, now: expiredNow, force: true });
    expect(refreshed.fromCache).toBe(false);
    expect(readCachedSnapshot('grace', expiredNow)?.cachedAt).toBe(expiredNow);
  });

  it('falls back to a stale cached entry when the network fails', async () => {
    const now = Date.parse('2026-12-24T12:00:00Z');
    await loadGitHubSnapshot('grace', { token: 'ghp_test', fetchImpl: makeFetch(), now });
    const stale = await loadGitHubSnapshot('grace', { token: 'ghp_test', fetchImpl: makeFetch({ fail: true }), now: now + 8 * 60 * 60 * 1000 });
    expect(stale.fromCache).toBe(true);
    expect(stale.stale).toBe(true);
    expect(stale.snapshot.user.name).toBe('Grace Hopper');

    await expect(loadGitHubSnapshot('ghost', { fetchImpl: makeFetch({ fail: true }) })).rejects.toMatchObject({ code: 'network' });
  });

  it('maps GitHub errors to user-facing codes', async () => {
    await expect(loadGitHubSnapshot('bad name', { fetchImpl: makeFetch() })).rejects.toMatchObject({ code: 'invalid' });
    await expect(loadGitHubSnapshot('nobody', { fetchImpl: makeFetch() })).rejects.toMatchObject({ code: 'not_found' });
    await expect(loadGitHubSnapshot('grace', { fetchImpl: makeFetch({ status: 403 }) })).rejects.toMatchObject({ code: 'rate_limit' });
    await expect(loadGitHubSnapshot('grace', { token: 'bad', fetchImpl: makeFetch({ status: 401 }) })).rejects.toMatchObject({ code: 'auth' });
    const caught = await loadGitHubSnapshot('grace', { fetchImpl: makeFetch({ status: 500 }) }).catch((error: unknown) => error);
    expect(caught).toBeInstanceOf(GitHubFetchError);
    expect((caught as GitHubFetchError).code).toBe('network');
    expect((caught as GitHubFetchError).status).toBe(500);
  });

  it('builds a sample fallback with a sanitized username', () => {
    const sample = sampleGitHubResult('@grace');
    expect(sample.username).toBe('grace');
    expect(sample.snapshot.user.login).toBe('grace');
    expect(sample.contributionsAreSample).toBe(true);
    expect(sample.fromCache).toBe(false);
    expect(sampleGitHubResult('bad name').username).toBe('ada');
  });

  it('ignores corrupted or unserializable cache files', async () => {
    localStorage.setItem(GITHUB_CACHE_KEY, '{bad json');
    expect(readCachedSnapshot('grace')).toBeNull();
    const result = await loadGitHubSnapshot('grace', { fetchImpl: makeFetch() });
    expect(result.snapshot.user.login).toBe('grace');
    localStorage.setItem(GITHUB_CACHE_KEY, JSON.stringify({ version: 2, entries: {} }));
    expect(readCachedSnapshot('grace')).toBeNull();
    localStorage.setItem(
      GITHUB_CACHE_KEY,
      JSON.stringify({ version: 1, entries: { grace: { username: 'grace', cachedAt: Date.now(), snapshot: { user: {} } } } }),
    );
    expect(readCachedSnapshot('grace')).toBeNull();
  });

  it('only fetches avatar images from GitHub hosts', async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return new Response('nope', { status: 200 });
    }) as typeof fetch;
    expect(await fetchAvatarDataUrl('https://example.com/avatar.png', fetchImpl)).toBeUndefined();
    expect(await fetchAvatarDataUrl('http://avatars.githubusercontent.com/u/1', fetchImpl)).toBeUndefined();
    expect(called).toBe(false);
    expect(await fetchAvatarDataUrl('https://avatars.githubusercontent.com/u/1', fetchImpl)).toBeUndefined();
    expect(called).toBe(true);
  });
});
