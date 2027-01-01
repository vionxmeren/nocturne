import type { GitHubSnapshot } from './data/calc.js';
import { createAsciiPortrait } from './data/fixtures.js';
import { createPrng } from './prng.js';
import {
  createActivityDoc,
  createEditorialDoc,
  createHeatmapDoc,
  createHeroDoc,
  createLanguagesDoc,
  createRepoDocs,
  createSectionTitleDocs,
  createStatsPanelDoc,
  createTileDocs,
} from './templates.js';
import type { CardDoc, Layer, StarterProject, ThemeName } from './types.js';

export type StarterTemplate = 'starter' | 'portrait' | 'editorial';
export type StarterDensity = 'compact' | 'comfortable';
export type StarterCardSet = 'compact' | 'essential' | 'full';

export interface StarterOptions {
  theme: ThemeName;
  density: StarterDensity;
  cardSet: StarterCardSet;
  template: StarterTemplate;
  /** Deterministic seed for the portrait, texture seeds and tile palette order. Default 1. */
  seed?: number;
  /** Optional safe data URI for the GitHub avatar, used by the portrait template. */
  avatarDataUrl?: string;
}

export const STARTER_TEMPLATES: StarterTemplate[] = ['starter', 'portrait', 'editorial'];
export const STARTER_DENSITIES: StarterDensity[] = ['compact', 'comfortable'];
export const STARTER_CARD_SETS: StarterCardSet[] = ['compact', 'essential', 'full'];

const DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const TILE_COLORS = ['accent', 'accentBright', 'quiet'] as const;

function cardSetDocs(cardSet: StarterCardSet, template: StarterTemplate, theme: ThemeName): CardDoc[] {
  const hero = template === 'editorial' ? createEditorialDoc() : createHeroDoc();
  const tiles = createTileDocs();
  const [darkTitle, lightTitle] = createSectionTitleDocs();
  const title = theme === 'paper' ? lightTitle! : darkTitle!;
  const activity = createActivityDoc();
  const heatmap = createHeatmapDoc();
  const repos = createRepoDocs().slice(0, 3);
  const stats = createStatsPanelDoc();
  const languages = createLanguagesDoc();

  // Card sets keep the same story as the starter profile: identity, key
  // metrics, contribution summary, activity, heatmap, then selected work.
  if (cardSet === 'compact') return [hero, ...tiles, stats, activity];
  if (cardSet === 'essential') return [hero, ...tiles, title, ...repos, stats];
  return [hero, ...tiles, stats, activity, heatmap, title, ...repos, languages];
}

function cleanLayerProps(layer: Layer, updater: (props: Record<string, unknown>) => Record<string, unknown> | void): void {
  const current = { ...(layer.props as Record<string, unknown>) };
  const next = updater(current);
  (layer as unknown as { props: Record<string, unknown> }).props = next ?? current;
}

/**
 * Builds a starter card stack from a GitHub snapshot. The output is pure and
 * deterministic for a given snapshot, options and seed. Content stays bound
 * to `github.*` paths so the same snapshot powers previews and exports.
 */
export function generateStarterProject(snapshot: GitHubSnapshot, options: StarterOptions): StarterProject {
  const seed = Number.isFinite(options.seed) ? Math.max(0, Math.trunc(options.seed ?? 1)) : 1;
  const user = snapshot.user;
  const login = user.login || 'github';
  const displayName = (user.name || login).trim() || login;
  const nameParts = displayName.split(/\s+/);
  const hasLastName = nameParts.length > 1;
  const lastName = hasLastName ? nameParts[nameParts.length - 1]! : '';
  const firstName = hasLastName ? nameParts.slice(0, -1).join(' ') : displayName;
  const bio = typeof user.bio === 'string' ? user.bio.trim().slice(0, 600) : '';
  const prng = createPrng(`nocturne-starter:${login}:${seed}:${options.template}:${options.theme}:${options.cardSet}:${options.density}`);
  const cards = cardSetDocs(options.cardSet, options.template, options.theme);
  const tileShift = Math.floor(prng() * TILE_COLORS.length);
  const avatar = options.avatarDataUrl && DATA_IMAGE_RE.test(options.avatarDataUrl) ? options.avatarDataUrl : undefined;
  const portrait = createAsciiPortrait(`nocturne:${login}:${seed}`, 40, 24);

  cards.forEach((card, cardIndex) => {
    let repoIndex = 0;
    let tileIndex = 0;
    for (const layer of card.layers) {
      if (layer.type === 'identity') {
        cleanLayerProps(layer, (props) => {
          const next: Record<string, unknown> = {
            ...props,
            first: firstName,
            eyebrow: [user.location, user.company].filter((part) => typeof part === 'string' && part.trim()).join(' · ') || 'GitHub',
            bio: bio || props.bio || 'GitHub profile',
            handle: login,
            website: user.blog || props.website || '',
          };
          if (hasLastName) next.last = lastName;
          else delete next.last;
          return next;
        });
      } else if (layer.type === 'quote') {
        if (bio) {
          cleanLayerProps(layer, (props) => ({ ...props, text: bio }));
        }
      } else if (layer.type === 'avatar') {
        if (options.template === 'portrait' && avatar) {
          cleanLayerProps(layer, (props) => {
            const next: Record<string, unknown> = { ...props, mode: 'image', asset: 'avatar', ring: true, statusDot: true, duotone: false };
            delete next.ascii;
            return next;
          });
          card.assets = { ...(card.assets ?? {}), avatar };
        } else if (options.template !== 'portrait' || !avatar) {
          cleanLayerProps(layer, () => ({ ...(layer.props as Record<string, unknown>), mode: 'ascii', ascii: portrait, color: 'accentBright' }));
        }
      } else if (layer.type === 'tile') {
        const color = TILE_COLORS[(tileIndex + tileShift) % TILE_COLORS.length]!;
        tileIndex += 1;
        const variant = (layer.props as { variant?: string }).variant ?? 'solid';
        const coversCanvas = layer.x === 0 && layer.y === 0 && layer.w === card.canvas.width && layer.h === card.canvas.height;
        if (coversCanvas && variant === 'solid') card.canvas.background = color;
        cleanLayerProps(layer, (props) => ({ ...props, color }));
      } else if (layer.type === 'repo-card') {
        const repo = snapshot.repos[repoIndex];
        repoIndex += 1;
        cleanLayerProps(layer, (props) => ({
          ...props,
          name: repo?.name ?? `repo-${repoIndex}`,
          description: repo?.description || 'No description yet.',
          language: repo?.language ?? 'Code',
          stars: repo?.stars ?? 0,
          forks: repo?.forks ?? 0,
          updated: repo?.pushedAt ? repo.pushedAt.slice(0, 10) : '',
        }));
      } else if (layer.type === 'lines') {
        cleanLayerProps(layer, (props) => {
          const baseCount = typeof props.count === 'number' ? props.count : 5;
          const multiplier = options.density === 'compact' ? 0.65 : options.density === 'comfortable' ? 1.2 : 1;
          return {
            ...props,
            seed: `${login}:${seed}:${cardIndex}:${layer.id}`,
            count: Math.max(1, Math.min(400, Math.round(baseCount * multiplier))),
          };
        });
      }
    }

    // Density controls bottom breathing room: compact trims empty space while
    // comfortable adds a small air gap. Content height is never cut.
    const contentBottom = card.layers.reduce((max, layer) => Math.max(max, layer.y + layer.h), 0);
    const baseHeight = card.canvas.height;
    if (options.density === 'compact') {
      card.canvas.height = Math.max(64, Math.min(baseHeight, Math.round(contentBottom + 10)));
    } else {
      card.canvas.height = Math.max(64, Math.round(Math.max(baseHeight, contentBottom) + 12));
    }
  });

  const name =
    options.template === 'editorial' ? 'Editorial starter' : options.template === 'portrait' ? 'Portrait starter' : 'Starter profile';

  return { version: 1, name, theme: options.theme, cards };
}
