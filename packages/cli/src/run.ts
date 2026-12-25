import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fetchGitHubSnapshot, type GitHubSnapshot } from '@nocturne/core';
import { assertNoPositionals, parseOptions } from './args.js';
import { loadProjectConfig, type CardsActionMode } from './config.js';
import { NocturneError, errorMessage } from './errors.js';
import { startPreviewServer } from './preview.js';
import { compareRenderedFiles, renderProjectCards, resolveSnapshot, writeRenderedFiles } from './render.js';

export const CLI_VERSION = '0.1.0';

export interface CliRuntime {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  stdout?: (text: string) => void;
  stderr?: (text: string) => void;
  fetchImpl?: typeof fetch;
  apiBase?: string;
  now?: string;
}

export const HELP_TEXT = `Nocturne CLI

Usage:
  nocturne render --config cards.config.json [--out cards] [--token <token>]
                  [--offline | --data snapshot.json] [--check] [--json]
  nocturne fetch --user <login> [--out snapshot.json] [--token <token>]
  nocturne preview --config cards.config.json [--out cards] [--port 4173]
                   [--host 127.0.0.1] [--token <token>] [--offline | --data snapshot.json]
  nocturne --help
  nocturne --version

Commands:
  render   Render configured cards to SVG. Fetches fresh GitHub data by default;
           --offline uses the project snapshot and --data reads a snapshot file.
           --check fails when output files are missing or stale.
  fetch    Fetch a GitHub snapshot. A token adds the contribution calendar.
  preview  Serve the rendered cards in Dusk and Paper on a local preview page.

Environment:
  GITHUB_TOKEN   Optional token used when --token is not passed.
`;

interface CommandResult {
  exitCode: number;
}

function parsePort(value: string | undefined): number {
  if (!value) return 4173;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new NocturneError('usage', `Invalid port: ${value}`);
  }
  return port;
}

function normalizeToken(value: string | undefined, env: NodeJS.ProcessEnv): string {
  return (value ?? env.GITHUB_TOKEN ?? '').trim();
}

async function runRender(argv: string[], runtime: Required<Pick<CliRuntime, 'cwd' | 'env' | 'stdout' | 'stderr'>> & CliRuntime): Promise<CommandResult> {
  const parsed = parseOptions(argv, {
    values: ['config', 'out', 'token', 'data'],
    booleans: ['offline', 'check', 'json'],
  });
  assertNoPositionals(parsed, 'render');
  if (parsed.booleans.offline && parsed.values.data) {
    throw new NocturneError('usage', 'Use either --offline or --data, not both');
  }
  const configArg = parsed.values.config ?? 'cards.config.json';
  const token = normalizeToken(parsed.values.token, runtime.env);
  const { loadedConfig, project } = await loadProjectConfig(configArg, {
    cwd: runtime.cwd,
    overrides: parsed.values.out ? { out: parsed.values.out } : {},
  });
  const { snapshot, source } = await resolveSnapshot({
    project,
    ...(parsed.values.data ? { dataPath: path.resolve(runtime.cwd, parsed.values.data) } : {}),
    ...(parsed.booleans.offline ? { offline: true } : {}),
    ...(token ? { token } : {}),
    ...(runtime.fetchImpl ? { fetchImpl: runtime.fetchImpl } : {}),
    ...(runtime.apiBase ? { baseUrl: runtime.apiBase } : {}),
    ...(runtime.now ? { now: runtime.now } : {}),
  });
  const files = renderProjectCards({
    config: loadedConfig.config,
    project,
    snapshot,
    outDir: loadedConfig.outDir,
  });

  if (parsed.booleans.check) {
    const comparison = await compareRenderedFiles(files, loadedConfig.baseDir);
    const stale = [...comparison.missing, ...comparison.changed].sort();
    if (parsed.booleans.json) {
      runtime.stdout(`${JSON.stringify({ ok: stale.length === 0, stale, files: files.length, source }, null, 2)}\n`);
    } else if (stale.length === 0) {
      runtime.stdout(`Nocturne: ${files.length} files up to date.\n`);
    } else {
      runtime.stderr(`Nocturne: ${stale.length} file(s) missing or stale: ${stale.join(', ')}\n`);
    }
    return { exitCode: stale.length === 0 ? 0 : 1 };
  }

  const written = await writeRenderedFiles(files, loadedConfig.baseDir);
  if (parsed.booleans.json) {
    runtime.stdout(
      `${JSON.stringify(
        {
          ok: true,
          files: files.map((file) => file.path),
          written: written.written,
          unchanged: written.unchanged,
          outDir: loadedConfig.outDir,
          source,
          filesCount: files.length,
        },
        null,
        2,
      )}\n`,
    );
  } else {
    runtime.stdout(
      `Rendered ${files.length} files (${written.written.length} written, ${written.unchanged.length} unchanged) in ${loadedConfig.outDir} using ${source} data.\n`,
    );
  }
  return { exitCode: 0 };
}

async function runFetch(argv: string[], runtime: Required<Pick<CliRuntime, 'cwd' | 'env' | 'stdout' | 'stderr'>> & CliRuntime): Promise<CommandResult> {
  const parsed = parseOptions(argv, {
    values: ['user', 'out', 'token'],
  });
  assertNoPositionals(parsed, 'fetch');
  const username = (parsed.values.user ?? '').trim().replace(/^@+/, '');
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/.test(username)) {
    throw new NocturneError('usage', 'Pass a GitHub username with --user <login>');
  }
  const token = normalizeToken(parsed.values.token, runtime.env);
  let snapshot: GitHubSnapshot;
  try {
    snapshot = await fetchGitHubSnapshot(username, {
      ...(token ? { token } : {}),
      ...(runtime.fetchImpl ? { fetchImpl: runtime.fetchImpl } : {}),
      ...(runtime.apiBase ? { baseUrl: runtime.apiBase } : {}),
      ...(runtime.now ? { now: runtime.now } : {}),
      source: 'action',
      includeContributions: Boolean(token),
    });
  } catch (error) {
    throw new NocturneError('api_error', `Could not fetch @${username}: ${errorMessage(error, token)}`);
  }
  const json = `${JSON.stringify(snapshot, null, 2)}\n`;
  if (parsed.values.out) {
    const outPath = path.resolve(runtime.cwd, parsed.values.out);
    try {
      await mkdir(path.dirname(outPath), { recursive: true });
      await writeFile(outPath, json, 'utf8');
    } catch (error) {
      throw new NocturneError('write_failed', `Could not write ${parsed.values.out}: ${errorMessage(error)}`);
    }
    runtime.stdout(`Wrote snapshot for @${username} to ${parsed.values.out}.\n`);
  } else {
    runtime.stdout(json);
  }
  return { exitCode: 0 };
}

async function runPreview(argv: string[], runtime: Required<Pick<CliRuntime, 'cwd' | 'env' | 'stdout' | 'stderr'>> & CliRuntime): Promise<CommandResult> {
  const parsed = parseOptions(argv, {
    values: ['config', 'out', 'token', 'data', 'port', 'host'],
    booleans: ['offline'],
  });
  assertNoPositionals(parsed, 'preview');
  if (parsed.booleans.offline && parsed.values.data) {
    throw new NocturneError('usage', 'Use either --offline or --data, not both');
  }
  const configArg = parsed.values.config ?? 'cards.config.json';
  const token = normalizeToken(parsed.values.token, runtime.env);
  const port = parsePort(parsed.values.port);
  const host = parsed.values.host?.trim() || '127.0.0.1';
  const { loadedConfig, project } = await loadProjectConfig(configArg, {
    cwd: runtime.cwd,
    overrides: parsed.values.out ? { out: parsed.values.out } : {},
  });
  const { snapshot } = await resolveSnapshot({
    project,
    ...(parsed.values.data ? { dataPath: path.resolve(runtime.cwd, parsed.values.data) } : {}),
    ...(parsed.booleans.offline ? { offline: true } : {}),
    ...(token ? { token } : {}),
    ...(runtime.fetchImpl ? { fetchImpl: runtime.fetchImpl } : {}),
    ...(runtime.apiBase ? { baseUrl: runtime.apiBase } : {}),
    ...(runtime.now ? { now: runtime.now } : {}),
  });
  const files = renderProjectCards({
    config: loadedConfig.config,
    project,
    snapshot,
    outDir: loadedConfig.outDir,
  });
  const handle = await startPreviewServer({ files, title: project.name, host, port });
  runtime.stdout(`Nocturne preview: ${handle.url} (Ctrl+C to stop)\n`);
  await new Promise<void>((resolve) => {
    const stop = () => {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
      resolve();
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
  await handle.close();
  return { exitCode: 0 };
}

/** Runs the CLI and returns a process exit code. Never writes tokens to output. */
export async function runCli(argv: string[], runtime: CliRuntime = {}): Promise<number> {
  const cwd = runtime.cwd ?? process.cwd();
  const env = runtime.env ?? process.env;
  const stdout = runtime.stdout ?? ((text: string) => process.stdout.write(text));
  const stderr = runtime.stderr ?? ((text: string) => process.stderr.write(text));
  const resolved = { ...runtime, cwd, env, stdout, stderr };
  const [command, ...rest] = argv;
  let activeToken = '';
  try {
    if (!command || command === '--help' || command === '-h' || command === 'help') {
      stdout(HELP_TEXT);
      return 0;
    }
    if (command === '--version' || command === '-v' || command === 'version') {
      stdout(`${CLI_VERSION}\n`);
      return 0;
    }
    if (command === 'render' || command === 'preview') {
      const tokens = rest.filter((arg, index) => rest[index - 1] === '--token' || arg.startsWith('--token='));
      activeToken = tokens[0]?.startsWith('--token=') ? tokens[0].slice('--token='.length) : (tokens.length > 0 ? (rest[rest.indexOf('--token') + 1] ?? '') : '');
      if (!activeToken) activeToken = env.GITHUB_TOKEN ?? '';
    } else if (command === 'fetch') {
      const eqToken = rest.find((arg) => arg.startsWith('--token='));
      activeToken = eqToken ? eqToken.slice('--token='.length) : env.GITHUB_TOKEN ?? '';
    }
    if (rest.includes('--help') || rest.includes('-h')) {
      stdout(HELP_TEXT);
      return 0;
    }
    if (command === 'render') return (await runRender(rest, resolved)).exitCode;
    if (command === 'fetch') return (await runFetch(rest, resolved)).exitCode;
    if (command === 'preview') return (await runPreview(rest, resolved)).exitCode;
    throw new NocturneError('usage', `Unknown command: ${command}`);
  } catch (error) {
    const message = error instanceof NocturneError ? error.message : errorMessage(error, activeToken);
    stderr(`nocturne: ${message}\n`);
    if (error instanceof NocturneError && error.code === 'usage') {
      stderr(`Run "nocturne --help" for usage.\n`);
    }
    return 1;
  }
}

export type { CardsActionMode };
