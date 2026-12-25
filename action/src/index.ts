import { appendFileSync } from 'node:fs';
import {
  DEFAULT_COMMIT_MESSAGE,
  NocturneError,
  errorMessage,
  loadProjectConfig,
  parseRepository,
  refreshCards,
  renderProjectCards,
  resolveSnapshot,
  type CardsActionMode,
} from '@nocturne/cli';

function readInput(name: string, env: NodeJS.ProcessEnv): string {
  const upper = name.toUpperCase();
  const normalized = upper.replace(/-/g, '_');
  return (env[`INPUT_${upper}`] ?? env[`INPUT_${normalized}`] ?? '').trim();
}

function escapeCommandData(value: string): string {
  return value.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

function writeOutputs(outputs: Record<string, string>, env: NodeJS.ProcessEnv): void {
  const file = env.GITHUB_OUTPUT;
  if (!file) return;
  const lines = Object.entries(outputs).map(([key, value]) => `${key}=${value.replace(/\r?\n/g, ' ')}\n`).join('');
  appendFileSync(file, lines, 'utf8');
}

export interface ActionRuntime {
  env?: NodeJS.ProcessEnv;
  cwd?: string;
  fetchImpl?: typeof fetch;
}

/**
 * GitHub Action entry. Reads cards config and project files from the workspace,
 * fetches fresh GitHub data, renders SVGs and commits only changed files in one
 * commit through the GitHub Data API. Never prints or logs the token.
 */
export async function runAction(runtime: ActionRuntime = {}): Promise<number> {
  const env = runtime.env ?? process.env;
  const cwd = runtime.cwd ?? process.cwd();
  const token = (readInput('token', env) || env.GITHUB_TOKEN || '').trim();
  let safeToken = token;
  try {
    if (!token) throw new NocturneError('token_missing', 'The token input is required');
    const repository = readInput('repository', env) || (env.GITHUB_REPOSITORY ?? '').trim();
    const { fullName } = parseRepository(repository);
    const configInput = readInput('config', env) || 'cards.config.json';
    const outInput = readInput('out', env);
    const modeInput = readInput('mode', env);
    if (modeInput && modeInput !== 'direct' && modeInput !== 'pr') {
      throw new NocturneError('config_invalid', `Input mode must be direct or pr, got "${modeInput}"`);
    }
    const baseInput = readInput('base', env);
    const branchInput = readInput('branch', env);
    const commitMessage = readInput('commit-message', env) || DEFAULT_COMMIT_MESSAGE;
    const overrides: { out?: string; mode?: CardsActionMode; base?: string; branch?: string } = {};
    if (outInput) overrides.out = outInput;
    if (modeInput) overrides.mode = modeInput as CardsActionMode;
    if (baseInput) overrides.base = baseInput;
    if (branchInput) overrides.branch = branchInput;

    const { loadedConfig, project } = await loadProjectConfig(configInput, { cwd, overrides });
    const config = loadedConfig.config;
    const apiBase = (env.GITHUB_API_URL ?? '').trim() || 'https://api.github.com';

    const { snapshot } = await resolveSnapshot({
      project,
      token,
      baseUrl: apiBase,
      ...(runtime.fetchImpl ? { fetchImpl: runtime.fetchImpl } : {}),
    });
    const files = renderProjectCards({
      config,
      project,
      snapshot,
      outDir: loadedConfig.outDir,
    });
    const result = await refreshCards({
      token,
      repository: fullName,
      mode: config.mode,
      base: config.base,
      branch: config.branch,
      commitMessage,
      files: files.map((file) => ({ path: file.path, content: file.content })),
      apiBase,
      ...(runtime.fetchImpl ? { fetchImpl: runtime.fetchImpl } : {}),
    });

    writeOutputs(
      {
        changed: result.changed ? 'true' : 'false',
        files: result.files.join(','),
        'commit-sha': result.commitSha ?? '',
        'pr-url': result.pr?.url ?? '',
        'pr-number': result.pr ? String(result.pr.number) : '',
        branch: result.branch,
      },
      env,
    );

    if (!result.changed) {
      process.stdout.write(
        `Nocturne: no changes. ${result.unchanged.length} rendered files already match ${fullName}@${result.branch}.\n`,
      );
    } else if (result.pr) {
      process.stdout.write(
        `Nocturne: committed ${result.files.length} file(s) as ${result.commitSha} on ${result.branch}.\n`,
      );
      process.stdout.write(
        `Nocturne: ${result.pr.created ? 'opened' : 'updated'} pull request #${result.pr.number}: ${result.pr.url}\n`,
      );
    } else {
      process.stdout.write(
        `Nocturne: committed ${result.files.length} file(s) as ${result.commitSha} directly to ${result.branch}.\n`,
      );
    }
    return 0;
  } catch (error) {
    const message = errorMessage(error, safeToken);
    process.stdout.write(`::error::${escapeCommandData(message)}\n`);
    return 1;
  }
}

const exitCode = await runAction();
process.exitCode = exitCode;
