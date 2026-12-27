import { createHash } from 'node:crypto';
import { DEFAULT_PR_BRANCH } from '@nocturne/core';
import { isValidBranchName, type CardsActionMode } from './config.js';
import { NocturneError, errorMessage } from './errors.js';

// Do not add CI skip markers here: release pull request squash bodies inherit
// this message, and a skip marker would suppress production workflows.
export const DEFAULT_COMMIT_MESSAGE = 'chore(cards): refresh cards';
export const DEFAULT_PR_TITLE = 'chore(cards): refresh cards';
export const DEFAULT_API_BASE = 'https://api.github.com';

export interface RefreshFile {
  path: string;
  content: string;
}

export interface RefreshCardsOptions {
  token: string;
  repository: string;
  mode: CardsActionMode;
  base: string;
  branch?: string | null;
  commitMessage?: string;
  prTitle?: string;
  files: RefreshFile[];
  apiBase?: string;
  fetchImpl?: typeof fetch;
}

export interface PullRequestInfo {
  number: number;
  url: string;
  created: boolean;
}

export interface RefreshResult {
  changed: boolean;
  files: string[];
  unchanged: string[];
  commitSha: string | null;
  branch: string;
  base: string;
  pr?: PullRequestInfo;
}

interface GitHubRefResponse {
  object?: { sha?: string };
}

interface GitHubCommitResponse {
  sha?: string;
  tree?: { sha?: string };
}

interface GitHubTreeResponse {
  sha?: string;
  truncated?: boolean;
  tree?: Array<{ path?: string; type?: string; sha?: string }>;
}

interface GitHubPullResponse {
  number?: number;
  html_url?: string;
}

interface ApiResult<T> {
  status: number;
  data: T;
}

export function parseRepository(value: string): { owner: string; name: string; fullName: string } {
  const parts = value
    .trim()
    .replace(/^https?:\/\/(?:www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean);
  if (parts.length !== 2) throw new NocturneError('repo_invalid', 'Repository must use owner/name');
  const owner = parts[0]!;
  const name = parts[1]!;
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner)) throw new NocturneError('repo_invalid', 'Invalid repository owner');
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name === '.' || name === '..') {
    throw new NocturneError('repo_invalid', 'Invalid repository name');
  }
  return { owner, name, fullName: `${owner}/${name}` };
}

/** Git's blob object id, used to compare local files with tree entries without extra requests. */
export function gitBlobSha(content: string): string {
  const buffer = Buffer.from(content, 'utf8');
  return createHash('sha1').update(`blob ${buffer.byteLength}\0`).update(buffer).digest('hex');
}

function refPath(branch: string): string {
  return branch
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function contentsPath(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

function apiError(status: number, data: unknown, token: string): NocturneError {
  const record = data && typeof data === 'object' ? (data as { message?: unknown }) : null;
  const raw = typeof record?.message === 'string' ? record.message : `GitHub request failed with status ${status}`;
  const message = errorMessage(raw, token);
  if (status === 401) return new NocturneError('api_error', `GitHub rejected the token: ${message}`, status);
  if (status === 403) return new NocturneError('api_error', `GitHub refused the request: ${message}`, status);
  if (status === 404) return new NocturneError('api_error', `GitHub resource not found: ${message}`, status);
  if (status === 409) return new NocturneError('api_error', `GitHub conflict: ${message}`, status);
  if (status === 422) return new NocturneError('api_error', `GitHub rejected the request: ${message}`, status);
  return new NocturneError('api_error', `GitHub request failed (${status}): ${message}`, status);
}

async function api<T>(
  fetchImpl: typeof fetch,
  apiBase: string,
  token: string,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'User-Agent': 'nocturne-action',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  let response: Response;
  try {
    response = await fetchImpl(`${apiBase.replace(/\/$/, '')}${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch (error) {
    throw new NocturneError('api_error', `Could not reach GitHub: ${errorMessage(error, token)}`);
  }
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }
  if (!response.ok) throw apiError(response.status, data, token);
  return { status: response.status, data: data as T };
}

async function getBranchSha(
  fetchImpl: typeof fetch,
  apiBase: string,
  token: string,
  owner: string,
  repo: string,
  branch: string,
): Promise<string | null> {
  try {
    const res = await api<GitHubRefResponse>(fetchImpl, apiBase, token, `/repos/${owner}/${repo}/git/ref/heads/${refPath(branch)}`);
    return res.data.object?.sha ?? null;
  } catch (error) {
    if (error instanceof NocturneError && error.status === 404) return null;
    throw error;
  }
}

async function getCommitTreeSha(
  fetchImpl: typeof fetch,
  apiBase: string,
  token: string,
  owner: string,
  repo: string,
  commitSha: string,
): Promise<string> {
  const res = await api<GitHubCommitResponse>(fetchImpl, apiBase, token, `/repos/${owner}/${repo}/git/commits/${commitSha}`);
  const treeSha = res.data.tree?.sha;
  if (!treeSha) throw new NocturneError('api_error', `GitHub did not return a tree for commit ${commitSha}`);
  return treeSha;
}

/** Reads blob sha values for existing files at a ref, using the tree API with a contents fallback. */
async function existingBlobShas(
  fetchImpl: typeof fetch,
  apiBase: string,
  token: string,
  owner: string,
  repo: string,
  treeSha: string,
  branch: string,
  files: RefreshFile[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  let truncated = true;
  try {
    const tree = await api<GitHubTreeResponse>(
      fetchImpl,
      apiBase,
      token,
      `/repos/${owner}/${repo}/git/trees/${treeSha}?recursive=1`,
    );
    if (Array.isArray(tree.data.tree) && tree.data.truncated !== true) {
      truncated = false;
      for (const entry of tree.data.tree) {
        if (entry.type === 'blob' && typeof entry.path === 'string' && typeof entry.sha === 'string') {
          result.set(entry.path, entry.sha);
        }
      }
    }
  } catch {
    truncated = true;
  }
  if (truncated) {
    for (const file of files) {
      try {
        const res = await api<{ sha?: string }>(
          fetchImpl,
          apiBase,
          token,
          `/repos/${owner}/${repo}/contents/${contentsPath(file.path)}?ref=${encodeURIComponent(branch)}`,
        );
        if (res.data.sha) result.set(file.path, res.data.sha);
      } catch (error) {
        if (!(error instanceof NocturneError && error.status === 404)) throw error;
      }
    }
  }
  return result;
}

async function findOpenPullRequest(
  fetchImpl: typeof fetch,
  apiBase: string,
  token: string,
  owner: string,
  repo: string,
  head: string,
  base: string,
): Promise<PullRequestInfo | null> {
  const res = await api<GitHubPullResponse[]>(
    fetchImpl,
    apiBase,
    token,
    `/repos/${owner}/${repo}/pulls?head=${encodeURIComponent(`${owner}:${head}`)}&base=${encodeURIComponent(base)}&state=open`,
  );
  const first = Array.isArray(res.data) ? res.data[0] : undefined;
  if (typeof first?.number !== 'number' || typeof first.html_url !== 'string') return null;
  return { number: first.number, url: first.html_url, created: false };
}

export function buildRefreshPullRequestBody(changedFiles: string[]): string {
  const lines = changedFiles.map((file) => `- \`${file}\``);
  return [
    '## Summary',
    '',
    'Refreshes profile card SVGs from live GitHub data.',
    '',
    '## Changed files',
    '',
    ...lines,
    '',
    'This pull request is updated on each refresh run. Merging stays manual and auto-merge is never enabled.',
    '',
  ].join('\n');
}

interface PreparedBranch {
  head: string;
  headExists: boolean;
  parentSha: string;
  parentTreeSha: string;
  branchSha: string;
}

async function performRefresh(options: {
  fetchImpl: typeof fetch;
  apiBase: string;
  owner: string;
  repo: string;
  token: string;
  mode: CardsActionMode;
  base: string;
  head: string;
  commitMessage: string;
  prTitle: string;
  files: RefreshFile[];
}): Promise<RefreshResult> {
  const { fetchImpl, apiBase, owner, repo, token, mode, base, head, commitMessage, prTitle, files } = options;
  const baseSha = await getBranchSha(fetchImpl, apiBase, token, owner, repo, base);
  if (!baseSha) throw new NocturneError('branch_missing', `Base branch "${base}" was not found in ${owner}/${repo}`, 404);
  let prepared: PreparedBranch;
  if (mode === 'pr') {
    const headSha = await getBranchSha(fetchImpl, apiBase, token, owner, repo, head);
    prepared = headSha
      ? {
          head,
          headExists: true,
          parentSha: headSha,
          parentTreeSha: await getCommitTreeSha(fetchImpl, apiBase, token, owner, repo, headSha),
          branchSha: baseSha,
        }
      : {
          head,
          headExists: false,
          parentSha: baseSha,
          parentTreeSha: await getCommitTreeSha(fetchImpl, apiBase, token, owner, repo, baseSha),
          branchSha: baseSha,
        };
  } else {
    prepared = {
      head: base,
      headExists: true,
      parentSha: baseSha,
      parentTreeSha: await getCommitTreeSha(fetchImpl, apiBase, token, owner, repo, baseSha),
      branchSha: baseSha,
    };
  }

  const existing = await existingBlobShas(
    fetchImpl,
    apiBase,
    token,
    owner,
    repo,
    prepared.parentTreeSha,
    prepared.headExists ? prepared.head : base,
    files,
  );
  const changed = files.filter((file) => existing.get(file.path) !== gitBlobSha(file.content));
  const unchanged = files.filter((file) => !changed.includes(file)).map((file) => file.path);
  if (changed.length === 0) {
    return {
      changed: false,
      files: [],
      unchanged,
      commitSha: null,
      branch: prepared.head,
      base,
    };
  }

  const newTree = await api<GitHubTreeResponse>(fetchImpl, apiBase, token, `/repos/${owner}/${repo}/git/trees`, {
    method: 'POST',
    body: {
      base_tree: prepared.parentTreeSha,
      tree: changed.map((file) => ({ path: file.path, mode: '100644', type: 'blob', content: file.content })),
    },
  });
  const newTreeSha = newTree.data.sha;
  if (!newTreeSha) throw new NocturneError('api_error', 'GitHub did not return a tree sha for the new commit');

  const commit = await api<GitHubCommitResponse>(fetchImpl, apiBase, token, `/repos/${owner}/${repo}/git/commits`, {
    method: 'POST',
    body: { message: commitMessage, tree: newTreeSha, parents: [prepared.parentSha] },
  });
  const commitSha = commit.data.sha;
  if (!commitSha) throw new NocturneError('api_error', 'GitHub did not return a commit sha');

  try {
    if (mode === 'direct' || prepared.headExists) {
      await api(fetchImpl, apiBase, token, `/repos/${owner}/${repo}/git/refs/heads/${refPath(prepared.head)}`, {
        method: 'PATCH',
        body: { sha: commitSha, force: false },
      });
    } else {
      await api(fetchImpl, apiBase, token, `/repos/${owner}/${repo}/git/refs`, {
        method: 'POST',
        body: { ref: `refs/heads/${prepared.head}`, sha: commitSha },
      });
    }
  } catch (error) {
    if (error instanceof NocturneError && (error.status === 409 || error.status === 422)) {
      throw new NocturneError('ref_conflict', `Could not update ${prepared.head}: ${error.message}`, error.status);
    }
    throw error;
  }

  const changedPaths = changed.map((file) => file.path);
  const result: RefreshResult = {
    changed: true,
    files: changedPaths,
    unchanged,
    commitSha,
    branch: prepared.head,
    base,
  };

  if (mode === 'pr') {
    let pr = await findOpenPullRequest(fetchImpl, apiBase, token, owner, repo, head, base);
    if (!pr) {
      try {
        const created = await api<GitHubPullResponse>(fetchImpl, apiBase, token, `/repos/${owner}/${repo}/pulls`, {
          method: 'POST',
          body: {
            title: prTitle,
            body: buildRefreshPullRequestBody(changedPaths),
            head,
            base,
          },
        });
        if (typeof created.data.number === 'number' && typeof created.data.html_url === 'string') {
          pr = { number: created.data.number, url: created.data.html_url, created: true };
        }
      } catch (error) {
        if (error instanceof NocturneError && error.status === 422) {
          const raced = await findOpenPullRequest(fetchImpl, apiBase, token, owner, repo, head, base);
          if (raced) pr = raced;
          else throw error;
        } else {
          throw error;
        }
      }
    }
    if (pr) result.pr = pr;
  }
  return result;
}

/**
 * Renders are already in memory. This function compares their blob shas with the
 * target branch, writes all changed files in one commit through the Git Data API,
 * and opens or reuses a pull request in PR mode. Unchanged runs create no commit.
 */
export async function refreshCards(options: RefreshCardsOptions): Promise<RefreshResult> {
  const token = options.token.trim();
  if (!token) throw new NocturneError('token_missing', 'A GitHub token is required');
  const { owner, name: repo } = parseRepository(options.repository);
  const mode: CardsActionMode = options.mode === 'direct' ? 'direct' : 'pr';
  const base = options.base.trim();
  if (!base) throw new NocturneError('branch_invalid', 'A base branch is required');
  if (!isValidBranchName(base)) throw new NocturneError('branch_invalid', `Invalid base branch: ${base}`);
  const head = mode === 'pr' ? (options.branch ?? '').trim() || DEFAULT_PR_BRANCH : base;
  if (mode === 'pr') {
    if (!isValidBranchName(head)) throw new NocturneError('branch_invalid', `Invalid pull request branch: ${head}`);
    if (head === base) throw new NocturneError('same_branch', 'The pull request branch must differ from the base branch');
  }
  if (options.files.length === 0) throw new NocturneError('no_files', 'No files were rendered');
  const commitMessage = (options.commitMessage ?? '').trim() || DEFAULT_COMMIT_MESSAGE;
  const prTitle = (options.prTitle ?? '').trim() || DEFAULT_PR_TITLE;
  const fetchImpl = options.fetchImpl ?? fetch;
  const apiBase = options.apiBase ?? DEFAULT_API_BASE;

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await performRefresh({
        fetchImpl,
        apiBase,
        owner,
        repo,
        token,
        mode,
        base,
        head,
        commitMessage,
        prTitle,
        files: options.files,
      });
    } catch (error) {
      lastError = error;
      if (attempt === 0 && error instanceof NocturneError && error.code === 'ref_conflict') continue;
      throw error;
    }
  }
  throw lastError;
}
