import { DEFAULT_PR_BRANCH } from '@nocturne/core';

export const PUBLISH_TOKEN_KEY = 'nocturne.publish.token.v1';
export const GITHUB_API_BASE = 'https://api.github.com';
export const PUBLISH_PR_TITLE_DEFAULT = 'chore(cards): update profile cards';

export type PublishErrorCode =
  | 'invalid_repo'
  | 'missing_token'
  | 'auth'
  | 'forbidden'
  | 'not_found'
  | 'rate_limit'
  | 'conflict'
  | 'validation'
  | 'network'
  | 'branch_missing'
  | 'branch_invalid'
  | 'same_branch'
  | 'no_files'
  | 'oauth'
  | 'unknown';

export class GitHubPublishError extends Error {
  code: PublishErrorCode;
  status?: number;
  detail?: string;

  constructor(code: PublishErrorCode, message: string, status?: number, detail?: string) {
    super(message);
    this.name = 'GitHubPublishError';
    this.code = code;
    if (status !== undefined) this.status = status;
    if (detail) this.detail = detail;
  }
}

let memoryPublishToken = '';

/** Publish tokens live in memory and optionally sessionStorage for this tab. Never localStorage. */
export function getPublishToken(): string {
  if (memoryPublishToken) return memoryPublishToken;
  try {
    if (typeof sessionStorage !== 'undefined') memoryPublishToken = sessionStorage.getItem(PUBLISH_TOKEN_KEY) ?? '';
  } catch {
    // Session storage can be blocked.
  }
  return memoryPublishToken;
}

export function setPublishToken(token: string, rememberInSession = false): void {
  memoryPublishToken = token.trim();
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (rememberInSession && memoryPublishToken) sessionStorage.setItem(PUBLISH_TOKEN_KEY, memoryPublishToken);
    else sessionStorage.removeItem(PUBLISH_TOKEN_KEY);
  } catch {
    // Token still lives in memory for this page.
  }
}

/** Clears the in-memory copy but leaves an explicitly remembered session copy in place. */
export function releasePublishTokenMemory(): void {
  memoryPublishToken = '';
}

export function clearPublishToken(): void {
  memoryPublishToken = '';
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(PUBLISH_TOKEN_KEY);
  } catch {
    // ignore blocked storage
  }
}

export interface ParsedRepo {
  owner: string;
  name: string;
  fullName: string;
}

export function parseRepoInput(input: string): ParsedRepo | null {
  let value = input.trim();
  if (!value) return null;
  value = value.replace(/^https?:\/\/(?:www\.)?github\.com\//i, '').replace(/^github\.com\//i, '');
  value = value.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  const parts = value.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const [owner, name] = parts as [string, string];
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(owner)) return null;
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name === '.' || name === '..') return null;
  return { owner, name, fullName: `${owner}/${name}` };
}

export function sanitizeErrorMessage(message: string, token: string): string {
  let clean = message;
  if (token) clean = clean.split(token).join('***');
  clean = clean.replace(/\s+/g, ' ').trim();
  return clean.slice(0, 300);
}

function errorFromResponse(status: number, data: unknown, headers: Headers | undefined, token: string): GitHubPublishError {
  const body = data && typeof data === 'object' ? (data as { message?: unknown }) : null;
  const rawMessage = typeof body?.message === 'string' ? body.message : `GitHub request failed with status ${status}`;
  const message = sanitizeErrorMessage(rawMessage, token);
  const remaining = headers?.get?.('x-ratelimit-remaining');
  if (status === 429 || (status === 403 && (remaining === '0' || /rate limit/i.test(message)))) {
    return new GitHubPublishError('rate_limit', message, status);
  }
  if (status === 401) return new GitHubPublishError('auth', message, status);
  if (status === 403) return new GitHubPublishError('forbidden', message, status);
  if (status === 404) return new GitHubPublishError('not_found', message, status);
  if (status === 409) return new GitHubPublishError('conflict', message, status);
  if (status === 422) return new GitHubPublishError('validation', message, status);
  return new GitHubPublishError('unknown', message, status);
}

interface ApiResult<T> {
  status: number;
  data: T;
}

async function api<T>(
  fetchImpl: typeof fetch,
  token: string,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<ApiResult<T>> {
  const method = init.method ?? 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  let response: Response;
  try {
    response = await fetchImpl(`${GITHUB_API_BASE}${path}`, {
      method,
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch (error) {
    const raw = error instanceof Error ? error.message : 'Network request failed';
    throw new GitHubPublishError('network', sanitizeErrorMessage(raw, token));
  }
  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }
  if (!response.ok) throw errorFromResponse(response.status, data, response.headers, token);
  return { status: response.status, data: data as T };
}

export interface PublishRepoInfo {
  owner: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  htmlUrl: string;
  private: boolean;
  permissions: { push: boolean; admin: boolean; maintain: boolean };
}

export interface PublishVerification {
  user: { login: string; avatarUrl?: string };
  repo: PublishRepoInfo;
  branches: string[];
  suggestedBase: string;
  suggestedMode: 'direct' | 'pr';
}

interface GitHubUserResponse {
  login?: string;
  avatar_url?: string;
}

interface GitHubRepoResponse {
  full_name?: string;
  name?: string;
  owner?: { login?: string };
  default_branch?: string;
  html_url?: string;
  private?: boolean;
  permissions?: { push?: boolean; admin?: boolean; maintain?: boolean; pull?: boolean };
}

interface GitHubBranchResponse {
  name?: string;
}

/** Checks the token, repository access and write permission, and reads the branch list. */
export async function verifyPublishAccess(input: {
  repo: string;
  token: string;
  fetchImpl?: typeof fetch;
}): Promise<PublishVerification> {
  const parsed = parseRepoInput(input.repo);
  if (!parsed) throw new GitHubPublishError('invalid_repo', 'Enter a repository as owner/name');
  const token = input.token.trim();
  if (!token) throw new GitHubPublishError('missing_token', 'Enter a fine-grained GitHub token');
  const fetchImpl = input.fetchImpl ?? fetch;
  const userRes = await api<GitHubUserResponse>(fetchImpl, token, '/user');
  if (!userRes.data.login) throw new GitHubPublishError('auth', 'GitHub did not return a user for this token', 401);
  const repoRes = await api<GitHubRepoResponse>(fetchImpl, token, `/repos/${parsed.owner}/${parsed.name}`);
  const repoData = repoRes.data;
  const permissions = repoData.permissions ?? {};
  const canPush = permissions.push === true || permissions.admin === true || permissions.maintain === true;
  if (!canPush) throw new GitHubPublishError('forbidden', 'This token cannot write contents to the repository', 403);
  const defaultBranch = repoData.default_branch?.trim() || 'production';
  let branches: string[] = [];
  try {
    const branchRes = await api<GitHubBranchResponse[]>(
      fetchImpl,
      token,
      `/repos/${parsed.owner}/${parsed.name}/branches?per_page=100`,
    );
    if (Array.isArray(branchRes.data)) {
      branches = branchRes.data
        .map((branch) => branch.name)
        .filter((name): name is string => typeof name === 'string' && name.length > 0);
    }
  } catch {
    branches = [];
  }
  if (!branches.includes(defaultBranch)) branches.unshift(defaultBranch);
  const looksProtected = defaultBranch === 'production' && branches.includes('development');
  const suggestedMode: 'direct' | 'pr' = looksProtected ? 'pr' : 'direct';
  const suggestedBase = looksProtected ? 'development' : defaultBranch;
  return {
    user: { login: userRes.data.login, avatarUrl: userRes.data.avatar_url },
    repo: {
      owner: parsed.owner,
      name: parsed.name,
      fullName: repoData.full_name || parsed.fullName,
      defaultBranch,
      htmlUrl: repoData.html_url || `https://github.com/${parsed.fullName}`,
      private: repoData.private === true,
      permissions: {
        push: permissions.push === true,
        admin: permissions.admin === true,
        maintain: permissions.maintain === true,
      },
    },
    branches,
    suggestedBase,
    suggestedMode,
  };
}

export interface PublishFileInput {
  path: string;
  content: string;
}

export interface PublishFileReport {
  path: string;
  status: 'created' | 'updated' | 'unchanged' | 'failed';
  sha?: string;
  errorCode?: PublishErrorCode;
  error?: string;
}

export interface PublishPrInfo {
  number: number;
  url: string;
  created: boolean;
}

export interface PublishReport {
  mode: 'direct' | 'pr';
  owner: string;
  repo: string;
  baseBranch: string;
  targetBranch: string;
  prBranch?: string;
  pr?: PublishPrInfo;
  files: PublishFileReport[];
  commits: string[];
  error?: GitHubPublishError;
}

export interface PublishInput {
  repo?: string;
  owner?: string;
  name?: string;
  token: string;
  mode: 'direct' | 'pr';
  baseBranch: string;
  headBranch?: string;
  files: PublishFileInput[];
  commitMessage?: string;
  prTitle?: string;
  fetchImpl?: typeof fetch;
  onFileStart?: (path: string) => void;
  onFileDone?: (report: PublishFileReport) => void;
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  if (typeof btoa === 'function') return btoa(binary);
  return Buffer.from(bytes).toString('base64');
}

function base64ToUtf8(value: string): string {
  const binary = typeof atob === 'function' ? atob(value.replace(/\s+/g, '')) : Buffer.from(value, 'base64').toString('binary');
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new TextDecoder().decode(bytes);
}

function contentsPath(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

interface ExistingContent {
  sha: string;
  contentText: string | null;
}

async function getExistingContent(
  fetchImpl: typeof fetch,
  token: string,
  owner: string,
  repo: string,
  path: string,
  ref: string,
): Promise<ExistingContent | null> {
  try {
    const res = await api<{ sha?: string; content?: string; encoding?: string } | unknown[]>(
      fetchImpl,
      token,
      `/repos/${owner}/${repo}/contents/${contentsPath(path)}?ref=${encodeURIComponent(ref)}`,
    );
    if (Array.isArray(res.data)) {
      throw new GitHubPublishError('validation', `Path ${path} is a directory`, 422);
    }
    const data = res.data as { sha?: string; content?: string; encoding?: string };
    if (!data.sha) return null;
    const contentText =
      typeof data.content === 'string' && data.encoding === 'base64' ? base64ToUtf8(data.content) : null;
    return { sha: data.sha, contentText };
  } catch (error) {
    if (error instanceof GitHubPublishError && error.status === 404) return null;
    throw error;
  }
}

async function putFile(
  fetchImpl: typeof fetch,
  token: string,
  owner: string,
  repo: string,
  branch: string,
  path: string,
  content: string,
  message: string,
): Promise<{ status: 'created' | 'updated' | 'unchanged'; sha?: string; commitSha?: string }> {
  let existing = await getExistingContent(fetchImpl, token, owner, repo, path, branch);
  if (existing && existing.contentText === content) {
    return { status: 'unchanged', sha: existing.sha };
  }
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const body: Record<string, string> = {
      message,
      content: utf8ToBase64(content),
      branch,
    };
    if (existing?.sha) body.sha = existing.sha;
    try {
      const res = await api<{ content?: { sha?: string }; commit?: { sha?: string } }>(
        fetchImpl,
        token,
        `/repos/${owner}/${repo}/contents/${contentsPath(path)}`,
        { method: 'PUT', body },
      );
      return {
        status: existing ? 'updated' : 'created',
        sha: res.data.content?.sha,
        commitSha: res.data.commit?.sha,
      };
    } catch (error) {
      lastError = error;
      const retryable =
        attempt === 0 && error instanceof GitHubPublishError && (error.status === 409 || error.status === 422);
      if (!retryable) throw error;
      // Another writer may have created or changed the file. Refresh the sha and retry once.
      const latest = await getExistingContent(fetchImpl, token, owner, repo, path, branch);
      if (latest && latest.sha !== existing?.sha) {
        if (latest.contentText === content) return { status: 'unchanged', sha: latest.sha };
        existing = latest;
        continue;
      }
      if (!latest && existing) {
        // The file disappeared between the GET and PUT. Retry as a create.
        existing = null;
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function refPath(branch: string): string {
  return branch
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

async function getBranchSha(
  fetchImpl: typeof fetch,
  token: string,
  owner: string,
  repo: string,
  branch: string,
): Promise<string | null> {
  try {
    const res = await api<{ object?: { sha?: string } }>(
      fetchImpl,
      token,
      `/repos/${owner}/${repo}/git/ref/heads/${refPath(branch)}`,
    );
    return res.data.object?.sha ?? null;
  } catch (error) {
    if (error instanceof GitHubPublishError && error.status === 404) return null;
    throw error;
  }
}

async function ensurePullRequestBranch(
  fetchImpl: typeof fetch,
  token: string,
  owner: string,
  repo: string,
  base: string,
  head: string,
): Promise<{ created: boolean }> {
  const existingHead = await getBranchSha(fetchImpl, token, owner, repo, head);
  if (existingHead) return { created: false };
  const baseSha = await getBranchSha(fetchImpl, token, owner, repo, base);
  if (!baseSha) throw new GitHubPublishError('branch_missing', `Base branch ${base} was not found`, 404);
  try {
    await api(fetchImpl, token, `/repos/${owner}/${repo}/git/refs`, {
      method: 'POST',
      body: { ref: `refs/heads/${head}`, sha: baseSha },
    });
    return { created: true };
  } catch (error) {
    if (error instanceof GitHubPublishError && error.status === 422) {
      // The branch may have appeared concurrently. Reuse it when it now exists.
      const raced = await getBranchSha(fetchImpl, token, owner, repo, head);
      if (raced) return { created: false };
    }
    throw error;
  }
}

interface GitHubPullResponse {
  number?: number;
  html_url?: string;
}

async function findOpenPullRequest(
  fetchImpl: typeof fetch,
  token: string,
  owner: string,
  repo: string,
  head: string,
  base: string,
): Promise<PublishPrInfo | null> {
  const res = await api<GitHubPullResponse[]>(
    fetchImpl,
    token,
    `/repos/${owner}/${repo}/pulls?head=${encodeURIComponent(`${owner}:${head}`)}&base=${encodeURIComponent(base)}&state=open`,
  );
  if (!Array.isArray(res.data) || res.data.length === 0) return null;
  const first = res.data[0];
  if (typeof first?.number !== 'number' || typeof first.html_url !== 'string') return null;
  return { number: first.number, url: first.html_url, created: false };
}

export function buildPullRequestBody(files: PublishFileReport[], configPath = 'cards.config.json', projectPath = 'cards.nocturne.json'): string {
  const lines = files.map((file) => `- \`${file.path}\` (${file.status})`);
  return [
    '## Summary',
    '',
    'Updates the profile cards rendered by Nocturne.',
    '',
    ...lines,
    '',
    '## Files',
    '',
    `- Project source: \`${projectPath}\``,
    `- Action config: \`${configPath}\``,
    '',
    'The refresh workflow on this branch keeps the cards updated from GitHub data. Merging stays manual.',
    '',
  ].join('\n');
}

/**
 * Verifies the token and writes the selected files through the GitHub Contents
 * API. Direct mode commits to the base branch. Pull request mode creates or
 * reuses the head branch, commits there and opens or reuses an open PR.
 * Per-file failures are reported without stopping the remaining files.
 */
export async function publishFiles(input: PublishInput): Promise<PublishReport> {
  const token = input.token.trim();
  if (!token) throw new GitHubPublishError('missing_token', 'Enter a fine-grained GitHub token');
  let owner = input.owner;
  let name = input.name;
  if (!owner || !name) {
    const parsed = parseRepoInput(input.repo ?? '');
    if (!parsed) throw new GitHubPublishError('invalid_repo', 'Enter a repository as owner/name');
    owner = parsed.owner;
    name = parsed.name;
  }
  const baseBranch = input.baseBranch.trim();
  if (!baseBranch) throw new GitHubPublishError('branch_invalid', 'Choose a base branch');
  const mode = input.mode === 'pr' ? 'pr' : 'direct';
  const headBranch = mode === 'pr' ? (input.headBranch ?? '').trim() || DEFAULT_PR_BRANCH : baseBranch;
  if (mode === 'pr' && headBranch === baseBranch) {
    throw new GitHubPublishError('same_branch', 'The pull request branch must differ from the base branch');
  }
  if (input.files.length === 0) throw new GitHubPublishError('no_files', 'Select at least one file to publish');
  const fetchImpl = input.fetchImpl ?? fetch;
  const message = (input.commitMessage ?? '').trim() || 'chore(cards): update profile cards';
  const prTitle = (input.prTitle ?? '').trim() || PUBLISH_PR_TITLE_DEFAULT;

  let branchCreated = false;
  if (mode === 'pr') {
    const result = await ensurePullRequestBranch(fetchImpl, token, owner, name, baseBranch, headBranch);
    branchCreated = result.created;
  }
  const targetBranch = mode === 'pr' ? headBranch : baseBranch;
  const reports: PublishFileReport[] = [];
  const commits: string[] = [];
  for (const file of input.files) {
    input.onFileStart?.(file.path);
    try {
      const result = await putFile(fetchImpl, token, owner, name, targetBranch, file.path, file.content, message);
      const report: PublishFileReport = { path: file.path, status: result.status, sha: result.sha };
      if (result.commitSha) commits.push(result.commitSha);
      reports.push(report);
      input.onFileDone?.(report);
    } catch (error) {
      const failure =
        error instanceof GitHubPublishError
          ? error
          : new GitHubPublishError('unknown', sanitizeErrorMessage(error instanceof Error ? error.message : String(error), token));
      const report: PublishFileReport = {
        path: file.path,
        status: 'failed',
        errorCode: failure.code,
        error: sanitizeErrorMessage(failure.message, token),
      };
      reports.push(report);
      input.onFileDone?.(report);
    }
  }

  const report: PublishReport = {
    mode,
    owner,
    repo: name,
    baseBranch,
    targetBranch,
    prBranch: mode === 'pr' ? headBranch : undefined,
    files: reports,
    commits,
  };

  if (mode === 'pr') {
    try {
      let pr = await findOpenPullRequest(fetchImpl, token, owner, name, headBranch, baseBranch);
      if (!pr) {
        try {
          const created = await api<GitHubPullResponse>(fetchImpl, token, `/repos/${owner}/${name}/pulls`, {
            method: 'POST',
            body: {
              title: prTitle,
              body: buildPullRequestBody(reports),
              head: headBranch,
              base: baseBranch,
            },
          });
          if (typeof created.data.number === 'number' && typeof created.data.html_url === 'string') {
            pr = { number: created.data.number, url: created.data.html_url, created: true };
          }
        } catch (error) {
          if (error instanceof GitHubPublishError && error.status === 422) {
            // An open PR may already exist for this branch, or there may be no commits yet.
            const existing = await findOpenPullRequest(fetchImpl, token, owner, name, headBranch, baseBranch);
            if (existing) pr = existing;
            else throw error;
          } else {
            throw error;
          }
        }
      }
      if (pr) report.pr = { ...pr, created: pr.created || branchCreated };
      else report.error = new GitHubPublishError('unknown', 'GitHub did not return a pull request');
    } catch (error) {
      report.error =
        error instanceof GitHubPublishError
          ? new GitHubPublishError(error.code, sanitizeErrorMessage(error.message, token), error.status)
          : new GitHubPublishError('unknown', sanitizeErrorMessage(error instanceof Error ? error.message : String(error), token));
    }
  }

  return report;
}
