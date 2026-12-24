#!/usr/bin/env node
/**
 * Generates web/src/styles/tokens.css from tokens.json.
 *
 * tokens.json stays the single source of truth. The generated CSS exposes the
 * palette as raw custom properties and maps Dusk onto the shadcn semantic
 * variables used by Tailwind CSS v4 and the vendored beUI components.
 *
 * Usage:
 *   node scripts/build-tokens.mjs
 *   node scripts/build-tokens.mjs --check
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tokensPath = path.join(root, 'tokens.json');
const outPath = path.join(root, 'web', 'src', 'styles', 'tokens.css');

const tokens = JSON.parse(readFileSync(tokensPath, 'utf8'));
const dusk = tokens.themes?.dusk ?? {};
const paper = tokens.themes?.paper ?? {};
const heat = tokens.heat ?? {};

function required(value, label) {
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{3,8}$/.test(value)) {
    throw new Error(`tokens.json is missing a valid hex color for ${label}`);
  }
  return value.toUpperCase();
}

const d = {
  void: required(dusk.void, 'themes.dusk.void'),
  ink: required(dusk.ink, 'themes.dusk.ink'),
  dusk: required(dusk.dusk, 'themes.dusk.dusk'),
  plum: required(dusk.plum, 'themes.dusk.plum'),
  orchid: required(dusk.orchid, 'themes.dusk.orchid'),
  iris: required(dusk.iris, 'themes.dusk.iris'),
  lilac: required(dusk.lilac, 'themes.dusk.lilac'),
  mist: required(dusk.mist, 'themes.dusk.mist'),
  fog: required(dusk.fog, 'themes.dusk.fog'),
};

const p = {
  paper: required(paper.paper, 'themes.paper.paper'),
  cloud: required(paper.cloud, 'themes.paper.cloud'),
  line: required(paper.line, 'themes.paper.line'),
  graphite: required(paper.graphite, 'themes.paper.graphite'),
  haze: required(paper.haze, 'themes.paper.haze'),
  violet: required(paper.violet, 'themes.paper.violet'),
  'iris-lt': required(paper['iris-lt'], 'themes.paper.iris-lt'),
  lilac: required(paper.lilac, 'themes.paper.lilac'),
};

const duskHeat = Array.isArray(heat.dusk) ? heat.dusk : [];
const paperHeat = Array.isArray(heat.paper) ? heat.paper : [];
const radii = tokens.radii ?? {};
const typography = tokens.typography ?? {};

const lines = [
  '/*',
  ' * Generated from tokens.json by scripts/build-tokens.mjs. Do not edit by hand.',
  ' * Run `npm run tokens:build` after changing tokens.json.',
  ' */',
  '',
  ':root {',
  '  color-scheme: dark;',
  '',
  '  /* Dusk raw palette */',
  `  --nocturne-void: ${d.void};`,
  `  --nocturne-ink: ${d.ink};`,
  `  --nocturne-dusk: ${d.dusk};`,
  `  --nocturne-plum: ${d.plum};`,
  `  --nocturne-orchid: ${d.orchid};`,
  `  --nocturne-iris: ${d.iris};`,
  `  --nocturne-lilac: ${d.lilac};`,
  `  --nocturne-mist: ${d.mist};`,
  `  --nocturne-fog: ${d.fog};`,
  '',
  '  /* Dusk heatmap ramp */',
  ...duskHeat.map((color, index) => `  --nocturne-heat-dusk-${index}: ${String(color).toUpperCase()};`),
  '',
  '  /* Paper raw palette, scoped to card previews only */',
  `  --nocturne-paper: ${p.paper};`,
  `  --nocturne-cloud: ${p.cloud};`,
  `  --nocturne-line: ${p.line};`,
  `  --nocturne-graphite: ${p.graphite};`,
  `  --nocturne-haze: ${p.haze};`,
  `  --nocturne-violet: ${p.violet};`,
  `  --nocturne-iris-lt: ${p['iris-lt']};`,
  `  --nocturne-paper-lilac: ${p.lilac};`,
  '',
  '  /* Paper heatmap ramp */',
  ...paperHeat.map((color, index) => `  --nocturne-heat-paper-${index}: ${String(color).toUpperCase()};`),
  '',
  '  /* Dusk mapped to shadcn semantic tokens. The app chrome is Dusk only. */',
  `  --background: ${d.ink};`,
  `  --foreground: ${d.mist};`,
  `  --card: ${d.dusk};`,
  `  --card-foreground: ${d.mist};`,
  `  --popover: ${d.dusk};`,
  `  --popover-foreground: ${d.mist};`,
  `  --primary: ${d.iris};`,
  `  --primary-foreground: ${d.void};`,
  `  --secondary: ${d.plum};`,
  `  --secondary-foreground: ${d.mist};`,
  `  --muted: ${d.dusk};`,
  `  --muted-foreground: ${d.fog};`,
  `  --accent: ${d.orchid};`,
  `  --accent-foreground: ${d.mist};`,
  '  --destructive: #E08A96;',
  '  --destructive-foreground: #1F0A10;',
  '  --destructive-bg: #3A1822;',
  `  --border: ${d.plum};`,
  `  --input: ${d.plum};`,
  `  --ring: ${d.lilac};`,
  `  --radius: ${typeof radii.card === 'number' ? `${(radii.card / 16).toFixed(4)}rem` : '0.875rem'};`,
  '',
  '  /* Editor layout */',
  '  --topbar-height: 56px;',
  '  --left-panel-width: 288px;',
  '  --right-panel-width: 312px;',
  '  --timeline-height: 168px;',
  '',
  '  /* Typography */',
  `  --font-display-family: "${typography.display ?? 'Fraunces'}", Georgia, "Times New Roman", serif;`,
  `  --font-sans-family: "${typography.sans ?? 'Inter'}", system-ui, -apple-system, "Segoe UI", sans-serif;`,
  `  --font-mono-family: "${typography.mono ?? 'JetBrains Mono'}", ui-monospace, "SFMono-Regular", Menlo, monospace;`,
  '}',
  '',
  '/* Card-preview scope. Paper never restyles the app chrome. */',
  '[data-card-theme="paper"] {',
  `  --background: ${p.paper};`,
  `  --foreground: ${p.graphite};`,
  `  --card: ${p.cloud};`,
  `  --card-foreground: ${p.graphite};`,
  `  --muted: ${p.cloud};`,
  `  --muted-foreground: ${p.haze};`,
  `  --primary: ${p.violet};`,
  `  --primary-foreground: ${p.paper};`,
  `  --border: ${p.line};`,
  `  --ring: ${p['iris-lt']};`,
  '}',
  '',
];

const output = `${lines.join('\n')}`;
if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(outPath, 'utf8');
  } catch {
    // missing file is reported as stale below
  }
  if (current !== output) {
    console.error('web/src/styles/tokens.css is stale. Run `npm run tokens:build`.');
    process.exit(1);
  }
  console.log('tokens.css is up to date.');
} else {
  writeFileSync(outPath, output, 'utf8');
  console.log(`Wrote ${path.relative(root, outPath)}`);
}
