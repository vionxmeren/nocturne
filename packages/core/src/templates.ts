import { DEMO_ASCII } from './data/fixtures.js';
import type { CardDoc, Layer, LayerMotion, StarterProject, ThemeName } from './types.js';

const EASE_OUT = 'ease-out' as const;
const SPRING = 'cubic-bezier(0.2, 0.8, 0.2, 1)' as const;

function fade(delay: number, duration: number): LayerMotion {
  return { tracks: [{ property: 'opacity', keys: [{ t: delay, v: 0, ease: EASE_OUT }, { t: delay + duration, v: 1 }] }] };
}

function rise(delay: number, duration: number, distance = 14): LayerMotion {
  return {
    tracks: [
      { property: 'opacity', keys: [{ t: delay, v: 0, ease: EASE_OUT }, { t: delay + duration, v: 1 }] },
      { property: 'y', keys: [{ t: delay, v: distance, ease: EASE_OUT }, { t: delay + duration, v: 0 }] },
    ],
  };
}

function tileIn(delay: number, duration = 0.9): LayerMotion {
  return {
    tracks: [
      { property: 'opacity', keys: [{ t: delay, v: 0, ease: SPRING }, { t: delay + duration * 0.7, v: 1 }] },
      { property: 'y', keys: [{ t: delay, v: 22, ease: SPRING }, { t: delay + duration, v: 0 }] },
      { property: 'scale', keys: [{ t: delay, v: 0.92, ease: SPRING }, { t: delay + duration, v: 1 }] },
    ],
  };
}

function card(name: string, width: number, height: number, layers: Layer[], options: { background?: string; radius?: number; timeline?: CardDoc['timeline']; theme?: CardDoc['theme'] } = {}): CardDoc {
  const doc: CardDoc = {
    version: 1,
    name,
    canvas: { width, height, background: options.background ?? 'card', radius: options.radius ?? 14 },
    timeline: options.timeline ?? { duration: 5.2, loop: false },
    layers,
  };
  if (options.theme) doc.theme = options.theme;
  return doc;
}

/** Crisp 1 px hairline drawn as a line shape. `y` is the line center. */
function hairline(
  id: string,
  x: number,
  y: number,
  width: number,
  color = 'rule',
  motion?: LayerMotion,
  opacity?: number,
  parentId?: string,
): Layer {
  return {
    id,
    type: 'shape',
    x,
    y: y - 1,
    w: width,
    h: 2,
    ...(opacity !== undefined ? { opacity } : {}),
    ...(parentId ? { parentId } : {}),
    props: { kind: 'line', stroke: color, strokeWidth: 1 },
    ...(motion ? { motion } : {}),
  };
}

/** Vertical 1 px hairline drawn as a filled rect. `x` is the left edge. */
function vhairline(id: string, x: number, y: number, height: number, color = 'rule', motion?: LayerMotion): Layer {
  return {
    id,
    type: 'shape',
    x,
    y,
    w: 1,
    h: height,
    props: { kind: 'rect', fill: color, stroke: color, strokeWidth: 0.5, radius: 0, filled: true },
    ...(motion ? { motion } : {}),
  };
}

/** Flat filled rectangle used for fields, bands and crop marks. */
function block(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  options: { radius?: number; opacity?: number; z?: number; motion?: LayerMotion; stroke?: string; strokeWidth?: number; parentId?: string } = {},
): Layer {
  return {
    id,
    type: 'shape',
    x,
    y,
    w,
    h,
    ...(options.z !== undefined ? { z: options.z } : {}),
    ...(options.opacity !== undefined ? { opacity: options.opacity } : {}),
    ...(options.parentId ? { parentId: options.parentId } : {}),
    props: {
      kind: 'rect',
      fill,
      stroke: options.stroke ?? fill,
      strokeWidth: options.strokeWidth ?? 0.5,
      radius: options.radius ?? 0,
      filled: true,
    },
    ...(options.motion ? { motion: options.motion } : {}),
  };
}

export function createHeroDoc(): CardDoc {
  // Magazine cover: a stacked serif masthead on the left, a full-bleed accent
  // field on the right carrying the portrait in type, and one hairline foot.
  return card('hero', 880, 432, [
    {
      id: 'cover-field',
      type: 'group',
      x: 592,
      y: 0,
      w: 288,
      h: 432,
      props: { variant: 'plain' },
      motion: {
        tracks: [
          { property: 'opacity', keys: [{ t: 0.05, v: 0, ease: EASE_OUT }, { t: 0.45, v: 1 }] },
          { property: 'x', keys: [{ t: 0.05, v: 30, ease: SPRING }, { t: 0.8, v: 0 }] },
        ],
      },
    },
    block('field', 592, 0, 288, 432, 'accent', { parentId: 'cover-field' }),
    {
      id: 'portrait',
      type: 'avatar',
      x: 592,
      y: 36,
      w: 288,
      h: 360,
      parentId: 'cover-field',
      props: { mode: 'ascii', ascii: DEMO_ASCII, color: 'onAccent' },
    },
    {
      id: 'field-top',
      type: 'text',
      x: 612,
      y: 16,
      w: 248,
      h: 14,
      parentId: 'cover-field',
      props: { text: 'PORTRAIT / 01', variant: 'mono', size: 10, color: 'onAccent' },
    },
    {
      id: 'field-mark',
      type: 'icon',
      x: 832,
      y: 14,
      w: 16,
      h: 16,
      parentId: 'cover-field',
      props: { name: 'sparkles', color: 'onAccent' },
    },
    {
      id: 'identity',
      type: 'identity',
      x: 48,
      y: 56,
      w: 500,
      h: 324,
      props: {
        first: 'Ada',
        last: 'Lovelace',
        eyebrow: 'Engineer · London',
        bio: 'Builds small systems with clear edges. Writes about type.',
        handle: 'ada',
        website: 'ada.example',
        layout: 'stacked',
      },
      bind: { first: 'github.user.name', bio: 'github.user.bio', handle: 'github.user.login' },
      motion: rise(0, 0.65, 16),
    },
    hairline('rule', 48, 388, 500, 'rule'),
    {
      id: 'tagline',
      type: 'text',
      x: 48,
      y: 398,
      w: 330,
      h: 24,
      props: { text: 'Cards that compose themselves.', variant: 'heading', size: 22, italic: true, color: 'accent', maxLines: 1 },
    },
    {
      id: 'badge',
      type: 'badge',
      x: 388,
      y: 395,
      w: 160,
      h: 30,
      props: { label: 'Open source', dot: true },
      bind: { label: 'github.user.company' },
    },
  ], { radius: 0, timeline: { duration: 3.4, loop: false } });
}

export function createTileDocs(): CardDoc[] {
  // The metric triptych: three flat poster tiles with a shared grid (index,
  // serif label, oversized value, hairline and blurb) and stepped tones.
  const make = (name: string, index: string, label: string, valuePath: string, suffix: string, blurb: string, color: string, delay: number): CardDoc =>
    card(name, 293.333, 222, [
      {
        id: 'tile',
        type: 'tile',
        x: 0,
        y: 0,
        w: 293.333,
        h: 222,
        z: 1,
        props: { variant: 'solid', index, label, value: 0, suffix, blurb, color, arrow: true, radius: 0 },
        bind: { value: valuePath },
        motion: tileIn(delay, 1.0),
      },
    ], { background: color, radius: 0, timeline: { duration: 3.0, loop: false } });

  return [
    make('build', '01', 'Repositories', 'github.totals.publicRepos', '', 'Public repositories maintained.', 'accent', 0),
    make('brand', '02', 'Stars', 'github.totals.stars', '+', 'Across public repositories.', 'surfaceRaised', 0.1),
    make('learn', '03', 'Followers', 'github.totals.followers', '', 'People following the work.', 'quiet', 0.2),
  ];
}

export function createActivityDoc(): CardDoc {
  // Editorial data page: accent spine, one dominant total with two quiet
  // supporting figures on the left, and a calm hairline bar chart on the right.
  return card('activity', 880, 352, [
    block('spine', 0, 0, 10, 352, 'accent', { motion: fade(0, 0.45) }),
    {
      id: 'eyebrow',
      type: 'text',
      x: 44,
      y: 36,
      w: 240,
      h: 16,
      props: { text: 'CONTRIBUTION ACTIVITY', variant: 'mono', size: 10, color: 'accent' },
      motion: fade(0, 0.4),
    },
    {
      id: 'total',
      type: 'stat',
      x: 44,
      y: 68,
      w: 240,
      h: 100,
      props: { value: 0, size: 96, color: 'text' },
      bind: { value: 'github.contributions.total' },
      motion: rise(0.05, 0.55, 14),
    },
    {
      id: 'total-label',
      type: 'text',
      x: 44,
      y: 166,
      w: 240,
      h: 28,
      props: { text: 'Contributions', variant: 'heading', size: 22, italic: true, color: 'accent' },
      motion: fade(0.2, 0.4),
    },
    hairline('rule', 44, 208, 240, 'rule', fade(0.2, 0.45)),
    {
      id: 'streak',
      type: 'stat',
      x: 44,
      y: 222,
      w: 108,
      h: 86,
      props: { eyebrow: 'Current streak', value: 0, suffix: 'd', size: 36 },
      bind: { value: 'github.contributions.currentStreak' },
      motion: rise(0.25, 0.5, 8),
    },
    vhairline('tick', 172, 228, 70, 'rule'),
    {
      id: 'best',
      type: 'stat',
      x: 190,
      y: 222,
      w: 106,
      h: 86,
      props: { eyebrow: 'Best day', value: 0, size: 36, caption: '' },
      bind: { value: 'github.contributions.bestDay.count', caption: 'github.contributions.bestDay.date' },
      motion: rise(0.32, 0.5, 8),
    },
    vhairline('divider', 312, 36, 280, 'rule'),
    {
      id: 'chart-label',
      type: 'text',
      x: 340,
      y: 36,
      w: 240,
      h: 16,
      props: { text: 'MONTHLY TOTAL', variant: 'mono', size: 10, color: 'muted' },
      motion: fade(0.12, 0.4),
    },
    {
      id: 'bars',
      type: 'bar-chart',
      x: 340,
      y: 58,
      w: 496,
      h: 268,
      props: { showValues: true, color: 'accent', highlightColor: 'accentBright' },
      bind: { data: 'github.contributions.monthly' },
      motion: fade(0.12, 0.5),
    },
  ], { radius: 0, timeline: { duration: 3.2, loop: false } });
}

export function createHeatmapDoc(): CardDoc {
  // Printed annual plate: header rule, centered square calendar grid with a
  // minimal weekday axis, a chart baseline and a bottom-right legend.
  return card('heatmap', 880, 232, [
    {
      id: 'calendar',
      type: 'heatmap',
      x: 0,
      y: 0,
      w: 880,
      h: 232,
      props: { weeks: 52, eyebrow: 'Contributions', meta: 'Last 12 months', showLegend: true, showMonths: true },
      bind: { days: 'github.contributions.days' },
      motion: fade(0.08, 0.5),
    },
  ], { radius: 0, timeline: { duration: 3.2, loop: false } });
}

export function createRepoDocs(): CardDoc[] {
  return Array.from({ length: 6 }, (_, index) => {
    const slot = index + 1;
    return card(`repo-${slot}`, 293.333, 168, [
      {
        id: 'repo',
        type: 'repo-card',
        x: 0,
        y: 0,
        w: 293.333,
        h: 168,
        props: { name: 'repository', description: '', language: 'TypeScript', stars: 0, forks: 0, variant: 'soft' },
        bind: {
          name: `github.repos.${index}.name`,
          description: `github.repos.${index}.description`,
          language: `github.repos.${index}.language`,
          stars: `github.repos.${index}.stars`,
          forks: `github.repos.${index}.forks`,
        },
        motion: rise(index * 0.06, 0.55, 12),
      },
    ], { radius: 0, timeline: { duration: 3.0, loop: false } });
  });
}

export function createSectionTitleDocs(): CardDoc[] {
  const make = (theme: ThemeName, name: string): CardDoc =>
    card(name, 880, 64, [
      {
        id: 'title',
        type: 'section-title',
        x: 44,
        y: 0,
        w: 792,
        h: 64,
        props: { title: 'Selected', accent: 'work', index: '01', subtitle: 'Projects', align: 'start' },
        motion: rise(0, 0.55, 8),
      },
    ], { radius: 0, theme: { preset: theme }, timeline: { duration: 2.2, loop: false } });
  return [make('dusk', 'title-dark'), make('paper', 'title-light')];
}

export function createEditorialDoc(): CardDoc {
  // Magazine feature spread: an oversized two-part serif statement on the
  // left, a hairline column divider, and a grained right column whose quote
  // and opaque version panel sit above the texture.
  return card('editorial', 880, 432, [
    { id: 'grain', type: 'lines', x: 596, y: 0, w: 284, h: 432, z: 0, props: { variant: 'grain', count: 170, opacity: 0.34, color: 'dot', seed: 'editorial' }, motion: fade(0, 0.7) },
    {
      id: 'eyebrow',
      type: 'text',
      x: 48,
      y: 40,
      w: 420,
      h: 18,
      z: 2,
      props: { text: 'FIELD NOTES', variant: 'mono', size: 10.5, color: 'accent' },
      motion: fade(0, 0.4),
    },
    {
      id: 'statement',
      type: 'text',
      x: 48,
      y: 66,
      w: 516,
      h: 70,
      z: 2,
      props: { text: 'Quiet systems,', variant: 'heading', size: 68, lineHeight: 1.02, maxLines: 1 },
      motion: rise(0.05, 0.65, 16),
    },
    {
      id: 'statement-accent',
      type: 'text',
      x: 48,
      y: 134,
      w: 516,
      h: 142,
      z: 2,
      props: { text: 'composed with care.', variant: 'heading', size: 68, lineHeight: 1.02, italic: true, color: 'accent', maxLines: 2 },
      motion: rise(0.18, 0.65, 12),
    },
    { id: 'divider', type: 'divider', x: 48, y: 286, w: 516, h: 2, z: 2, props: {}, motion: fade(0.32, 0.45) },
    {
      id: 'body',
      type: 'text',
      x: 48,
      y: 300,
      w: 516,
      h: 50,
      z: 2,
      props: {
        text: 'A small engine that keeps type, spacing and motion in one document. Write it once, render it anywhere.',
        variant: 'body',
        size: 16,
        color: 'muted',
        maxLines: 2,
      },
      motion: rise(0.4, 0.5, 8),
    },
    {
      id: 'badge',
      type: 'badge',
      x: 48,
      y: 372,
      w: 132,
      h: 30,
      z: 2,
      props: { label: 'Editorial', dot: true },
      motion: fade(0.55, 0.35),
    },
    vhairline('column-rule', 592, 40, 352, 'rule', fade(0.2, 0.5)),
    {
      id: 'pull-quote',
      type: 'quote',
      x: 616,
      y: 44,
      w: 220,
      h: 184,
      z: 2,
      props: { text: 'Type, spacing and motion in one document.', author: 'Nocturne', source: 'Field notes', size: 21 },
      bind: { author: 'github.user.name', source: 'github.user.login' },
      motion: fade(0.22, 0.55),
    },
    {
      id: 'side-panel',
      type: 'panel',
      x: 616,
      y: 252,
      w: 220,
      h: 148,
      z: 2,
      props: { variant: 'soft', eyebrow: 'Version', title: 'v1.0.0', caption: 'Nocturne field notes', radius: 16 },
      motion: {
        tracks: [{ property: 'opacity', keys: [{ t: 0.45, v: 0, ease: EASE_OUT }, { t: 1.05, v: 1 }] }],
        path: {
          points: [
            { t: 0.45, x: 0, y: 12, ease: 'cubic-bezier(0.16, 1, 0.3, 1)' },
            { t: 1.15, x: 0, y: 0 },
          ],
        },
      },
    },
  ], { radius: 0, timeline: { duration: 3.6, loop: false } });
}

export function createStatsPanelDoc(): CardDoc {
  // Magazine infographic: one dominant total over hairline stat columns, then
  // a monthly momentum sparkline and an active days goal bar under a tick rule.
  return card('stats-panel', 880, 340, [
    {
      id: 'stats',
      type: 'stats-panel',
      x: 0,
      y: 0,
      w: 880,
      h: 196,
      props: { eyebrow: 'Contributions', title: 'Contribution summary', streak: 0, total: 0, activeDays: 0, bestDay: 0 },
      bind: {
        streak: 'github.contributions.currentStreak',
        total: 'github.contributions.total',
        activeDays: 'github.contributions.activeDays',
        bestDay: 'github.contributions.bestDay.count',
      },
      motion: rise(0, 0.55, 12),
    },
    {
      id: 'momentum',
      type: 'sparkline',
      x: 44,
      y: 218,
      w: 436,
      h: 92,
      props: {
        eyebrow: 'Monthly momentum',
        meta: 'Last 12 months',
        values: [3, 5, 4, 8, 6, 9, 7, 11, 9, 12, 10, 14],
        showDot: true,
      },
      bind: { values: 'github.contributions.monthly' },
      motion: fade(0.2, 0.5),
    },
    vhairline('tick', 528, 214, 92, 'rule', fade(0.2, 0.45)),
    {
      id: 'active-progress',
      type: 'progress',
      x: 556,
      y: 244,
      w: 280,
      h: 40,
      props: { label: 'Active days goal', value: 0, max: 365, showValue: true },
      bind: { value: 'github.contributions.activeDays' },
      motion: fade(0.3, 0.5),
    },
    {
      id: 'active-note',
      type: 'text',
      x: 556,
      y: 292,
      w: 280,
      h: 34,
      props: { text: 'Days with at least one contribution.', variant: 'body', size: 12.5, color: 'muted', maxLines: 2 },
      motion: fade(0.36, 0.45),
    },
  ], { radius: 0, timeline: { duration: 3.2, loop: false } });
}

export function createAsciiPortraitDoc(): CardDoc {
  // Typographic poster: a left accent plate carries the halftone portrait in
  // type with plate marks, while the right column stacks a 96 px serif name
  // over a hairline rule, bio and footer.
  return card('ascii-portrait', 880, 432, [
    {
      id: 'portrait-panel',
      type: 'group',
      x: 0,
      y: 0,
      w: 412,
      h: 432,
      props: { variant: 'plain' },
      motion: {
        tracks: [
          { property: 'opacity', keys: [{ t: 0.04, v: 0, ease: EASE_OUT }, { t: 0.42, v: 1 }] },
          { property: 'x', keys: [{ t: 0.04, v: -28, ease: SPRING }, { t: 0.78, v: 0 }] },
        ],
      },
    },
    block('field', 0, 0, 412, 432, 'accent', { parentId: 'portrait-panel' }),
    {
      id: 'portrait',
      type: 'avatar',
      x: 28,
      y: 32,
      w: 356,
      h: 368,
      parentId: 'portrait-panel',
      props: { mode: 'ascii', ascii: DEMO_ASCII, color: 'onAccent' },
    },
    {
      id: 'plate-top',
      type: 'text',
      x: 28,
      y: 14,
      w: 356,
      h: 14,
      parentId: 'portrait-panel',
      props: { text: 'FIG. 01', variant: 'mono', size: 10, color: 'onAccent' },
    },
    {
      id: 'plate-bottom',
      type: 'text',
      x: 28,
      y: 410,
      w: 356,
      h: 14,
      parentId: 'portrait-panel',
      props: { text: 'HALFTONE IN MONOSPACE', variant: 'mono', size: 10, color: 'onAccent' },
    },
    {
      id: 'identity',
      type: 'identity',
      x: 448,
      y: 44,
      w: 388,
      h: 348,
      props: {
        first: 'Ada',
        last: 'Lovelace',
        eyebrow: 'Profile in type',
        bio: 'Builds small systems with clear edges. Drawn from a block of monospace text.',
        handle: 'ada',
        website: 'ada.example',
        layout: 'stacked',
        size: 96,
      },
      bind: { first: 'github.user.name', handle: 'github.user.login', bio: 'github.user.bio' },
      motion: rise(0.06, 0.65, 14),
    },
    hairline('rule', 448, 350, 388, 'rule', fade(0.32, 0.45)),
  ], { radius: 0, timeline: { duration: 3.2, loop: false } });
}

export function createLanguagesDoc(): CardDoc {
  // Designed data line: accent spine, serif title with a mono kicker, flat
  // segmented bar with ticks and a percent-first legend under each segment.
  return card('languages', 880, 168, [
    block('spine', 0, 0, 10, 168, 'accent', { motion: fade(0, 0.4) }),
    {
      id: 'kicker',
      type: 'text',
      x: 520,
      y: 30,
      w: 316,
      h: 14,
      props: { text: 'LANGUAGES BY SHARE', variant: 'mono', size: 10, color: 'accent', align: 'end' },
      motion: fade(0.05, 0.4),
    },
    {
      id: 'bar',
      type: 'language-bar',
      x: 44,
      y: 0,
      w: 792,
      h: 168,
      props: { showLegend: true, eyebrow: 'Language mix' },
      bind: { languages: 'github.languages' },
      motion: rise(0.05, 0.6, 10),
    },
  ], { radius: 0, timeline: { duration: 2.8, loop: false } });
}

export function createBlankDoc(): CardDoc {
  return card('blank', 880, 300, [], { timeline: { duration: 2.0, loop: false } });
}

export function createStarterProfileCards(): CardDoc[] {
  const [title] = createSectionTitleDocs();
  const repos = createRepoDocs().slice(0, 3);
  // Narrative order: identity, key metrics, contribution summary, activity
  // and heatmap, then the selected work divider and repository cards.
  return [
    createHeroDoc(),
    ...createTileDocs(),
    createStatsPanelDoc(),
    createActivityDoc(),
    createHeatmapDoc(),
    title!,
    ...repos,
  ];
}

export function createStarterProfileProject(): StarterProject {
  return { version: 1, name: 'starter-profile', theme: 'dusk', cards: createStarterProfileCards() };
}

export interface TemplateEntry {
  id: string;
  name: string;
  category: string;
  build: () => CardDoc[];
}

export const TEMPLATES: TemplateEntry[] = [
  { id: 'starter-profile', name: 'Starter profile', category: 'profile', build: createStarterProfileCards },
  { id: 'hero', name: 'Hero', category: 'profile', build: () => [createHeroDoc()] },
  { id: 'build', name: 'Repositories tile', category: 'tiles', build: () => [createTileDocs()[0]!] },
  { id: 'brand', name: 'Stars tile', category: 'tiles', build: () => [createTileDocs()[1]!] },
  { id: 'learn', name: 'Followers tile', category: 'tiles', build: () => [createTileDocs()[2]!] },
  { id: 'activity', name: 'Activity chart', category: 'stats', build: () => [createActivityDoc()] },
  { id: 'heatmap', name: 'Contribution heatmap', category: 'stats', build: () => [createHeatmapDoc()] },
  { id: 'repo-data-analytics-core', name: 'Repo card', category: 'repos', build: () => [createRepoDocs()[0]!] },
  { id: 'title-dark', name: 'Section title dark', category: 'titles', build: () => [createSectionTitleDocs()[0]!] },
  { id: 'title-light', name: 'Section title light', category: 'titles', build: () => [createSectionTitleDocs()[1]!] },
  { id: 'editorial', name: 'Editorial', category: 'profile', build: () => [createEditorialDoc()] },
  { id: 'stats-panel', name: 'Stats panel', category: 'stats', build: () => [createStatsPanelDoc()] },
  { id: 'ascii-portrait', name: 'ASCII portrait', category: 'profile', build: () => [createAsciiPortraitDoc()] },
  { id: 'languages', name: 'Language mix', category: 'stats', build: () => [createLanguagesDoc()] },
  { id: 'blank', name: 'Blank', category: 'utility', build: () => [createBlankDoc()] },
];
