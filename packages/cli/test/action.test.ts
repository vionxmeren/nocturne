import { spawn } from 'node:child_process';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { FIXTURE_SNAPSHOT, TEMPLATES } from '@nocturne/core';
import { gitBlobSha } from '../src/index.js';

const ACTION_BUNDLE = fileURLToPath(new URL('../../../action/dist/index.mjs', import.meta.url));

interface Commit {
  sha: string;
  tree: string;
  parents: string[];
  message: string;
}

interface Pull {
  number: number;
  html_url: string;
  title: string;
  body: string;
  head: string;
  base: string;
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

async function makeActionServer(options: { rejectRefMessage?: string } = {}) {
  const owner = 'grace';
  const repo = 'cards-demo';
  const branches = new Map<string, string>();
  const commits = new Map<string, Commit>();
  const trees = new Map<string, Map<string, string>>();
  const blobs = new Map<string, string>();
  const pulls: Pull[] = [];
  const requests: Array<{ method: string; path: string; auth: string | null; body: Record<string, unknown> | undefined }> = [];
  let treeCounter = 0;
  let commitCounter = 0;

  const initialTree = new Map<string, string>();
  const readme = '# Demo\n';
  const readmeSha = gitBlobSha(readme);
  blobs.set(readmeSha, readme);
  initialTree.set('README.md', readmeSha);
  trees.set('tree-base', initialTree);
  commits.set('commit-base', { sha: 'commit-base', tree: 'tree-base', parents: [], message: 'initial' });
  branches.set('production', 'commit-base');
  branches.set('development', 'commit-base');

  const readFile = (branch: string, filePath: string): string | null => {
    const commitSha = branches.get(branch);
    const commit = commitSha ? commits.get(commitSha) : undefined;
    const sha = commit ? trees.get(commit.tree)?.get(filePath) : undefined;
    return sha ? (blobs.get(sha) ?? null) : null;
  };

  const send = (response: ServerResponse, status: number, data: unknown) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(data));
  };

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const method = (request.method ?? 'GET').toUpperCase();
    const raw = await readBody(request);
    const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : undefined;
    requests.push({ method, path: `${url.pathname}${url.search}`, auth: request.headers.authorization ?? null, body });
    if (url.pathname === '/users/grace') {
      return send(response, 200, { login: 'grace', name: 'Grace Hopper', bio: 'Compiler builder', location: 'Arlington', company: 'Navy', blog: 'grace.example', avatar_url: '', followers: 12, public_repos: 1 });
    }
    if (url.pathname === '/users/grace/repos') {
      return send(response, 200, [
        { name: 'compiler', description: 'A tiny compiler', language: 'C', stargazers_count: 99, forks_count: 7, pushed_at: '2026-12-01T00:00:00Z', html_url: 'https://github.com/grace/compiler', topics: ['compilers'] },
      ]);
    }
    if (url.pathname === '/graphql' && method === 'POST') {
      return send(response, 200, {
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
    const prefix = `/repos/${owner}/${repo}`;
    const refMatch = new RegExp(`^${prefix}/git/ref/heads/(.+)$`).exec(url.pathname);
    if (refMatch && method === 'GET') {
      const branch = refMatch[1]!.split('/').map((part) => decodeURIComponent(part)).join('/');
      const sha = branches.get(branch);
      return sha ? send(response, 200, { ref: `refs/heads/${branch}`, object: { sha } }) : send(response, 404, { message: 'Not Found' });
    }
    const refsHeadsMatch = new RegExp(`^${prefix}/git/refs/heads/(.+)$`).exec(url.pathname);
    if (refsHeadsMatch && method === 'PATCH') {
      const branch = refsHeadsMatch[1]!.split('/').map((part) => decodeURIComponent(part)).join('/');
      if (options.rejectRefMessage) return send(response, 422, { message: options.rejectRefMessage });
      if (body?.force !== false) return send(response, 422, { message: 'force must be false' });
      branches.set(branch, String(body?.sha ?? ''));
      return send(response, 200, { ref: `refs/heads/${branch}`, object: { sha: String(body?.sha ?? '') } });
    }
    if (url.pathname === `${prefix}/git/refs` && method === 'POST') {
      const ref = String(body?.ref ?? '');
      const branch = ref.replace(/^refs\/heads\//, '');
      if (branches.has(branch)) return send(response, 422, { message: 'Reference already exists' });
      branches.set(branch, String(body?.sha ?? ''));
      return send(response, 201, { ref, object: { sha: String(body?.sha ?? '') } });
    }
    const commitMatch = new RegExp(`^${prefix}/git/commits/(.+)$`).exec(url.pathname);
    if (commitMatch && method === 'GET') {
      const commit = commits.get(commitMatch[1]!);
      return commit ? send(response, 200, { sha: commit.sha, tree: { sha: commit.tree } }) : send(response, 404, { message: 'Not Found' });
    }
    if (url.pathname === `${prefix}/git/commits` && method === 'POST') {
      commitCounter += 1;
      const sha = `commit-${commitCounter}`;
      commits.set(sha, { sha, tree: String(body?.tree ?? ''), parents: Array.isArray(body?.parents) ? body.parents.map(String) : [], message: String(body?.message ?? '') });
      return send(response, 201, { sha, tree: { sha: String(body?.tree ?? '') } });
    }
    const treeMatch = new RegExp(`^${prefix}/git/trees/(.+)$`).exec(url.pathname);
    if (treeMatch && method === 'GET') {
      const tree = trees.get(treeMatch[1]!);
      if (!tree) return send(response, 404, { message: 'Not Found' });
      return send(response, 200, {
        sha: treeMatch[1],
        truncated: false,
        tree: [...tree.entries()].map(([filePath, sha]) => ({ path: filePath, mode: '100644', type: 'blob', sha })),
      });
    }
    if (url.pathname === `${prefix}/git/trees` && method === 'POST') {
      const baseTree = trees.get(String(body?.base_tree ?? ''));
      if (!baseTree) return send(response, 422, { message: 'base_tree not found' });
      const next = new Map(baseTree);
      for (const entry of Array.isArray(body?.tree) ? (body.tree as Array<Record<string, unknown>>) : []) {
        const content = String(entry.content ?? '');
        const sha = gitBlobSha(content);
        blobs.set(sha, content);
        next.set(String(entry.path), sha);
      }
      treeCounter += 1;
      const sha = `tree-${treeCounter}`;
      trees.set(sha, next);
      return send(response, 201, { sha });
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
      return sha ? send(response, 200, { type: 'file', sha, path: filePath }) : send(response, 404, { message: 'Not Found' });
    }
    if (url.pathname === `${prefix}/pulls` && method === 'GET') {
      const head = (url.searchParams.get('head') ?? '').replace(`${owner}:`, '');
      const base = url.searchParams.get('base') ?? '';
      return send(
        response,
        200,
        pulls.filter((pull) => pull.head === head && pull.base === base).map((pull) => ({ number: pull.number, html_url: pull.html_url })),
      );
    }
    if (url.pathname === `${prefix}/pulls` && method === 'POST') {
      const head = String(body?.head ?? '');
      const base = String(body?.base ?? '');
      if (pulls.some((pull) => pull.head === head && pull.base === base)) return send(response, 422, { message: 'A pull request already exists' });
      const number = pulls.length + 1;
      const pull: Pull = {
        number,
        html_url: `https://github.com/${owner}/${repo}/pull/${number}`,
        title: String(body?.title ?? ''),
        body: String(body?.body ?? ''),
        head,
        base,
      };
      pulls.push(pull);
      return send(response, 201, { number: pull.number, html_url: pull.html_url });
    }
    return send(response, 404, { message: `Unhandled ${method} ${url.pathname}` });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${address.port}`,
    branches,
    commits,
    pulls,
    requests,
    readFile,
    close: () => new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  };
}

function makeProjectDoc() {
  const card = TEMPLATES.find((template) => template.id === 'hero')!.build()[0]!;
  return {
    kind: 'nocturne-project',
    version: 1,
    exportedAt: '2026-12-25T00:00:00.000Z',
    project: {
      version: 1,
      id: 'project-action-test',
      name: 'Action test',
      theme: 'dusk',
      themeOverrides: { dusk: {}, paper: {} },
      cards: [card],
      github: { username: 'grace', snapshot: JSON.parse(JSON.stringify(FIXTURE_SNAPSHOT)) },
      layerState: {},
      remixSeed: 0,
      createdAt: '2026-12-25T00:00:00.000Z',
      updatedAt: '2026-12-25T00:00:00.000Z',
    },
  };
}

function makeConfigDoc(mode: 'direct' | 'pr') {
  return {
    version: 1,
    project: 'cards.nocturne.json',
    out: 'cards',
    mode,
    base: mode === 'direct' ? 'production' : 'development',
    branch: mode === 'direct' ? null : 'feature/cards-update',
    cards: [{ name: 'hero', slug: 'hero', themes: ['dusk', 'paper'], fonts: 'embedded' }],
  };
}

const cleanup: string[] = [];
afterEach(async () => {
  await Promise.all(cleanup.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function makeActionWorkspace(mode: 'direct' | 'pr') {
  const dir = await mkdtemp(path.join(tmpdir(), 'nocturne-action-'));
  cleanup.push(dir);
  await writeFile(path.join(dir, 'cards.config.json'), JSON.stringify(makeConfigDoc(mode), null, 2));
  await writeFile(path.join(dir, 'cards.nocturne.json'), JSON.stringify(makeProjectDoc(), null, 2));
  return dir;
}

function parseOutputs(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const index = line.indexOf('=');
    if (index > 0) result[line.slice(0, index)] = line.slice(index + 1);
  }
  return result;
}

async function runBundle(cwd: string, env: Record<string, string>) {
  const outputFile = path.join(cwd, 'github-output.txt');
  await writeFile(outputFile, '', 'utf8');
  const childEnv: NodeJS.ProcessEnv = {
    PATH: process.env.PATH ?? '',
    SystemRoot: process.env.SystemRoot ?? '',
    TEMP: process.env.TEMP ?? '',
    TMP: process.env.TMP ?? '',
    GITHUB_REPOSITORY: 'grace/cards-demo',
    INPUT_CONFIG: 'cards.config.json',
    INPUT_OUT: 'cards',
    INPUT_TOKEN: 'github_pat_secret',
    GITHUB_OUTPUT: outputFile,
    ...env,
  };
  if (env.INPUT_TOKEN === '') delete childEnv.GITHUB_TOKEN;
  const result = await new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve, reject) => {
    const child = spawn(process.execPath, [ACTION_BUNDLE], { cwd, env: childEnv });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('action bundle timed out'));
    }, 30000);
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ status: code, stdout, stderr });
    });
  });
  const outputs = parseOutputs(await readFile(outputFile, 'utf8'));
  return { status: result.status, stdout: result.stdout, stderr: result.stderr, outputs };
}

describe('bundled Nocturne Action', () => {
  it('runs direct mode once, commits changed SVGs and no-ops on the second run', async () => {
    const server = await makeActionServer();
    try {
      const workspace = await makeActionWorkspace('direct');
      const first = await runBundle(workspace, { GITHUB_API_URL: server.url });
      expect(first.status).toBe(0);
      expect(first.stderr).toBe('');
      expect(first.outputs.changed).toBe('true');
      expect(first.outputs.files).toBe('cards/hero-dusk.svg,cards/hero-paper.svg');
      expect(first.outputs['commit-sha']).toBe('commit-1');
      expect(first.outputs['pr-url']).toBe('');
      expect(first.outputs.branch).toBe('production');
      expect(first.stdout).toContain('Nocturne: committed 2 file(s) as commit-1 directly to production.');
      expect(first.stdout).not.toContain('github_pat_secret');
      const dusk = server.readFile('production', 'cards/hero-dusk.svg') ?? '';
      expect(dusk).toContain('<svg');
      expect(dusk).toContain('Grace Hopper');
      expect(dusk).toContain('data:font/woff2;base64,');
      expect(server.readFile('production', 'README.md')).toBe('# Demo\n');
      expect(server.commits.get('commit-1')?.message).toBe('chore(cards): refresh cards [skip ci]');
      expect(server.commits.get('commit-1')?.parents).toEqual(['commit-base']);
      expect(server.requests.some((request) => request.path === '/graphql' && request.auth === 'Bearer github_pat_secret')).toBe(true);
      expect(server.requests.every((request) => !request.path.includes('github_pat_secret'))).toBe(true);

      const commitsBefore = server.commits.size;
      const second = await runBundle(workspace, { GITHUB_API_URL: server.url });
      expect(second.status).toBe(0);
      expect(second.outputs.changed).toBe('false');
      expect(second.outputs.files).toBe('');
      expect(second.outputs['commit-sha']).toBe('');
      expect(second.stdout).toContain('Nocturne: no changes. 2 rendered files already match grace/cards-demo@production.');
      expect(server.commits.size).toBe(commitsBefore);
    } finally {
      await server.close();
    }
  });

  it('runs pull request mode, opens one PR and keeps it on a no-op rerun', async () => {
    const server = await makeActionServer();
    try {
      const workspace = await makeActionWorkspace('pr');
      const first = await runBundle(workspace, { GITHUB_API_URL: server.url, 'INPUT_COMMIT-MESSAGE': 'chore(cards): refresh cards [skip ci]' });
      expect(first.status).toBe(0);
      expect(first.outputs.changed).toBe('true');
      expect(first.outputs['commit-sha']).toBe('commit-1');
      expect(first.outputs['pr-url']).toBe('https://github.com/grace/cards-demo/pull/1');
      expect(first.outputs['pr-number']).toBe('1');
      expect(first.outputs.branch).toBe('feature/cards-update');
      expect(first.stdout).toContain('Nocturne: opened pull request #1: https://github.com/grace/cards-demo/pull/1');
      expect(first.stdout).not.toContain('github_pat_secret');
      expect(server.branches.get('feature/cards-update')).toBe('commit-1');
      expect(server.branches.get('development')).toBe('commit-base');
      expect(server.pulls[0]).toMatchObject({ head: 'feature/cards-update', base: 'development', title: 'chore(cards): refresh cards' });
      expect(server.pulls[0]!.body).toContain('cards/hero-dusk.svg');
      expect(server.pulls[0]!.body).toContain('Merging stays manual');
      expect(server.requests.some((request) => request.path.includes('auto_merge') || request.path.includes('/merge'))).toBe(false);

      const second = await runBundle(workspace, { GITHUB_API_URL: server.url });
      expect(second.status).toBe(0);
      expect(second.outputs.changed).toBe('false');
      expect(second.outputs['pr-url']).toBe('');
      expect(second.outputs['commit-sha']).toBe('');
      expect(second.stdout).toContain('Nocturne: no changes.');
      expect(server.pulls).toHaveLength(1);
    } finally {
      await server.close();
    }
  });

  it('supports mode overrides and reports errors without leaking tokens', async () => {
    const server = await makeActionServer();
    try {
      const workspace = await makeActionWorkspace('pr');
      const directOverride = await runBundle(workspace, { GITHUB_API_URL: server.url, INPUT_MODE: 'direct', INPUT_BASE: 'production' });
      expect(directOverride.status).toBe(0);
      expect(directOverride.outputs.changed).toBe('true');
      expect(directOverride.outputs['pr-url']).toBe('');
      expect(directOverride.outputs.branch).toBe('production');
      expect(directOverride.stdout).toContain('directly to production');
      expect(server.pulls).toHaveLength(0);

      const tokenWorkspace = await makeActionWorkspace('direct');
      const missingToken = await runBundle(tokenWorkspace, { GITHUB_API_URL: server.url, INPUT_TOKEN: '' });
      expect(missingToken.status).toBe(1);
      expect(missingToken.stdout).toContain('::error::');
      expect(missingToken.stdout).toContain('token input is required');

      const badMode = await runBundle(tokenWorkspace, { GITHUB_API_URL: server.url, INPUT_MODE: 'merge' });
      expect(badMode.status).toBe(1);
      expect(badMode.stdout).toContain('Input mode must be direct or pr');

      await writeFile(path.join(tokenWorkspace, 'cards.config.json'), '{not json', 'utf8');
      const badConfig = await runBundle(tokenWorkspace, { GITHUB_API_URL: server.url });
      expect(badConfig.status).toBe(1);
      expect(badConfig.stdout).toContain('::error::');
      expect(badConfig.stdout).not.toContain('github_pat_secret');
    } finally {
      await server.close();
    }

    const rejecting = await makeActionServer({ rejectRefMessage: 'Rejected token github_pat_secret' });
    try {
      const workspace = await makeActionWorkspace('direct');
      const failed = await runBundle(workspace, { GITHUB_API_URL: rejecting.url });
      expect(failed.status).toBe(1);
      expect(failed.stdout).toContain('::error::');
      expect(failed.stdout).toContain('***');
      expect(failed.stdout).not.toContain('github_pat_secret');
    } finally {
      await rejecting.close();
    }
  });
});
