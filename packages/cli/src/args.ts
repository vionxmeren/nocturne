import { NocturneError } from './errors.js';

export interface OptionSpec {
  values?: string[];
  booleans?: string[];
}

export interface ParsedOptions {
  values: Record<string, string>;
  booleans: Record<string, boolean>;
  positionals: string[];
}

/** Parses `--name value`, `--name=value` and boolean flags for one command. */
export function parseOptions(argv: string[], spec: OptionSpec): ParsedOptions {
  const valueNames = new Set(spec.values ?? []);
  const booleanNames = new Set(spec.booleans ?? []);
  const values: Record<string, string> = {};
  const booleans: Record<string, boolean> = {};
  const positionals: string[] = [];
  let literal = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (literal) {
      positionals.push(arg);
      continue;
    }
    if (arg === '--') {
      literal = true;
      continue;
    }
    if (!arg.startsWith('--') || arg === '--') {
      positionals.push(arg);
      continue;
    }
    const eq = arg.indexOf('=');
    const name = arg.slice(2, eq === -1 ? undefined : eq);
    if (booleanNames.has(name)) {
      if (eq !== -1) throw new NocturneError('usage', `Option --${name} does not take a value`);
      booleans[name] = true;
      continue;
    }
    if (!valueNames.has(name)) {
      throw new NocturneError('usage', `Unknown option --${name}`);
    }
    if (eq !== -1) {
      values[name] = arg.slice(eq + 1);
      continue;
    }
    const next = argv[index + 1];
    if (next === undefined || next.startsWith('--')) {
      throw new NocturneError('usage', `Option --${name} requires a value`);
    }
    values[name] = next;
    index += 1;
  }
  return { values, booleans, positionals };
}

export function assertNoPositionals(parsed: ParsedOptions, command: string): void {
  if (parsed.positionals.length > 0) {
    throw new NocturneError('usage', `Unexpected argument for ${command}: ${parsed.positionals[0]}`);
  }
}
