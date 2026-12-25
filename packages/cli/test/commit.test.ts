import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COMMIT_MESSAGE,
  buildRefreshPullRequestBody,
  gitBlobSha,
  parseRepository,
  refreshCards,
} from '../src/index.js';

interface ServerCommit {
  sha: string;
  tree: string;
  parents: string[];
  message: string;
}

interface ServerPull {
  number: number;
  html_url: string;
  title: string;
  body: string;
  head: string;
  base: string;
}

function makeGitServer(options: { baseContent?: Record<string, string>; branches?: string[]; truncated?: boolean } = {}) {
  const owner = 'grace';
  const repo = 'cards-demo';
  const branches = new Map<string, string>();
  const commits = new Map<string, ServerCommit>();
  const trees = new Map<string, Map<string, string>>();
  const blobs = new Map<string, string>();
  const requests: Array<{ method: string; path: string; auth: string | null; body: Record<string, unknown> | undefined }> = [];
  const pulls: ServerPull[] = [];
  let treeCounter = 0;
  let commitCounter = 0;
  let patchConflicts = 0;

  const initialTree = new Map<string, string>();
  for (const [filePath, content] of Object.entries(options.baseContent ?? {})) {
    const sha = gitBlobSha(content);
    blobs.set(sha, content);
    initialTree.set(filePath, sha);
  }
  const initialTreeSha = 'tree-base';
  trees.set(initialTreeSha, initialTree);
  const initialCommit = 'commit-base';
  commits.set(initialCommit, { sha: initialCommit, tree: initialTreeSha, parents: [], message: 'initial' });
  for (const branch of options.branches ?? ['production', 'development']) branches.set(branch, initialCommit);

  const json = (status: number, data: unknown) =>
    new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

  const readFile = (branch: string, filePath: string): string | null => {
    const commitSha = branches.get(branch);
    if (!commitSha) return null;
    const commit = commits.get(commitSha);
    const tree = commit ? trees.get(commit.tree) : undefined;
    const sha = tree?.get(filePath);
    return sha ? (blobs.get(sha) ?? null) : null;
  };

  const fetchImpl: typeof fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const method = (init.method ?? 'GET').toUpperCase();
    const headers = new Headers(init.headers);
    const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    requests.push({ method, path: `${url.pathname}${url.search}`, auth: headers.get('authorization'), body });
    const prefix = `/repos/${owner}/${repo}`;

    const refMatch = new RegExp(`^${prefix}/git/ref/heads/(.+)$`).exec(url.pathname);
    if (refMatch && method === 'GET') {
      const branch = refMatch[1]!.split('/').map((part) => decodeURIComponent(part)).join('/');
      const sha = branches.get(branch);
      return sha ? json(200, { ref: `refs/heads/${branch}`, object: { sha } }) : json(404, { message: 'Not Found' });
    }
    const refsHeadsMatch = new RegExp(`^${prefix}/git/refs/heads/(.+)$`).exec(url.pathname);
    if (method === 'PATCH' && refsHeadsMatch) {
      const branch = refsHeadsMatch[1]!.split('/').map((part) => decodeURIComponent(part)).join('/');
      if ((globalThis as { __nocturnePatchConflict?: boolean }).__nocturnePatchConflict && patchConflicts === 0) {
        patchConflicts += 1;
        return json(409, { message: 'Reference update conflict' });
      }
      if (body?.force !== false) return json(422, { message: 'force must be false' });
      if (!branches.has(branch)) return json(422, { message: 'Reference does not exist' });
      branches.set(branch, String(body?.sha ?? ''));
      return json(200, { ref: `refs/heads/${branch}`, object: { sha: String(body?.sha ?? '') } });
    }
    if (url.pathname === `${prefix}/git/refs` && method === 'POST') {
      const ref = String(body?.ref ?? '');
      const branch = ref.replace(/^refs\/heads\//, '');
      if (branches.has(branch)) return json(422, { message: 'Reference already exists' });
      branches.set(branch, String(body?.sha ?? ''));
      return json(201, { ref, object: { sha: String(body?.sha ?? '') } });
    }
    const commitMatch = new RegExp(`^${prefix}/git/commits/(.+)$`).exec(url.pathname);
    if (commitMatch && method === 'GET') {
      const commit = commits.get(commitMatch[1]!);
      return commit ? json(200, { sha: commit.sha, tree: { sha: commit.tree }, parents: commit.parents.map((sha) => ({ sha })) }) : json(404, { message: 'Not Found' });
    }
    if (url.pathname === `${prefix}/git/commits` && method === 'POST') {
      commitCounter += 1;
      const sha = `commit-${commitCounter}`;
      const message = String(body?.message ?? '');
      if (message.includes('TOKEN_LEAK')) {
        return json(422, { message: `Rejected message with github_pat_secret` });
      }
      commits.set(sha, {
        sha,
        tree: String(body?.tree ?? ''),
        parents: Array.isArray(body?.parents) ? body.parents.map(String) : [],
        message,
      });
      return json(201, { sha, tree: { sha: String(body?.tree ?? '') } });
    }
    const treeMatch = new RegExp(`^${prefix}/git/trees/(.+)$`).exec(url.pathname);
    if (treeMatch && method === 'GET') {
      const tree = trees.get(treeMatch[1]!);
      if (!tree) return json(404, { message: 'Not Found' });
      if (options.truncated) return json(200, { sha: treeMatch[1], truncated: true, tree: [] });
      return json(200, {
        sha: treeMatch[1],
        truncated: false,
        tree: [...tree.entries()].map(([filePath, sha]) => ({ path: filePath, mode: '100644', type: 'blob', sha })),
      });
    }
    if (url.pathname === `${prefix}/git/trees` && method === 'POST') {
      const baseTree = trees.get(String(body?.base_tree ?? ''));
      if (!baseTree) return json(422, { message: 'base_tree not found' });
      const next = new Map(baseTree);
      const entries = Array.isArray(body?.tree) ? (body.tree as Array<Record<string, unknown>>) : [];
      for (const entry of entries) {
        const content = String(entry.content ?? '');
        const sha = gitBlobSha(content);
        blobs.set(sha, content);
        next.set(String(entry.path), sha);
      }
      treeCounter += 1;
      const sha = `tree-${treeCounter}`;
      trees.set(sha, next);
      return json(201, { sha });
    }
    const contentsPrefix = `${prefix}/contents/`;
    if (url.pathname.startsWith(contentsPrefix) && method === 'GET') {
      const filePath = url.pathname
        .slice(contentsPrefix.length)
        .split('/')
        .map((part) => decodeURIComponent(part))
        .join('/');
      const branch = url.searchParams.get('ref') ?? '';
      const commitSha = branches.get(branch);
      const commit = commitSha ? commits.get(commitSha) : undefined;
      const sha = commit ? trees.get(commit.tree)?.get(filePath) : undefined;
      return sha ? json(200, { type: 'file', sha, path: filePath }) : json(404, { message: 'Not Found' });
    }
    if (url.pathname === `${prefix}/pulls` && method === 'GET') {
      const head = (url.searchParams.get('head') ?? '').replace(`${owner}:`, '');
      const base = url.searchParams.get('base') ?? '';
      return json(
        200,
        pulls.filter((pull) => pull.head === head && pull.base === base).map((pull) => ({ number: pull.number, html_url: pull.html_url })),
      );
    }
    if (url.pathname === `${prefix}/pulls` && method === 'POST') {
      const head = String(body?.head ?? '');
      const base = String(body?.base ?? '');
      if (pulls.some((pull) => pull.head === head && pull.base === base)) return json(422, { message: 'A pull request already exists' });
      const number = pulls.length + 1;
      const pull: ServerPull = {
        number,
        html_url: `https://github.com/${owner}/${repo}/pull/${number}`,
        title: String(body?.title ?? ''),
        body: String(body?.body ?? ''),
        head,
        base,
      };
      pulls.push(pull);
      return json(201, { number: pull.number, html_url: pull.html_url });
    }
    return json(404, { message: `Unhandled ${method} ${url.pathname}` });
  };

  return { fetchImpl, branches, commits, trees, pulls, requests, readFile, json };
}

describe('repository and pull request helpers', () => {
  it('parses repositories and builds pull request bodies', () => {
    expect(parseRepository('grace/cards-demo')).toEqual({ owner: 'grace', name: 'cards-demo', fullName: 'grace/cards-demo' });
    expect(parseRepository('https://github.com/grace/cards-demo.git')).toEqual({
      owner: 'grace',
      name: 'cards-demo',
      fullName: 'grace/cards-demo',
    });
    expect(() => parseRepository('grace')).toThrow(/owner\/name/);
    expect(() => parseRepository('bad owner/repo')).toThrow(/Invalid repository owner/);
    expect(gitBlobSha('hello\n')).toBe(gitBlobSha('hello\n'));
    expect(gitBlobSha('hello\n')).not.toBe(gitBlobSha('hello'));
    const body = buildRefreshPullRequestBody(['cards/hero-dusk.svg', 'cards.config.json']);
    expect(body).toContain('`cards/hero-dusk.svg`');
    expect(body).toContain('auto-merge is never enabled');
  });
});

describe('refreshCards direct mode', () => {
  it('commits changed and new files in one commit and skips unchanged runs', async () => {
    const server = makeGitServer({
      baseContent: {
        'README.md': '# Demo\n',
        'cards/hero-dusk.svg': '<svg>same</svg>',
        'cards/hero-paper.svg': '<svg>old</svg>',
      },
    });
    const files = [
      { path: 'cards/hero-dusk.svg', content: '<svg>same</svg>' },
      { path: 'cards/hero-paper.svg', content: '<svg>new</svg>' },
      { path: 'cards.config.json', content: '{"version":1}\n' },
    ];
    const first = await refreshCards({
      token: 'github_pat_test',
      repository: 'grace/cards-demo',
      mode: 'direct',
      base: 'production',
      files,
      fetchImpl: server.fetchImpl,
    });
    expect(first).toMatchObject({
      changed: true,
      files: ['cards/hero-paper.svg', 'cards.config.json'],
      unchanged: ['cards/hero-dusk.svg'],
      branch: 'production',
      base: 'production',
    });
    expect(first.commitSha).toBe('commit-1');
    expect(first.pr).toBeUndefined();
    expect(server.branches.get('production')).toBe('commit-1');
    const commit = server.commits.get('commit-1')!;
    expect(commit.parents).toEqual(['commit-base']);
    expect(commit.message).toBe(DEFAULT_COMMIT_MESSAGE);
    expect(server.readFile('production', 'cards/hero-dusk.svg')).toBe('<svg>same</svg>');
    expect(server.readFile('production', 'cards/hero-paper.svg')).toBe('<svg>new</svg>');
    expect(server.readFile('production', 'cards.config.json')).toBe('{"version":1}\n');
    expect(server.readFile('production', 'README.md')).toBe('# Demo\n');
    const trees = server.requests.filter((request) => request.method === 'POST' && request.path.endsWith('/git/trees'));
    expect(trees).toHaveLength(1);
    expect(trees[0]!.body?.base_tree).toBe('tree-base');
    expect(Array.isArray(trees[0]!.body?.tree) && (trees[0]!.body!.tree as unknown[]).length).toBe(2);
    expect(server.requests.filter((request) => request.method === 'PATCH')).toHaveLength(1);
    expect(server.requests.every((request) => request.auth === 'Bearer github_pat_test')).toBe(true);
    expect(server.requests.every((request) => !request.path.includes('github_pat_test'))).toBe(true);

    const requestsAfterFirst = server.requests.length;
    const second = await refreshCards({
      token: 'github_pat_test',
      repository: 'grace/cards-demo',
      mode: 'direct',
      base: 'production',
      files,
      fetchImpl: server.fetchImpl,
    });
    expect(second).toMatchObject({
      changed: false,
      files: [],
      unchanged: ['cards/hero-dusk.svg', 'cards/hero-paper.svg', 'cards.config.json'],
      commitSha: null,
      branch: 'production',
    });
    expect(server.requests.slice(requestsAfterFirst).some((request) => request.method === 'POST' || request.method === 'PATCH')).toBe(false);
  });

  it('falls back to the contents API when the tree is truncated', async () => {
    const server = makeGitServer({
      truncated: true,
      baseContent: { 'cards/hero-dusk.svg': '<svg>same</svg>', 'cards/hero-paper.svg': '<svg>old</svg>' },
    });
    const result = await refreshCards({
      token: 't',
      repository: 'grace/cards-demo',
      mode: 'direct',
      base: 'production',
      commitMessage: 'chore(cards): custom message',
      files: [
        { path: 'cards/hero-dusk.svg', content: '<svg>same</svg>' },
        { path: 'cards/hero-paper.svg', content: '<svg>new</svg>' },
      ],
      fetchImpl: server.fetchImpl,
    });
    expect(result.changed).toBe(true);
    expect(result.files).toEqual(['cards/hero-paper.svg']);
    expect(result.unchanged).toEqual(['cards/hero-dusk.svg']);
    expect(server.commits.get('commit-1')?.message).toBe('chore(cards): custom message');
    expect(server.requests.some((request) => request.path.includes('/contents/cards/hero-dusk.svg?ref=production'))).toBe(true);
  });

  it('retries once when the branch update conflicts', async () => {
    const server = makeGitServer({ baseContent: { 'README.md': '# Demo\n' } });
    (globalThis as { __nocturnePatchConflict?: boolean }).__nocturnePatchConflict = true;
    try {
      const result = await refreshCards({
        token: 't',
        repository: 'grace/cards-demo',
        mode: 'direct',
        base: 'production',
        files: [{ path: 'cards/hero-dusk.svg', content: '<svg>v1</svg>' }],
        fetchImpl: server.fetchImpl,
      });
      expect(result.changed).toBe(true);
      expect(result.commitSha).toBe('commit-2');
      expect(server.branches.get('production')).toBe('commit-2');
      expect(server.readFile('production', 'cards/hero-dusk.svg')).toBe('<svg>v1</svg>');
      const patches = server.requests.filter((request) => request.method === 'PATCH');
      expect(patches).toHaveLength(2);
      expect(patches[0]!.body?.sha).toBe('commit-1');
      expect(patches[1]!.body?.sha).toBe('commit-2');
    } finally {
      (globalThis as { __nocturnePatchConflict?: boolean }).__nocturnePatchConflict = false;
    }
  });
});

describe('refreshCards pull request mode', () => {
  it('creates a branch and pull request in one commit, then reuses them and skips no-op runs', async () => {
    const server = makeGitServer({ baseContent: { 'README.md': '# Demo\n' } });
    const files = [
      { path: 'cards/hero-dusk.svg', content: '<svg>dusk</svg>' },
      { path: 'cards/hero-paper.svg', content: '<svg>paper</svg>' },
    ];
    const first = await refreshCards({
      token: 't',
      repository: 'grace/cards-demo',
      mode: 'pr',
      base: 'development',
      branch: 'feature/cards-update',
      files,
      fetchImpl: server.fetchImpl,
    });
    expect(first.changed).toBe(true);
    expect(first.files).toEqual(['cards/hero-dusk.svg', 'cards/hero-paper.svg']);
    expect(first.branch).toBe('feature/cards-update');
    expect(first.pr).toEqual({ number: 1, url: 'https://github.com/grace/cards-demo/pull/1', created: true });
    expect(server.branches.get('feature/cards-update')).toBe('commit-1');
    expect(server.branches.get('development')).toBe('commit-base');
    expect(server.readFile('feature/cards-update', 'cards/hero-dusk.svg')).toBe('<svg>dusk</svg>');
    expect(server.readFile('development', 'cards/hero-dusk.svg')).toBeNull();
    const commit = server.commits.get('commit-1')!;
    expect(commit.parents).toEqual(['commit-base']);
    const pull = server.pulls[0]!;
    expect(pull).toMatchObject({ title: 'chore(cards): refresh cards', head: 'feature/cards-update', base: 'development' });
    expect(pull.body).toContain('cards/hero-dusk.svg');
    expect(server.requests.filter((request) => request.method === 'POST' && request.path.endsWith('/git/refs'))).toHaveLength(1);
    expect(server.requests.some((request) => request.path.includes('merge') || request.path.includes('auto_merge'))).toBe(false);

    const second = await refreshCards({
      token: 't',
      repository: 'grace/cards-demo',
      mode: 'pr',
      base: 'development',
      branch: 'feature/cards-update',
      files,
      fetchImpl: server.fetchImpl,
    });
    expect(second).toMatchObject({ changed: false, files: [], commitSha: null, branch: 'feature/cards-update', base: 'development' });
    expect(second.pr).toBeUndefined();
    expect(server.pulls).toHaveLength(1);

    const third = await refreshCards({
      token: 't',
      repository: 'grace/cards-demo',
      mode: 'pr',
      base: 'development',
      branch: 'feature/cards-update',
      files: [files[0]!, { path: 'cards/hero-paper.svg', content: '<svg>paper v2</svg>' }],
      fetchImpl: server.fetchImpl,
    });
    expect(third.changed).toBe(true);
    expect(third.files).toEqual(['cards/hero-paper.svg']);
    expect(third.commitSha).toBe('commit-2');
    expect(third.pr).toEqual({ number: 1, url: 'https://github.com/grace/cards-demo/pull/1', created: false });
    expect(server.commits.get('commit-2')?.parents).toEqual(['commit-1']);
    expect(server.branches.get('feature/cards-update')).toBe('commit-2');
    expect(server.pulls).toHaveLength(1);
    expect(server.requests.filter((request) => request.method === 'PATCH')).toHaveLength(1);
    expect(server.requests.filter((request) => request.method === 'POST' && request.path.endsWith('/pulls'))).toHaveLength(1);
  });

  it('does not create a branch or pull request when nothing changed against the base', async () => {
    const server = makeGitServer({ baseContent: { 'cards/hero-dusk.svg': '<svg>same</svg>' } });
    const result = await refreshCards({
      token: 't',
      repository: 'grace/cards-demo',
      mode: 'pr',
      base: 'development',
      branch: 'feature/cards-update',
      files: [{ path: 'cards/hero-dusk.svg', content: '<svg>same</svg>' }],
      fetchImpl: server.fetchImpl,
    });
    expect(result.changed).toBe(false);
    expect(server.branches.has('feature/cards-update')).toBe(false);
    expect(server.pulls).toHaveLength(0);
    expect(server.requests.some((request) => request.method === 'POST' || request.method === 'PATCH')).toBe(false);
  });
});

describe('refreshCards validation and errors', () => {
  it('rejects invalid options before calling GitHub', async () => {
    const server = makeGitServer();
    await expect(
      refreshCards({ token: '', repository: 'grace/cards-demo', mode: 'direct', base: 'production', files: [{ path: 'a.svg', content: 'x' }], fetchImpl: server.fetchImpl }),
    ).rejects.toMatchObject({ code: 'token_missing' });
    await expect(
      refreshCards({ token: 't', repository: 'bad', mode: 'direct', base: 'production', files: [{ path: 'a.svg', content: 'x' }], fetchImpl: server.fetchImpl }),
    ).rejects.toMatchObject({ code: 'repo_invalid' });
    await expect(
      refreshCards({ token: 't', repository: 'grace/cards-demo', mode: 'direct', base: '', files: [{ path: 'a.svg', content: 'x' }], fetchImpl: server.fetchImpl }),
    ).rejects.toMatchObject({ code: 'branch_invalid' });
    await expect(
      refreshCards({ token: 't', repository: 'grace/cards-demo', mode: 'direct', base: 'production', files: [], fetchImpl: server.fetchImpl }),
    ).rejects.toMatchObject({ code: 'no_files' });
    await expect(
      refreshCards({ token: 't', repository: 'grace/cards-demo', mode: 'pr', base: 'development', branch: 'development', files: [{ path: 'a.svg', content: 'x' }], fetchImpl: server.fetchImpl }),
    ).rejects.toMatchObject({ code: 'same_branch' });
    expect(server.requests).toHaveLength(0);
  });

  it('reports missing branches, API failures and sanitizes tokens from error messages', async () => {
    const server = makeGitServer({ branches: ['production'] });
    await expect(
      refreshCards({
        token: 't',
        repository: 'grace/cards-demo',
        mode: 'pr',
        base: 'development',
        files: [{ path: 'a.svg', content: 'x' }],
        fetchImpl: server.fetchImpl,
      }),
    ).rejects.toMatchObject({ code: 'branch_missing', status: 404 });

    const authenticated: typeof fetch = async (input, init = {}) => {
      if (String(input).includes('/git/ref/')) {
        return new Response(JSON.stringify({ message: 'Bad token github_pat_secret' }), { status: 401, headers: { 'content-type': 'application/json' } });
      }
      return server.fetchImpl(input, init);
    };
    await expect(
      refreshCards({
        token: 'github_pat_secret',
        repository: 'grace/cards-demo',
        mode: 'direct',
        base: 'production',
        files: [{ path: 'a.svg', content: 'x' }],
        fetchImpl: authenticated,
      }),
    ).rejects.toMatchObject({ code: 'api_error', status: 401 });

    // A 422 from the commit API is surfaced without leaking the token.
    const rejecting: typeof fetch = async (input, init = {}) => {
      if (String(input).endsWith('/git/commits')) {
        return new Response(JSON.stringify({ message: 'Validation failed for token github_pat_secret' }), {
          status: 422,
          headers: { 'content-type': 'application/json' },
        });
      }
      return server.fetchImpl(input, init);
    };
    try {
      await refreshCards({
        token: 'github_pat_secret',
        repository: 'grace/cards-demo',
        mode: 'direct',
        base: 'production',
        files: [{ path: 'a.svg', content: 'x' }],
        fetchImpl: rejecting,
      });
      throw new Error('expected failure');
    } catch (error) {
      expect((error as Error).message).not.toContain('github_pat_secret');
      expect((error as Error).message).toContain('***');
    }
  });
});
