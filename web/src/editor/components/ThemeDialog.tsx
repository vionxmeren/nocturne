import { Download, Image as ImageIcon, Moon, RotateCcw, Sun } from '@keyline-icons/react';
import { useMemo, useRef, useState } from 'react';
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

function presetTokens(theme: ThemeName): Record<string, string> {
  if (theme === 'dusk') return { ...DUSK };
  return { ...PAPER };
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
      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-background/50 px-2 py-1.5"
      data-testid={`theme-token-${theme}-${token}`}
    >
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-foreground">{label}</p>
        <p className="n-mono text-[10px] text-muted-foreground">
          {token}
          {overridden ? ` · ${t('theme.customized')}` : ''}
        </p>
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
            className="h-8 gap-1.5 border-border bg-card px-2 pr-2.5 text-[11px]"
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs value={editing} onValueChange={(value) => onSelectTheme(value === 'paper' ? 'paper' : 'dusk')} variant="segment">
          <TabsList className="h-9">
            <TabsTrigger value="dusk" icon={<Moon className="size-3.5" aria-hidden="true" />}>
              {t('topbar.themeDusk')}
            </TabsTrigger>
            <TabsTrigger value="paper" icon={<Sun className="size-3.5" aria-hidden="true" />}>
              {t('topbar.themePaper')}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-9"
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
          <Button variant="primary" size="sm" className="h-9" onClick={onDownloadPair} data-testid="theme-download-pair">
            <Download className="size-4" aria-hidden="true" />
            {t('theme.downloadPair')}
          </Button>
        </div>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/50 p-3"
        data-testid="theme-image-palette"
      >
        <div className="min-w-0">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{t('theme.imagePalette')}</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{t('theme.imageHint')}</p>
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
          className="h-9 shrink-0"
          disabled={paletteBusy}
          onClick={() => fileInputRef.current?.click()}
          data-testid="theme-image-pick"
        >
          <ImageIcon className="size-4" aria-hidden="true" />
          {t('theme.imageButton')}
        </Button>
      </div>

      <div
        className={cn(
          'rounded-xl border p-3',
          failing > 0 ? 'border-destructive/50 bg-destructive/5' : 'border-border bg-background/50',
        )}
        data-testid="theme-contrast"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{t('theme.contrast')}</h3>
          <p className={cn('text-[11px]', failing > 0 ? 'text-destructive' : 'text-muted-foreground')}>
            {failing > 0 ? t('theme.contrastWarn', { count: failing }) : t('theme.contrastOk')}
          </p>
        </div>
        <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
          {checks.map((check) => (
            <li key={`${check.foreground}-${check.background}`} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="grid size-6 shrink-0 place-items-center rounded-md border border-border text-[9px] font-bold"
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
              <span className={cn('n-mono shrink-0', check.passesAA ? 'text-muted-foreground' : 'text-destructive')}>
                {check.ratio.toFixed(2)}:1 · {check.passesAA ? t('theme.contrastPass') : t('theme.contrastFail')}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-2" aria-label={t('theme.tokensLabel')}>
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

        <section className="flex flex-col gap-3" aria-label={t('theme.preview')}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {THEMES.map((theme) => (
              <div key={theme} className="rounded-xl border border-border bg-background/50 p-2">
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  {theme === 'dusk' ? (
                    <Moon className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Sun className="size-3.5" aria-hidden="true" />
                  )}
                  {t(theme === 'dusk' ? 'topbar.themeDusk' : 'topbar.themePaper')}
                  {editing === theme ? <span className="text-primary">· {t('theme.editing')}</span> : null}
                </p>
                <TemplateThumb
                  doc={card}
                  data={data}
                  theme={theme === 'dusk' ? duskConfig : paperConfig}
                  className="border-border/60"
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
