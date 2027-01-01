export type ThemeName = 'dusk' | 'paper';

export interface ThemeConfig {
  preset?: ThemeName;
  tokens?: Record<string, string>;
}

export type CanvasPattern = 'dot-grid' | 'grain' | 'staff' | 'grid' | 'diagonal' | 'crosshatch' | 'waves';

export interface CanvasConfig {
  width: number;
  height: number;
  background?: string;
  radius?: number;
  /** Optional background pattern drawn behind every layer inside the frame clip. */
  pattern?: CanvasPattern;
  /** Overrides the per-pattern default opacity when set. */
  patternOpacity?: number;
}

export type Easing =
  | 'linear'
  | 'ease'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | `cubic-bezier(${string})`;

export interface Keyframe {
  t: number;
  v: number | string;
  ease?: Easing;
}

export type MotionProperty =
  | 'opacity'
  | 'x'
  | 'y'
  | 'scale'
  | 'rotate'
  | 'fill'
  | 'countUp';

export interface MotionTrack {
  property: MotionProperty;
  keys: Keyframe[];
  /** Repeat this track forever even when the card timeline loop is off. Ambient presets set this. */
  loop?: boolean;
}

export interface MotionPathPoint {
  t: number;
  x: number;
  y: number;
  ease?: Easing;
}

export interface MotionPath {
  points: MotionPathPoint[];
}

export interface LayerMotion {
  tracks: MotionTrack[];
  /** Optional spatial path animated as sampled translate keyframes. */
  path?: MotionPath;
}

export interface LayerBase {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z?: number;
  opacity?: number;
  /** Base rotation in degrees around the layer center, applied before motion. */
  rotate?: number;
  bind?: Record<string, string>;
  motion?: LayerMotion;
  /** Optional parent group layer id. Children render inside the group transform. */
  parentId?: string;
}

export interface TextProps {
  text: string;
  variant?: 'heading' | 'body' | 'mono';
  size?: number;
  color?: string;
  italic?: boolean;
  align?: 'start' | 'middle' | 'end';
  weight?: number;
  lineHeight?: number;
  maxLines?: number;
}

export interface IdentityProps {
  first: string;
  last?: string;
  eyebrow?: string;
  bio?: string;
  handle?: string;
  website?: string;
  /** Inline keeps the name on one line; stacked sets the surname on a second line. */
  layout?: 'inline' | 'stacked';
  /** Optional display-name size in pixels; the renderer shrinks it to fit the layer width. */
  size?: number;
}

export interface LinesProps {
  variant?: CanvasPattern;
  seed?: number | string;
  count?: number;
  opacity?: number;
  color?: string;
}

export interface DividerProps {
  label?: string;
  color?: string;
}

export interface PanelProps {
  variant?: 'outline' | 'soft' | 'solid';
  eyebrow?: string;
  title?: string;
  caption?: string;
  color?: string;
  radius?: number;
}

export interface AvatarProps {
  asset?: string;
  mode?: 'image' | 'ascii';
  shape?: 'circle' | 'squircle' | 'square';
  ring?: boolean;
  statusDot?: boolean;
  duotone?: boolean;
  ascii?: string;
  asciiSize?: number;
  color?: string;
}

export interface StatProps {
  value?: number | string;
  suffix?: string;
  prefix?: string;
  eyebrow?: string;
  caption?: string;
  italic?: string;
  color?: string;
  size?: number;
}

export interface TileProps {
  variant?: 'solid' | 'outline' | 'soft';
  /** Optional small index marker such as 01 shown in the poster header. */
  index?: string;
  label?: string;
  value?: number | string;
  suffix?: string;
  blurb?: string;
  color?: string;
  arrow?: boolean;
  radius?: number;
}

export interface BarChartProps {
  data?: Array<{ label?: string; value?: number; month?: string; total?: number; partial?: boolean }>;
  eyebrow?: string;
  meta?: string;
  color?: string;
  highlightColor?: string;
  showValues?: boolean;
}

export interface HeatmapDay {
  date: string;
  count: number;
  level: number;
}

export interface HeatmapProps {
  days?: HeatmapDay[];
  weeks?: number;
  eyebrow?: string;
  meta?: string;
  showLegend?: boolean;
  showMonths?: boolean;
  color?: string;
}

export interface RepoCardProps {
  name?: string;
  description?: string;
  language?: string;
  stars?: number | string;
  forks?: number | string;
  updated?: string;
  color?: string;
  variant?: 'soft' | 'outline';
}

export interface LanguageBarProps {
  languages?: Array<{ name: string; pct: number }>;
  showLegend?: boolean;
  eyebrow?: string;
}

export interface StatsPanelProps {
  eyebrow?: string;
  title?: string;
  streak?: number | string;
  total?: number | string;
  activeDays?: number | string;
  bestDay?: number | string;
  monthly?: Array<{ month?: string; label?: string; total?: number; value?: number }>;
  color?: string;
}

export interface SectionTitleProps {
  title: string;
  accent?: string;
  index?: string;
  subtitle?: string;
  align?: 'start' | 'center' | 'end';
  color?: string;
}

export interface BadgeProps {
  label?: string;
  dot?: boolean;
  color?: string;
  background?: string;
}

export type IconName =
  | 'star'
  | 'heart'
  | 'code'
  | 'globe'
  | 'mail'
  | 'link'
  | 'terminal'
  | 'sparkles'
  | 'briefcase'
  | 'layers';

export interface ShapeProps {
  kind?: 'rect' | 'ellipse' | 'line' | 'arrow';
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  radius?: number;
  filled?: boolean;
}

export interface IconProps {
  name?: IconName;
  label?: string;
  color?: string;
  strokeWidth?: number;
}

export interface QuoteProps {
  text: string;
  author?: string;
  source?: string;
  color?: string;
  size?: number;
}

export interface SparklineProps {
  values?: number[];
  eyebrow?: string;
  meta?: string;
  stroke?: string;
  fill?: string;
  strokeWidth?: number;
  showDot?: boolean;
}

export interface ProgressProps {
  label?: string;
  value?: number;
  max?: number;
  suffix?: string;
  color?: string;
  track?: string;
  showValue?: boolean;
}

export interface GroupProps {
  label?: string;
  variant?: 'plain' | 'frame' | 'panel';
  color?: string;
  radius?: number;
}

export type TextLayer = LayerBase & { type: 'text'; props: TextProps };
export type IdentityLayer = LayerBase & { type: 'identity'; props: IdentityProps };
export type LinesLayer = LayerBase & { type: 'lines'; props: LinesProps };
export type DividerLayer = LayerBase & { type: 'divider'; props: DividerProps };
export type PanelLayer = LayerBase & { type: 'panel'; props: PanelProps };
export type AvatarLayer = LayerBase & { type: 'avatar'; props: AvatarProps };
export type StatLayer = LayerBase & { type: 'stat'; props: StatProps };
export type TileLayer = LayerBase & { type: 'tile'; props: TileProps };
export type BarChartLayer = LayerBase & { type: 'bar-chart'; props: BarChartProps };
export type HeatmapLayer = LayerBase & { type: 'heatmap'; props: HeatmapProps };
export type RepoCardLayer = LayerBase & { type: 'repo-card'; props: RepoCardProps };
export type LanguageBarLayer = LayerBase & { type: 'language-bar'; props: LanguageBarProps };
export type StatsPanelLayer = LayerBase & { type: 'stats-panel'; props: StatsPanelProps };
export type SectionTitleLayer = LayerBase & { type: 'section-title'; props: SectionTitleProps };
export type BadgeLayer = LayerBase & { type: 'badge'; props: BadgeProps };
export type ShapeLayer = LayerBase & { type: 'shape'; props: ShapeProps };
export type IconLayer = LayerBase & { type: 'icon'; props: IconProps };
export type QuoteLayer = LayerBase & { type: 'quote'; props: QuoteProps };
export type SparklineLayer = LayerBase & { type: 'sparkline'; props: SparklineProps };
export type ProgressLayer = LayerBase & { type: 'progress'; props: ProgressProps };
export type GroupLayer = LayerBase & { type: 'group'; props: GroupProps };
export type Layer =
  | TextLayer
  | IdentityLayer
  | LinesLayer
  | DividerLayer
  | PanelLayer
  | AvatarLayer
  | StatLayer
  | TileLayer
  | BarChartLayer
  | HeatmapLayer
  | RepoCardLayer
  | LanguageBarLayer
  | StatsPanelLayer
  | SectionTitleLayer
  | BadgeLayer
  | ShapeLayer
  | IconLayer
  | QuoteLayer
  | SparklineLayer
  | ProgressLayer
  | GroupLayer;

export interface TimelineConfig {
  duration: number;
  loop?: boolean;
}

export interface ExportConfig {
  fonts?: 'embedded' | 'system';
  themePair?: boolean;
}

export interface CardDoc {
  version: 1;
  name: string;
  canvas: CanvasConfig;
  theme?: ThemeConfig;
  timeline?: TimelineConfig;
  layers: Layer[];
  data?: Record<string, unknown>;
  assets?: Record<string, string>;
  export?: ExportConfig;
}

export interface RenderOptions {
  static?: boolean;
  themeOverride?: ThemeName | ThemeConfig;
  dataOverride?: Record<string, unknown>;
  idSalt?: string;
  /** Overrides the document export.fonts setting for this render. */
  fonts?: 'embedded' | 'system';
}

export interface ThemePair {
  dusk: string;
  paper: string;
}

export interface StarterProject {
  version: 1;
  name: string;
  theme?: ThemeName;
  cards: CardDoc[];
}
