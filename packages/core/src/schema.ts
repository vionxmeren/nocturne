import { z } from 'zod';
import type { CardDoc } from './types.js';

const COLOR_RE = /^(?:[a-zA-Z][a-zA-Z0-9-]*|#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla)\([^);]*\))$/;
const EASING_RE = /^(?:linear|ease|ease-in|ease-out|ease-in-out|cubic-bezier\(\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*\))$/;

export const colorRefSchema = z.string().regex(COLOR_RE, 'Expected a token name or safe CSS color');
export const easingSchema = z.string().regex(EASING_RE, 'Expected a supported easing');

const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{3,8}$/, 'Expected a hex color');

const themeNameSchema = z.enum(['dusk', 'paper']);

export const themeConfigSchema = z.union([
  themeNameSchema,
  z.strictObject({
    preset: themeNameSchema.optional(),
    tokens: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9-]*$/), colorRefSchema).optional(),
  }),
]);

export const canvasPatternSchema = z.enum(['dot-grid', 'grain', 'staff', 'grid', 'diagonal', 'crosshatch', 'waves']);

export const canvasSchema = z.strictObject({
  width: z.number().min(64).max(4096),
  height: z.number().min(64).max(4096),
  background: z.string().regex(/^(?:bg|card|[a-zA-Z][a-zA-Z0-9-]*|#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla)\([^);]*\))$/).optional(),
  radius: z.number().min(0).max(200).optional(),
  pattern: canvasPatternSchema.optional(),
  patternOpacity: z.number().min(0.05).max(1).optional(),
});

export const keyframeSchema = z.strictObject({
  t: z.number().min(0).max(120),
  v: z.union([z.number().finite(), z.string().min(1).max(200)]),
  ease: easingSchema.optional(),
});

const propertySchema = z.enum(['opacity', 'x', 'y', 'scale', 'rotate', 'fill', 'countUp']);

export const motionTrackSchema = z
  .strictObject({
    property: propertySchema,
    keys: z.array(keyframeSchema).min(1).max(240),
    loop: z.boolean().optional(),
  })
  .superRefine((track, ctx) => {
    let previous = -1;
    for (let index = 0; index < track.keys.length; index += 1) {
      const key = track.keys[index]!;
      if (key.t < previous) {
        ctx.addIssue({ code: 'custom', path: ['keys', index, 't'], message: 'Keyframes must be ordered by time' });
      }
      previous = key.t;
      if (track.property === 'fill') {
        if (typeof key.v !== 'string' || !COLOR_RE.test(key.v)) {
          ctx.addIssue({ code: 'custom', path: ['keys', index, 'v'], message: 'Fill keyframes require a safe color string' });
        }
      } else if (typeof key.v !== 'number') {
        ctx.addIssue({ code: 'custom', path: ['keys', index, 'v'], message: `${track.property} keyframes require a number` });
      } else if (track.property === 'opacity' && (key.v < 0 || key.v > 1)) {
        ctx.addIssue({ code: 'custom', path: ['keys', index, 'v'], message: 'Opacity must be between 0 and 1' });
      } else if (track.property === 'scale' && key.v <= 0) {
        ctx.addIssue({ code: 'custom', path: ['keys', index, 'v'], message: 'Scale must be greater than 0' });
      }
    }
  });

export const motionPathPointSchema = z.strictObject({
  t: z.number().min(0).max(120),
  x: z.number().finite().min(-10000).max(10000),
  y: z.number().finite().min(-10000).max(10000),
  ease: easingSchema.optional(),
});

export const motionPathSchema = z
  .strictObject({
    points: z.array(motionPathPointSchema).min(2).max(60),
  })
  .superRefine((path, ctx) => {
    let previous = -1;
    for (let index = 0; index < path.points.length; index += 1) {
      const point = path.points[index]!;
      if (point.t < previous) {
        ctx.addIssue({ code: 'custom', path: ['points', index, 't'], message: 'Path points must be ordered by time' });
      }
      previous = point.t;
    }
  });

export const layerMotionSchema = z
  .strictObject({
    tracks: z.array(motionTrackSchema).max(12),
    path: motionPathSchema.optional(),
  })
  .superRefine((motion, ctx) => {
    if (motion.tracks.length === 0 && !motion.path) {
      ctx.addIssue({ code: 'custom', path: ['tracks'], message: 'Motion requires at least one track or a path' });
    }
  });

const layerBase = {
  id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/, 'Layer ids use letters, digits, dash or underscore'),
  x: z.number().finite(),
  y: z.number().finite(),
  w: z.number().positive().max(4096),
  h: z.number().positive().max(4096),
  z: z.number().int().min(-999).max(999).optional(),
  opacity: z.number().min(0).max(1).optional(),
  rotate: z.number().min(-360).max(360).optional(),
  bind: z.record(z.string().min(1), z.string().min(1)).optional(),
  motion: layerMotionSchema.optional(),
  parentId: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/, 'Parent ids use letters, digits, dash or underscore').optional(),
};

export const textPropsSchema = z.strictObject({
  text: z.string().max(2000),
  variant: z.enum(['heading', 'body', 'mono']).optional(),
  size: z.number().min(4).max(240).optional(),
  color: colorRefSchema.optional(),
  italic: z.boolean().optional(),
  align: z.enum(['start', 'middle', 'end']).optional(),
  weight: z.number().int().min(100).max(900).optional(),
  lineHeight: z.number().min(0.7).max(3).optional(),
  maxLines: z.number().int().min(1).max(30).optional(),
});

export const identityPropsSchema = z.strictObject({
  first: z.string().min(1).max(80),
  last: z.string().max(80).optional(),
  eyebrow: z.string().max(120).optional(),
  bio: z.string().max(600).optional(),
  handle: z.string().max(80).optional(),
  website: z.string().max(160).optional(),
  layout: z.enum(['inline', 'stacked']).optional(),
  size: z.number().min(12).max(200).optional(),
});

export const linesPropsSchema = z.strictObject({
  variant: canvasPatternSchema.optional(),
  seed: z.union([z.number().int(), z.string().max(120)]).optional(),
  count: z.number().int().min(1).max(400).optional(),
  opacity: z.number().min(0).max(1).optional(),
  color: colorRefSchema.optional(),
});

export const dividerPropsSchema = z.strictObject({
  label: z.string().max(80).optional(),
  color: colorRefSchema.optional(),
});

export const panelPropsSchema = z.strictObject({
  variant: z.enum(['outline', 'soft', 'solid']).optional(),
  eyebrow: z.string().max(120).optional(),
  title: z.string().max(160).optional(),
  caption: z.string().max(500).optional(),
  color: colorRefSchema.optional(),
  radius: z.number().min(0).max(120).optional(),
});

export const avatarPropsSchema = z.strictObject({
  asset: z.string().max(200000).optional(),
  mode: z.enum(['image', 'ascii']).optional(),
  shape: z.enum(['circle', 'squircle', 'square']).optional(),
  ring: z.boolean().optional(),
  statusDot: z.boolean().optional(),
  duotone: z.boolean().optional(),
  ascii: z.string().max(40000).optional(),
  asciiSize: z.number().min(2).max(60).optional(),
  color: colorRefSchema.optional(),
});

export const statPropsSchema = z.strictObject({
  value: z.union([z.number().finite(), z.string().max(60)]).optional(),
  suffix: z.string().max(20).optional(),
  prefix: z.string().max(20).optional(),
  eyebrow: z.string().max(80).optional(),
  caption: z.string().max(160).optional(),
  italic: z.string().max(80).optional(),
  color: colorRefSchema.optional(),
  size: z.number().min(6).max(200).optional(),
});

export const tilePropsSchema = z.strictObject({
  variant: z.enum(['solid', 'outline', 'soft']).optional(),
  index: z.string().max(12).optional(),
  label: z.string().max(80).optional(),
  value: z.union([z.number().finite(), z.string().max(60)]).optional(),
  suffix: z.string().max(20).optional(),
  blurb: z.string().max(240).optional(),
  color: colorRefSchema.optional(),
  arrow: z.boolean().optional(),
  radius: z.number().min(0).max(120).optional(),
});

const barDatumSchema = z.strictObject({
  label: z.string().max(40).optional(),
  value: z.number().finite().optional(),
  month: z.string().max(40).optional(),
  total: z.number().finite().optional(),
  partial: z.boolean().optional(),
});

export const barChartPropsSchema = z.strictObject({
  data: z.array(barDatumSchema).max(60).optional(),
  eyebrow: z.string().max(120).optional(),
  meta: z.string().max(120).optional(),
  color: colorRefSchema.optional(),
  highlightColor: colorRefSchema.optional(),
  showValues: z.boolean().optional(),
});

const heatmapDaySchema = z.strictObject({
  date: z.string().min(4).max(20),
  count: z.number().finite().min(0),
  level: z.number().int().min(0).max(5),
});

export const heatmapPropsSchema = z.strictObject({
  days: z.array(heatmapDaySchema).max(400).optional(),
  weeks: z.number().int().min(4).max(60).optional(),
  eyebrow: z.string().max(120).optional(),
  meta: z.string().max(120).optional(),
  showLegend: z.boolean().optional(),
  showMonths: z.boolean().optional(),
  color: colorRefSchema.optional(),
});

export const repoCardPropsSchema = z.strictObject({
  name: z.string().max(120).optional(),
  description: z.string().max(600).optional(),
  language: z.string().max(60).optional(),
  stars: z.union([z.number().finite(), z.string().max(20)]).optional(),
  forks: z.union([z.number().finite(), z.string().max(20)]).optional(),
  updated: z.string().max(40).optional(),
  color: colorRefSchema.optional(),
  variant: z.enum(['soft', 'outline']).optional(),
});

export const languageBarPropsSchema = z.strictObject({
  languages: z.array(z.strictObject({ name: z.string().max(60), pct: z.number().finite().min(0).max(100) })).max(20).optional(),
  showLegend: z.boolean().optional(),
  eyebrow: z.string().max(120).optional(),
});

const statsPanelDatumSchema = z.strictObject({
  month: z.string().max(40).optional(),
  label: z.string().max(40).optional(),
  total: z.number().finite().optional(),
  value: z.number().finite().optional(),
});

export const statsPanelPropsSchema = z.strictObject({
  eyebrow: z.string().max(120).optional(),
  title: z.string().max(160).optional(),
  streak: z.union([z.number().finite(), z.string().max(30)]).optional(),
  total: z.union([z.number().finite(), z.string().max(30)]).optional(),
  activeDays: z.union([z.number().finite(), z.string().max(30)]).optional(),
  bestDay: z.union([z.number().finite(), z.string().max(30)]).optional(),
  monthly: z.array(statsPanelDatumSchema).max(60).optional(),
  color: colorRefSchema.optional(),
});

export const sectionTitlePropsSchema = z.strictObject({
  title: z.string().min(1).max(160),
  accent: z.string().max(80).optional(),
  index: z.string().max(20).optional(),
  subtitle: z.string().max(160).optional(),
  align: z.enum(['start', 'center', 'end']).optional(),
  color: colorRefSchema.optional(),
});

export const badgePropsSchema = z.strictObject({
  label: z.string().max(120).optional(),
  dot: z.boolean().optional(),
  color: colorRefSchema.optional(),
  background: colorRefSchema.optional(),
});

export const iconNameSchema = z.enum(['star', 'heart', 'code', 'globe', 'mail', 'link', 'terminal', 'sparkles', 'briefcase', 'layers']);

export const shapePropsSchema = z.strictObject({
  kind: z.enum(['rect', 'ellipse', 'line', 'arrow']).optional(),
  fill: colorRefSchema.optional(),
  stroke: colorRefSchema.optional(),
  strokeWidth: z.number().min(0.5).max(24).optional(),
  radius: z.number().min(0).max(400).optional(),
  filled: z.boolean().optional(),
});

export const iconPropsSchema = z.strictObject({
  name: iconNameSchema.optional(),
  label: z.string().max(120).optional(),
  color: colorRefSchema.optional(),
  strokeWidth: z.number().min(0.5).max(8).optional(),
});

export const quotePropsSchema = z.strictObject({
  text: z.string().min(1).max(600),
  author: z.string().max(80).optional(),
  source: z.string().max(80).optional(),
  color: colorRefSchema.optional(),
  size: z.number().min(12).max(96).optional(),
});

export const sparklinePropsSchema = z.strictObject({
  values: z.array(z.number().finite()).max(240).optional(),
  eyebrow: z.string().max(120).optional(),
  meta: z.string().max(120).optional(),
  stroke: colorRefSchema.optional(),
  fill: colorRefSchema.optional(),
  strokeWidth: z.number().min(0.5).max(12).optional(),
  showDot: z.boolean().optional(),
});

export const progressPropsSchema = z.strictObject({
  label: z.string().max(80).optional(),
  value: z.number().finite().optional(),
  max: z.number().positive().finite().max(1000000000).optional(),
  suffix: z.string().max(20).optional(),
  color: colorRefSchema.optional(),
  track: colorRefSchema.optional(),
  showValue: z.boolean().optional(),
});

export const groupPropsSchema = z.strictObject({
  label: z.string().max(120).optional(),
  variant: z.enum(['plain', 'frame', 'panel']).optional(),
  color: colorRefSchema.optional(),
  radius: z.number().min(0).max(120).optional(),
});

const textLayerSchema = z.strictObject({ type: z.literal('text'), props: textPropsSchema, ...layerBase });
const identityLayerSchema = z.strictObject({ type: z.literal('identity'), props: identityPropsSchema, ...layerBase });
const linesLayerSchema = z.strictObject({ type: z.literal('lines'), props: linesPropsSchema, ...layerBase });
const dividerLayerSchema = z.strictObject({ type: z.literal('divider'), props: dividerPropsSchema, ...layerBase });
const panelLayerSchema = z.strictObject({ type: z.literal('panel'), props: panelPropsSchema, ...layerBase });
const avatarLayerSchema = z.strictObject({ type: z.literal('avatar'), props: avatarPropsSchema, ...layerBase });
const statLayerSchema = z.strictObject({ type: z.literal('stat'), props: statPropsSchema, ...layerBase });
const tileLayerSchema = z.strictObject({ type: z.literal('tile'), props: tilePropsSchema, ...layerBase });
const barChartLayerSchema = z.strictObject({ type: z.literal('bar-chart'), props: barChartPropsSchema, ...layerBase });
const heatmapLayerSchema = z.strictObject({ type: z.literal('heatmap'), props: heatmapPropsSchema, ...layerBase });
const repoCardLayerSchema = z.strictObject({ type: z.literal('repo-card'), props: repoCardPropsSchema, ...layerBase });
const languageBarLayerSchema = z.strictObject({ type: z.literal('language-bar'), props: languageBarPropsSchema, ...layerBase });
const statsPanelLayerSchema = z.strictObject({ type: z.literal('stats-panel'), props: statsPanelPropsSchema, ...layerBase });
const sectionTitleLayerSchema = z.strictObject({ type: z.literal('section-title'), props: sectionTitlePropsSchema, ...layerBase });
const badgeLayerSchema = z.strictObject({ type: z.literal('badge'), props: badgePropsSchema, ...layerBase });
const shapeLayerSchema = z.strictObject({ type: z.literal('shape'), props: shapePropsSchema, ...layerBase });
const iconLayerSchema = z.strictObject({ type: z.literal('icon'), props: iconPropsSchema, ...layerBase });
const quoteLayerSchema = z.strictObject({ type: z.literal('quote'), props: quotePropsSchema, ...layerBase });
const sparklineLayerSchema = z.strictObject({ type: z.literal('sparkline'), props: sparklinePropsSchema, ...layerBase });
const progressLayerSchema = z.strictObject({ type: z.literal('progress'), props: progressPropsSchema, ...layerBase });
const groupLayerSchema = z.strictObject({ type: z.literal('group'), props: groupPropsSchema, ...layerBase });

export const layerSchema = z.discriminatedUnion('type', [
  textLayerSchema,
  identityLayerSchema,
  linesLayerSchema,
  dividerLayerSchema,
  panelLayerSchema,
  avatarLayerSchema,
  statLayerSchema,
  tileLayerSchema,
  barChartLayerSchema,
  heatmapLayerSchema,
  repoCardLayerSchema,
  languageBarLayerSchema,
  statsPanelLayerSchema,
  sectionTitleLayerSchema,
  badgeLayerSchema,
  shapeLayerSchema,
  iconLayerSchema,
  quoteLayerSchema,
  sparklineLayerSchema,
  progressLayerSchema,
  groupLayerSchema,
]);

export const timelineSchema = z.strictObject({
  duration: z.number().min(0.1).max(120),
  loop: z.boolean().optional(),
});

export const exportSchema = z.strictObject({
  fonts: z.enum(['embedded', 'system']).optional(),
  themePair: z.boolean().optional(),
});

export const cardDocSchema = z
  .strictObject({
    version: z.literal(1),
    name: z.string().min(1).max(120),
    canvas: canvasSchema,
    theme: themeConfigSchema.optional(),
    timeline: timelineSchema.optional(),
    layers: z.array(layerSchema).max(120),
    data: z.record(z.string(), z.unknown()).optional(),
    assets: z.record(z.string(), z.string()).optional(),
    export: exportSchema.optional(),
  })
  .superRefine((doc, ctx) => {
    const ids = new Set<string>();
    for (let index = 0; index < doc.layers.length; index += 1) {
      const layer = doc.layers[index]!;
      if (ids.has(layer.id)) {
        ctx.addIssue({ code: 'custom', path: ['layers', index, 'id'], message: `Duplicate layer id: ${layer.id}` });
      }
      ids.add(layer.id);
      const parent = layer.parentId !== undefined ? doc.layers.find((candidate) => candidate.id === layer.parentId) : undefined;
      if (layer.parentId !== undefined) {
        if (layer.parentId === layer.id) {
          ctx.addIssue({ code: 'custom', path: ['layers', index, 'parentId'], message: 'A layer cannot be its own parent' });
        } else if (!parent) {
          ctx.addIssue({ code: 'custom', path: ['layers', index, 'parentId'], message: `Unknown parent layer: ${layer.parentId}` });
        } else if (parent.type !== 'group') {
          ctx.addIssue({ code: 'custom', path: ['layers', index, 'parentId'], message: `Parent layer must be a group: ${layer.parentId}` });
        } else {
          const visited = new Set<string>([layer.id]);
          let cursor: typeof layer | undefined = parent;
          let depth = 0;
          while (cursor) {
            if (visited.has(cursor.id)) {
              ctx.addIssue({ code: 'custom', path: ['layers', index, 'parentId'], message: `Group parent cycle at ${cursor.id}` });
              break;
            }
            visited.add(cursor.id);
            depth += 1;
            if (depth > 8) {
              ctx.addIssue({ code: 'custom', path: ['layers', index, 'parentId'], message: 'Group nesting depth exceeds 8' });
              break;
            }
            cursor = cursor.parentId !== undefined ? doc.layers.find((candidate) => candidate.id === cursor!.parentId) : undefined;
          }
        }
      }
      const duration = doc.timeline?.duration;
      if (layer.motion && duration !== undefined) {
        for (let trackIndex = 0; trackIndex < layer.motion.tracks.length; trackIndex += 1) {
          const track = layer.motion.tracks[trackIndex]!;
          for (let keyIndex = 0; keyIndex < track.keys.length; keyIndex += 1) {
            if (track.keys[keyIndex]!.t > duration) {
              ctx.addIssue({
                code: 'custom',
                path: ['layers', index, 'motion', 'tracks', trackIndex, 'keys', keyIndex, 't'],
                message: `Keyframe time exceeds timeline duration (${duration}s)`,
              });
            }
          }
        }
        if (layer.motion.path) {
          for (let pointIndex = 0; pointIndex < layer.motion.path.points.length; pointIndex += 1) {
            if (layer.motion.path.points[pointIndex]!.t > duration) {
              ctx.addIssue({
                code: 'custom',
                path: ['layers', index, 'motion', 'path', 'points', pointIndex, 't'],
                message: `Keyframe time exceeds timeline duration (${duration}s)`,
              });
            }
          }
        }
      }
    }
  });

export interface ValidationResult {
  success: boolean;
  doc?: CardDoc;
  issues: string[];
}

export function parseCardDoc(input: unknown): CardDoc {
  const result = cardDocSchema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`).join('; ');
    throw new Error(`Invalid CardDoc: ${details}`);
  }
  return result.data as CardDoc;
}

export function validateCardDoc(input: unknown): ValidationResult {
  const result = cardDocSchema.safeParse(input);
  if (result.success) return { success: true, doc: result.data as CardDoc, issues: [] };
  return {
    success: false,
    issues: result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`),
  };
}

export function isHexColor(value: string): boolean {
  return hexColorSchema.safeParse(value).success;
}

export type InferredCardDoc = z.infer<typeof cardDocSchema>;
export type InferredLayer = z.infer<typeof layerSchema>;
