#!/usr/bin/env node
/**
 * Prelude translation parity checker.
 *
 * English is the source of truth. This script checks that every English root
 * health file and every English docs page has Japanese (ja) and Simplified
 * Chinese (zh-CN) counterparts, and that the translations mirror the English
 * structure.
 *
 * Usage:
 *   node scripts/check-i18n.mjs
 *   node scripts/check-i18n.mjs --staged
 *   node scripts/check-i18n.mjs --root <directory>
 *
 * Configuration lives in scripts/i18n.config.json:
 *   - rootFiles: base names of the root health files.
 *   - rootFileSuffixes: locale suffix map (en, ja, zh-CN).
 *   - optionalRootFiles: root files that may be absent before their phase lands.
 *   - docs.root: docs content root.
 *   - docs.localeDirs: locale folder names below the docs content root.
 *   - ignore: path prefixes or globs relative to the docs content root.
 *
 * Missing optional root files:
 *   TEMPLATE_CHECKLIST is listed in rootFiles because it is part of the final
 *   trilingual set, but it is created in Phase 8. It is therefore also listed
 *   in optionalRootFiles. When the English file has no localized variants yet,
 *   the checker prints a clear skip note and moves on. As soon as any localized
 *   variant exists, the English file is required and all three locales are
 *   checked. Relative links to the absent optional root files are allowed in
 *   the same way, so the README links to TEMPLATE_CHECKLIST resolve once the
 *   checklist exists.
 *
 * Checks:
 *   1. coverage: EN/ja/zh-CN counterparts exist for root files and docs pages,
 *      and there are no orphan translated files.
 *   2. frontmatter: title and description are required in every docs locale;
 *      sidebar.order must match English when present.
 *   3. headings: the sequence of H2 to H4 heading depths matches English.
 *      Headings inside fenced code blocks are ignored by the Markdown parser.
 *   4. internal links: relative links resolve to existing files in the same
 *      locale and do not point at another locale by accident. The first-line
 *      language switcher links and README-style language rows (lines with
 *      **English:**, **日本語:** or **简体中文:**) may link across locales.
 *   5. placeholders: the multiset of placeholder tokens and the sequence of
 *      fenced code block languages match English.
 *   6. switcher: every root file starts with the language switcher line, with
 *      the current locale in bold and links to the other two locales.
 *
 * --staged:
 *   Reads the staged paths from git and checks only the root file sets and
 *   docs pages they touch, reading the current working tree content. Files
 *   that are not root health files or docs Markdown/MDX content are ignored.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { visit } from 'unist-util-visit';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const LOCALE_LABELS = {
  en: 'English',
  ja: '日本語',
  'zh-CN': '简体中文',
};
const MARKDOWN_RE = /\.(?:md|mdx)$/i;
const SWITCHER_SEPARATOR = ' · ';
const LANGUAGE_ROW_RE = /\*\*(?:English|日本語|简体中文):\*\*/;

function toPosix(filePath) {
  return filePath.split(path.sep).join('/');
}

function normalizeRel(filePath) {
  return String(filePath ?? '')
    .replace(/\\/g, '/')
    .replace(/^\.\//, '')
    .replace(/\/+$/, '');
}

function normalizeContent(text) {
  const withoutBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  return withoutBom.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function readText(absPath) {
  return normalizeContent(readFileSync(absPath, 'utf8'));
}

function addDiagnostic(diagnostics, file, line, rule, message) {
  diagnostics.push({
    file,
    line: Number.isInteger(line) && line > 0 ? line : 1,
    rule,
    message,
  });
}

function globToRegExp(glob) {
  let out = '';
  for (let index = 0; index < glob.length; index += 1) {
    const char = glob[index];
    if (char === '*') {
      if (glob[index + 1] === '*') {
        index += 1;
        if (glob[index + 1] === '/') {
          index += 1;
          out += '(?:.*/)?';
        } else {
          out += '.*';
        }
      } else {
        out += '[^/]*';
      }
    } else if ('\\^$.|?+()[]{}'.includes(char)) {
      out += `\\${char}`;
    } else {
      out += char;
    }
  }
  return new RegExp(`^${out}$`);
}

function isIgnored(relPath, ignoreList) {
  if (!relPath || !ignoreList || ignoreList.length === 0) return false;
  for (const rawPattern of ignoreList) {
    let pattern = normalizeRel(rawPattern);
    if (!pattern) continue;
    if (pattern.endsWith('/')) pattern = pattern.slice(0, -1);
    if (!pattern) continue;
    if (pattern.includes('*')) {
      if (globToRegExp(pattern).test(relPath)) return true;
    } else if (relPath === pattern || relPath.startsWith(`${pattern}/`)) {
      return true;
    }
  }
  return false;
}

function listMarkdownFiles(absDir, options = {}) {
  const { skipTopDirs = new Set() } = options;
  if (!absDir || !existsSync(absDir)) return [];
  const results = [];
  function walk(dirAbs, relPrefix) {
    let entries;
    try {
      entries = readdirSync(dirAbs, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!relPrefix && skipTopDirs.has(entry.name)) continue;
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        walk(path.join(dirAbs, entry.name), rel);
      } else if (entry.isFile() && MARKDOWN_RE.test(entry.name)) {
        results.push(rel);
      }
    }
  }
  walk(absDir, '');
  return results.sort((a, b) => a.localeCompare(b));
}

function parseFrontmatter(content) {
  const lines = content.split('\n');
  if (lines[0]?.trim() !== '---') {
    return {
      present: false,
      error: null,
      data: new Map(),
      lines,
      body: content,
      endLine: 0,
    };
  }
  let end = -1;
  for (let index = 1; index < lines.length; index += 1) {
    if (/^(?:---|\.\.\.)\s*$/.test(lines[index])) {
      end = index;
      break;
    }
  }
  if (end === -1) {
    return {
      present: false,
      error: 'Unterminated YAML frontmatter',
      data: new Map(),
      lines,
      body: content,
      endLine: 0,
    };
  }
  const data = new Map();
  let currentParent = null;
  for (let index = 1; index < end; index += 1) {
    const raw = lines[index];
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const lineNumber = index + 1;
    const topLevel = raw.match(/^([A-Za-z0-9_-]+):(?:[ \t]*(.*))?$/);
    if (topLevel) {
      const key = topLevel[1];
      const value = (topLevel[2] ?? '').trim();
      if (value === '') {
        currentParent = key;
        data.set(key, { value: '', line: lineNumber });
      } else {
        currentParent = null;
        data.set(key, { value: unquoteScalar(value), line: lineNumber });
      }
      continue;
    }
    const nested = raw.match(/^[ \t]+([A-Za-z0-9_-]+):(?:[ \t]*(.*))?$/);
    if (nested && currentParent) {
      const key = `${currentParent}.${nested[1]}`;
      const value = (nested[2] ?? '').trim();
      data.set(key, { value: unquoteScalar(value), line: lineNumber });
      continue;
    }
    // Lists, block scalars and deeper nested values are not used by the
    // parity checks and are ignored by this small frontmatter reader.
  }
  const body = lines
    .map((line, index) => (index <= end ? '' : line))
    .join('\n');
  return {
    present: true,
    error: null,
    data,
    lines,
    body,
    endLine: end + 1,
  };
}

function unquoteScalar(value) {
  const trimmed = value.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if (first === '"' && last === '"') {
      return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }
    if (first === "'" && last === "'") {
      return trimmed.slice(1, -1).replace(/''/g, "'");
    }
  }
  return trimmed;
}

function extractPlaceholders(content) {
  const results = [];
  const lines = content.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    for (const match of line.matchAll(/\{\{[A-Z][A-Z0-9_]*\}\}/g)) {
      results.push({ token: match[0], line: index + 1 });
    }
  }
  return results;
}

function analyzeFile({ rel, abs, locale, kind, content }) {
  const frontmatter = kind === 'docs' ? parseFrontmatter(content) : null;
  const body = frontmatter ? frontmatter.body : content;
  const bodyLines = body.split('\n');
  const headings = [];
  const links = [];
  const fenced = [];
  let tree = null;
  let parseError = null;
  try {
    tree = fromMarkdown(body);
  } catch (error) {
    parseError = error;
  }
  if (tree) {
    visit(tree, (node) => {
      if (node.type === 'heading') {
        if (node.depth >= 2 && node.depth <= 4) {
          headings.push({
            depth: node.depth,
            line: node.position?.start?.line ?? 1,
          });
        }
        return;
      }
      if (
        node.type === 'link' ||
        node.type === 'image' ||
        node.type === 'definition'
      ) {
        if (typeof node.url === 'string') {
          links.push({
            url: node.url,
            line: node.position?.start?.line ?? 1,
            nodeType: node.type,
          });
        }
        return;
      }
      if (node.type === 'code') {
        const startLine = node.position?.start?.line ?? 1;
        const openingLine = bodyLines[startLine - 1] ?? '';
        const isFence =
          /^[ \t]*(?:>[ \t]*)*(`{3,}|~{3,})/.test(openingLine);
        if (isFence) {
          fenced.push({
            lang: (node.lang ?? '').trim(),
            line: startLine,
          });
        }
      }
    });
  }
  return {
    rel,
    abs,
    locale,
    kind,
    content,
    contentLines: content.split('\n'),
    body,
    bodyLines,
    frontmatter,
    headings,
    links,
    fenced,
    placeholders: extractPlaceholders(content),
    parseError,
  };
}

function reportParseError(analysis, diagnostics) {
  if (!analysis.parseError) return;
  addDiagnostic(
    diagnostics,
    analysis.rel,
    1,
    'parse',
    `Could not parse Markdown: ${analysis.parseError.message}`,
  );
}

function createRepoContext(repoRoot, config) {
  const repoRootAbs = path.resolve(repoRoot);
  const suffixes = config.rootFileSuffixes;
  const locales = Object.keys(suffixes);
  const translationLocales = locales.filter((locale) => locale !== 'en');
  const docsRootRel = normalizeRel(config.docs.root);
  const localeDocsRel = {};
  const localeDocsAbs = {};
  for (const locale of locales) {
    const localeDir = normalizeRel(config.docs.localeDirs?.[locale] ?? '');
    const rel = localeDir
      ? `${docsRootRel}/${localeDir}`
      : docsRootRel;
    localeDocsRel[locale] = rel;
    localeDocsAbs[locale] = path.join(repoRootAbs, ...rel.split('/'));
  }
  const optionalBases = new Set(config.optionalRootFiles ?? []);
  const absentOptionalBases = new Set(
    [...optionalBases].filter(
      (base) => !existsSync(path.join(repoRootAbs, `${base}${suffixes.en}`)),
    ),
  );
  return {
    repoRootAbs,
    config,
    suffixes,
    locales,
    translationLocales,
    docsRootRel,
    docsRootAbs: path.join(repoRootAbs, ...docsRootRel.split('/')),
    localeDocsRel,
    localeDocsAbs,
    optionalBases,
    absentOptionalBases,
    ignore: config.ignore ?? [],
  };
}

function classifyTarget(targetAbs, ctx) {
  const relative = path.relative(ctx.repoRootAbs, targetAbs);
  const rel = toPosix(relative);
  if (
    rel === '..' ||
    rel.startsWith('../') ||
    rel === '' ||
    path.isAbsolute(relative)
  ) {
    return { type: 'outside', rel };
  }
  if (rel === ctx.docsRootRel || rel.startsWith(`${ctx.docsRootRel}/`)) {
    const inside =
      rel === ctx.docsRootRel
        ? ''
        : rel.slice(ctx.docsRootRel.length + 1);
    for (const locale of ctx.translationLocales) {
      const dir = normalizeRel(ctx.config.docs.localeDirs?.[locale] ?? '');
      if (dir && (inside === dir || inside.startsWith(`${dir}/`))) {
        return { type: 'docs', locale, rel };
      }
    }
    return { type: 'docs', locale: 'en', rel };
  }
  if (!rel.includes('/')) {
    for (const base of ctx.config.rootFiles) {
      for (const locale of ctx.locales) {
        if (rel === `${base}${ctx.suffixes[locale]}`) {
          return { type: 'root-health', locale, base, rel };
        }
      }
    }
  }
  return { type: 'other', rel };
}

function allowsCrossLocale(analysis, link) {
  if (link.line === 1) return true;
  const lineText = analysis.contentLines[link.line - 1] ?? '';
  return LANGUAGE_ROW_RE.test(lineText);
}

function resolveExistingTarget(targetAbs, decodedPath) {
  const candidates = [targetAbs];
  const trailingSlash = decodedPath.endsWith('/');
  if (!path.extname(targetAbs) || trailingSlash) {
    candidates.push(
      `${targetAbs}.md`,
      `${targetAbs}.mdx`,
      path.join(targetAbs, 'index.md'),
      path.join(targetAbs, 'index.mdx'),
    );
  }
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function checkFileLinks(analysis, ctx, diagnostics) {
  for (const link of analysis.links) {
    const rawUrl = link.url.trim();
    if (!rawUrl) continue;
    if (rawUrl.startsWith('#')) continue;
    if (rawUrl.startsWith('//')) continue;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawUrl)) continue;
    if (rawUrl.startsWith('/')) continue;
    const hashIndex = rawUrl.indexOf('#');
    const withoutHash =
      hashIndex === -1 ? rawUrl : rawUrl.slice(0, hashIndex);
    const queryIndex = withoutHash.indexOf('?');
    const pathPart =
      queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
    if (!pathPart) continue;
    let decoded = pathPart;
    try {
      decoded = decodeURIComponent(pathPart);
    } catch {
      decoded = pathPart;
    }
    if (!decoded) continue;

    const targetAbs = path.resolve(path.dirname(analysis.abs), decoded);
    const targetInfo = classifyTarget(targetAbs, ctx);

    if (targetInfo.type === 'outside') {
      addDiagnostic(
        diagnostics,
        analysis.rel,
        link.line,
        'internal-links',
        `Relative link "${rawUrl}" points outside the repository`,
      );
      continue;
    }

    if (
      targetInfo.type === 'docs' ||
      targetInfo.type === 'root-health'
    ) {
      if (targetInfo.locale !== analysis.locale) {
        const allowed =
          analysis.kind === 'root' &&
          allowsCrossLocale(analysis, link);
        if (!allowed) {
          addDiagnostic(
            diagnostics,
            analysis.rel,
            link.line,
            'internal-links',
            `Relative link "${rawUrl}" points to the ${targetInfo.locale} locale; link to the ${analysis.locale} version instead`,
          );
        }
      }
    }

    if (
      targetInfo.type === 'root-health' &&
      ctx.absentOptionalBases.has(targetInfo.base)
    ) {
      // Optional root file that does not exist yet (for example
      // TEMPLATE_CHECKLIST before Phase 8). The cross-locale check above still
      // runs so translated files must link to their own locale variant.
      continue;
    }

    const resolved = resolveExistingTarget(targetAbs, decoded);
    if (!resolved) {
      addDiagnostic(
        diagnostics,
        analysis.rel,
        link.line,
        'internal-links',
        `Relative link "${rawUrl}" does not resolve to an existing file`,
      );
    }
  }
}

function checkRootSwitcher(analysis, base, ctx, diagnostics) {
  const labels = ctx.locales.map((locale) => ({
    locale,
    label: LOCALE_LABELS[locale] ?? locale,
  }));
  const expected = labels
    .map(({ locale, label }) =>
      locale === analysis.locale
        ? `**${label}**`
        : `[${label}](${base}${ctx.suffixes[locale]})`,
    )
    .join(SWITCHER_SEPARATOR);
  const firstLine = analysis.contentLines[0] ?? '';
  if (firstLine !== expected) {
    const found =
      firstLine.length > 120
        ? `${firstLine.slice(0, 117)}...`
        : firstLine;
    addDiagnostic(
      diagnostics,
      analysis.rel,
      1,
      'switcher',
      `Root file must start with the language switcher line "${expected}" (found "${found}")`,
    );
  }
}

function formatLanguage(language) {
  return language === '' ? '(none)' : language;
}

function checkPair(enAnalysis, locAnalysis, ctx, diagnostics) {
  const enDepths = enAnalysis.headings.map((heading) => heading.depth);
  const locDepths = locAnalysis.headings.map((heading) => heading.depth);
  const headingsMatch =
    enDepths.length === locDepths.length &&
    enDepths.every((depth, index) => depth === locDepths[index]);
  if (!headingsMatch) {
    let index = 0;
    while (
      index < enDepths.length &&
      index < locDepths.length &&
      enDepths[index] === locDepths[index]
    ) {
      index += 1;
    }
    const line =
      locAnalysis.headings[index]?.line ??
      locAnalysis.headings[locAnalysis.headings.length - 1]?.line ??
      1;
    addDiagnostic(
      diagnostics,
      locAnalysis.rel,
      line,
      'headings',
      `Heading depths H2-H4 differ from ${enAnalysis.rel} (en: [${enDepths.join(', ')}], ${locAnalysis.locale}: [${locDepths.join(', ')}])`,
    );
  }

  const enLangs = enAnalysis.fenced.map((block) => block.lang);
  const locLangs = locAnalysis.fenced.map((block) => block.lang);
  const fencesMatch =
    enLangs.length === locLangs.length &&
    enLangs.every((lang, index) => lang === locLangs[index]);
  if (!fencesMatch) {
    let index = 0;
    while (
      index < enLangs.length &&
      index < locLangs.length &&
      enLangs[index] === locLangs[index]
    ) {
      index += 1;
    }
    const line =
      locAnalysis.fenced[index]?.line ??
      locAnalysis.fenced[locAnalysis.fenced.length - 1]?.line ??
      1;
    addDiagnostic(
      diagnostics,
      locAnalysis.rel,
      line,
      'code-fences',
      `Fenced code block languages differ from ${enAnalysis.rel} (en: [${enLangs.map(formatLanguage).join(', ')}], ${locAnalysis.locale}: [${locLangs.map(formatLanguage).join(', ')}])`,
    );
  }

  const enCounts = new Map();
  for (const placeholder of enAnalysis.placeholders) {
    enCounts.set(
      placeholder.token,
      (enCounts.get(placeholder.token) ?? 0) + 1,
    );
  }
  const locCounts = new Map();
  for (const placeholder of locAnalysis.placeholders) {
    locCounts.set(
      placeholder.token,
      (locCounts.get(placeholder.token) ?? 0) + 1,
    );
  }
  const tokens = new Set([...enCounts.keys(), ...locCounts.keys()]);
  for (const token of [...tokens].sort()) {
    const enCount = enCounts.get(token) ?? 0;
    const locCount = locCounts.get(token) ?? 0;
    if (enCount === locCount) continue;
    const firstLoc = locAnalysis.placeholders.find(
      (placeholder) => placeholder.token === token,
    );
    const line = locCount === 0 ? 1 : (firstLoc?.line ?? 1);
    addDiagnostic(
      diagnostics,
      locAnalysis.rel,
      line,
      'placeholders',
      `Placeholder ${token} count differs from ${enAnalysis.rel} (en: ${enCount}, ${locAnalysis.locale}: ${locCount})`,
    );
  }
}

function checkFrontmatter(filesByLocale, diagnostics) {
  const existingLocales = [...filesByLocale.keys()];
  for (const locale of existingLocales) {
    const { rel, frontmatter } = filesByLocale.get(locale);
    if (frontmatter.error) {
      addDiagnostic(
        diagnostics,
        rel,
        1,
        'frontmatter',
        `${frontmatter.error}`,
      );
      continue;
    }
    if (!frontmatter.present) {
      addDiagnostic(
        diagnostics,
        rel,
        1,
        'frontmatter',
        'Missing YAML frontmatter (title and description are required)',
      );
      continue;
    }
    for (const key of ['title', 'description']) {
      const entry = frontmatter.data.get(key);
      if (!entry || !entry.value.trim()) {
        addDiagnostic(
          diagnostics,
          rel,
          entry?.line ?? 1,
          'frontmatter',
          `Missing required frontmatter key "${key}"`,
        );
      }
    }
  }

  const enFile = filesByLocale.get('en');
  if (!enFile || !enFile.frontmatter.present) return;
  const enOrder = enFile.frontmatter.data.get('sidebar.order');
  for (const locale of existingLocales) {
    if (locale === 'en') continue;
    const { rel, frontmatter } = filesByLocale.get(locale);
    if (!frontmatter.present) continue;
    const locOrder = frontmatter.data.get('sidebar.order');
    if (enOrder && !locOrder) {
      addDiagnostic(
        diagnostics,
        rel,
        1,
        'frontmatter',
        `Missing frontmatter key "sidebar.order" (en has ${enOrder.value})`,
      );
    } else if (!enOrder && locOrder) {
      addDiagnostic(
        diagnostics,
        rel,
        locOrder.line,
        'frontmatter',
        `Unexpected frontmatter key "sidebar.order" (en does not set it)`,
      );
    } else if (enOrder && locOrder && enOrder.value !== locOrder.value) {
      addDiagnostic(
        diagnostics,
        rel,
        locOrder.line,
        'frontmatter',
        `frontmatter "sidebar.order" differs from ${enFile.rel} (en: ${enOrder.value}, ${locale}: ${locOrder.value})`,
      );
    }
  }
}

function checkRootFiles(ctx, scope, diagnostics, skipped, stats) {
  for (const base of ctx.config.rootFiles) {
    if (scope && !scope.rootBases.has(base)) continue;
    const files = {};
    for (const locale of ctx.locales) {
      const rel = `${base}${ctx.suffixes[locale]}`;
      files[locale] = {
        rel,
        abs: path.join(ctx.repoRootAbs, rel),
        exists: existsSync(path.join(ctx.repoRootAbs, rel)),
      };
    }
    const enFile = files.en;
    const existingTranslations = ctx.translationLocales.filter(
      (locale) => files[locale].exists,
    );
    if (!enFile.exists) {
      if (
        ctx.optionalBases.has(base) &&
        existingTranslations.length === 0
      ) {
        skipped.push({
          file: enFile.rel,
          message: `optional root file "${base}" is not present yet; skipped`,
        });
        stats.skippedOptional += 1;
        continue;
      }
      const extra =
        existingTranslations.length > 0
          ? ` (translations exist: ${existingTranslations
              .map((locale) => files[locale].rel)
              .join(', ')})`
          : '';
      addDiagnostic(
        diagnostics,
        enFile.rel,
        1,
        'coverage',
        `Missing English root file "${enFile.rel}"${extra}`,
      );
      continue;
    }

    stats.rootUnits += 1;
    const enAnalysis = analyzeFile({
      rel: enFile.rel,
      abs: enFile.abs,
      locale: 'en',
      kind: 'root',
      content: readText(enFile.abs),
    });
    reportParseError(enAnalysis, diagnostics);
    checkRootSwitcher(enAnalysis, base, ctx, diagnostics);
    checkFileLinks(enAnalysis, ctx, diagnostics);

    for (const locale of ctx.translationLocales) {
      const file = files[locale];
      if (!file.exists) {
        addDiagnostic(
          diagnostics,
          file.rel,
          1,
          'coverage',
          `Missing ${locale} counterpart for ${enFile.rel}`,
        );
        continue;
      }
      const locAnalysis = analyzeFile({
        rel: file.rel,
        abs: file.abs,
        locale,
        kind: 'root',
        content: readText(file.abs),
      });
      reportParseError(locAnalysis, diagnostics);
      checkRootSwitcher(locAnalysis, base, ctx, diagnostics);
      checkFileLinks(locAnalysis, ctx, diagnostics);
      checkPair(enAnalysis, locAnalysis, ctx, diagnostics);
      stats.pairs += 1;
    }
  }

  let rootEntries = [];
  try {
    rootEntries = readdirSync(ctx.repoRootAbs, { withFileTypes: true });
  } catch {
    rootEntries = [];
  }
  rootEntries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of rootEntries) {
    if (!entry.isFile()) continue;
    for (const locale of ctx.translationLocales) {
      const suffix = ctx.suffixes[locale];
      if (!entry.name.endsWith(suffix)) continue;
      const base = entry.name.slice(0, -suffix.length);
      if (scope && !scope.rootBases.has(base)) continue;
      if (ctx.config.rootFiles.includes(base)) continue;
      addDiagnostic(
        diagnostics,
        entry.name,
        1,
        'coverage',
        `Orphan ${locale} root file: no "${base}${ctx.suffixes.en}" and "${base}" is not listed in scripts/i18n.config.json rootFiles`,
      );
    }
  }
}

function checkDocs(ctx, scope, diagnostics, stats) {
  const skipTopDirs = new Set(
    ctx.translationLocales
      .map((locale) =>
        normalizeRel(ctx.config.docs.localeDirs?.[locale] ?? '').split('/')[0],
      )
      .filter(Boolean),
  );
  const enFiles = listMarkdownFiles(ctx.docsRootAbs, { skipTopDirs }).filter(
    (rel) => !isIgnored(rel, ctx.ignore),
  );
  const filesByLocale = new Map();
  filesByLocale.set('en', new Set(enFiles));
  for (const locale of ctx.translationLocales) {
    const localeDir = normalizeRel(
      ctx.config.docs.localeDirs?.[locale] ?? '',
    );
    const localeRoot = localeDir
      ? path.join(ctx.docsRootAbs, ...localeDir.split('/'))
      : ctx.docsRootAbs;
    const localeFiles = localeDir
      ? listMarkdownFiles(localeRoot)
      : [];
    filesByLocale.set(
      locale,
      new Set(localeFiles.filter((rel) => !isIgnored(rel, ctx.ignore))),
    );
  }

  const units = new Set();
  for (const files of filesByLocale.values()) {
    for (const rel of files) units.add(rel);
  }

  for (const rel of [...units].sort((a, b) => a.localeCompare(b))) {
    if (scope && !scope.docsRels.has(rel)) continue;
    const files = {};
    for (const locale of ctx.locales) {
      const localeDir = normalizeRel(
        ctx.config.docs.localeDirs?.[locale] ?? '',
      );
      const relFromRepo = path.posix.join(
        ctx.docsRootRel,
        localeDir,
        rel,
      );
      files[locale] = {
        rel: relFromRepo,
        abs: path.join(ctx.localeDocsAbs[locale], ...rel.split('/')),
        exists: filesByLocale.get(locale).has(rel),
      };
    }
    const enFile = files.en;
    if (!enFile.exists) {
      for (const locale of ctx.translationLocales) {
        if (!files[locale].exists) continue;
        addDiagnostic(
          diagnostics,
          files[locale].rel,
          1,
          'coverage',
          `Orphan ${locale} docs page: no English counterpart at "${enFile.rel}"`,
        );
      }
      continue;
    }

    stats.docsUnits += 1;
    const enAnalysis = analyzeFile({
      rel: enFile.rel,
      abs: enFile.abs,
      locale: 'en',
      kind: 'docs',
      content: readText(enFile.abs),
    });
    reportParseError(enAnalysis, diagnostics);
    checkFileLinks(enAnalysis, ctx, diagnostics);
    const frontmatterByLocale = new Map();
    frontmatterByLocale.set('en', {
      rel: enFile.rel,
      frontmatter: enAnalysis.frontmatter,
    });

    for (const locale of ctx.translationLocales) {
      const file = files[locale];
      if (!file.exists) {
        addDiagnostic(
          diagnostics,
          file.rel,
          1,
          'coverage',
          `Missing ${locale} docs page for "${enFile.rel}"`,
        );
        continue;
      }
      const locAnalysis = analyzeFile({
        rel: file.rel,
        abs: file.abs,
        locale,
        kind: 'docs',
        content: readText(file.abs),
      });
      reportParseError(locAnalysis, diagnostics);
      checkFileLinks(locAnalysis, ctx, diagnostics);
      frontmatterByLocale.set(locale, {
        rel: file.rel,
        frontmatter: locAnalysis.frontmatter,
      });
      checkPair(enAnalysis, locAnalysis, ctx, diagnostics);
      stats.pairs += 1;
    }
    checkFrontmatter(frontmatterByLocale, diagnostics);
  }
}

export function loadConfig(repoRoot = DEFAULT_REPO_ROOT) {
  const configPath = path.join(
    path.resolve(repoRoot),
    'scripts',
    'i18n.config.json',
  );
  const parsed = JSON.parse(readFileSync(configPath, 'utf8'));
  if (!parsed.rootFileSuffixes || typeof parsed.rootFileSuffixes.en !== 'string') {
    throw new Error('scripts/i18n.config.json must define rootFileSuffixes.en');
  }
  if (!parsed.docs || typeof parsed.docs.root !== 'string') {
    throw new Error('scripts/i18n.config.json must define docs.root');
  }
  return parsed;
}

export function scopeFromChangedFiles(changedFiles, config) {
  const rootBases = new Set();
  const docsRels = new Set();
  const suffixes = config.rootFileSuffixes;
  const locales = Object.keys(suffixes);
  const translationLocales = locales.filter((locale) => locale !== 'en');
  const docsRootRel = normalizeRel(config.docs.root);
  const docsPrefix = `${docsRootRel}/`;
  const localeEntries = translationLocales
    .map((locale) => ({
      locale,
      dir: normalizeRel(config.docs.localeDirs?.[locale] ?? ''),
    }))
    .filter((entry) => entry.dir);

  for (const changed of changedFiles ?? []) {
    if (!changed) continue;
    const rel = toPosix(changed).replace(/^\.\//, '');
    if (rel.startsWith(docsPrefix)) {
      const inside = rel.slice(docsPrefix.length);
      let subPath = inside;
      for (const { dir } of localeEntries) {
        if (inside === dir) {
          subPath = '';
          break;
        }
        if (inside.startsWith(`${dir}/`)) {
          subPath = inside.slice(dir.length + 1);
          break;
        }
      }
      if (subPath && MARKDOWN_RE.test(subPath)) {
        docsRels.add(subPath);
      }
      continue;
    }
    if (rel.includes('/')) continue;
    for (const locale of locales) {
      const suffix = suffixes[locale];
      if (!rel.endsWith(suffix)) continue;
      const base = rel.slice(0, -suffix.length);
      if (config.rootFiles.includes(base) || locale !== 'en') {
        rootBases.add(base);
      }
    }
  }
  return { rootBases, docsRels };
}

export function checkRepository({ repoRoot, config, changedFiles } = {}) {
  const resolvedRoot = repoRoot ?? DEFAULT_REPO_ROOT;
  const resolvedConfig = config ?? loadConfig(resolvedRoot);
  const ctx = createRepoContext(resolvedRoot, resolvedConfig);
  const scope =
    changedFiles === undefined || changedFiles === null
      ? null
      : scopeFromChangedFiles(changedFiles, resolvedConfig);
  const diagnostics = [];
  const skipped = [];
  const stats = {
    rootUnits: 0,
    docsUnits: 0,
    pairs: 0,
    skippedOptional: 0,
  };
  checkRootFiles(ctx, scope, diagnostics, skipped, stats);
  checkDocs(ctx, scope, diagnostics, stats);
  diagnostics.sort(
    (a, b) =>
      a.file.localeCompare(b.file) ||
      a.line - b.line ||
      a.rule.localeCompare(b.rule) ||
      a.message.localeCompare(b.message),
  );
  return { diagnostics, skipped, stats };
}

function escapeAnnotationProperty(value) {
  return String(value)
    .replace(/%/g, '%25')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A')
    .replace(/:/g, '%3A')
    .replace(/,/g, '%2C');
}

function escapeAnnotationData(value) {
  return String(value)
    .replace(/%/g, '%25')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A');
}

export function formatReport({ diagnostics }) {
  const lines = [];
  lines.push(
    `Translation parity check failed with ${diagnostics.length} error(s):`,
  );
  lines.push('');
  const groups = new Map();
  for (const diagnostic of diagnostics) {
    if (!groups.has(diagnostic.file)) groups.set(diagnostic.file, []);
    groups.get(diagnostic.file).push(diagnostic);
  }
  for (const [file, items] of groups) {
    lines.push(file);
    for (const item of items) {
      lines.push(
        `  line ${item.line} [${item.rule}] ${item.message}`,
      );
    }
    lines.push('');
  }
  for (const diagnostic of diagnostics) {
    lines.push(
      `::error file=${escapeAnnotationProperty(diagnostic.file)},line=${diagnostic.line}::${escapeAnnotationData(`[${diagnostic.rule}] ${diagnostic.message}`)}`,
    );
  }
  return lines.join('\n');
}

export function getStagedFiles(repoRoot, gitExecutable = process.env.GIT || 'git') {
  let output;
  try {
    output = execFileSync(
      gitExecutable,
      [
        '-C',
        repoRoot,
        'diff',
        '--cached',
        '--name-only',
        '--diff-filter=ACMRD',
        '-z',
      ],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    );
  } catch (error) {
    const detail = error?.stderr
      ? String(error.stderr).trim()
      : error.message;
    throw new Error(
      `Could not read staged files with git (${detail}). Run with git on PATH, or run without --staged.`,
    );
  }
  return output.split('\0').filter(Boolean);
}

const USAGE = `Usage: node scripts/check-i18n.mjs [--staged] [--root <directory>]`;

function parseCliArgs(argv) {
  let staged = false;
  let repoRoot = DEFAULT_REPO_ROOT;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--staged') {
      staged = true;
    } else if (arg === '--root') {
      const next = argv[index + 1];
      if (!next) throw new Error('--root requires a directory');
      index += 1;
      repoRoot = path.resolve(process.cwd(), next);
    } else if (arg === '--help' || arg === '-h') {
      return { help: true };
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { help: false, staged, repoRoot };
}

function main(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseCliArgs(argv);
  } catch (error) {
    console.error(`check-i18n: ${error.message}`);
    return 1;
  }
  if (options.help) {
    console.log(USAGE);
    return 0;
  }
  let config;
  try {
    config = loadConfig(options.repoRoot);
  } catch (error) {
    console.error(
      `check-i18n: failed to load scripts/i18n.config.json: ${error.message}`,
    );
    return 1;
  }
  let changedFiles;
  if (options.staged) {
    try {
      changedFiles = getStagedFiles(options.repoRoot);
    } catch (error) {
      console.error(`check-i18n: ${error.message}`);
      return 1;
    }
    if (changedFiles.length === 0) {
      console.log('check-i18n: no staged changes to check.');
      return 0;
    }
    const scope = scopeFromChangedFiles(changedFiles, config);
    if (scope.rootBases.size === 0 && scope.docsRels.size === 0) {
      console.log(
        'check-i18n: no staged files touch root health files or docs content.',
      );
      return 0;
    }
  }
  const result = checkRepository({
    repoRoot: options.repoRoot,
    config,
    changedFiles,
  });
  for (const note of result.skipped) {
    console.log(`check-i18n: skip ${note.file}: ${note.message}`);
  }
  if (result.diagnostics.length === 0) {
    const scopeText = options.staged ? 'staged scope' : 'repository';
    console.log(
      `check-i18n: translation parity check passed (${scopeText}: ${result.stats.rootUnits} root file set(s), ${result.stats.docsUnits} docs page set(s), ${result.stats.pairs} locale pair(s)).`,
    );
    return 0;
  }
  console.error(formatReport(result));
  return 1;
}

function isMainModule() {
  if (!process.argv[1]) return false;
  const invoked = path.resolve(process.argv[1]);
  const current = fileURLToPath(import.meta.url);
  if (process.platform === 'win32') {
    return invoked.toLowerCase() === current.toLowerCase();
  }
  return invoked === current;
}

if (isMainModule()) {
  process.exitCode = main();
}
