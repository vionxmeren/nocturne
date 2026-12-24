import { describe, expect, it } from 'vitest';
import { computeContributionStats, computeLanguagePercentages, computeSnapshot } from '../src/data/calc.js';
import { fetchGitHubSnapshot, mapContributionCalendar } from '../src/data/fetch.js';
import { FIXTURE_REPOS, FIXTURE_SNAPSHOT, FIXTURE_USER } from '../src/data/fixtures.js';

describe('contribution stats', () => {
  it('computes totals, active days, streaks and monthly sums', () => {
    const days = [
      { date: '2026-01-01', count: 1, level: 1 },
      { date: '2026-01-02', count: 0, level: 0 },
      { date: '2026-01-03', count: 2, level: 2 },
      { date: '2026-01-04', count: 3, level: 3 },
      { date: '2026-02-01', count: 4, level: 3 },
      { date: '2026-02-02', count: 5, level: 4 },
      { date: '2026-02-03', count: 6, level: 4 },
    ];
    const stats = computeContributionStats(days);
    expect(stats.total).toBe(21);
    expect(stats.activeDays).toBe(6);
    expect(stats.bestDay).toEqual({ date: '2026-02-03', count: 6 });
    expect(stats.longestStreak).toBe(3);
    expect(stats.currentStreak).toBe(3);
    expect(stats.monthly).toEqual([
      { month: '2026-01', total: 6 },
      { month: '2026-02', total: 15 },
    ]);
    expect(stats.days[0]?.date).toBe('2026-01-01');
  });

  it('returns zero current streak when the last day is inactive', () => {
    const stats = computeContributionStats([
      { date: '2026-01-01', count: 2, level: 2 },
      { date: '2026-01-02', count: 2, level: 2 },
      { date: '2026-01-03', count: 0, level: 0 },
    ]);
    expect(stats.currentStreak).toBe(0);
    expect(stats.longestStreak).toBe(2);
  });

  it('handles empty contributions', () => {
    const stats = computeContributionStats([]);
    expect(stats.total).toBe(0);
    expect(stats.bestDay).toEqual({ date: '', count: 0 });
    expect(stats.monthly).toEqual([]);
  });
});

describe('language percentages', () => {
  it('groups repos by language and sums to 100', () => {
    const languages = computeLanguagePercentages(FIXTURE_REPOS);
    expect(languages.length).toBeGreaterThan(0);
    expect(languages.reduce((sum, item) => sum + item.pct, 0)).toBeCloseTo(100, 5);
    expect(languages[0]?.name).toBe('TypeScript');
  });

  it('returns empty for repos without languages', () => {
    expect(computeLanguagePercentages([{ language: null }])).toEqual([]);
  });
});

describe('fixtures and snapshot computation', () => {
  it('builds a consistent fixture snapshot', () => {
    expect(FIXTURE_SNAPSHOT.user).toEqual(FIXTURE_USER);
    expect(FIXTURE_SNAPSHOT.source).toBe('fixture');
    expect(FIXTURE_SNAPSHOT.totals.stars).toBe(FIXTURE_REPOS.reduce((sum, repo) => sum + repo.stars, 0));
    expect(FIXTURE_SNAPSHOT.contributions.days).toHaveLength(365);
    expect(FIXTURE_SNAPSHOT.contributions.total).toBeGreaterThan(0);
    expect(FIXTURE_SNAPSHOT.contributions.currentStreak).toBeGreaterThan(0);
    expect(FIXTURE_SNAPSHOT.contributions.longestStreak).toBeGreaterThanOrEqual(FIXTURE_SNAPSHOT.contributions.currentStreak);
    expect(FIXTURE_SNAPSHOT.contributions.monthly.length).toBeGreaterThanOrEqual(12);
    expect(FIXTURE_SNAPSHOT.fetchedAt).toBe('2026-12-23T00:00:00.000Z');
  });

  it('computes snapshot totals from inputs', () => {
    const snapshot = computeSnapshot({
      user: { ...FIXTURE_USER, followers: 10, publicRepos: 2 },
      repos: [{ ...FIXTURE_REPOS[0]!, stars: 5, forks: 2 }],
      days: [],
      fetchedAt: '2026-01-01T00:00:00.000Z',
      source: 'browser',
    });
    expect(snapshot.totals).toEqual({ stars: 5, forks: 2, followers: 10, publicRepos: 2 });
    expect(snapshot.languages).toEqual([{ name: 'TypeScript', pct: 100 }]);
  });
});

describe('GitHub fetcher', () => {
  it('maps GraphQL contribution calendars', () => {
    const days = mapContributionCalendar([
      { contributionDays: [{ date: '2026-01-02', contributionCount: 3, contributionLevel: 'SECOND_QUARTILE' }] },
      { contributionDays: [{ date: '2026-01-01', contributionCount: 0, contributionLevel: 'NONE' }, { date: '2026-01-03', contributionCount: 9, contributionLevel: 'FOURTH_QUARTILE' }] },
    ]);
    expect(days).toEqual([
      { date: '2026-01-01', count: 0, level: 0 },
      { date: '2026-01-02', count: 3, level: 2 },
      { date: '2026-01-03', count: 9, level: 5 },
    ]);
  });

  it('fetches user, repos and contributions through injected fetch', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchImpl = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      if (String(url).endsWith('/users/ada')) {
        return new Response(JSON.stringify({ login: 'ada', name: 'Ada Lovelace', bio: 'bio', location: 'London', company: 'AE', blog: 'ada.example', avatar_url: '', followers: 3, public_repos: 2 }), { status: 200 });
      }
      if (String(url).includes('/users/ada/repos')) {
        return new Response(
          JSON.stringify([
            { name: 'one', description: 'First repo', language: 'TypeScript', stargazers_count: 4, forks_count: 1, pushed_at: '2026-01-01T00:00:00Z', html_url: 'https://github.com/ada/one', topics: ['x'] },
            { name: 'two', description: null, language: 'Rust', stargazers_count: 2, forks_count: 0, pushed_at: '2026-01-02T00:00:00Z', html_url: 'https://github.com/ada/two' },
          ]),
          { status: 200 },
        );
      }
      if (String(url).endsWith('/graphql')) {
        return new Response(
          JSON.stringify({
            data: {
              user: {
                contributionsCollection: {
                  contributionCalendar: {
                    weeks: [{ contributionDays: [{ date: '2026-12-23', contributionCount: 2, contributionLevel: 'FIRST_QUARTILE' }] }],
                  },
                },
              },
            },
          }),
          { status: 200 },
        );
      }
      return new Response('not found', { status: 404 });
    }) as typeof fetch;

    const snapshot = await fetchGitHubSnapshot('ada', {
      token: 'test-token-value',
      fetchImpl,
      baseUrl: 'https://api.example.test',
      now: '2026-12-23T12:00:00.000Z',
    });
    expect(calls).toHaveLength(3);
    expect(calls.some((call) => call.url === 'https://api.example.test/graphql')).toBe(true);
    expect(calls.every((call) => (call.init?.headers as Record<string, string>).Authorization === 'Bearer test-token-value')).toBe(true);
    expect(snapshot.source).toBe('browser');
    expect(snapshot.user.name).toBe('Ada Lovelace');
    expect(snapshot.repos).toHaveLength(2);
    expect(snapshot.repos[1]?.description).toBe('');
    expect(snapshot.totals.stars).toBe(6);
    expect(snapshot.contributions.total).toBe(2);
    expect(snapshot.languages[0]).toEqual({ name: 'TypeScript', pct: 50 });
  });

  it('skips contributions without a token and surfaces REST failures', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string | URL | Request) => {
      calls.push(String(url));
      if (String(url).endsWith('/users/ada')) {
        return new Response(JSON.stringify({ login: 'ada', followers: 0, public_repos: 0 }), { status: 200 });
      }
      if (String(url).includes('/repos')) return new Response(JSON.stringify([]), { status: 200 });
      return new Response('nope', { status: 500 });
    }) as typeof fetch;
    const snapshot = await fetchGitHubSnapshot('ada', { fetchImpl, baseUrl: 'https://api.example.test', now: '2026-12-23T00:00:00.000Z' });
    expect(calls).toHaveLength(2);
    expect(snapshot.contributions.total).toBe(0);
    expect(snapshot.contributions.days).toEqual([]);

    const failing = (async () => new Response('rate limited', { status: 403, statusText: 'Forbidden' })) as typeof fetch;
    await expect(fetchGitHubSnapshot('ada', { fetchImpl: failing, baseUrl: 'https://api.example.test' })).rejects.toThrow(/failed: 403/);
  });
});
