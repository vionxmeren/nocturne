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

export const canvasSchema = z.strictObject({
  width: z.number().int().min(64).max(4096),
  height: z.number().int().min(64).max(4096),
  background: z.string().regex(/^(?:bg|card|[a-zA-Z][a-zA-Z0-9-]*|#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla)\([^);]*\))$/).optional(),
  radius: z.number().min(0).max(200).optional(),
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

export const layerMotionSchema = z.strictObject({
  tracks: z.array(motionTrackSchema).min(1).max(12),
});

const layerBase = {
  id: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/, 'Layer ids use letters, digits, dash or underscore'),
  x: z.number().finite(),
  y: z.number().finite(),
  w: z.number().positive().max(4096),
  h: z.number().positive().max(4096),
  z: z.number().int().min(-999).max(999).optional(),
  opacity: z.number().min(0).max(1).optional(),
  bind: z.record(z.string().min(1), z.string().min(1)).optional(),
  motion: layerMotionSchema.optional(),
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
});

export const linesPropsSchema = z.strictObject({
  variant: z.enum(['staff', 'dot-grid', 'grain']).optional(),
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

const textLayerSchema = z.strictObject({ type: z.literal('text'), props: textPropsSchema, ...layerBase });
const identityLayerSchema = z.strictObject({ type: z.literal('identity'), props: identityPropsSchema, ...layerBase });
const linesLayerSchema = z.strictObject({ type: z.literal('lines'), props: linesPropsSchema, ...layerBase });
const dividerLayerSchema = z.strictObject({ type: z.literal('divider'), props: dividerPropsSchema, ...layerBase });
const panelLayerSchema = z.strictObject({ type: z.literal('panel'), props: panelPropsSchema, ...layerBase });

export const layerSchema = z.discriminatedUnion('type', [
  textLayerSchema,
  identityLayerSchema,
  linesLayerSchema,
  dividerLayerSchema,
  panelLayerSchema,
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
