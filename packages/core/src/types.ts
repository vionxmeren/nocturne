export type ThemeName = 'dusk' | 'paper';

export interface ThemeConfig {
  preset?: ThemeName;
  tokens?: Record<string, string>;
}

export interface CanvasConfig {
  width: number;
  height: number;
  background?: string;
  radius?: number;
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
}

export interface LayerMotion {
  tracks: MotionTrack[];
}

export interface LayerBase {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  z?: number;
  opacity?: number;
  bind?: Record<string, string>;
  motion?: LayerMotion;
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
}

export interface LinesProps {
  variant?: 'staff' | 'dot-grid' | 'grain';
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

export type TextLayer = LayerBase & { type: 'text'; props: TextProps };
export type IdentityLayer = LayerBase & { type: 'identity'; props: IdentityProps };
export type LinesLayer = LayerBase & { type: 'lines'; props: LinesProps };
export type DividerLayer = LayerBase & { type: 'divider'; props: DividerProps };
export type PanelLayer = LayerBase & { type: 'panel'; props: PanelProps };
export type Layer = TextLayer | IdentityLayer | LinesLayer | DividerLayer | PanelLayer;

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
}

export interface ThemePair {
  dusk: string;
  paper: string;
}
