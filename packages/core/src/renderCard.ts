import { CANVAS_PATTERN_DEFAULT_OPACITY, renderCanvasPattern, renderGroup, renderLayerContent } from './blocks/index.js';
import { embeddedFontStyles } from './fonts.js';
import { shortHash, stableStringify } from './prng.js';
import { parseCardDoc } from './schema.js';
import { escapeXml, formatNumber } from './text.js';
import { resolveTheme, type ResolvedTheme } from './tokens.js';
import { compileMotion, wrapWithMotion } from './timeline.js';
import type { CardDoc, Layer, RenderOptions, ThemeConfig, ThemeName } from './types.js';

export interface ThemePairRender {
  dusk: string;
  paper: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepMerge(base: Record<string, unknown>, override: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    const current = result[key];
    if (isPlainObject(current) && isPlainObject(value)) result[key] = deepMerge(current, value);
    else result[key] = value;
  }
  return result;
}

function resolvePath(data: unknown, path: string): unknown {
  let current: unknown = data;
  for (const part of path.split('.')) {
    if (Array.isArray(current)) {
      current = current[Number(part)];
    } else if (isPlainObject(current)) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return current;
}

function applyBindings(layer: Layer, data: Record<string, unknown> | undefined): Layer {
  if (!layer.bind || !data) return layer;
  const props: Record<string, unknown> = { ...(layer.props as Record<string, unknown>) };
  let boundFirst = false;
  for (const [prop, path] of Object.entries(layer.bind)) {
    const value = resolvePath(data, path);
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      (value !== null && typeof value === 'object')
    ) {
      props[prop] = value;
      if (prop === 'first') boundFirst = true;
    }
  }
  if (layer.type === 'identity' && boundFirst) {
    // A full-name binding such as github.user.name replaces `first` with the
    // whole name. When the layer also keeps a literal `last`, strip a matching
    // trailing last name so the styled italic surname is not rendered twice.
    const last = typeof props.last === 'string' ? props.last.trim() : '';
    const first = typeof props.first === 'string' ? props.first.trimEnd() : '';
    const suffix = last ? ` ${last}` : '';
    if (suffix && first.length > suffix.length && first.endsWith(suffix)) {
      props.first = first.slice(0, -suffix.length).trimEnd();
    }
  }
  return { ...layer, props } as Layer;
}

function maxKeyTime(layers: Layer[]): number {
  let max = 0;
  for (const layer of layers) {
    for (const track of layer.motion?.tracks ?? []) {
      for (const key of track.keys) max = Math.max(max, key.t);
    }
    for (const point of layer.motion?.path?.points ?? []) max = Math.max(max, point.t);
  }
  return max;
}

function computeSalt(doc: CardDoc, optionSalt?: string): string {
  const identity = {
    version: doc.version,
    name: doc.name,
    canvas: doc.canvas,
    timeline: doc.timeline,
    layers: doc.layers,
    export: doc.export,
  };
  return `n-${shortHash(`${stableStringify(identity)}|${optionSalt ?? ''}`, 8)}`;
}

function resolveBackground(theme: ResolvedTheme, background: string | undefined): string {
  if (!background || background === 'bg') return theme.color('bg');
  return theme.color(background);
}

function renderTheme(doc: CardDoc, themeConfig: ThemeConfig | ThemeName | undefined, options: RenderOptions): string {
  const staticMode = options.static === true;
  const theme = resolveTheme(themeConfig);
  const prefix = computeSalt(doc, options.idSalt);
  const duration = doc.timeline?.duration ?? Math.max(0.1, maxKeyTime(doc.layers));
  const loop = doc.timeline?.loop ?? false;
  const radius = doc.canvas.radius ?? 14;
  const defs: string[] = [];
  const css: string[] = [];
  const titleId = `${prefix}-title`;
  const descId = `${prefix}-desc`;
  const frameClipId = `${prefix}-frame-clip`;
  defs.push(
    `<clipPath id="${frameClipId}"><rect x="0" y="0" width="${formatNumber(doc.canvas.width)}" height="${formatNumber(doc.canvas.height)}" rx="${formatNumber(radius)}"/></clipPath>`,
  );

  const orderedRoots = doc.layers
    .map((layer, index) => ({ layer, index }))
    .filter((entry) => entry.layer.parentId === undefined)
    .sort((a, b) => (a.layer.z ?? 0) - (b.layer.z ?? 0) || a.index - b.index);

  const childEntries = (parentId: string) =>
    doc.layers
      .map((layer, index) => ({ layer, index }))
      .filter((entry) => entry.layer.parentId === parentId)
      .sort((a, b) => (a.layer.z ?? 0) - (b.layer.z ?? 0) || a.index - b.index);

  const renderLayer = (rawLayer: Layer, originX: number, originY: number): string => {
    const layer = applyBindings(rawLayer, doc.data);
    const motion = compileMotion(layer.motion, {
      duration,
      loop,
      static: staticMode,
      prefix,
      layerId: layer.id,
      width: layer.w,
      height: layer.h,
      resolveColor: (value) => theme.color(value),
    });
    if (motion.css) css.push(motion.css);
    const context = {
      prefix,
      theme,
      static: staticMode,
      loop,
      duration,
      useCurrentColor: motion.wrappers.some((wrapper) => wrapper.property === 'fill'),
      assets: doc.assets,
      countUp: motion.countUp,
      addDef(markup: string) {
        defs.push(markup);
      },
      addCss(markup: string) {
        css.push(markup);
      },
    };
    const inner =
      layer.type === 'group'
        ? `${renderGroup(layer, context)}${childEntries(layer.id)
            .map((entry) => renderLayer(entry.layer, layer.x, layer.y))
            .join('')}`
        : renderLayerContent(layer, context);
    const wrapped = wrapWithMotion(inner, motion);
    const opacity = layer.opacity !== undefined ? ` opacity="${formatNumber(layer.opacity)}"` : '';
    const rotate = layer.rotate ? ` rotate(${formatNumber(layer.rotate)} ${formatNumber(layer.w / 2)} ${formatNumber(layer.h / 2)})` : '';
    return `<g data-layer="${escapeXml(layer.id)}" transform="translate(${formatNumber(layer.x - originX)} ${formatNumber(layer.y - originY)})${rotate}"${opacity}>${wrapped}</g>`;
  };

  const layerMarkup = orderedRoots.map(({ layer }) => renderLayer(layer, 0, 0));

  let patternMarkup = '';
  if (doc.canvas.pattern) {
    const pattern = doc.canvas.pattern;
    const patternOpacity = doc.canvas.patternOpacity ?? CANVAS_PATTERN_DEFAULT_OPACITY[pattern];
    const patternSeed = shortHash(
      stableStringify({ name: doc.name, pattern, width: doc.canvas.width, height: doc.canvas.height }),
      8,
    );
    const patternContext = {
      prefix,
      theme,
      static: staticMode,
      loop,
      duration,
      useCurrentColor: false,
      assets: doc.assets,
      addDef(markup: string) {
        defs.push(markup);
      },
      addCss(markup: string) {
        css.push(markup);
      },
    };
    patternMarkup = renderCanvasPattern(pattern, doc.canvas.width, doc.canvas.height, patternSeed, patternOpacity, patternContext);
  }

  const fontMode = options.fonts ?? 'embedded';
  const fontStyle = fontMode === 'embedded' ? embeddedFontStyles(layerMarkup.join('')) : '';
  const styleParts = [fontStyle, ...css].filter((part) => part !== '');
  const styleBlock = styleParts.length > 0 ? `<style>${styleParts.join('\n')}</style>` : '';
  const background = resolveBackground(theme, doc.canvas.background);
  const desc = `Nocturne card "${doc.name}" with ${doc.layers.length} layers on a ${doc.canvas.width} by ${doc.canvas.height} canvas.`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${doc.canvas.width}" height="${doc.canvas.height}" viewBox="0 0 ${doc.canvas.width} ${doc.canvas.height}" role="img" aria-labelledby="${titleId} ${descId}">`,
    `<title id="${titleId}">${escapeXml(doc.name)}</title>`,
    `<desc id="${descId}">${escapeXml(desc)}</desc>`,
    `<defs>${defs.join('')}</defs>`,
    styleBlock,
    `<rect x="0" y="0" width="${doc.canvas.width}" height="${doc.canvas.height}" rx="${formatNumber(radius)}" fill="${escapeXml(background)}"/>`,
    `<g clip-path="url(#${frameClipId})">${patternMarkup}${layerMarkup.join('')}</g>`,
    `</svg>`,
  ]
    .filter((part) => part !== '')
    .join('');
}

export function renderCard(doc: CardDoc, options: RenderOptions = {}): string {
  const parsed = parseCardDoc(doc);
  const mergedData = options.dataOverride
    ? deepMerge(parsed.data ?? {}, options.dataOverride)
    : parsed.data;
  const hydrated: CardDoc = mergedData !== undefined ? { ...parsed, data: mergedData } : parsed;
  const themeConfig = options.themeOverride ?? hydrated.theme;
  const fonts = options.fonts ?? hydrated.export?.fonts ?? 'embedded';
  return renderTheme(hydrated, themeConfig, { ...options, fonts });
}

export function renderCardPair(doc: CardDoc, options: Omit<RenderOptions, 'themeOverride'> = {}): ThemePairRender {
  return {
    dusk: renderCard(doc, { ...options, themeOverride: 'dusk' }),
    paper: renderCard(doc, { ...options, themeOverride: 'paper' }),
  };
}
