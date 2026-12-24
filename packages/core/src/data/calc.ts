export interface GitHubUser {
  login: string;
  name: string;
  bio: string;
  location: string;
  company: string;
  blog: string;
  avatarUrl: string;
  followers: number;
  publicRepos: number;
}

export interface GitHubRepoSummary {
  name: string;
  description: string;
  language: string | null;
  stars: number;
  forks: number;
  pushedAt: string;
  url: string;
  topics: string[];
}

export interface ContributionDay {
  date: string;
  count: number;
  level: number;
}

export interface MonthlyContribution {
  month: string;
  total: number;
}

export interface ContributionStats {
  total: number;
  activeDays: number;
  bestDay: { date: string; count: number };
  currentStreak: number;
  longestStreak: number;
  monthly: MonthlyContribution[];
  days: ContributionDay[];
}

export interface GitHubSnapshot {
  user: GitHubUser;
  repos: GitHubRepoSummary[];
  totals: { stars: number; forks: number; followers: number; publicRepos: number };
  languages: Array<{ name: string; pct: number }>;
  contributions: ContributionStats;
  fetchedAt: string;
  source: 'action' | 'browser' | 'fixture';
}

function toUtc(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

export function nextDate(date: string, deltaDays: number): string {
  const time = toUtc(date);
  if (Number.isNaN(time)) return date;
  return new Date(time + deltaDays * 86400000).toISOString().slice(0, 10);
}

export function computeContributionStats(input: ContributionDay[]): ContributionStats {
  const days = [...input]
    .map((day) => ({ date: day.date, count: Math.max(0, Number(day.count) || 0), level: Math.max(0, Math.min(5, Math.round(day.level))) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  let total = 0;
  let activeDays = 0;
  let bestDay = { date: '', count: 0 };
  let longestStreak = 0;
  let run = 0;
  let previous = '';
  const monthlyMap = new Map<string, number>();

  for (const day of days) {
    total += day.count;
    if (day.count > 0) activeDays += 1;
    if (day.count > bestDay.count) bestDay = { date: day.date, count: day.count };
    if (day.count > 0) {
      if (previous && nextDate(previous, 1) === day.date) run += 1;
      else run = 1;
      longestStreak = Math.max(longestStreak, run);
    } else {
      run = 0;
    }
    previous = day.date;
    const month = day.date.slice(0, 7);
    monthlyMap.set(month, (monthlyMap.get(month) ?? 0) + day.count);
  }

  let currentStreak = 0;
  if (days.length > 0) {
    let expected = days[days.length - 1]!.date;
    for (let index = days.length - 1; index >= 0; index -= 1) {
      const day = days[index]!;
      if (day.count > 0 && day.date === expected) {
        currentStreak += 1;
        expected = nextDate(expected, -1);
      } else if (day.date === expected) {
        break;
      } else {
        break;
      }
    }
  }

  const monthly = [...monthlyMap.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([month, monthTotal]) => ({ month, total: monthTotal }));

  return { total, activeDays, bestDay, currentStreak, longestStreak, monthly, days };
}

export function computeLanguagePercentages(repos: Array<{ language: string | null }>): Array<{ name: string; pct: number }> {
  const counts = new Map<string, number>();
  for (const repo of repos) {
    if (!repo.language) continue;
    counts.set(repo.language, (counts.get(repo.language) ?? 0) + 1);
  }
  const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return [];
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const result = entries.map(([name, count]) => ({ name, pct: Math.round((count / total) * 1000) / 10 }));
  const sum = result.reduce((acc, item) => acc + item.pct, 0);
  if (result[0]) result[0].pct = Math.round((result[0].pct + (100 - sum)) * 10) / 10;
  return result;
}

export function computeSnapshot(input: {
  user: GitHubUser;
  repos: GitHubRepoSummary[];
  days?: ContributionDay[];
  fetchedAt: string;
  source: GitHubSnapshot['source'];
  languages?: Array<{ name: string; pct: number }>;
}): GitHubSnapshot {
  const { user, repos, days = [], fetchedAt, source } = input;
  const contributions = computeContributionStats(days);
  const totals = {
    stars: repos.reduce((sum, repo) => sum + (repo.stars || 0), 0),
    forks: repos.reduce((sum, repo) => sum + (repo.forks || 0), 0),
    followers: user.followers || 0,
    publicRepos: user.publicRepos || repos.length,
  };
  return {
    user,
    repos,
    totals,
    languages: input.languages ?? computeLanguagePercentages(repos),
    contributions,
    fetchedAt,
    source,
  };
}
