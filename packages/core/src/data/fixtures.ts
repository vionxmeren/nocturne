import { createPrng } from '../prng.js';
import { computeContributionStats, computeSnapshot, nextDate, type ContributionDay, type GitHubRepoSummary, type GitHubSnapshot, type GitHubUser } from './calc.js';

export const FIXTURE_TODAY = '2026-12-23';

export const FIXTURE_USER: GitHubUser = {
  login: 'ada',
  name: 'Ada',
  bio: 'Builds small systems with clear edges. Writes about type, layout and cards that compose themselves.',
  location: 'London',
  company: 'Analytical Engine',
  blog: 'ada.example',
  avatarUrl: '',
  followers: 128,
  publicRepos: 24,
};

export const FIXTURE_REPOS: GitHubRepoSummary[] = [
  {
    name: 'data-analytics-core',
    description: 'Typed pipeline primitives, deterministic sampling and tiny chart helpers.',
    language: 'TypeScript',
    stars: 42,
    forks: 6,
    pushedAt: '2026-12-20T10:00:00Z',
    url: 'https://github.com/ada/data-analytics-core',
    topics: ['typescript', 'analytics'],
  },
  {
    name: 'data-analytics-toolkit',
    description: 'CLI and notebook helpers built on the analytics core.',
    language: 'Python',
    stars: 28,
    forks: 4,
    pushedAt: '2026-12-18T10:00:00Z',
    url: 'https://github.com/ada/data-analytics-toolkit',
    topics: ['python', 'tooling'],
  },
  {
    name: 'intelligent-automation',
    description: 'Small deterministic agents that tidy repositories and release notes.',
    language: 'TypeScript',
    stars: 51,
    forks: 9,
    pushedAt: '2026-12-21T10:00:00Z',
    url: 'https://github.com/ada/intelligent-automation',
    topics: ['automation', 'agents'],
  },
  {
    name: 'learning-agent',
    description: 'Experiments with long-context memory and evaluation harnesses.',
    language: 'Python',
    stars: 33,
    forks: 5,
    pushedAt: '2026-12-15T10:00:00Z',
    url: 'https://github.com/ada/learning-agent',
    topics: ['llm', 'research'],
  },
  {
    name: 'system-explorations',
    description: 'Notes and prototypes on editors, layout engines and visual tools.',
    language: 'Rust',
    stars: 19,
    forks: 3,
    pushedAt: '2026-12-12T10:00:00Z',
    url: 'https://github.com/ada/system-explorations',
    topics: ['rust', 'systems'],
  },
  {
    name: 'prelude',
    description: 'Batteries-included trilingual repository template with CI, docs and automation.',
    language: 'JavaScript',
    stars: 64,
    forks: 7,
    pushedAt: '2026-12-22T10:00:00Z',
    url: 'https://github.com/ada/prelude',
    topics: ['template', 'docs'],
  },
];

export function levelForCount(count: number): number {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 4) return 2;
  if (count <= 6) return 3;
  if (count <= 9) return 4;
  return 5;
}

export function createFixtureDays(endDate: string = FIXTURE_TODAY, totalDays = 365): ContributionDay[] {
  const prng = createPrng(`nocturne-fixture:${endDate}`);
  const start = nextDate(endDate, -(totalDays - 1));
  const days: ContributionDay[] = [];
  for (let index = 0; index < totalDays; index += 1) {
    const date = nextDate(start, index);
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
    const fromEnd = totalDays - 1 - index;
    let count = 0;
    if (fromEnd < 4) {
      count = 3 + (fromEnd % 3);
    } else if (fromEnd === 5 || fromEnd === 8) {
      count = 0;
    } else if (fromEnd === 10 || (fromEnd >= 11 && fromEnd <= 17)) {
      count = 1 + Math.floor(prng() * 3);
    } else {
      const base = weekday === 0 || weekday === 6 ? 0.4 : 1;
      const roll = prng();
      count = roll < 0.22 * base ? 0 : Math.floor(prng() * 7 * base) + 1;
    }
    days.push({ date, count, level: levelForCount(count) });
  }
  return days;
}

export const FIXTURE_DAYS: ContributionDay[] = createFixtureDays();

export const FIXTURE_SNAPSHOT: GitHubSnapshot = computeSnapshot({
  user: FIXTURE_USER,
  repos: FIXTURE_REPOS,
  days: FIXTURE_DAYS,
  fetchedAt: `${FIXTURE_TODAY}T00:00:00.000Z`,
  source: 'fixture',
});

export const FIXTURE_DATA = { github: FIXTURE_SNAPSHOT };

export { computeContributionStats };

const ASCII_RAMP = ' .:-=+*#%@';

export function createAsciiPortrait(seed = 'nocturne', cols = 40, rows = 24): string {
  const prng = createPrng(seed);
  const lines: string[] = [];
  for (let row = 0; row < rows; row += 1) {
    let line = '';
    const y = (row + 0.5) / rows;
    for (let col = 0; col < cols; col += 1) {
      const x = (col + 0.5) / cols - 0.5;
      const head = ((x / 0.2) ** 2 + ((y - 0.38) / 0.28) ** 2) <= 1;
      const shoulders = ((x / 0.42) ** 2 + ((y - 1.02) / 0.5) ** 2) <= 1;
      const inside = head || shoulders;
      if (!inside) {
        line += ' ';
        continue;
      }
      const shade = prng();
      const index = Math.max(2, Math.min(ASCII_RAMP.length - 1, Math.round(2 + shade * (ASCII_RAMP.length - 3))));
      line += ASCII_RAMP[index];
    }
    lines.push(line.replace(/\s+$/, ''));
  }
  return lines.join('\n');
}

export const DEMO_ASCII = createAsciiPortrait('ada-portrait');
