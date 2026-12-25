#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const TOKEN_KEYS = [
  'PROJECT_NAME',
  'PROJECT_TITLE',
  'OWNER',
  'DESCRIPTION',
  'EMAIL',
  'YEAR',
  'TEMPLATE_REPO',
];

export const TEXT_EXTENSIONS = new Set([
  'md',
  'mdx',
  'yml',
  'yaml',
  'json',
  'jsonc',
  'toml',
  'cff',
  'js',
  'mjs',
  'ts',
  'astro',
  'css',
  'txt',
  'svg',
  'html',
]);

const TEXT_FILENAMES = new Set(['LICENSE', 'CODEOWNERS', 'NOTICE', 'AUTHORS', 'COPYING']);
const BLOCK_EXTENSIONS = new Set(['md', 'mdx', 'yml', 'yaml', 'html']);
const SKIP_REPLACEMENT_FILES = new Set(['scripts/init.mjs']);
const SKIP_DIR_NAMES = new Set(['.git', 'node_modules', 'dist', '.astro']);
const SKIP_PATH_PREFIXES = ['assets/brand/export'];
const SKIP_FILES = new Set([
  'package-lock.json',
  '.prelude.json',
  'AGENTS.md',
  'CHANGELOG.md',
  'version.txt',
  '.release-please-manifest.json',
]);

export const CHANGELOG_HEADER =
  '# Changelog\n\nAll notable changes to this project are documented in this file.\n';

const KNOWN_TOKEN_RE = /(?<!\$)\{\{(PROJECT_NAME|PROJECT_TITLE|OWNER|DESCRIPTION|EMAIL|YEAR|TEMPLATE_REPO)\}\}/g;
const LEFTOVER_TOKEN_RE = /(?<!\$)\{\{[A-Z_]+\}\}/g;
// Documentation uses {{UPPER_SNAKE}} as a naming example, not a real token.
const IGNORED_LEFTOVER_TOKENS = new Set(['{{UPPER_SNAKE}}']);

const HELP_TEXT = `Usage: npm run init -- [options]

Personalize a repository generated from Prelude.

Options:
  --name <kebab>             Project / package name (lowercase kebab-case)
  --title <Title>            Human-readable project title (default: title-cased name)
  --owner <handle>           GitHub user or organization
  --description <text>       One-line project description
  --email <email>            Contact email
  --year <YYYY>              Copyright year (default: current year)
  --template-repo <owner/repo>  Template source (default: <owner>/prelude)
  --strip-handbook           Remove the template handbook docs and sidebar group
  --setup-github             Run setup:github after init (dry-run unless --yes)
  --dry-run                  Print the plan without changing files
  --yes                      Skip prompts (requires --name, --owner, --description, --email)
  --force                    Overwrite an initialized project and allow leftover tokens
  --help                     Show this help
`;

export function titleCase(name) {
  return String(name)
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function validateProjectName(value) {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value);
}

export function validateOwner(value) {
  return typeof value === 'string' && /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(value);
}

export function validateEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function validateYear(value) {
  return value !== null && value !== undefined && /^\d{4}$/.test(String(value));
}

export function validateDescription(value) {
  return typeof value === 'string' && value.trim().length > 0 && !/[\r\n]/.test(value);
}

export function validateTitle(value) {
  return typeof value === 'string' && value.trim().length > 0 && !/[\r\n]/.test(value);
}

export function validateTemplateRepo(value) {
  return (
    typeof value === 'string' &&
    /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}\/[A-Za-z0-9._-]+$/.test(value)
  );
}

export function validateInput(values) {
  const errors = [];
  if (!validateProjectName(values.name)) {
    errors.push(
      'Project name must be lowercase kebab-case: letters, digits, and hyphens, starting with a letter or digit.',
    );
  }
  if (!validateTitle(values.title)) {
    errors.push('Project title must be a non-empty single line.');
  }
  if (!validateOwner(values.owner)) {
    errors.push('Owner must be a valid GitHub user or organization handle.');
  }
  if (!validateDescription(values.description)) {
    errors.push('Description must be a non-empty single line.');
  }
  if (!validateEmail(values.email)) {
    errors.push('Email must look like name@example.com.');
  }
  if (!validateYear(values.year)) {
    errors.push('Year must be four digits (YYYY).');
  }
  if (!validateTemplateRepo(values.templateRepo)) {
    errors.push('Template repo must use the form owner/name (for example octocat/prelude).');
  }
  return { valid: errors.length === 0, errors };
}

export function parseInitArgs(argv) {
  const options = {
    stripHandbook: false,
    setupGithub: false,
    dryRun: false,
    yes: false,
    force: false,
    help: false,
  };
  const valueFlags = new Map([
    ['--name', 'name'],
    ['--title', 'title'],
    ['--owner', 'owner'],
    ['--description', 'description'],
    ['--email', 'email'],
    ['--year', 'year'],
    ['--template-repo', 'templateRepo'],
  ]);
  const booleanFlags = new Map([
    ['--strip-handbook', 'stripHandbook'],
    ['--setup-github', 'setupGithub'],
    ['--dry-run', 'dryRun'],
    ['--yes', 'yes'],
    ['--force', 'force'],
    ['--help', 'help'],
    ['-h', 'help'],
  ]);

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    let flag = arg;
    let inlineValue;
    if (arg.startsWith('--') && arg.includes('=')) {
      const eq = arg.indexOf('=');
      flag = arg.slice(0, eq);
      inlineValue = arg.slice(eq + 1);
    } else if (arg === '-h') {
      flag = '--help';
    }

    if (valueFlags.has(flag) === false && booleanFlags.has(flag) === false) {
      throw new Error(`Unknown option: ${arg}`);
    }

    if (booleanFlags.has(flag)) {
      const key = booleanFlags.get(flag);
      if (inlineValue !== undefined) {
        if (inlineValue === 'true') options[key] = true;
        else if (inlineValue === 'false') options[key] = false;
        else throw new Error(`Option ${flag} expects true or false.`);
      } else {
        options[key] = true;
      }
      continue;
    }

    const key = valueFlags.get(flag);
    if (inlineValue !== undefined) {
      options[key] = inlineValue;
      continue;
    }
    if (index + 1 >= argv.length) {
      throw new Error(`Option ${flag} requires a value.`);
    }
    index += 1;
    options[key] = argv[index];
  }
  return options;
}

export function replacePlaceholders(text, values) {
  const map = {
    PROJECT_NAME: String(values.name ?? ''),
    PROJECT_TITLE: String(values.title ?? ''),
    OWNER: String(values.owner ?? ''),
    DESCRIPTION: String(values.description ?? ''),
    EMAIL: String(values.email ?? ''),
    YEAR: String(values.year ?? ''),
    TEMPLATE_REPO: String(values.templateRepo ?? ''),
  };
  return text.replace(KNOWN_TOKEN_RE, (match, key) => map[key] ?? match);
}

function lineInfoAt(text, index) {
  const lineStart = text.lastIndexOf('\n', index - 1) + 1;
  let lineEnd = text.indexOf('\n', index);
  if (lineEnd === -1) lineEnd = text.length;
  const lineNumber = text.slice(0, index).split('\n').length;
  return { lineStart, lineEnd, lineNumber };
}

function tokenizeMarkers(text) {
  const tokens = [];
  const markerRe = /prelude:(template-only|generated-only):(start|end)/g;
  let match;
  while ((match = markerRe.exec(text)) !== null) {
    const type = match[1];
    const action = match[2];
    const start = match.index;
    const end = start + match[0].length;
    const info = lineInfoAt(text, start);
    const preWindow = text.slice(Math.max(0, start - 128), start);
    const commentIndex = preWindow.lastIndexOf('<!--');
    const htmlBefore =
      commentIndex >= 0 && /^[ \t]*$/.test(preWindow.slice(commentIndex + 4));
    const beforeOnLine = text.slice(info.lineStart, start);
    const afterOnLine = text.slice(end, info.lineEnd);
    let token = null;

    if (type === 'template-only') {
      if (htmlBefore && /^[ \t]*-->/.test(afterOnLine)) {
        const arrow = afterOnLine.indexOf('-->');
        const commentStart = start - (preWindow.length - commentIndex);
        token = {
          type,
          action,
          style: 'html',
          start: commentStart,
          end: end + arrow + 3,
          lineNumber: info.lineNumber,
        };
      } else if (
        /^[ \t]*#[ \t]*$/.test(beforeOnLine) &&
        /^[ \t\r]*$/.test(afterOnLine)
      ) {
        token = {
          type,
          action,
          style: 'yaml',
          start,
          end,
          lineNumber: info.lineNumber,
        };
      } else {
        throw new Error(
          `Malformed prelude:${type}:${action} marker at line ${info.lineNumber}.`,
        );
      }
    } else if (action === 'start') {
      if (!htmlBefore) {
        throw new Error(
          `Malformed prelude:generated-only:start marker at line ${info.lineNumber}. Expected <!-- prelude:generated-only:start.`,
        );
      }
      if (/^[ \t]*-->/.test(afterOnLine)) {
        throw new Error(
          `Malformed prelude:generated-only:start marker at line ${info.lineNumber}. The opening wrapper must not close with -->.`,
        );
      }
      const commentStart = start - (preWindow.length - commentIndex);
      token = {
        type,
        action,
        style: 'html',
        start: commentStart,
        end,
        lineNumber: info.lineNumber,
      };
    } else {
      const closeMatch = /^[ \t]*-->/.exec(text.slice(end));
      if (!closeMatch) {
        throw new Error(
          `Malformed prelude:generated-only:end marker at line ${info.lineNumber}. Expected prelude:generated-only:end -->.`,
        );
      }
      token = {
        type,
        action,
        style: 'html',
        start,
        end: end + closeMatch[0].length,
        lineNumber: info.lineNumber,
      };
    }
    tokens.push(token);
  }

  for (let index = 1; index < tokens.length; index += 1) {
    if (tokens[index].start < tokens[index - 1].end) {
      throw new Error(`Overlapping prelude markers near line ${tokens[index].lineNumber}.`);
    }
  }
  return tokens;
}

function expandMarker(text, token) {
  const info = lineInfoAt(text, token.start);
  if (token.style === 'yaml') {
    const end = info.lineEnd < text.length ? info.lineEnd + 1 : info.lineEnd;
    return { start: info.lineStart, end, wholeLine: true };
  }
  const before = text.slice(info.lineStart, token.start);
  const after = text.slice(token.end, info.lineEnd);
  if (/^[ \t]*$/.test(before) && /^[ \t\r]*$/.test(after)) {
    const end = info.lineEnd < text.length ? info.lineEnd + 1 : info.lineEnd;
    return { start: info.lineStart, end, wholeLine: true };
  }
  return { start: token.start, end: token.end, wholeLine: false };
}

export function processBlocksDetailed(text) {
  const tokens = tokenizeMarkers(text);
  let result = '';
  let cursor = 0;
  let strippedBlocks = 0;
  let unwrappedBlocks = 0;
  const stack = [];

  for (const token of tokens) {
    const span = expandMarker(text, token);
    if (token.action === 'start') {
      if (stack.length > 0) {
        throw new Error(
          `Nested prelude marker at line ${token.lineNumber}. Close the open block first.`,
        );
      }
      stack.push({ token, span });
      result += text.slice(cursor, span.start);
      cursor = span.end;
    } else {
      const top = stack.pop();
      if (top === undefined || top.token.type !== token.type) {
        throw new Error(
          `Unmatched prelude:${token.type}:${token.action} marker at line ${token.lineNumber}.`,
        );
      }
      if (token.type === 'template-only') {
        if (span.wholeLine && top.span.wholeLine) {
          const suffix = text.slice(span.end);
          const suffixStartsBlank = /^[ \t]*\r?\n/.test(suffix);
          const resultEndsBlank = /(?:^|\n)[ \t]*\r?\n$/.test(result);
          if (suffixStartsBlank && resultEndsBlank) {
            result = result.replace(/[ \t]*\r?\n$/, '');
          }
        }
        cursor = span.end;
        strippedBlocks += 1;
      } else {
        result += text.slice(cursor, span.start);
        cursor = span.end;
        unwrappedBlocks += 1;
      }
    }
  }

  if (stack.length > 0) {
    const open = stack[stack.length - 1].token;
    throw new Error(`Unclosed prelude:${open.type}:start marker at line ${open.lineNumber}.`);
  }

  result += text.slice(cursor);
  return { content: result, strippedBlocks, unwrappedBlocks };
}

export function processBlocks(text) {
  return processBlocksDetailed(text).content;
}

function isSkippedReplacementTarget(relativePath) {
  if (SKIP_REPLACEMENT_FILES.has(relativePath)) return true;
  if (/^scripts\/[^/]+\.test\.m?js$/.test(relativePath)) return true;
  return false;
}

function shouldProcessBlocks(relativePath) {
  const extension = path.posix.extname(relativePath).slice(1).toLowerCase();
  return BLOCK_EXTENSIONS.has(extension);
}

function isTextCandidate(relativePath) {
  const base = path.posix.basename(relativePath);
  if (SKIP_FILES.has(base)) return false;
  if (base === 'package.json' && relativePath !== 'package.json' && relativePath !== 'docs/package.json') {
    // Nested package.json files are fine to process; this guard only documents intent.
  }
  const extension = path.posix.extname(base).slice(1).toLowerCase();
  if (TEXT_EXTENSIONS.has(extension)) return true;
  if (extension === '' && TEXT_FILENAMES.has(base)) return true;
  return false;
}

async function walkTextFiles(root, relativeDir = '') {
  const results = [];
  const dirPath = relativeDir ? path.join(root, ...relativeDir.split('/')) : root;
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch (error) {
    if (error && error.code === 'ENOENT') return results;
    throw error;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const childRel = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (SKIP_DIR_NAMES.has(entry.name)) continue;
      if (SKIP_PATH_PREFIXES.some((prefix) => childRel === prefix || childRel.startsWith(`${prefix}/`))) {
        continue;
      }
      results.push(...(await walkTextFiles(root, childRel)));
    } else if (entry.isFile()) {
      results.push(childRel);
    }
  }
  return results;
}

function isBinaryBuffer(buffer) {
  const limit = Math.min(buffer.length, 8192);
  for (let index = 0; index < limit; index += 1) {
    if (buffer[index] === 0) return true;
  }
  return false;
}

async function readIfExists(filePath) {
  try {
    return await fs.readFile(filePath, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') return null;
    throw error;
  }
}

async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

// Sidebar removal helpers. These handle a simple JS object/array sidebar without
// needing a full JavaScript parser. Every group is matched as a top-level array
// element and removed with its comma and line whitespace.
function skipQuoted(text, start) {
  const quote = text[start];
  let index = start + 1;
  while (index < text.length) {
    if (text[index] === '\\') {
      index += 2;
      continue;
    }
    if (text[index] === quote) return index + 1;
    index += 1;
  }
  return index;
}

function skipComment(text, start) {
  if (text[start] !== '/') return start;
  if (text[start + 1] === '/') {
    const newline = text.indexOf('\n', start + 2);
    return newline === -1 ? text.length : newline + 1;
  }
  if (text[start + 1] === '*') {
    const end = text.indexOf('*/', start + 2);
    return end === -1 ? text.length : end + 2;
  }
  return start;
}

function findMatchingDelimiter(text, openIndex, openChar, closeChar) {
  let depth = 0;
  let index = openIndex;
  while (index < text.length) {
    const ch = text[index];
    if (ch === "'" || ch === '"' || ch === '`') {
      index = skipQuoted(text, index);
      continue;
    }
    if (ch === '/' && (text[index + 1] === '/' || text[index + 1] === '*')) {
      index = skipComment(text, index);
      continue;
    }
    if (ch === openChar) depth += 1;
    else if (ch === closeChar) {
      depth -= 1;
      if (depth === 0) return index;
    }
    index += 1;
  }
  return -1;
}

function splitTopLevelElements(text, arrayStart, arrayEnd) {
  const elements = [];
  let index = arrayStart + 1;
  while (index < arrayEnd) {
    const ch = text[index];
    if (ch === ',' || /\s/.test(ch)) {
      index += 1;
      continue;
    }
    if (ch === '/' && (text[index + 1] === '/' || text[index + 1] === '*')) {
      index = skipComment(text, index);
      continue;
    }
    const start = index;
    if (ch === '{') {
      const end = findMatchingDelimiter(text, index, '{', '}');
      if (end === -1 || end > arrayEnd) return elements;
      elements.push({ start, end: end + 1 });
      index = end + 1;
    } else if (ch === '[') {
      const end = findMatchingDelimiter(text, index, '[', ']');
      if (end === -1 || end > arrayEnd) return elements;
      elements.push({ start, end: end + 1 });
      index = end + 1;
    } else {
      let end = index;
      let depth = 0;
      while (end < arrayEnd) {
        const c = text[end];
        if (c === "'" || c === '"' || c === '`') {
          end = skipQuoted(text, end);
          continue;
        }
        if (c === '/' && (text[end + 1] === '/' || text[end + 1] === '*')) {
          end = skipComment(text, end);
          continue;
        }
        if (c === '(' || c === '{' || c === '[') depth += 1;
        else if (c === ')' || c === '}' || c === ']') depth -= 1;
        if (depth === 0 && c === ',') break;
        end += 1;
      }
      elements.push({ start, end });
      index = end;
    }
  }
  return elements;
}

function isHandbookSidebarElement(elementText) {
  if (/label\s*:\s*(['"`])[^'"`]*(?:Template handbook|ハンドブック|手册|手冊)[^'"`]*\1/i.test(elementText)) {
    return true;
  }
  if (/directory\s*:\s*(['"`])handbook\1/.test(elementText)) return true;
  if (/autogenerate\s*:\s*\{[^}]*handbook/.test(elementText)) return true;
  if (/slug\s*:\s*(['"`])handbook\//.test(elementText) && /label\s*:/.test(elementText)) {
    return true;
  }
  return false;
}

export function removeHandbookSidebar(configText) {
  const sidebarRe = /(?:\bsidebar\s*:\s*\[|\b(?:const|let|var)\s+sidebar\s*=\s*\[)/g;
  const matches = [];
  let match;
  while ((match = sidebarRe.exec(configText)) !== null) {
    const openBracket = configText.indexOf('[', match.index);
    const closeBracket = findMatchingDelimiter(configText, openBracket, '[', ']');
    if (closeBracket !== -1) {
      matches.push({ openBracket, closeBracket });
    }
  }
  if (matches.length === 0) {
    return { content: configText, changed: false, removedCount: 0, reason: 'no-sidebar' };
  }

  const removals = [];
  for (const array of matches) {
    const elements = splitTopLevelElements(configText, array.openBracket, array.closeBracket);
    for (const element of elements) {
      const elementText = configText.slice(element.start, element.end);
      if (!isHandbookSidebarElement(elementText)) continue;
      let removalStart = element.start;
      const lineStart = configText.lastIndexOf('\n', removalStart - 1) + 1;
      if (/^[ \t]*$/.test(configText.slice(lineStart, removalStart))) {
        removalStart = lineStart;
      }
      let removalEnd = element.end;
      let scan = removalEnd;
      while (scan < configText.length && /[ \t]/.test(configText[scan])) scan += 1;
      if (configText[scan] === ',') {
        scan += 1;
        while (scan < configText.length && /[ \t]/.test(configText[scan])) scan += 1;
        removalEnd = scan;
      }
      if (configText[removalEnd] === '\r') removalEnd += 1;
      if (configText[removalEnd] === '\n') removalEnd += 1;
      removals.push({ start: removalStart, end: removalEnd });
    }
  }

  if (removals.length === 0) {
    return { content: configText, changed: false, removedCount: 0, reason: 'no-handbook-group' };
  }

  removals.sort((a, b) => b.start - a.start);
  let content = configText;
  for (const removal of removals) {
    content = content.slice(0, removal.start) + content.slice(removal.end);
  }
  return { content, changed: true, removedCount: removals.length, reason: 'removed' };
}

function stripHandbookReferenceLines(text) {
  const lines = text.split('\n');
  const kept = [];
  for (const line of lines) {
    const isHandbookBullet =
      /\/handbook\//.test(line) && /^\s*[-*]\s+\*\*[^*]+\*\*/.test(line);
    if (!isHandbookBullet) kept.push(line);
  }
  return kept.join('\n');
}

function parseJson(jsonText, fileLabel) {
  try {
    return JSON.parse(jsonText);
  } catch (error) {
    throw new Error(`Could not parse ${fileLabel}: ${error.message}`);
  }
}

async function findLeftovers(finalTexts) {
  const leftovers = [];
  for (const [relativePath, content] of finalTexts) {
    const lines = content.split('\n');
    for (let index = 0; index < lines.length; index += 1) {
      LEFTOVER_TOKEN_RE.lastIndex = 0;
      let match;
      while ((match = LEFTOVER_TOKEN_RE.exec(lines[index])) !== null) {
        if (IGNORED_LEFTOVER_TOKENS.has(match[0])) continue;
        leftovers.push({
          file: relativePath,
          line: index + 1,
          token: match[0],
        });
      }
    }
  }
  return leftovers;
}

async function promptInteractive(prompt, rawOptions, currentYear) {
  const ask = async (label, defaultValue) => {
    const suffix = defaultValue ? ` [${defaultValue}]` : '';
    const answer = (await prompt.question(`${label}${suffix}: `)).trim();
    return answer || defaultValue || '';
  };
  const values = {};
  values.name = rawOptions.name ?? (await ask('Project name (kebab-case)', ''));
  values.title =
    rawOptions.title ?? (await ask('Project title', values.name ? titleCase(values.name) : ''));
  values.owner = rawOptions.owner ?? (await ask('GitHub owner (user or organization)', ''));
  values.description = rawOptions.description ?? (await ask('Description (one line)', ''));
  values.email = rawOptions.email ?? (await ask('Contact email', ''));
  values.year = String(rawOptions.year ?? (await ask('Copyright year', String(currentYear))));
  values.templateRepo =
    rawOptions.templateRepo ??
    (await ask('Template repository (owner/name)', values.owner ? `${values.owner}/prelude` : ''));
  return values;
}

function resolveNonInteractive(rawOptions, currentYear) {
  const name = rawOptions.name ?? '';
  const owner = rawOptions.owner ?? '';
  return {
    name,
    title: rawOptions.title ?? (name ? titleCase(name) : ''),
    owner,
    description: rawOptions.description ?? '',
    email: rawOptions.email ?? '',
    year: String(rawOptions.year ?? currentYear),
    templateRepo: rawOptions.templateRepo ?? (owner ? `${owner}/prelude` : ''),
  };
}

function buildSummary(values, options) {
  const lines = [
    `Project name:   ${values.name}`,
    `Project title:  ${values.title}`,
    `Owner:          ${values.owner}`,
    `Description:    ${values.description}`,
    `Email:          ${values.email}`,
    `Year:           ${values.year}`,
    `Template repo:  ${values.templateRepo}`,
    `Strip handbook: ${options.stripHandbook ? 'yes' : 'no'}`,
    `Setup GitHub:   ${options.setupGithub ? 'yes (dry-run unless --yes)' : 'no'}`,
  ];
  return lines.join('\n');
}

export function nextStepsText(values) {
  return `Next steps:
1. Run \`npm install\` to refresh the existing package-lock.json for the new package names. Keeping the existing lockfile preserves optional platform bindings.
2. Confirm the default branch is \`production\` (never \`main\`) and \`development\` exists. If \`development\` is missing:
   git switch production
   git switch -c development
   git push -u origin development
3. Work on a feature branch from \`development\`:
   git switch development
   git switch -c feature/initial-setup
4. Review the changes, then run \`npm run check\` and \`npm run site:build\`.
5. Run \`npm run setup:github -- --dry-run\`, review the plan, then run \`npm run setup:github -- --yes\`.
6. Create the fine-grained PATs when prompted: \`RELEASE_PLEASE_TOKEN\` (contents and pull requests: write) and \`TEMPLATE_SYNC_TOKEN\` (contents and pull requests: write for the template and ${values.owner}/${values.name}).
7. Optional: connect Cloudflare Pages (root \`/\`, build command \`npm run site:build\`, output \`web/dist\`, Node 24) only if preview builds are wanted, and set \`PUBLIC_CF_ANALYTICS_TOKEN\` only if cookie-less analytics is wanted. Review the privacy impact and CSP notes in the GitHub settings guide before enabling either.
8. Work through \`TEMPLATE_CHECKLIST.md\` and keep \`TEMPLATE_CHECKLIST*.md\` as a setup reference.
9. Delete \`plan.md\` (if present), commit on \`feature/initial-setup\`, open a pull request to \`development\`, and follow the release flow (\`development\` to \`production\`).`;
}

export async function runInit(rawOptions = {}) {
  const root = path.resolve(rawOptions.root ?? process.cwd());
  const dryRun = Boolean(rawOptions.dryRun);
  const yes = Boolean(rawOptions.yes);
  const force = Boolean(rawOptions.force);
  const stripHandbook = Boolean(rawOptions.stripHandbook);
  const setupGithub = Boolean(rawOptions.setupGithub);
  const currentYear = new Date().getFullYear();
  const now = rawOptions.now instanceof Date ? rawOptions.now : new Date(rawOptions.now ?? Date.now());
  const errors = [];

  const preludePath = path.join(root, '.prelude.json');
  const existingPrelude = await readIfExists(preludePath);
  if (existingPrelude !== null && !force) {
    let initialized = false;
    try {
      const parsed = JSON.parse(existingPrelude);
      initialized = parsed && parsed.initialized === true;
    } catch {
      return {
        ok: false,
        exitCode: 1,
        error:
          '.prelude.json exists but is not valid JSON. Pass --force to reinitialize this project.',
      };
    }
    if (initialized) {
      return {
        ok: false,
        exitCode: 1,
        error:
          'This project is already initialized (.prelude.json has initialized: true). Pass --force to run init again.',
      };
    }
  }

  if (!(await pathExists(path.join(root, 'package.json')))) {
    errors.push('No package.json found in the current directory.');
  }
  if (!(await pathExists(path.join(root, 'README.md')))) {
    errors.push('No README.md found in the current directory.');
  }
  if (errors.length > 0) {
    return { ok: false, exitCode: 1, error: errors.join('\n') };
  }

  const interactiveAllowed =
    typeof rawOptions.prompt === 'object' && rawOptions.prompt !== null
      ? true
      : Boolean(process.stdin.isTTY && process.stdout.isTTY);

  if (!yes && !interactiveAllowed) {
    return {
      ok: false,
      exitCode: 1,
      error:
        'Interactive prompts require a TTY. Pass --yes with --name, --owner, --description, and --email (and optional flags) for non-interactive use.',
    };
  }

  let values;
  let prompt = null;
  if (yes) {
    values = resolveNonInteractive(rawOptions, currentYear);
  } else if (rawOptions.prompt && typeof rawOptions.prompt.question === 'function') {
    prompt = rawOptions.prompt;
    values = await promptInteractive(prompt, rawOptions, currentYear);
  } else {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
      values = await promptInteractive(rl, rawOptions, currentYear);
      if (!rawOptions.force) {
        // Confirmation happens after validation and the summary below.
      }
    } finally {
      // Keep the interface open for the confirmation prompt below.
      prompt = rl;
      if (yes) rl.close();
    }
  }

  const validation = validateInput(values);
  if (!validation.valid) {
    if (prompt && typeof prompt.close === 'function') prompt.close();
    return { ok: false, exitCode: 1, error: validation.errors.join('\n'), errors: validation.errors };
  }

  const summary = buildSummary(values, { stripHandbook, setupGithub });
  if (!yes && !dryRun) {
    const answer = await prompt.question(`${summary}\n\nProceed with these changes? [y/N]: `);
    if (!/^y(es)?$/i.test(answer.trim())) {
      if (prompt && typeof prompt.close === 'function') prompt.close();
      return { ok: true, exitCode: 0, aborted: true, values };
    }
  }
  if (prompt && typeof prompt.close === 'function') prompt.close();

  // Captured before version.txt is reset.
  let capturedTemplateVersion = null;
  const originalVersionText = await readIfExists(path.join(root, 'version.txt'));
  if (originalVersionText !== null && originalVersionText.trim()) {
    capturedTemplateVersion = originalVersionText.trim();
  }
  if (!capturedTemplateVersion) {
    const rootPkgText = await readIfExists(path.join(root, 'package.json'));
    if (rootPkgText) {
      try {
        const rootPkg = JSON.parse(rootPkgText);
        if (rootPkg && typeof rootPkg.version === 'string') capturedTemplateVersion = rootPkg.version;
      } catch {
        // Validated during processing below.
      }
    }
  }
  if (!capturedTemplateVersion) capturedTemplateVersion = '0.0.0';

  let fileList;
  try {
    fileList = await walkTextFiles(root);
  } catch (error) {
    return { ok: false, exitCode: 1, error: error.message };
  }

  const changed = [];
  const deleted = [];
  const resets = [];
  const handbook = {
    requested: stripHandbook,
    removedDirs: [],
    sidebarChanged: false,
    sidebarNote: '',
  };
  const finalTexts = new Map();
  const writes = new Map();
  const candidateContents = new Map();

  try {
    for (const relativePath of fileList) {
      if (!isTextCandidate(relativePath)) continue;
      const absolutePath = path.join(root, ...relativePath.split('/'));
      const buffer = await fs.readFile(absolutePath);
      if (isBinaryBuffer(buffer)) continue;
      const original = buffer.toString('utf8');
      const skipReplacement = isSkippedReplacementTarget(relativePath);
      let content = skipReplacement ? original : replacePlaceholders(original, values);
      const actions = [];
      if (content !== original) actions.push('replace-placeholders');
      if (stripHandbook && !skipReplacement && /\.(?:md|mdx)$/i.test(relativePath)) {
        const stripped = stripHandbookReferenceLines(content);
        if (stripped !== content) {
          content = stripped;
          actions.push('remove-handbook-reference');
        }
      }
      const beforeBlocks = content;
      if (shouldProcessBlocks(relativePath)) {
        const processed = processBlocksDetailed(content);
        content = processed.content;
        if (processed.strippedBlocks > 0) actions.push('strip-template-only');
        if (processed.unwrappedBlocks > 0) actions.push('unwrap-generated-only');
      }
      if (content === beforeBlocks && actions.length === 0 && content === original) {
        if (!skipReplacement) finalTexts.set(relativePath, content);
        candidateContents.set(relativePath, { original, content, actions });
        continue;
      }
      if (content !== original && actions.length === 0) actions.push('update');
      candidateContents.set(relativePath, { original, content: content, actions });
      if (!skipReplacement) finalTexts.set(relativePath, content);
    }

    // Root package name rewrite.
    const rootPkgCandidate = candidateContents.get('package.json');
    const rootPkgOriginal = await readIfExists(path.join(root, 'package.json'));
    let rootPkgContent = rootPkgCandidate ? rootPkgCandidate.content : rootPkgOriginal;
    if (rootPkgContent === null) throw new Error('package.json was not found.');
    const rootPkg = parseJson(rootPkgContent, 'package.json');
    rootPkg.name = values.name;
    const newRootPkgContent = `${JSON.stringify(rootPkg, null, 2)}\n`;
    if (rootPkgCandidate) {
      rootPkgCandidate.content = newRootPkgContent;
      if (newRootPkgContent !== rootPkgCandidate.original) {
        if (!rootPkgCandidate.actions.includes('rename-package')) rootPkgCandidate.actions.push('rename-package');
      }
    } else {
      writes.set('package.json', newRootPkgContent);
    }
    finalTexts.set('package.json', newRootPkgContent);

    // Docs package name rewrite.
    const docsPkgOriginal = await readIfExists(path.join(root, 'docs', 'package.json'));
    if (docsPkgOriginal !== null) {
      const docsPkgCandidate = candidateContents.get('docs/package.json');
      const docsPkgContent = docsPkgCandidate ? docsPkgCandidate.content : docsPkgOriginal;
      const docsPkg = parseJson(docsPkgContent, 'docs/package.json');
      docsPkg.name = `${values.name}-docs`;
      const newDocsPkgContent = `${JSON.stringify(docsPkg, null, 2)}\n`;
      if (docsPkgCandidate) {
        docsPkgCandidate.content = newDocsPkgContent;
        if (newDocsPkgContent !== docsPkgCandidate.original) {
          if (!docsPkgCandidate.actions.includes('rename-package')) {
            docsPkgCandidate.actions.push('rename-package');
          }
        }
      } else {
        writes.set('docs/package.json', newDocsPkgContent);
      }
      finalTexts.set('docs/package.json', newDocsPkgContent);
    }

    // Generated projects link to their Pages site before the first deploy.
    const lycheeOriginal = await readIfExists(path.join(root, '.lychee.toml'));
    if (lycheeOriginal !== null) {
      const lycheeCandidate = candidateContents.get('.lychee.toml');
      const lycheeContent = lycheeCandidate ? lycheeCandidate.content : lycheeOriginal;
      const pagesMarker = '  # Generated GitHub Pages URL exclusion is inserted by init.';
      const pagesExclude = `  "https://${values.owner}\\\\.github\\\\.io/${values.name}/",`;
      if (lycheeContent.includes(pagesMarker)) {
        const newLycheeContent = lycheeContent.replace(pagesMarker, pagesExclude);
        if (lycheeCandidate) {
          lycheeCandidate.content = newLycheeContent;
          if (!lycheeCandidate.actions.includes('add-pages-link-exclude')) {
            lycheeCandidate.actions.push('add-pages-link-exclude');
          }
        } else {
          writes.set('.lychee.toml', newLycheeContent);
        }
        finalTexts.set('.lychee.toml', newLycheeContent);
      }
    }

    // Release-please package name rewrite. The template config carries the concrete
    // name "prelude" so the template itself can release; generated projects use their own name.
    const releaseConfigOriginal = await readIfExists(path.join(root, 'release-please-config.json'));
    if (releaseConfigOriginal !== null) {
      const releaseConfigCandidate = candidateContents.get('release-please-config.json');
      const releaseConfigContent = releaseConfigCandidate
        ? releaseConfigCandidate.content
        : releaseConfigOriginal;
      const releaseConfig = parseJson(releaseConfigContent, 'release-please-config.json');
      const rootReleasePackage = releaseConfig.packages?.['.'];
      if (rootReleasePackage && typeof rootReleasePackage === 'object') {
        rootReleasePackage['package-name'] = values.name;
        const newReleaseConfigContent = `${JSON.stringify(releaseConfig, null, 2)}\n`;
        if (releaseConfigCandidate) {
          releaseConfigCandidate.content = newReleaseConfigContent;
          if (
            newReleaseConfigContent !== releaseConfigCandidate.original &&
            !releaseConfigCandidate.actions.includes('rename-release-package')
          ) {
            releaseConfigCandidate.actions.push('rename-release-package');
          }
        } else {
          writes.set('release-please-config.json', newReleaseConfigContent);
        }
        finalTexts.set('release-please-config.json', newReleaseConfigContent);
      }
    }

    // Reset release state files.
    const changelogPath = path.join(root, 'CHANGELOG.md');
    const existingChangelog = await readIfExists(changelogPath);
    if (existingChangelog !== CHANGELOG_HEADER) {
      writes.set('CHANGELOG.md', CHANGELOG_HEADER);
      resets.push('CHANGELOG.md');
    }
    finalTexts.set('CHANGELOG.md', CHANGELOG_HEADER);

    const manifestContent = `${JSON.stringify({ '.': '0.0.0' }, null, 2)}\n`;
    const existingManifest = await readIfExists(path.join(root, '.release-please-manifest.json'));
    if (existingManifest !== manifestContent) {
      writes.set('.release-please-manifest.json', manifestContent);
      resets.push('.release-please-manifest.json');
    }
    finalTexts.set('.release-please-manifest.json', manifestContent);

    const versionContent = '0.0.0\n';
    const existingVersion = await readIfExists(path.join(root, 'version.txt'));
    if (existingVersion !== versionContent) {
      writes.set('version.txt', versionContent);
      resets.push('version.txt');
    }
    finalTexts.set('version.txt', versionContent);

    // Keep package-lock.json so cross-platform optional bindings stay intact.
    // Rewrite the root and docs workspace names; npm install refreshes the rest.
    const lockOriginal = await readIfExists(path.join(root, 'package-lock.json'));
    if (lockOriginal !== null) {
      const lock = parseJson(lockOriginal, 'package-lock.json');
      let lockChanged = false;
      if (lock.name !== values.name) {
        lock.name = values.name;
        lockChanged = true;
      }
      if (lock.packages && typeof lock.packages === 'object') {
        if (lock.packages[''] && lock.packages[''].name !== values.name) {
          lock.packages[''].name = values.name;
          lockChanged = true;
        }
        const docsName = `${values.name}-docs`;
        if (lock.packages.docs && lock.packages.docs.name !== docsName) {
          lock.packages.docs.name = docsName;
          lockChanged = true;
        }
      }
      if (lockChanged) {
        writes.set('package-lock.json', `${JSON.stringify(lock, null, 4)}\n`);
      }
    }

    // Delete owner-only files.
    if (await pathExists(path.join(root, 'AGENTS.md'))) {
      deleted.push('AGENTS.md');
    }
    finalTexts.delete('AGENTS.md');

    // Optional handbook removal.
    if (stripHandbook) {
      const handbookDirs = [
        'docs/src/content/docs/handbook',
        'docs/src/content/docs/ja/handbook',
        'docs/src/content/docs/zh-cn/handbook',
      ];
      for (const dir of handbookDirs) {
        if (await pathExists(path.join(root, ...dir.split('/')))) {
          handbook.removedDirs.push(dir);
        }
      }
      const astroConfigPath = path.join(root, 'docs', 'astro.config.mjs');
      const astroCandidate = candidateContents.get('docs/astro.config.mjs');
      const astroOriginal = await readIfExists(astroConfigPath);
      if (astroOriginal !== null) {
        const baseContent = astroCandidate ? astroCandidate.content : astroOriginal;
        const sidebarResult = removeHandbookSidebar(baseContent);
        if (sidebarResult.changed) {
          handbook.sidebarChanged = true;
          handbook.sidebarNote = `removed ${sidebarResult.removedCount} sidebar group(s)`;
          if (astroCandidate) {
            astroCandidate.content = sidebarResult.content;
            if (!astroCandidate.actions.includes('remove-handbook-sidebar')) {
              astroCandidate.actions.push('remove-handbook-sidebar');
            }
          } else {
            writes.set('docs/astro.config.mjs', sidebarResult.content);
            finalTexts.set('docs/astro.config.mjs', sidebarResult.content);
          }
        } else if (sidebarResult.reason === 'no-sidebar') {
          handbook.sidebarNote = 'docs/astro.config.mjs has no sidebar; nothing to remove';
        } else {
          handbook.sidebarNote = 'no Template handbook sidebar group found';
        }
      }
    }

    // Commit candidate changes to writes/changed lists.
    for (const [relativePath, candidate] of candidateContents.entries()) {
      if (relativePath === '.prelude.json') continue;
      if (candidate.content !== candidate.original) {
        if (!writes.has(relativePath)) writes.set(relativePath, candidate.content);
        changed.push({ path: relativePath, actions: candidate.actions });
      }
      if (!isSkippedReplacementTarget(relativePath)) {
        finalTexts.set(relativePath, candidate.content);
      }
    }

    // Recompute final texts for deleted files and special files (candidates may
    // have been skipped for those paths).
    if (resets.includes('CHANGELOG.md')) finalTexts.set('CHANGELOG.md', CHANGELOG_HEADER);
    if (resets.includes('.release-please-manifest.json')) {
      finalTexts.set('.release-please-manifest.json', manifestContent);
    }
    if (resets.includes('version.txt')) finalTexts.set('version.txt', versionContent);
    finalTexts.set('package.json', newRootPkgContent);
    if (docsPkgOriginal !== null) {
      const docsPkgCandidate = candidateContents.get('docs/package.json');
      const docsFinal = docsPkgCandidate ? docsPkgCandidate.content : writes.get('docs/package.json');
      if (typeof docsFinal === 'string') finalTexts.set('docs/package.json', docsFinal);
    }

    // Metadata file.
    const preludeMetadata = {
      initialized: true,
      template: values.templateRepo,
      templateVersion: capturedTemplateVersion,
      initializedAt: now.toISOString(),
      name: values.name,
      owner: values.owner,
      title: values.title,
      description: values.description,
    };
    const preludeContent = `${JSON.stringify(preludeMetadata, null, 2)}\n`;

    const leftovers = await findLeftovers(finalTexts);

    if (!dryRun) {
      for (const [relativePath, content] of writes.entries()) {
        const absolutePath = path.join(root, ...relativePath.split('/'));
        await fs.mkdir(path.dirname(absolutePath), { recursive: true });
        await fs.writeFile(absolutePath, content, 'utf8');
      }
      for (const relativePath of deleted) {
        const absolutePath = path.join(root, ...relativePath.split('/'));
        if (relativePath === 'AGENTS.md') {
          await fs.rm(absolutePath, { force: true });
        }
      }
      for (const dir of handbook.removedDirs) {
        await fs.rm(path.join(root, ...dir.split('/')), { recursive: true, force: true });
      }
      await fs.writeFile(preludePath, preludeContent, 'utf8');
    }

    let exitCode = leftovers.length > 0 && !force ? 1 : 0;
    const result = {
      ok: exitCode === 0,
      exitCode,
      dryRun,
      values,
      changed,
      deleted,
      created: dryRun ? ['.prelude.json (planned)'] : ['.prelude.json'],
      resets,
      handbook,
      leftovers,
      summary,
      preludeMetadata,
    };

    if (setupGithub) {
      const setupArgs = {
        repo: `${values.owner}/${values.name}`,
        yes: yes && !dryRun,
        dryRun: dryRun || !yes,
      };
      if (dryRun) {
        result.setupGithub = {
          invoked: false,
          planned: true,
          note: 'Would run npm run setup:github -- --dry-run after init.',
        };
      } else if (exitCode === 0) {
        if (typeof rawOptions.invokeSetupGithub === 'function') {
          const status = await rawOptions.invokeSetupGithub(setupArgs);
          result.setupGithub = { invoked: true, exitCode: typeof status === 'number' ? status : 0 };
        } else {
          const scriptPath = fileURLToPath(new URL('./setup-github.mjs', import.meta.url));
          const args = [scriptPath, '--repo', setupArgs.repo];
          if (setupArgs.yes) args.push('--yes');
          else args.push('--dry-run');
          const child = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
          result.setupGithub = { invoked: true, exitCode: child.status ?? 1 };
        }
        if (result.setupGithub.exitCode !== 0) result.exitCode = 1;
      }
    }
    return result;
  } catch (error) {
    return { ok: false, exitCode: 1, error: error.message };
  }
}

export function formatInitResult(result) {
  if (!result.ok && result.error) return `init: ${result.error}`;
  if (result.aborted) return 'Init cancelled. No files were changed.';
  const lines = [];
  if (result.dryRun) lines.push('Init dry run. No files were changed.');
  else lines.push('Init complete.');
  lines.push(result.summary);
  if (result.changed.length > 0) {
    lines.push('Changed files:');
    for (const item of result.changed) {
      lines.push(`  ${item.path} (${item.actions.join(', ')})`);
    }
  }
  if (result.writes) {
    // Reserved for future verbose output.
  }
  if (result.resets.length > 0) {
    lines.push('Reset release state:');
    for (const item of result.resets) lines.push(`  ${item}`);
  }
  if (result.deleted.length > 0) {
    lines.push('Deleted files:');
    for (const item of result.deleted) lines.push(`  ${item}`);
  }
  lines.push(`Metadata: ${result.created.join(', ')}`);
  if (result.handbook && result.handbook.requested) {
    lines.push(
      `Handbook: ${result.handbook.removedDirs.length} director(ies) removed; ${result.handbook.sidebarNote}`,
    );
  }
  if (result.leftovers.length > 0) {
    lines.push('Leftover placeholders:');
    for (const item of result.leftovers) {
      lines.push(`  ${item.file}:${item.line}: ${item.token}`);
    }
  } else {
    lines.push('Leftover placeholders: none');
  }
  if (result.setupGithub) {
    if (result.setupGithub.invoked) {
      lines.push(`setup:github exit code: ${result.setupGithub.exitCode}`);
    } else if (result.setupGithub.note) {
      lines.push(result.setupGithub.note);
    }
  }
  if (result.exitCode === 0) {
    lines.push('');
    lines.push(nextStepsText(result.values));
  }
  return lines.join('\n');
}

export async function main(argv = process.argv.slice(2)) {
  let parsed;
  try {
    parsed = parseInitArgs(argv);
  } catch (error) {
    console.error(`init: ${error.message}`);
    return 1;
  }
  if (parsed.help) {
    console.log(HELP_TEXT);
    return 0;
  }
  const result = await runInit({ ...parsed, root: process.cwd() });
  const output = formatInitResult(result);
  if (result.ok || result.aborted) console.log(output);
  else console.error(output);
  return result.exitCode ?? (result.ok ? 0 : 1);
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().then((code) => {
    process.exitCode = code;
  });
}
