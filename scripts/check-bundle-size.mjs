#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'web', 'dist');
const REPORT = path.join(ROOT, '.cache', 'bundle-report.json');

const BUDGETS = {
  landingInitialJsGzipKb: 140,
  landingInitialCssGzipKb: 22,
  landingTotalJsGzipKb: 340,
  editorInitialJsGzipKb: 500,
  editorInitialCssGzipKb: 22,
  largestChunkRawKb: 700,
};

if (!existsSync(REPORT)) {
  console.error('Missing .cache/bundle-report.json. Run "npm run web:build" first.');
  process.exit(1);
}

const report = JSON.parse(readFileSync(REPORT, 'utf8'));
const chunks = new Map(report.chunks.map((chunk) => [chunk.fileName, chunk]));
const gzipCache = new Map();

function fileSize(fileName) {
  if (!gzipCache.has(fileName)) {
    const absolute = path.join(DIST, ...fileName.split('/'));
    if (!existsSync(absolute)) {
      console.error(`Missing built asset: ${fileName}`);
      process.exit(1);
    }
    const bytes = readFileSync(absolute);
    gzipCache.set(fileName, { raw: bytes.byteLength, gzip: gzipSync(bytes, { level: 9 }).byteLength });
  }
  return gzipCache.get(fileName);
}

function closure(entries) {
  const seen = new Set();
  const stack = [...entries];
  while (stack.length > 0) {
    const fileName = stack.pop();
    if (!fileName || seen.has(fileName) || !chunks.has(fileName)) continue;
    const chunk = chunks.get(fileName);
    seen.add(fileName);
    for (const imported of chunk.imports ?? []) {
      if (!imported.endsWith('.css')) stack.push(imported);
    }
  }
  return [...seen];
}

function normalizeAssetUrl(url) {
  const clean = url.replace(/^https?:\/\/[^/]+/, '').replace(/^\/+/, '');
  const astro = clean.indexOf('_astro/');
  return astro >= 0 ? clean.slice(astro) : clean;
}

function routeAssets(htmlFile) {
  const html = readFileSync(htmlFile, 'utf8');
  const groups = { islands: [], renderers: [], css: [], inline: '' };
  for (const match of html.matchAll(/<astro-island[^>]*>/g)) {
    const tag = match[0];
    const component = /component-url="([^"]+)"/.exec(tag)?.[1];
    const renderer = /renderer-url="([^"]+)"/.exec(tag)?.[1];
    if (component) groups.islands.push(normalizeAssetUrl(component));
    if (renderer) groups.renderers.push(normalizeAssetUrl(renderer));
  }
  for (const match of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/g)) {
    groups.css.push(normalizeAssetUrl(match[1]));
  }
  for (const match of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    groups.inline += match[1] ?? '';
  }
  return groups;
}

function measure(jsFiles, cssFiles, inline = '') {
  let jsRaw = 0;
  let jsGzip = 0;
  for (const file of jsFiles) {
    const size = fileSize(file);
    jsRaw += size.raw;
    jsGzip += size.gzip;
  }
  const inlineBytes = Buffer.byteLength(inline, 'utf8');
  if (inlineBytes > 0) {
    jsRaw += inlineBytes;
    jsGzip += gzipSync(Buffer.from(inline, 'utf8'), { level: 9 }).byteLength;
  }
  let cssRaw = 0;
  let cssGzip = 0;
  for (const file of cssFiles) {
    const size = fileSize(file);
    cssRaw += size.raw;
    cssGzip += size.gzip;
  }
  return { jsRaw, jsGzip, inlineBytes, cssRaw, cssGzip, jsFiles };
}

function groupSplit(jsFiles) {
  const totals = { motion: 0, beui: 0, keyline: 0, uisfx: 0, react: 0, core: 0, other: 0 };
  for (const file of jsFiles) {
    const chunk = chunks.get(file);
    if (!chunk) continue;
    for (const key of Object.keys(totals)) totals[key] += chunk.groups?.[key] ?? 0;
  }
  return totals;
}

function printRoute(name, jsFiles, cssFiles, budgets, inline = '') {
  const measured = measure(jsFiles, cssFiles, inline);
  const jsGzipKb = measured.jsGzip / 1024;
  const cssGzipKb = measured.cssGzip / 1024;
  const split = groupSplit(jsFiles);
  console.log(
    `${name}: JS ${jsGzipKb.toFixed(1)} KB gzip (${(measured.jsRaw / 1024).toFixed(1)} KB raw, ${jsFiles.length} chunks), CSS ${cssGzipKb.toFixed(1)} KB gzip (${(measured.cssRaw / 1024).toFixed(1)} KB raw)`,
  );
  console.log(
    `  split by source (rendered KB): motion ${(split.motion / 1024).toFixed(1)}, beui ${(split.beui / 1024).toFixed(1)}, keyline ${(split.keyline / 1024).toFixed(1)}, uisfx ${(split.uisfx / 1024).toFixed(1)}, react ${(split.react / 1024).toFixed(1)}, core ${(split.core / 1024).toFixed(1)}, other ${(split.other / 1024).toFixed(1)}`,
  );
  const failures = [];
  if (budgets.js !== undefined && jsGzipKb > budgets.js) failures.push(`JS gzip ${jsGzipKb.toFixed(1)} KB > budget ${budgets.js} KB`);
  if (budgets.css !== undefined && cssGzipKb > budgets.css) failures.push(`CSS gzip ${cssGzipKb.toFixed(1)} KB > budget ${budgets.css} KB`);
  return failures;
}

const landingHtml = path.join(DIST, 'index.html');
const editorHtml = path.join(DIST, 'editor', 'index.html');
for (const file of [landingHtml, editorHtml]) {
  if (!existsSync(file)) {
    console.error(`Missing built page: ${path.relative(ROOT, file)}`);
    process.exit(1);
  }
}

const landing = routeAssets(landingHtml);
const editor = routeAssets(editorHtml);
const failures = [];

// Landing initial: static HTML plus the shader island that mounts on desktop and its renderer.
const landingHeroEntries = [...landing.islands.filter((file) => file.includes('HeroShader')), ...landing.renderers];
const landingInitialJs = closure(landingHeroEntries);
failures.push(
  ...printRoute('landing initial', landingInitialJs, landing.css, {
    js: BUDGETS.landingInitialJsGzipKb,
    css: BUDGETS.landingInitialCssGzipKb,
  }, landing.inline).map((failure) => `landing initial: ${failure}`),
);
const landingTotalJs = closure([...landing.islands, ...landing.renderers]);
failures.push(
  ...printRoute('landing all islands', landingTotalJs, landing.css, { js: BUDGETS.landingTotalJsGzipKb }, landing.inline).map(
    (failure) => `landing all islands: ${failure}`,
  ),
);

// Editor is a single client-only island plus its static imports.
const editorInitialJs = closure([...editor.islands, ...editor.renderers]);
failures.push(
  ...printRoute('editor initial', editorInitialJs, editor.css, {
    js: BUDGETS.editorInitialJsGzipKb,
    css: BUDGETS.editorInitialCssGzipKb,
  }, editor.inline).map((failure) => `editor initial: ${failure}`),
);

let largest = { fileName: '', bytes: 0 };
for (const chunk of report.chunks) {
  if (chunk.bytes > largest.bytes) largest = { fileName: chunk.fileName, bytes: chunk.bytes };
}
const largestKb = largest.bytes / 1024;
console.log(`largest chunk: ${largest.fileName} ${largestKb.toFixed(1)} KB raw (budget ${BUDGETS.largestChunkRawKb} KB)`);
if (largestKb > BUDGETS.largestChunkRawKb) {
  failures.push(`largest chunk ${largest.fileName} is ${largestKb.toFixed(1)} KB raw > budget ${BUDGETS.largestChunkRawKb} KB`);
}

if (failures.length > 0) {
  console.error('\nBundle size budget failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('\nAll bundle size budgets passed.');
