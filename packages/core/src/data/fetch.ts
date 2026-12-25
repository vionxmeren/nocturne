import { computeSnapshot, type ContributionDay, type GitHubRepoSummary, type GitHubSnapshot, type GitHubUser } from './calc.js';

const API_BASE = 'https://api.github.com';

export interface FetchGitHubOptions {
  token?: string;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  now?: string;
  source?: GitHubSnapshot['source'];
  includeContributions?: boolean;
}

const LEVEL_MAP: Record<string, number> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 5,
};

export interface GraphQLContributionCalendar {
  weeks?: Array<{
    contributionDays?: Array<{
      date: string;
      contributionCount: number;
      contributionLevel: string;
    }>;
  }>;
}

export function mapContributionCalendar(weeks: GraphQLContributionCalendar['weeks']): ContributionDay[] {
  const days: ContributionDay[] = [];
  for (const week of weeks ?? []) {
    for (const day of week.contributionDays ?? []) {
      days.push({
        date: day.date,
        count: Math.max(0, Number(day.contributionCount) || 0),
        level: LEVEL_MAP[day.contributionLevel] ?? 0,
      });
    }
  }
  return days.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function githubHeaders(token: string | undefined): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'nocturne-core',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function normalizeUser(raw: Record<string, unknown>): GitHubUser {
  return {
    login: String(raw.login ?? ''),
    name: String(raw.name ?? raw.login ?? ''),
    bio: String(raw.bio ?? ''),
    location: String(raw.location ?? ''),
    company: String(raw.company ?? ''),
    blog: String(raw.blog ?? ''),
    avatarUrl: String(raw.avatar_url ?? ''),
    followers: Number(raw.followers ?? 0),
    publicRepos: Number(raw.public_repos ?? 0),
  };
}

function normalizeRepo(raw: Record<string, unknown>): GitHubRepoSummary {
  return {
    name: String(raw.name ?? ''),
    description: String(raw.description ?? ''),
    language: typeof raw.language === 'string' ? raw.language : null,
    stars: Number(raw.stargazers_count ?? 0),
    forks: Number(raw.forks_count ?? 0),
    pushedAt: String(raw.pushed_at ?? raw.updated_at ?? ''),
    url: String(raw.html_url ?? ''),
    topics: Array.isArray(raw.topics) ? raw.topics.map(String) : [],
  };
}

export async function fetchGitHubSnapshot(username: string, options: FetchGitHubOptions = {}): Promise<GitHubSnapshot> {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (!fetchImpl) throw new Error('fetchGitHubSnapshot requires a fetch implementation');
  const base = (options.baseUrl ?? API_BASE).replace(/\/$/, '');
  const headers = githubHeaders(options.token);
  const login = encodeURIComponent(username);

  const [userResponse, reposResponse] = await Promise.all([
    fetchImpl(`${base}/users/${login}`, { headers }),
    fetchImpl(`${base}/users/${login}/repos?per_page=100&sort=pushed`, { headers }),
  ]);
  if (!userResponse.ok) throw new Error(`GitHub user fetch failed: ${userResponse.status} ${userResponse.statusText}`);
  if (!reposResponse.ok) throw new Error(`GitHub repos fetch failed: ${reposResponse.status} ${reposResponse.statusText}`);
  const userRaw = (await userResponse.json()) as Record<string, unknown>;
  const reposRaw = (await reposResponse.json()) as Array<Record<string, unknown>>;
  const user = normalizeUser(userRaw);
  const repos = reposRaw.map(normalizeRepo);

  const nowIso = options.now ?? new Date().toISOString();
  const endDate = nowIso.slice(0, 10);
  const startDate = new Date(Date.parse(`${endDate}T00:00:00Z`) - 365 * 86400000).toISOString().slice(0, 10);
  let days: ContributionDay[] = [];

  if (options.token || options.includeContributions) {
    if (!options.token) throw new Error('Contribution GraphQL fetch requires a token');
    const query = `query($login:String!,$from:DateTime!,$to:DateTime!){ user(login:$login){ contributionsCollection(from:$from,to:$to){ contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } } } } }`;
    const graphqlResponse = await fetchImpl(`${base}/graphql`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { login: username, from: `${startDate}T00:00:00Z`, to: `${endDate}T23:59:59Z` } }),
    });
    if (!graphqlResponse.ok) throw new Error(`GitHub GraphQL fetch failed: ${graphqlResponse.status} ${graphqlResponse.statusText}`);
    const payload = (await graphqlResponse.json()) as {
      data?: { user?: { contributionsCollection?: { contributionCalendar?: GraphQLContributionCalendar } } };
      errors?: Array<{ message?: string }>;
    };
    if (payload.errors && payload.errors.length > 0) {
      throw new Error(`GitHub GraphQL error: ${payload.errors.map((item) => item.message ?? 'unknown').join('; ')}`);
    }
    days = mapContributionCalendar(payload.data?.user?.contributionsCollection?.contributionCalendar?.weeks);
  }

  return computeSnapshot({
    user,
    repos,
    days,
    fetchedAt: nowIso,
    source: options.source ?? 'browser',
  });
}
