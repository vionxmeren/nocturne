import {
  CircleAlert,
  CircleCheck,
  Download,
  Image as ImageIcon,
  LoaderCircle,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Upload,
} from '@keyline-icons/react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  DUSK,
  PAPER,
  contrastChecksForTheme,
  paletteFromPixels,
  renderCard,
  resolveTheme,
  type ThemeName,
} from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerContent,
  ColorPickerHexInput,
  ColorPickerHue,
  ColorPickerTrigger,
} from '@/components/ui/color-picker';
import { IconButton } from '@/components/ui/icon-button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { downloadTextFile, showToast, slugifyFilePart } from '../feedback';
import { THEME_TOKEN_KEYS, projectData, projectThemeConfig, projectThemeConfigs } from '../project';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import { TemplateThumb } from './TemplateThumb';

const THEMES: ThemeName[] = ['dusk', 'paper'];
const THEME_PANEL =
  'flex min-w-0 flex-col gap-3 rounded-2xl border border-border/70 bg-background/40 p-3.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]';
const THEME_EYEBROW =
  'flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground';

function presetTokens(theme: ThemeName): Record<string, string> {
  if (theme === 'dusk') return { ...DUSK };
  return { ...PAPER };
}

function ThemeEyebrow({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      <span className={THEME_EYEBROW}>
        <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-primary/80" />
        <span className="truncate">{children}</span>
      </span>
      {hint ? <span className="shrink-0">{hint}</span> : null}
    </div>
  );
}

function TokenRow({
  theme,
  token,
  effective,
  overridden,
  onCommit,
  onReset,
}: {
  theme: ThemeName;
  token: string;
  effective: string;
  overridden: boolean;
  onCommit: (value: string) => void;
  onReset: () => void;
}) {
  const { t, catalog } = useI18n();
  const label = t(`theme.tokens.${token}`);
  const pickerLabels = catalog.beui.colorPicker;
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors',
        overridden
          ? 'border-primary/40 bg-primary/[0.06] shadow-[inset_0_1px_0_rgba(221,221,245,0.06)]'
          : 'border-border/70 bg-background/40 hover:border-border',
      )}
      data-testid={`theme-token-${theme}-${token}`}
      data-overridden={overridden ? 'true' : 'false'}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="size-7 shrink-0 rounded-lg border border-border/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_6px_-2px_rgba(0,0,0,0.5)]"
          style={{ backgroundColor: effective }}
        />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate text-xs font-medium text-foreground">
            {overridden ? <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-primary" /> : null}
            <span className="truncate">{label}</span>
          </p>
          <p className={cn('n-mono truncate text-[10px]', overridden ? 'text-[color:var(--nocturne-lilac)]' : 'text-muted-foreground')}>
            {token}
            {overridden ? ` · ${t('theme.customized')}` : ''}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <ColorPicker
          value={effective}
          alpha={false}
          labels={pickerLabels}
          className="max-w-none flex-row items-center"
          onValueChange={(value) => onCommit(value.toUpperCase())}
        >
          <ColorPickerTrigger
            className="h-8 gap-1.5 border-border/80 bg-card px-2 pr-2.5 text-[11px]"
            aria-label={`${effective.toUpperCase()} ${t('theme.pickColor', { token: label })}`}
            data-testid={`theme-color-trigger-${theme}-${token}`}
          >
            <span className="n-mono">{effective.toUpperCase()}</span>
          </ColorPickerTrigger>
          <ColorPickerContent align="end" className="z-[80] w-64">
            <ColorPickerArea label={t('theme.colorArea')} />
            <ColorPickerHue label={t('theme.hue')} />
            <ColorPickerHexInput />
          </ColorPickerContent>
        </ColorPicker>
        <IconButton
          label={t('theme.resetToken', { token: label })}
          size="sm"
          disabled={!overridden}
          onClick={onReset}
          data-testid={`theme-reset-token-${theme}-${token}`}
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  );
}

export function ThemeDialogContent() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const setPreviewTheme = useEditorStore((state) => state.setPreviewTheme);
  const updateThemeToken = useEditorStore((state) => state.updateThemeToken);
  const resetTheme = useEditorStore((state) => state.resetTheme);
  const applyThemePalette = useEditorStore((state) => state.applyThemePalette);
  const [editing, setEditing] = useState<ThemeName>(previewTheme === 'paper' ? 'paper' : 'dusk');
  const [paletteBusy, setPaletteBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const data = useMemo(() => projectData(project), [project]);

  const onImageFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      showToast(t('theme.imageInvalid'), 'error');
      playSound('error');
      return;
    }
    setPaletteBusy(true);
    let objectUrl = '';
    let bitmap: ImageBitmap | null = null;
    try {
      let drawable: CanvasImageSource;
      let width = 0;
      let height = 0;
      if (typeof createImageBitmap === 'function') {
        bitmap = await createImageBitmap(file);
        drawable = bitmap;
        width = bitmap.width;
        height = bitmap.height;
      } else {
        objectUrl = URL.createObjectURL(file);
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error('Image failed to load'));
          image.src = objectUrl;
        });
        drawable = image;
        width = image.naturalWidth;
        height = image.naturalHeight;
      }
      if (width <= 0 || height <= 0) throw new Error('Empty image');
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 64 / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error('Canvas unavailable');
      context.drawImage(drawable, 0, 0, canvas.width, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const result = paletteFromPixels(pixels);
      const count = applyThemePalette({ dusk: result.dusk, paper: result.paper });
      if (count === 0) throw new Error('No tokens');
      setEditing('dusk');
      setPreviewTheme('dusk');
      showToast(t('theme.imageApplied'), 'success');
      playSound('success');
    } catch {
      showToast(t('theme.imageInvalid'), 'error');
      playSound('error');
    } finally {
      bitmap?.close();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setPaletteBusy(false);
    }
  };

  const duskConfig = useMemo(() => projectThemeConfig(project, 'dusk'), [project]);
  const paperConfig = useMemo(() => projectThemeConfig(project, 'paper'), [project]);
  const editingConfig = editing === 'dusk' ? duskConfig : paperConfig;
  const defaults = useMemo(() => presetTokens(editing), [editing]);
  const checks = useMemo(() => contrastChecksForTheme(editingConfig), [editingConfig]);
  const resolved = useMemo(() => resolveTheme(editingConfig), [editingConfig]);
  const failing = checks.filter((check) => !check.passesAA).length;
  const overrides = project.themeOverrides?.[editing] ?? {};
  const overriddenCount = Object.keys(overrides).length;

  const onSelectTheme = (next: ThemeName) => {
    setEditing(next);
    setPreviewTheme(next);
    playSound('select');
  };

  const onDownloadPair = () => {
    const configs = projectThemeConfigs(project);
    const base = `${slugifyFilePart(project.name)}-${slugifyFilePart(card.name)}`;
    let ok = true;
    for (const theme of THEMES) {
      const svg = renderCard(card, { themeOverride: configs[theme], dataOverride: data });
      ok = downloadTextFile(`${base}-${theme}.svg`, svg, 'image/svg+xml') && ok;
    }
    if (ok) {
      showToast(t('theme.downloadedPair'), 'success');
      playSound('success');
    } else {
      showToast(t('theme.downloadFailed'), 'error');
      playSound('error');
    }
  };

  return (
    <div className="flex flex-col gap-4" data-testid="theme-dialog">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Tabs value={editing} onValueChange={(value) => onSelectTheme(value === 'paper' ? 'paper' : 'dusk')} variant="segment">
          <TabsList className="h-10 pointer-coarse:h-11">
            <TabsTrigger value="dusk" className="gap-1.5 px-3 text-xs pointer-coarse:min-h-11" icon={<Moon className="size-3.5" aria-hidden="true" />}>
              {t('topbar.themeDusk')}
            </TabsTrigger>
            <TabsTrigger value="paper" className="gap-1.5 px-3 text-xs pointer-coarse:min-h-11" icon={<Sun className="size-3.5" aria-hidden="true" />}>
              {t('topbar.themePaper')}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 rounded-lg border-border/80 bg-card/40 px-3 text-xs hover:border-primary/45 pointer-coarse:h-11"
            disabled={overriddenCount === 0}
            onClick={() => {
              resetTheme(editing);
              playSound('refresh');
              showToast(t('toast.themeReset'), 'neutral');
            }}
            data-testid="theme-reset-all"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            {t('theme.resetTheme', { theme: t(editing === 'dusk' ? 'topbar.themeDusk' : 'topbar.themePaper') })}
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="h-9 gap-1.5 rounded-lg px-3 text-xs shadow-[0_8px_20px_-12px_rgba(169,173,224,0.8)] pointer-coarse:h-11"
            onClick={onDownloadPair}
            data-testid="theme-download-pair"
          >
            <Download className="size-4" aria-hidden="true" />
            {t('theme.downloadPair')}
          </Button>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <section
          className={cn(THEME_PANEL, 'flex-row flex-wrap items-center justify-between gap-3 self-start border-border/70')}
          aria-labelledby="theme-image-heading"
          data-testid="theme-image-palette"
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-xl border border-primary/30 bg-primary/15 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]"
            >
              <ImageIcon className="size-4" />
            </span>
            <div className="min-w-0">
              <h3 id="theme-image-heading" className="text-xs font-semibold text-foreground">
                {t('theme.imagePalette')}
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{t('theme.imageHint')}</p>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            aria-label={t('theme.imageInput')}
            data-testid="theme-image-input"
            onChange={(event) => {
              void onImageFile(event.target.files?.[0]);
            }}
          />
          <Button
            variant="outline"
            size="sm"
            className="h-9 shrink-0 gap-1.5 rounded-lg border-border/80 bg-card/50 px-3 text-xs hover:border-primary/45 pointer-coarse:h-11"
            disabled={paletteBusy}
            onClick={() => fileInputRef.current?.click()}
            data-testid="theme-image-pick"
          >
            {paletteBusy ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-4" aria-hidden="true" />
            )}
            {t('theme.imageButton')}
          </Button>
        </section>

        <section
          className={cn(
            THEME_PANEL,
            'gap-2.5 self-start',
            failing > 0 ? 'border-destructive/50 bg-destructive/[0.06]' : 'border-border/70',
          )}
          aria-labelledby="theme-contrast-heading"
          data-testid="theme-contrast"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-xl border shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]',
                  failing > 0
                    ? 'border-destructive/40 bg-destructive/10 text-destructive'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                )}
              >
                {failing > 0 ? <CircleAlert className="size-4" /> : <ShieldCheck className="size-4" />}
              </span>
              <div className="min-w-0">
                <h3 id="theme-contrast-heading" className="text-xs font-semibold text-foreground">
                  {t('theme.contrast')}
                </h3>
                <p
                  className={cn(
                    'mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium',
                    failing > 0 ? 'text-destructive' : 'text-foreground',
                  )}
                >
                  {failing > 0 ? (
                    <CircleAlert className="size-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <CircleCheck className="size-3 shrink-0 text-emerald-600 dark:text-emerald-300" aria-hidden="true" />
                  )}
                  {failing > 0 ? t('theme.contrastWarn', { count: failing }) : t('theme.contrastOk')}
                </p>
              </div>
            </div>
          </div>
          <ul className="flex flex-col gap-1.5">
            {checks.map((check) => (
              <li
                key={`${check.foreground}-${check.background}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/40 px-2.5 py-1.5 text-[11px]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="grid size-7 shrink-0 place-items-center rounded-lg border border-border/70 text-[10px] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    style={{
                      color: resolved.color(check.foreground),
                      background: resolved.color(check.background),
                    }}
                  >
                    Aa
                  </span>
                  <span className="truncate text-foreground">
                    {t('theme.contrastPair', {
                      foreground: t(`theme.roles.${check.foreground}`),
                      background: t(`theme.roles.${check.background}`),
                    })}
                  </span>
                </span>
                <span
                  className={cn(
                    'n-mono inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10px] font-medium leading-5',
                    check.passesAA
                      ? 'border-border/70 bg-card/70 text-foreground/90'
                      : 'border-destructive/45 bg-destructive/10 text-destructive',
                  )}
                >
                  {check.ratio.toFixed(2)}:1 · {check.passesAA ? t('theme.contrastPass') : t('theme.contrastFail')}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="flex min-w-0 flex-col gap-2.5" aria-label={t('theme.tokensLabel')}>
          <ThemeEyebrow
            hint={
              <span
                className={cn(
                  'n-mono inline-flex h-5 items-center rounded-full border px-1.5 text-[10px] font-medium',
                  overriddenCount > 0
                    ? 'border-primary/35 bg-primary/12 text-[color:var(--nocturne-lilac)]'
                    : 'border-border/70 bg-card/70 text-muted-foreground',
                )}
                data-testid="theme-override-count"
              >
                {overriddenCount} / {THEME_TOKEN_KEYS[editing].length}
              </span>
            }
          >
            {t('theme.tokensLabel')}
          </ThemeEyebrow>
          {THEME_TOKEN_KEYS[editing].map((token) => {
            const effective = overrides[token] ?? defaults[token] ?? '#000000';
            return (
              <TokenRow
                key={`${editing}-${token}`}
                theme={editing}
                token={token}
                effective={effective}
                overridden={Boolean(overrides[token])}
                onCommit={(value) => {
                  updateThemeToken(editing, token, value, `theme-token:${editing}:${token}`);
                }}
                onReset={() => {
                  updateThemeToken(editing, token, null);
                  playSound('refresh');
                }}
              />
            );
          })}
        </section>

        <section className="flex min-w-0 flex-col gap-2.5" aria-label={t('theme.preview')}>
          <ThemeEyebrow>{t('theme.preview')}</ThemeEyebrow>
          <div className="flex flex-col gap-2.5">
            {THEMES.map((theme) => (
              <div
                key={theme}
                className={cn(
                  'flex flex-col gap-2 rounded-2xl border p-2.5 transition-colors',
                  editing === theme
                    ? 'border-primary/40 bg-primary/[0.05] shadow-[inset_0_1px_0_rgba(221,221,245,0.06)]'
                    : 'border-border/70 bg-background/40',
                )}
                data-testid={`theme-preview-${theme}`}
              >
                <p className="flex items-center gap-2 px-0.5 text-[11px] font-medium text-muted-foreground">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'grid size-5 shrink-0 place-items-center rounded-md border',
                      editing === theme
                        ? 'border-primary/40 bg-primary/15 text-[color:var(--nocturne-lilac)]'
                        : 'border-border/70 bg-card/70',
                    )}
                  >
                    {theme === 'dusk' ? <Moon className="size-3" /> : <Sun className="size-3" />}
                  </span>
                  <span className="text-foreground/90">{t(theme === 'dusk' ? 'topbar.themeDusk' : 'topbar.themePaper')}</span>
                  {editing === theme ? (
                    <span className="ml-auto inline-flex h-5 items-center rounded-full border border-primary/35 bg-primary/15 px-1.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-[color:var(--nocturne-lilac)]">
                      {t('theme.editing')}
                    </span>
                  ) : null}
                </p>
                <TemplateThumb
                  doc={card}
                  data={data}
                  theme={theme === 'dusk' ? duskConfig : paperConfig}
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
