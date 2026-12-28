import { formatNumber } from './text.js';
import type { Easing, Keyframe, LayerMotion, MotionPath, MotionProperty, MotionTrack } from './types.js';

export type CssMotionProperty = Exclude<MotionProperty, 'countUp'>;
export type MotionWrapperProperty = CssMotionProperty | 'path';

export interface MotionCompileOptions {
  duration: number;
  loop: boolean;
  static?: boolean;
  prefix: string;
  layerId: string;
  resolveColor?: (value: string) => string;
  /** Layer box size used to keep scale and rotate origins stable around the layer center. */
  width?: number;
  height?: number;
}

export interface CompiledMotionTrack {
  property: MotionWrapperProperty;
  animationName: string;
  className: string;
  baseStyle: string;
  css: string;
}

export interface CountUpFrame {
  t: number;
  v: number;
}

export interface CountUpCompilation {
  frames: CountUpFrame[];
  finalValue: number;
  smil: string;
}

export interface CompiledMotion {
  css: string;
  wrappers: CompiledMotionTrack[];
  countUp?: CountUpCompilation;
}

const WRAPPER_ORDER: CssMotionProperty[] = ['fill', 'opacity', 'x', 'y', 'scale', 'rotate'];
const FULL_WRAPPER_ORDER: MotionWrapperProperty[] = ['fill', 'opacity', 'x', 'y', 'path', 'scale', 'rotate'];

function parseCubicBezier(easing: Easing): [number, number, number, number] | null {
  if (easing === 'ease') return [0.25, 0.1, 0.25, 1];
  if (easing === 'ease-in') return [0.42, 0, 1, 1];
  if (easing === 'ease-out') return [0, 0, 0.58, 1];
  if (easing === 'ease-in-out') return [0.42, 0, 0.58, 1];
  if (easing === 'linear') return null;
  const match = /^cubic-bezier\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/.exec(easing);
  if (!match) return null;
  return [match[1]!, match[2]!, match[3]!, match[4]!].map((part) => Number(part.trim())) as [number, number, number, number];
}

function cubicValue(t: number, p1: number, p2: number): number {
  const mt = 1 - t;
  return 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t;
}

export function applyEasing(easing: Easing | undefined, progress: number): number {
  const x = Math.min(1, Math.max(0, progress));
  if (!easing || easing === 'linear') return x;
  const curve = parseCubicBezier(easing);
  if (!curve) return x;
  const [p1x, p1y, p2x, p2y] = curve;
  if (p1x === p1y && p2x === p2y) return x;
  let low = 0;
  let high = 1;
  let parameter = x;
  for (let i = 0; i < 32; i += 1) {
    const estimate = cubicValue(parameter, p1x, p2x);
    if (Math.abs(estimate - x) < 1e-7) break;
    if (estimate < x) low = parameter;
    else high = parameter;
    parameter = (low + high) / 2;
  }
  return cubicValue(parameter, p1y, p2y);
}

export function evaluateNumericTrack(track: MotionTrack, time: number): number {
  const keys = track.keys;
  const first = keys[0]!;
  if (time <= first.t || keys.length === 1) return Number(first.v);
  const last = keys[keys.length - 1]!;
  if (time >= last.t) return Number(last.v);
  for (let index = 0; index < keys.length - 1; index += 1) {
    const a = keys[index]!;
    const b = keys[index + 1]!;
    if (time >= a.t && time <= b.t) {
      const span = b.t - a.t;
      const progress = span === 0 ? 1 : (time - a.t) / span;
      const eased = applyEasing(a.ease, progress);
      return Number(a.v) + (Number(b.v) - Number(a.v)) * eased;
    }
  }
  return Number(last.v);
}

export function evaluateMotionPath(path: MotionPath | undefined, time: number): { x: number; y: number } {
  const points = path?.points ?? [];
  const first = points[0];
  if (!first) return { x: 0, y: 0 };
  if (time <= first.t || points.length === 1) return { x: first.x, y: first.y };
  const last = points[points.length - 1]!;
  if (time >= last.t) return { x: last.x, y: last.y };
  for (let index = 0; index < points.length - 1; index += 1) {
    const a = points[index]!;
    const b = points[index + 1]!;
    if (time >= a.t && time <= b.t) {
      const span = b.t - a.t;
      const progress = span === 0 ? 1 : (time - a.t) / span;
      const eased = applyEasing(a.ease, progress);
      return { x: a.x + (b.x - a.x) * eased, y: a.y + (b.y - a.y) * eased };
    }
  }
  return { x: last.x, y: last.y };
}

export function evaluateTrackValue(track: MotionTrack, time: number): number | string {
  if (track.property === 'fill') {
    const keys = track.keys;
    const first = keys[0]!;
    if (time <= first.t) return String(first.v);
    for (let index = 0; index < keys.length - 1; index += 1) {
      const a = keys[index]!;
      const b = keys[index + 1]!;
      if (time >= a.t && time <= b.t) {
        const span = b.t - a.t;
        const progress = span === 0 ? 1 : (time - a.t) / span;
        return progress >= 1 ? String(b.v) : String(a.v);
      }
    }
    return String(keys[keys.length - 1]!.v);
  }
  return evaluateNumericTrack(track, time);
}

function formatPercent(value: number): string {
  const rounded = Math.round(value * 10000) / 10000;
  return `${String(rounded)}%`;
}

function cssValue(property: CssMotionProperty, value: number | string): string {
  if (property === 'fill') return `color: ${String(value)}`;
  if (property === 'opacity') return `opacity: ${formatNumber(Number(value))}`;
  if (property === 'x') return `transform: translateX(${formatNumber(Number(value))}px)`;
  if (property === 'y') return `transform: translateY(${formatNumber(Number(value))}px)`;
  if (property === 'scale') return `transform: scale(${formatNumber(Number(value))})`;
  return `transform: rotate(${formatNumber(Number(value))}deg)`;
}

function baseStyleValue(property: CssMotionProperty, value: number | string): string {
  if (property === 'fill') return `color: ${String(value)}`;
  if (property === 'opacity') return `opacity: ${formatNumber(Number(value))}`;
  if (property === 'x') return `transform: translateX(${formatNumber(Number(value))}px)`;
  if (property === 'y') return `transform: translateY(${formatNumber(Number(value))}px)`;
  if (property === 'scale') return `transform: scale(${formatNumber(Number(value))})`;
  return `transform: rotate(${formatNumber(Number(value))}deg)`;
}

function normalizeLayerId(layerId: string): string {
  return layerId.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/^-+|-+$/g, '') || 'layer';
}

function compileTrack(
  track: MotionTrack,
  property: CssMotionProperty,
  options: MotionCompileOptions,
): CompiledMotionTrack {
  const { duration, loop, prefix, layerId } = options;
  const safeId = normalizeLayerId(layerId);
  const animationName = `${prefix}-${safeId}-${property}-kf`;
  const className = `${prefix}-${safeId}-${property}`;
  const normalizeFrameValue = (value: number | string): number | string =>
    property === 'fill' ? (options.resolveColor?.(String(value)) ?? String(value)) : value;
  const finalValue = normalizeFrameValue(evaluateTrackValue(track, duration));
  const baseStyle = baseStyleValue(property, finalValue);

  const frames: Keyframe[] = [];
  const keys = track.keys;
  const first = keys[0]!;
  if (first.t > 0) frames.push({ t: 0, v: first.v, ease: first.ease });
  for (const key of keys) frames.push(key);
  const last = keys[keys.length - 1]!;
  if (last.t < duration) frames.push({ t: duration, v: last.v });

  const blocks = frames.map((frame) => {
    const declarations = [cssValue(property, normalizeFrameValue(frame.v))];
    if (frame.ease) declarations.push(`animation-timing-function: ${frame.ease}`);
    return `  ${formatPercent((frame.t / duration) * 100)} { ${declarations.join('; ')}; }`;
  });
  const keyframesCss = `@keyframes ${animationName} {\n${blocks.join('\n')}\n}`;
  // A track can opt into continuous looping (ambient presets) even when the
  // card timeline loop is off; otherwise timeline.loop controls repetition.
  const iterations = loop || track.loop === true ? 'infinite' : '1';
  const origin =
    property === 'scale' || property === 'rotate'
      ? options.width !== undefined && options.height !== undefined
        ? ` transform-origin: ${formatNumber(options.width / 2)}px ${formatNumber(options.height / 2)}px; transform-box: view-box;`
        : ' transform-origin: center; transform-box: fill-box;'
      : '';
  const ruleCss = `.${className} { animation: ${animationName} ${formatNumber(duration)}s linear 0s ${iterations} both;${origin} }`;
  const reducedCss = `@media (prefers-reduced-motion: reduce) { .${className} { animation: none !important; } }`;

  return {
    property,
    animationName,
    className,
    baseStyle,
    css: `${keyframesCss}\n${ruleCss}\n${reducedCss}`,
  };
}

export function compileCountUp(
  track: MotionTrack,
  options: { duration: number; static?: boolean; fps?: number },
): CountUpCompilation {
  const fps = options.fps ?? 12;
  if (fps < 12 || fps > 24) throw new RangeError('countUp sample rate must be between 12 and 24 fps');
  const finalValue = evaluateNumericTrack(track, options.duration);
  if (options.static) return { frames: [], finalValue, smil: '' };
  const steps = Math.max(1, Math.round(options.duration * fps));
  const frames: CountUpFrame[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const t = step === steps ? options.duration : step / fps;
    frames.push({ t, v: evaluateNumericTrack(track, t) });
  }
  const smil = frames
    .map((frame) => `<set begin="${formatNumber(frame.t)}s" to="${formatNumber(frame.v)}"/>`)
    .join('');
  return { frames, finalValue, smil };
}

function compilePathTrack(path: MotionPath, options: MotionCompileOptions): CompiledMotionTrack {
  const { duration, loop, prefix, layerId } = options;
  const safeId = normalizeLayerId(layerId);
  const animationName = `${prefix}-${safeId}-path-kf`;
  const className = `${prefix}-${safeId}-path`;
  const finalPoint = evaluateMotionPath(path, duration);
  const baseStyle = `transform: translate(${formatNumber(finalPoint.x)}px, ${formatNumber(finalPoint.y)}px)`;
  const steps = Math.max(2, Math.min(240, Math.ceil(duration * 24)));
  const blocks: string[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const time = step === steps ? duration : (step / steps) * duration;
    const point = evaluateMotionPath(path, time);
    blocks.push(
      `  ${formatPercent((time / duration) * 100)} { transform: translate(${formatNumber(point.x)}px, ${formatNumber(point.y)}px); }`,
    );
  }
  const iterations = loop ? 'infinite' : '1';
  const keyframesCss = `@keyframes ${animationName} {\n${blocks.join('\n')}\n}`;
  const ruleCss = `.${className} { animation: ${animationName} ${formatNumber(duration)}s linear 0s ${iterations} both; }`;
  const reducedCss = `@media (prefers-reduced-motion: reduce) { .${className} { animation: none !important; } }`;
  return {
    property: 'path',
    animationName,
    className,
    baseStyle,
    css: `${keyframesCss}\n${ruleCss}\n${reducedCss}`,
  };
}

export function compileMotion(motion: LayerMotion | undefined, options: MotionCompileOptions): CompiledMotion {
  const tracks = motion?.tracks ?? [];
  const path = motion?.path;
  if (!motion || (tracks.length === 0 && (!path || path.points.length < 2))) return { css: '', wrappers: [] };
  const wrappers: CompiledMotionTrack[] = [];
  let countUp: CountUpCompilation | undefined;
  const cssParts: string[] = [];

  for (const property of WRAPPER_ORDER) {
    const track = tracks.find((candidate) => candidate.property === property);
    if (!track) continue;
    if (options.static) {
      const safeId = normalizeLayerId(options.layerId);
      const rawFinal = evaluateTrackValue(track, options.duration);
      const finalValue = property === 'fill' ? (options.resolveColor?.(String(rawFinal)) ?? String(rawFinal)) : rawFinal;
      wrappers.push({
        property,
        animationName: `${options.prefix}-${safeId}-${property}-kf`,
        className: `${options.prefix}-${safeId}-${property}`,
        baseStyle: baseStyleValue(property, finalValue),
        css: '',
      });
      continue;
    }
    const compiled = compileTrack(track, property, options);
    wrappers.push(compiled);
    cssParts.push(compiled.css);
  }

  if (path && path.points.length >= 2) {
    const safeId = normalizeLayerId(options.layerId);
    if (options.static) {
      const finalPoint = evaluateMotionPath(path, options.duration);
      wrappers.push({
        property: 'path',
        animationName: `${options.prefix}-${safeId}-path-kf`,
        className: `${options.prefix}-${safeId}-path`,
        baseStyle: `transform: translate(${formatNumber(finalPoint.x)}px, ${formatNumber(finalPoint.y)}px)`,
        css: '',
      });
    } else {
      const compiledPath = compilePathTrack(path, options);
      wrappers.push(compiledPath);
      cssParts.push(compiledPath.css);
    }
  }

  wrappers.sort((a, b) => FULL_WRAPPER_ORDER.indexOf(a.property) - FULL_WRAPPER_ORDER.indexOf(b.property));

  const countUpTrack = tracks.find((candidate) => candidate.property === 'countUp');
  if (countUpTrack) {
    countUp = compileCountUp(countUpTrack, { duration: options.duration, static: options.static });
  }

  return {
    css: cssParts.join('\n'),
    wrappers,
    ...(countUp ? { countUp } : {}),
  };
}

export function wrapWithMotion(inner: string, compiled: CompiledMotion): string {
  let markup = inner;
  for (let index = compiled.wrappers.length - 1; index >= 0; index -= 1) {
    const wrapper = compiled.wrappers[index]!;
    markup = `<g class="${wrapper.className}" style="${wrapper.baseStyle}">${markup}</g>`;
  }
  return markup;
}
