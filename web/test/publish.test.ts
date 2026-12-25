import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  GitHubPublishError,
  PUBLISH_TOKEN_KEY,
  buildPullRequestBody,
  clearPublishToken,
  getPublishToken,
  parseRepoInput,
  publishFiles,
  releasePublishTokenMemory,
  sanitizeErrorMessage,
  setPublishToken,
  verifyPublishAccess,
} from '../src/lib/publish';

interface StoredFile {
  content: string;
  sha: string;
}

interface RecordedRequest {
  method: string;
  path: string;
  authorization: string | null;
  body: Record<string, unknown> | undefined;
}

interface MockServerOptions {
  defaultBranch?: string;
  branches?: string[];
  permissions?: { push?: boolean; admin?: boolean; maintain?: boolean; pull?: boolean };
  userStatus?: number;
  repoStatus?: number;
  login?: string;
}

function base64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

function makeServer(options: MockServerOptions = {}) {
  const owner = 'grace';
  const repo = 'cards-demo';
  const branches = new Map<string, string>();
  const defaultBranch = options.defaultBranch ?? 'production';
  for (const branch of options.branches ?? [defaultBranch, 'development']) branches.set(branch, `base-${branch}`);
  const files = new Map<string, StoredFile>();
  const pulls: Array<{ number: number; html_url: string; head: string; base: string; title: string; body: string }> = [];
  const requests: RecordedRequest[] = [];
  let shaCounter = 0;
  let commitCounter = 0;
  const json = (status: number, data: unknown) =>
    new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

  const setFile = (branch: string, path: string, content: string, sha: string) => {
    files.set(`${branch}:${path}`, { content, sha });
  };
  const getFile = (branch: string, path: string) => files.get(`${branch}:${path}`);
  const decodePath = (pathname: string) => pathname.split('/').map((part) => decodeURIComponent(part)).join('/');

  const fetchImpl: typeof fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const method = (init.method ?? 'GET').toUpperCase();
    const headers = new Headers(init.headers);
    const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    requests.push({ method, path: `${url.pathname}${url.search}`, authorization: headers.get('authorization'), body });

    if (url.pathname === '/user') {
      if (options.userStatus) return json(options.userStatus, { message: options.userStatus === 401 ? 'Bad credentials' : 'error' });
      return json(200, { login: options.login ?? 'grace', avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' });
    }
    if (url.pathname === `/repos/${owner}/${repo}`) {
      if (options.repoStatus) return json(options.repoStatus, { message: options.repoStatus === 404 ? 'Not Found' : 'error' });
      return json(200, {
        full_name: `${owner}/${repo}`,
        name: repo,
        owner: { login: owner },
        default_branch: defaultBranch,
        html_url: `https://github.com/${owner}/${repo}`,
        private: false,
        permissions: options.permissions ?? { push: true, admin: false, maintain: false, pull: true },
      });
    }
    if (url.pathname === `/repos/${owner}/${repo}/branches`) {
      return json(200, [...branches.keys()].map((name) => ({ name })));
    }
    const refMatch = new RegExp(`^/repos/${owner}/${repo}/git/ref/heads/(.+)$`).exec(url.pathname);
    if (refMatch && method === 'GET') {
      const branch = refMatch[1]!.split('/').map((part) => decodeURIComponent(part)).join('/');
      const sha = branches.get(branch);
      if (!sha) return json(404, { message: 'Not Found' });
      return json(200, { ref: `refs/heads/${branch}`, object: { sha } });
    }
    if (url.pathname === `/repos/${owner}/${repo}/git/refs` && method === 'POST') {
      const ref = String(body?.ref ?? '');
      const name = ref.replace(/^refs\/heads\//, '');
      if (branches.has(name)) return json(422, { message: 'Reference already exists' });
      branches.set(name, String(body?.sha ?? 'missing'));
      return json(201, { ref, object: { sha: String(body?.sha ?? '') } });
    }
    const contentsPrefix = `/repos/${owner}/${repo}/contents/`;
    if (url.pathname.startsWith(contentsPrefix)) {
      const path = decodePath(url.pathname.slice(contentsPrefix.length));
      if (method === 'GET') {
        const branch = url.searchParams.get('ref') ?? defaultBranch;
        const file = getFile(branch, path);
        if (!file) return json(404, { message: 'Not Found' });
        return json(200, { type: 'file', sha: file.sha, encoding: 'base64', content: base64(file.content) });
      }
      if (method === 'PUT') {
        const branch = String(body?.branch ?? defaultBranch);
        const existing = getFile(branch, path);
        if (existing && !body?.sha) return json(422, { message: 'sha wasn\'t supplied' });
        if (existing && body?.sha !== existing.sha) return json(409, { message: 'sha does not match' });
        if (!existing && body?.sha) return json(422, { message: 'sha given for new file' });
        shaCounter += 1;
        commitCounter += 1;
        const sha = `sha-${shaCounter}`;
        const content = Buffer.from(String(body?.content ?? ''), 'base64').toString('utf8');
        setFile(branch, path, content, sha);
        return json(existing ? 200 : 201, {
          content: { sha, path },
          commit: { sha: `commit-${commitCounter}` },
        });
      }
    }
    if (url.pathname === `/repos/${owner}/${repo}/pulls` && method === 'GET') {
      const head = url.searchParams.get('head') ?? '';
      const base = url.searchParams.get('base') ?? '';
      const headBranch = head.replace(`${owner}:`, '');
      return json(
        200,
        pulls.filter((pr) => pr.head === headBranch && pr.base === base).map((pr) => ({ number: pr.number, html_url: pr.html_url })),
      );
    }
    if (url.pathname === `/repos/${owner}/${repo}/pulls` && method === 'POST') {
      const head = String(body?.head ?? '');
      const base = String(body?.base ?? '');
      if (pulls.some((pr) => pr.head === head && pr.base === base)) return json(422, { message: 'A pull request already exists' });
      const number = pulls.length + 1;
      const pr = {
        number,
        html_url: `https://github.com/${owner}/${repo}/pull/${number}`,
        head,
        base,
        title: String(body?.title ?? ''),
        body: String(body?.body ?? ''),
      };
      pulls.push(pr);
      return json(201, { number: pr.number, html_url: pr.html_url });
    }
    return json(404, { message: `Unhandled ${method} ${url.pathname}` });
  };

  return { fetch: fetchImpl, owner, repo, branches, files, pulls, requests, setFile, getFile };
}

const FILES = [
  { path: 'cards/hero-dusk.svg', content: '<svg>dusk</svg>' },
  { path: 'cards/hero-paper.svg', content: '<svg>paper</svg>' },
  { path: 'cards.config.json', content: '{"version":1}\n' },
];

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  clearPublishToken();
});

afterEach(() => {
  clearPublishToken();
});

describe('publish helpers and token safety', () => {
  it('parses repository input forms', () => {
    expect(parseRepoInput('grace/cards-demo')).toEqual({ owner: 'grace', name: 'cards-demo', fullName: 'grace/cards-demo' });
    expect(parseRepoInput('https://github.com/grace/cards-demo.git')).toEqual({
      owner: 'grace',
      name: 'cards-demo',
      fullName: 'grace/cards-demo',
    });
    expect(parseRepoInput('github.com/grace/cards-demo/')).toEqual({
      owner: 'grace',
      name: 'cards-demo',
      fullName: 'grace/cards-demo',
    });
    expect(parseRepoInput('grace')).toBeNull();
    expect(parseRepoInput('bad owner/repo')).toBeNull();
    expect(parseRepoInput('grace/..')).toBeNull();
    expect(parseRepoInput('')).toBeNull();
  });

  it('keeps publish tokens in memory or sessionStorage only, never localStorage', () => {
    setPublishToken('github_pat_secret', false);
    expect(getPublishToken()).toBe('github_pat_secret');
    expect(sessionStorage.getItem(PUBLISH_TOKEN_KEY)).toBeNull();
    expect(localStorage.getItem(PUBLISH_TOKEN_KEY)).toBeNull();
    setPublishToken('github_pat_tab', true);
    expect(sessionStorage.getItem(PUBLISH_TOKEN_KEY)).toBe('github_pat_tab');
    expect(localStorage.getItem(PUBLISH_TOKEN_KEY)).toBeNull();
    releasePublishTokenMemory();
    expect(getPublishToken()).toBe('github_pat_tab');
    clearPublishToken();
    expect(getPublishToken()).toBe('');
    expect(sessionStorage.getItem(PUBLISH_TOKEN_KEY)).toBeNull();
  });

  it('sanitizes error text', () => {
    expect(sanitizeErrorMessage('Bad token ghp_secret here ghp_secret', 'ghp_secret')).toBe('Bad token *** here ***');
    expect(sanitizeErrorMessage('a\n b', '')).toBe('a b');
  });

  it('verifies access, permissions and the suggested base and mode', async () => {
    const server = makeServer();
    const result = await verifyPublishAccess({ repo: 'https://github.com/grace/cards-demo', token: 'github_pat_test', fetchImpl: server.fetch });
    expect(result.user.login).toBe('grace');
    expect(result.repo).toMatchObject({ fullName: 'grace/cards-demo', defaultBranch: 'production', permissions: { push: true } });
    expect(result.branches).toEqual(['production', 'development']);
    expect(result.suggestedBase).toBe('development');
    expect(result.suggestedMode).toBe('pr');
    expect(server.requests.every((request) => request.authorization === 'Bearer github_pat_test')).toBe(true);
    expect(server.requests.every((request) => !request.path.includes('github_pat_test'))).toBe(true);

    const plain = makeServer({ defaultBranch: 'trunk', branches: ['trunk'] });
    const direct = await verifyPublishAccess({ repo: 'grace/cards-demo', token: 'github_pat_test', fetchImpl: plain.fetch });
    expect(direct.suggestedBase).toBe('trunk');
    expect(direct.suggestedMode).toBe('direct');

    const readOnly = makeServer({ permissions: { push: false, pull: true } });
    await expect(verifyPublishAccess({ repo: 'grace/cards-demo', token: 't', fetchImpl: readOnly.fetch })).rejects.toMatchObject({
      code: 'forbidden',
    });
    const badToken = makeServer({ userStatus: 401 });
    await expect(verifyPublishAccess({ repo: 'grace/cards-demo', token: 't', fetchImpl: badToken.fetch })).rejects.toMatchObject({
      code: 'auth',
      status: 401,
    });
    const missingRepo = makeServer({ repoStatus: 404 });
    await expect(verifyPublishAccess({ repo: 'grace/cards-demo', token: 't', fetchImpl: missingRepo.fetch })).rejects.toMatchObject({
      code: 'not_found',
    });
    await expect(verifyPublishAccess({ repo: 'not a repo', token: 't', fetchImpl: server.fetch })).rejects.toBeInstanceOf(GitHubPublishError);
    await expect(verifyPublishAccess({ repo: 'grace/cards-demo', token: ' ', fetchImpl: server.fetch })).rejects.toMatchObject({
      code: 'missing_token',
    });
  });
});

describe('publishFiles direct mode', () => {
  it('creates, updates and skips unchanged files through the contents API', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production'] });
    server.setFile('production', 'cards/hero-dusk.svg', '<svg>dusk</svg>', 'existing-same');
    server.setFile('production', 'cards/hero-paper.svg', '<svg>old</svg>', 'existing-old');
    const result = await publishFiles({
      repo: 'grace/cards-demo',
      token: 'github_pat_test',
      mode: 'direct',
      baseBranch: 'production',
      files: FILES,
      fetchImpl: server.fetch,
    });
    expect(result.mode).toBe('direct');
    expect(result.baseBranch).toBe('production');
    expect(result.targetBranch).toBe('production');
    expect(result.pr).toBeUndefined();
    expect(result.files.map((file) => [file.path, file.status])).toEqual([
      ['cards/hero-dusk.svg', 'unchanged'],
      ['cards/hero-paper.svg', 'updated'],
      ['cards.config.json', 'created'],
    ]);
    expect(result.commits).toHaveLength(2);
    expect(server.getFile('production', 'cards/hero-paper.svg')?.content).toBe('<svg>paper</svg>');
    expect(server.getFile('production', 'cards/hero-dusk.svg')?.sha).toBe('existing-same');
    expect(server.getFile('production', 'cards/config.json')).toBeUndefined();
    expect(server.getFile('production', 'cards.config.json')?.content).toBe('{"version":1}\n');
    const puts = server.requests.filter((request) => request.method === 'PUT');
    expect(puts).toHaveLength(2);
    expect(puts.every((request) => request.body?.branch === 'production')).toBe(true);
    expect(puts.every((request) => request.body?.message === 'chore(cards): update profile cards')).toBe(true);
    expect(puts.find((request) => request.path.endsWith('/cards/hero-paper.svg'))?.body?.sha).toBe('existing-old');
    expect(puts.find((request) => request.path.endsWith('/cards.config.json'))?.body?.sha).toBeUndefined();
    expect(server.requests.every((request) => !request.path.includes('github_pat_test'))).toBe(true);
  });

  it('refreshes the sha once after a 409 conflict and retries', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production'] });
    server.setFile('production', 'cards.config.json', 'old', 'sha-old');
    let interfered = false;
    const intercepted: Array<Record<string, unknown> | undefined> = [];
    const fetchImpl: typeof fetch = async (input, init = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      if (method === 'PUT' && String(input).endsWith('/contents/cards.config.json') && !interfered) {
        interfered = true;
        intercepted.push(typeof init.body === 'string' ? JSON.parse(init.body) : undefined);
        server.setFile('production', 'cards.config.json', 'other writer', 'sha-new');
        return new Response(JSON.stringify({ message: 'sha does not match' }), { status: 409, headers: { 'content-type': 'application/json' } });
      }
      return server.fetch(input, init);
    };
    const result = await publishFiles({
      repo: 'grace/cards-demo',
      token: 't',
      mode: 'direct',
      baseBranch: 'production',
      files: [{ path: 'cards.config.json', content: '{"version":2}\n' }],
      fetchImpl,
    });
    expect(interfered).toBe(true);
    expect(result.files[0]).toMatchObject({ path: 'cards.config.json', status: 'updated' });
    const puts = server.requests.filter((request) => request.method === 'PUT');
    expect(intercepted).toHaveLength(1);
    expect(intercepted[0]?.sha).toBe('sha-old');
    expect(puts).toHaveLength(1);
    expect(puts[0]!.body?.sha).toBe('sha-new');
    expect(server.getFile('production', 'cards.config.json')?.content).toBe('{"version":2}\n');
  });

  it('recovers from a 422 race when the file appears between GET and PUT', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production'] });
    let raced = false;
    const fetchImpl: typeof fetch = async (input, init = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      if (method === 'PUT' && !raced) {
        raced = true;
        server.setFile('production', 'new.svg', 'from race', 'sha-race');
        return new Response(JSON.stringify({ message: "sha wasn't supplied" }), { status: 422, headers: { 'content-type': 'application/json' } });
      }
      return server.fetch(input, init);
    };
    const result = await publishFiles({
      repo: 'grace/cards-demo',
      token: 't',
      mode: 'direct',
      baseBranch: 'production',
      files: [{ path: 'new.svg', content: 'mine' }],
      fetchImpl,
    });
    expect(raced).toBe(true);
    expect(result.files[0]).toMatchObject({ path: 'new.svg', status: 'updated' });
    expect(server.getFile('production', 'new.svg')?.content).toBe('mine');
  });

  it('reports a failed file, continues the rest and hides the token from errors', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production'] });
    const fetchImpl: typeof fetch = async (input, init = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      if (method === 'PUT' && String(input).endsWith('/contents/secret.svg')) {
        return new Response(JSON.stringify({ message: 'Rejected token github_pat_secret' }), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        });
      }
      return server.fetch(input, init);
    };
    const result = await publishFiles({
      repo: 'grace/cards-demo',
      token: 'github_pat_secret',
      mode: 'direct',
      baseBranch: 'production',
      files: [
        { path: 'secret.svg', content: 'nope' },
        { path: 'ok.svg', content: 'yes' },
      ],
      fetchImpl,
      onFileDone: () => undefined,
    });
    expect(result.files.map((file) => [file.path, file.status])).toEqual([
      ['secret.svg', 'failed'],
      ['ok.svg', 'created'],
    ]);
    expect(result.files[0]!.errorCode).toBe('forbidden');
    expect(result.files[0]!.error).not.toContain('github_pat_secret');
    expect(result.files[0]!.error).toContain('***');
    expect(JSON.stringify(result)).not.toContain('github_pat_secret');
  });

  it('rejects missing inputs before writing', async () => {
    const server = makeServer();
    await expect(
      publishFiles({ repo: 'grace/cards-demo', token: '', mode: 'direct', baseBranch: 'production', files: FILES, fetchImpl: server.fetch }),
    ).rejects.toMatchObject({ code: 'missing_token' });
    await expect(
      publishFiles({ repo: 'bad', token: 't', mode: 'direct', baseBranch: 'production', files: FILES, fetchImpl: server.fetch }),
    ).rejects.toMatchObject({ code: 'invalid_repo' });
    await expect(
      publishFiles({ repo: 'grace/cards-demo', token: 't', mode: 'direct', baseBranch: '', files: FILES, fetchImpl: server.fetch }),
    ).rejects.toMatchObject({ code: 'branch_invalid' });
    await expect(
      publishFiles({ repo: 'grace/cards-demo', token: 't', mode: 'direct', baseBranch: 'production', files: [], fetchImpl: server.fetch }),
    ).rejects.toMatchObject({ code: 'no_files' });
    await expect(
      publishFiles({
        repo: 'grace/cards-demo',
        token: 't',
        mode: 'pr',
        baseBranch: 'development',
        headBranch: 'development',
        files: FILES,
        fetchImpl: server.fetch,
      }),
    ).rejects.toMatchObject({ code: 'same_branch' });
    expect(server.requests).toHaveLength(0);
  });
});

describe('publishFiles pull request mode', () => {
  it('creates the branch, commits files and opens a pull request without auto-merge', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production', 'development'] });
    const progress: string[] = [];
    const result = await publishFiles({
      repo: 'grace/cards-demo',
      token: 'github_pat_test',
      mode: 'pr',
      baseBranch: 'development',
      headBranch: 'feature/cards-update',
      files: FILES,
      commitMessage: 'chore(cards): refresh profile cards',
      prTitle: 'chore(cards): refresh profile cards',
      fetchImpl: server.fetch,
      onFileStart: (path) => progress.push(`start:${path}`),
      onFileDone: (file) => progress.push(`done:${file.path}:${file.status}`),
    });
    expect(server.branches.get('feature/cards-update')).toBe('base-development');
    expect(server.getFile('feature/cards-update', 'cards/hero-dusk.svg')?.content).toBe('<svg>dusk</svg>');
    expect(server.getFile('development', 'cards/hero-dusk.svg')).toBeUndefined();
    expect(result.mode).toBe('pr');
    expect(result.baseBranch).toBe('development');
    expect(result.targetBranch).toBe('feature/cards-update');
    expect(result.prBranch).toBe('feature/cards-update');
    expect(result.files.every((file) => file.status === 'created')).toBe(true);
    expect(result.pr).toEqual({ number: 1, url: 'https://github.com/grace/cards-demo/pull/1', created: true });
    expect(result.error).toBeUndefined();
    const pull = server.pulls[0]!;
    expect(pull.title).toBe('chore(cards): refresh profile cards');
    expect(pull.head).toBe('feature/cards-update');
    expect(pull.base).toBe('development');
    expect(pull.body).toContain('cards/hero-dusk.svg');
    expect(pull.body).toContain('cards.config.json');
    expect(pull.body).toContain('Merging stays manual');
    const puts = server.requests.filter((request) => request.method === 'PUT');
    expect(puts.every((request) => request.body?.branch === 'feature/cards-update')).toBe(true);
    expect(server.requests.some((request) => request.path.includes('auto_merge') || request.path.includes('merge'))).toBe(false);
    expect(progress[0]).toBe('start:cards/hero-dusk.svg');
    expect(progress).toContain('done:cards.config.json:created');
    // The PR body builder escapes nothing unusual and stays Markdown-only.
    expect(buildPullRequestBody(result.files)).toContain('`cards/hero-paper.svg` (created)');
  });

  it('reuses an existing branch and open pull request on a second run', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production', 'development'] });
    const input = {
      repo: 'grace/cards-demo',
      token: 'github_pat_test',
      mode: 'pr' as const,
      baseBranch: 'development',
      headBranch: 'feature/cards-update',
      files: FILES,
      fetchImpl: server.fetch,
    };
    const first = await publishFiles(input);
    expect(first.pr?.created).toBe(true);
    expect(server.pulls).toHaveLength(1);
    const putsAfterFirst = server.requests.filter((request) => request.method === 'PUT').length;
    const second = await publishFiles({ ...input, files: [...FILES, { path: 'extra.svg', content: '<svg>extra</svg>' }] });
    expect(second.files.map((file) => file.status)).toEqual(['unchanged', 'unchanged', 'unchanged', 'created']);
    expect(second.pr).toEqual({ number: 1, url: 'https://github.com/grace/cards-demo/pull/1', created: false });
    expect(server.pulls).toHaveLength(1);
    expect(server.requests.filter((request) => request.method === 'PUT').length).toBe(putsAfterFirst + 1);
    expect(server.requests.filter((request) => request.path === '/repos/grace/cards-demo/git/refs')).toHaveLength(1);
  });

  it('recovers when branch creation races with another writer', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production', 'development'] });
    const fetchImpl: typeof fetch = async (input, init = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      if (method === 'POST' && String(input).endsWith('/git/refs')) {
        server.branches.set('feature/cards-update', 'base-development');
        return new Response(JSON.stringify({ message: 'Reference already exists' }), {
          status: 422,
          headers: { 'content-type': 'application/json' },
        });
      }
      return server.fetch(input, init);
    };
    const result = await publishFiles({
      repo: 'grace/cards-demo',
      token: 't',
      mode: 'pr',
      baseBranch: 'development',
      headBranch: 'feature/cards-update',
      files: [{ path: 'one.svg', content: '<svg/>' }],
      fetchImpl,
    });
    expect(result.files[0]).toMatchObject({ status: 'created' });
    expect(result.pr?.number).toBe(1);
  });

  it('falls back to an existing open pull request when create returns 422', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production', 'development'] });
    let pullLookups = 0;
    const fetchImpl: typeof fetch = async (input, init = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      if (method === 'POST' && String(input).endsWith('/pulls')) {
        return new Response(JSON.stringify({ message: 'A pull request already exists' }), {
          status: 422,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (method === 'GET' && String(input).includes('/pulls?')) {
        pullLookups += 1;
        // First lookup before the failed create returns empty; the fallback lookup finds the PR.
        if (pullLookups === 1) return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } });
        return new Response(JSON.stringify([{ number: 9, html_url: 'https://github.com/grace/cards-demo/pull/9' }]), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return server.fetch(input, init);
    };
    const result = await publishFiles({
      repo: 'grace/cards-demo',
      token: 't',
      mode: 'pr',
      baseBranch: 'development',
      headBranch: 'feature/cards-update',
      files: [{ path: 'one.svg', content: '<svg/>' }],
      fetchImpl,
    });
    expect(result.pr).toEqual({ number: 9, url: 'https://github.com/grace/cards-demo/pull/9', created: true });
    expect(result.error).toBeUndefined();
  });

  it('reports pull request creation errors after the files were committed', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production', 'development'] });
    const fetchImpl: typeof fetch = async (input, init = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      if (method === 'POST' && String(input).endsWith('/pulls')) {
        return new Response(JSON.stringify({ message: 'Validation failed for token github_pat_test' }), {
          status: 422,
          headers: { 'content-type': 'application/json' },
        });
      }
      return server.fetch(input, init);
    };
    const result = await publishFiles({
      repo: 'grace/cards-demo',
      token: 'github_pat_test',
      mode: 'pr',
      baseBranch: 'development',
      headBranch: 'feature/cards-update',
      files: [{ path: 'one.svg', content: '<svg/>' }],
      fetchImpl,
    });
    expect(result.files[0]).toMatchObject({ status: 'created' });
    expect(result.pr).toBeUndefined();
    expect(result.error?.code).toBe('validation');
    expect(result.error?.message).not.toContain('github_pat_test');
  });

  it('fails before writing when the base or head branch is missing or invalid', async () => {
    const server = makeServer({ defaultBranch: 'production', branches: ['production'] });
    await expect(
      publishFiles({
        repo: 'grace/cards-demo',
        token: 't',
        mode: 'pr',
        baseBranch: 'development',
        headBranch: 'feature/cards-update',
        files: FILES,
        fetchImpl: server.fetch,
      }),
    ).rejects.toMatchObject({ code: 'branch_missing' });
    expect(server.requests.filter((request) => request.method === 'PUT')).toHaveLength(0);
  });
});
