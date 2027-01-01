import { ArrowUpRight, Bin as Trash, Copy, Download, FolderOpen, Layers, Palette, Plus, Ruler, SearchX, Upload } from '@keyline-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/i18n/provider';
import { SOUND_PACKS, previewSound, setSoundEnabled, setSoundPack, setSoundVolume, type SoundSettings } from '@/lib/sound';
import { useSoundSettings } from '@/lib/useSoundSettings';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { AnimatedBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { AppModal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RangeSlider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toaster';
import { downloadTextFile, showToast, slugifyFilePart } from '../feedback';
import { TEMPLATE_META, projectData, projectThemeConfig, type NocturneProject } from '../project';
import { activeProjectOf, useEditorStore } from '../store';
import { useBreakpoint } from '../hooks/useMediaQuery';
import { ExportDialogContent } from './ExportDialog';
import { PanelSearch } from './leftPanelKit';
import { PublishDialogContent } from './PublishDialog';
import { StarterDialogContent } from './StarterDialog';
import { TemplateThumb } from './TemplateThumb';
import {
  TEMPLATE_CATEGORY_FILTERS,
  TEMPLATE_CATEGORY_LABEL_KEYS,
  templateCategoryCount,
  templateMatchesQuery,
  templateSummary,
  type TemplateCategoryFilter,
} from './templateMeta';
import { ThemeDialogContent } from './ThemeDialog';

function relativeTime(iso: string, t: (key: string, values?: Record<string, string | number>) => string): string {
  const diff = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diff) || diff < 60000) return t('projects.justNow');
  if (diff < 3600000) return t('projects.minutesAgo', { count: Math.floor(diff / 60000) });
  if (diff < 86400000) return t('projects.hoursAgo', { count: Math.floor(diff / 3600000) });
  return iso.slice(0, 10);
}

function ProjectNameInput({ project }: { project: NocturneProject }) {
  const { t } = useI18n();
  const renameProject = useEditorStore((state) => state.renameProject);
  const [value, setValue] = useState(project.name);
  useEffect(() => setValue(project.name), [project.id, project.name]);
  const commit = () => {
    if (value.trim() && value.trim() !== project.name) {
      renameProject(value.trim());
      playSound('check');
    } else {
      setValue(project.name);
    }
  };
  return (
    <Input
      label={t('topbar.project')}
      value={value}
      onChange={setValue}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
          event.preventDefault();
          (event.target as HTMLInputElement).blur();
        }
        event.stopPropagation();
      }}
      classNames={{
        root: 'gap-1',
        label: 'px-0.5 text-[11px] font-normal text-muted-foreground',
        field: 'h-9 rounded-lg',
        input: 'text-sm',
      }}
    />
  );
}

function ProjectsContent() {
  const { t } = useI18n();
  const projects = useEditorStore((state) => state.projects);
  const activeProjectId = useEditorStore((state) => state.activeProjectId);
  const activeProject = useEditorStore(activeProjectOf);
  const openProject = useEditorStore((state) => state.openProject);
  const duplicateProject = useEditorStore((state) => state.duplicateProject);
  const deleteProject = useEditorStore((state) => state.deleteProject);
  const restoreProjects = useEditorStore((state) => state.restoreProjects);
  const createStarterProjectAction = useEditorStore((state) => state.createStarterProjectAction);
  const createBlankProjectAction = useEditorStore((state) => state.createBlankProjectAction);
  const exportProjectJson = useEditorStore((state) => state.exportProjectJson);
  const importProjectFromJson = useEditorStore((state) => state.importProjectFromJson);
  const fileRef = useRef<HTMLInputElement>(null);

  const onDelete = (project: NocturneProject) => {
    const snapshot = deleteProject(project.id);
    if (!snapshot) return;
    playSound('delete');
    toast(t('toast.projectDeleted'), {
      action: {
        label: t('toast.undo'),
        onClick: () => useEditorStore.getState().restoreProjects(snapshot),
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          const ok = importProjectFromJson(await file.text());
          showToast(t(ok ? 'toast.imported' : 'projects.importError'), ok ? 'success' : 'error');
        }}
      />
      <div className="rounded-xl border border-border bg-background/50 p-3">
        <ProjectNameInput project={activeProject} />
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          className="h-9"
          onClick={() => {
            useEditorStore.getState().setModal('starter');
            playSound('open');
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {t('topbar.newStarter')}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="h-9"
          onClick={() => {
            createBlankProjectAction();
            playSound('open');
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          {t('topbar.newBlank')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-9"
          onClick={() => {
            const json = exportProjectJson();
            if (json && downloadTextFile(`${slugifyFilePart(activeProject.name)}.nocturne.json`, json)) {
              showToast(t('toast.exported'), 'success');
              playSound('success');
            }
          }}
        >
          <Download className="size-4" aria-hidden="true" />
          {t('topbar.exportProject')}
        </Button>
        <Button variant="outline" size="sm" className="h-9" onClick={() => fileRef.current?.click()}>
          <Upload className="size-4" aria-hidden="true" />
          {t('topbar.importProject')}
        </Button>
      </div>

      <ul className="flex flex-col gap-2">
        {projects.map((project) => {
          const active = project.id === activeProjectId;
          return (
            <li key={project.id}>
              <Card
                variant={active ? 'muted' : 'outlined'}
                size="compact"
                className={cn('border-border bg-card/60', active && 'border-primary/50 bg-primary/5')}
              >
                <CardHeader className="flex-row items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="flex items-center gap-2 truncate text-sm font-semibold text-foreground">
                      <span className="truncate">{project.name}</span>
                      {active ? (
                        <AnimatedBadge status="info" size="sm">
                          {t('projects.current')}
                        </AnimatedBadge>
                      ) : null}
                    </CardTitle>
                    <CardDescription className="text-[11px]">
                      {t('projects.cardCount', { count: project.cards.length })} · {relativeTime(project.updatedAt, t)}
                    </CardDescription>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <IconButton
                      label={t('projects.open')}
                      size="sm"
                      disabled={active}
                      onClick={() => {
                        openProject(project.id);
                        playSound('open');
                      }}
                    >
                      <FolderOpen className="size-4" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={t('topbar.duplicateProject')}
                      size="sm"
                      onClick={() => {
                        duplicateProject(project.id);
                        playSound('copy');
                      }}
                    >
                      <Copy className="size-4" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={t('topbar.deleteProject')}
                      size="sm"
                      tone="danger"
                      onClick={() => onDelete(project)}
                    >
                      <Trash className="size-4" aria-hidden="true" />
                    </IconButton>
                  </div>
                </CardHeader>
                {active ? (
                  <CardContent className="pt-0">
                    <p className="n-mono truncate text-[10px] text-muted-foreground">
                      @{project.github.username} · {project.github.snapshot.fetchedAt.slice(0, 10)}
                    </p>
                  </CardContent>
                ) : null}
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const PAGE_SIZE = 6;

function TemplatesContent() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const openTemplateAsNewProject = useEditorStore((state) => state.openTemplateAsNewProject);
  const appendTemplate = useEditorStore((state) => state.appendTemplate);
  const setModal = useEditorStore((state) => state.setModal);
  const reduceMotion = useReducedMotion();
  const [category, setCategory] = useState<TemplateCategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const data = useMemo(() => projectData(project), [project]);
  const theme = useMemo(() => projectThemeConfig(project, previewTheme), [project, previewTheme]);
  const needle = query.trim().toLowerCase();

  const filtered = useMemo(
    () =>
      TEMPLATE_META.filter(
        (meta) => (category === 'all' || meta.category === category) && templateMatchesQuery(meta, needle, t),
      ),
    [category, needle, t],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const visible = filtered.slice(pageStart, pageStart + PAGE_SIZE);
  const rangeLabel =
    visible.length === 0
      ? t('templates.rangeEmpty', { total: filtered.length })
      : t('templates.range', {
          from: pageStart + 1,
          to: pageStart + visible.length,
          total: filtered.length,
        });
  const previewName = previewTheme === 'paper' ? t('topbar.themePaper') : t('topbar.themeDusk');

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [safePage, category, needle]);

  const selectCategory = (value: string) => {
    setCategory(value as TemplateCategoryFilter);
    setPage(1);
    playSound('select');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-border bg-card/60 px-5 py-3 lg:flex-row lg:items-center lg:gap-3">
        <Tabs value={category} onValueChange={selectCategory} variant="pill" className="min-w-0 flex-1">
          <TabsList className="bg-background/40">
            {TEMPLATE_CATEGORY_FILTERS.map((id) => (
              <TabsTrigger key={id} value={id} className="gap-1.5 px-2.5 py-1.5 text-xs">
                {t(TEMPLATE_CATEGORY_LABEL_KEYS[id])}
                <span
                  aria-hidden="true"
                  data-template-tab-count={id}
                  className="n-mono rounded-full bg-foreground/10 px-1.5 text-[10px] font-medium leading-4 opacity-80"
                >
                  {templateCategoryCount(id)}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="w-full shrink-0 lg:w-48">
          <PanelSearch
            value={query}
            onChange={(next) => {
              setQuery(next);
              setPage(1);
            }}
            placeholder={t('left.searchTemplates')}
            label={t('left.searchTemplates')}
            clearLabel={t('left.clearSearch')}
            testId="template-picker-search"
          />
        </div>
      </div>

      <div
        ref={scrollRef}
        data-testid="template-picker-scroll"
        className="n-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4"
      >
        {visible.length === 0 ? (
          <div
            role="status"
            data-testid="template-picker-empty"
            className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/30 px-5 py-10 text-center"
          >
            <span
              className="grid size-10 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-[color:var(--nocturne-lilac)]"
              aria-hidden="true"
            >
              <SearchX className="size-4" />
            </span>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">{t('left.templatesEmpty')}</p>
            <Button
              size="sm"
              variant="secondary"
              className="h-8 rounded-lg px-3 text-[11px] pointer-coarse:h-11"
              onClick={() => {
                setQuery('');
                setCategory('all');
                setPage(1);
              }}
            >
              {t('left.clearFilters')}
            </Button>
          </div>
        ) : (
          <motion.div
            key={`${category}:${safePage}`}
            data-testid="template-picker-grid"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            {visible.map((meta) => {
              const summary = templateSummary(meta);
              if (!summary) return null;
              const { first, cardCount, layerCount, width, height } = summary;
              const label = t(meta.labelKey);
              return (
                <article
                  key={meta.id}
                  data-testid={`template-card-${meta.id}`}
                  className={cn(
                    'group relative flex flex-col rounded-2xl border border-border bg-card/70 p-2.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] outline-none transition-[border-color,background-color,box-shadow,transform] duration-200',
                    'hover:border-primary/40 hover:bg-card focus-within:border-primary/45 focus-within:bg-card',
                    'motion-safe:hover:-translate-y-0.5 motion-safe:focus-within:-translate-y-0.5',
                  )}
                >
                  <TemplateThumb doc={first} data={data} theme={theme} fit="contain" />
                  <div className="mt-3 flex min-w-0 flex-1 flex-col px-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
                        <span className="size-1.5 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
                        <span className="truncate">{t(meta.categoryKey)}</span>
                      </span>
                      <span
                        data-template-meta="cards"
                        className="n-mono shrink-0 rounded-full border border-border/70 bg-background/40 px-1.5 text-[10px] font-medium leading-4 text-muted-foreground"
                      >
                        {cardCount === 1 ? t('templates.countOne') : t('templates.count', { count: cardCount })}
                      </span>
                    </div>
                    <h3 className="mt-1.5 truncate text-sm font-semibold leading-5 text-foreground" title={label}>
                      {label}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        data-template-meta="layers"
                        className="inline-flex h-5 items-center gap-1 rounded-md border border-border/70 bg-background/40 px-1.5 text-[10px] font-medium text-muted-foreground"
                      >
                        <Layers className="size-3" aria-hidden="true" />
                        {t(layerCount === 1 ? 'left.cardMetaLayersOne' : 'left.cardMetaLayers', { count: layerCount })}
                      </span>
                      <span
                        data-template-meta="size"
                        className="n-mono inline-flex h-5 items-center gap-1 rounded-md border border-border/70 bg-background/40 px-1.5 text-[10px] font-medium text-muted-foreground"
                      >
                        <Ruler className="size-3" aria-hidden="true" />
                        {width} × {height}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border/60 pt-2.5">
                      <Button
                        variant="primary"
                        size="sm"
                        className="h-8 flex-1 whitespace-nowrap rounded-xl px-2.5 text-[11px] shadow-[0_6px_18px_-10px_rgba(169,173,224,0.7)] pointer-coarse:h-11"
                        onClick={() => {
                          const opened = openTemplateAsNewProject(meta.id, label);
                          if (opened) {
                            playSound('success');
                            showToast(t('toast.templateOpened', { name: label }), 'success');
                            setModal(null);
                          }
                        }}
                      >
                        <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                        {t('templates.useNew')}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="h-8 flex-1 whitespace-nowrap rounded-xl border-border/80 bg-background/40 px-2.5 text-[11px] hover:bg-muted/70 pointer-coarse:h-11"
                        onClick={() => {
                          const added = appendTemplate(meta.id);
                          if (added > 0) {
                            playSound('drop');
                            toast(t('toast.templateAppended', { name: label }), {
                              action: {
                                label: t('toast.undo'),
                                onClick: () => useEditorStore.getState().undo(),
                              },
                            });
                          }
                        }}
                      >
                        <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                        {t('templates.append')}
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </motion.div>
        )}
      </div>

      <div
        data-testid="template-picker-footer"
        className="flex shrink-0 flex-col gap-2.5 border-t border-border bg-card px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
      >
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
            <span
              data-testid="template-picker-page"
              className="inline-flex items-center gap-1.5 font-medium text-foreground/90"
            >
              <span className="size-1.5 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
              {t('templates.page', { page: safePage, total: totalPages })}
            </span>
            <span className="h-3 w-px shrink-0 bg-border" aria-hidden="true" />
            <span data-testid="template-picker-range" className="n-mono text-muted-foreground">
              {rangeLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
            <span className="inline-flex h-4 items-center rounded-full border border-primary/25 bg-primary/10 px-1.5 font-medium text-[color:var(--nocturne-lilac)]">
              {t(TEMPLATE_CATEGORY_LABEL_KEYS[category])}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Palette className="size-3" aria-hidden="true" />
              {t('templates.previewLabel', { theme: previewName })}
            </span>
          </div>
        </div>
        <Pagination
          totalPages={totalPages}
          page={safePage}
          className="shrink-0 self-center sm:self-auto"
          onPageChange={(next) => {
            setPage(next);
            playSound('select');
          }}
        />
      </div>
    </div>
  );
}

function SettingsContent() {
  const { t, locale, setLocale } = useI18n();
  const sound = useSoundSettings();
  const [localSound, setLocalSound] = useState<SoundSettings>(sound);
  useEffect(() => setLocalSound(sound), [sound]);

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-3" aria-labelledby="settings-sound-heading">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="settings-sound-heading" className="text-sm font-semibold text-foreground">
              {t('settings.sound')}
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">{t('settings.soundHint')}</p>
          </div>
          <Switch
            checked={sound.enabled}
            onCheckedChange={(checked) => {
              setSoundEnabled(checked);
              playSound(checked ? 'toggleOn' : 'toggleOff');
            }}
            label={sound.enabled ? t('topbar.soundOn') : t('topbar.soundOff')}
          />
        </div>
        <div className={cn('flex flex-col gap-2.5 rounded-xl border border-border bg-background/50 p-3', !sound.enabled && 'opacity-55')}>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{t('settings.volume')}</span>
            <span className="n-mono">{Math.round(localSound.volume * 100)}%</span>
          </div>
          <RangeSlider
            min={0}
            max={100}
            step={1}
            value={Math.round(localSound.volume * 100)}
            showTicks={false}
            disabled={!sound.enabled}
            aria-label={t('settings.volume')}
            formatValueText={(value) => `${value}%`}
            onValueChange={(value) => {
              setLocalSound((current) => ({ ...current, volume: value / 100 }));
              setSoundVolume(value / 100);
            }}
          />
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-40 flex-1">
              <span className="mb-1 block px-0.5 text-[11px] text-muted-foreground">{t('settings.feel')}</span>
              <Select
                value={sound.pack}
                onValueChange={(value) => {
                  setSoundPack(value as SoundSettings['pack']);
                  setLocalSound((current) => ({ ...current, pack: value as SoundSettings['pack'] }));
                }}
                disabled={!sound.enabled}
              >
                <SelectTrigger className="h-8 w-full rounded-lg text-xs">
                  <SelectValue placeholder={sound.pack} />
                </SelectTrigger>
                <SelectContent>
                  {SOUND_PACKS.map((pack) => (
                    <SelectItem key={pack} value={pack}>
                      {pack}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="h-8"
              disabled={!sound.enabled}
              onClick={() => previewSound('drop')}
            >
              {t('settings.preview')}
            </Button>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="settings-language-heading">
        <h3 id="settings-language-heading" className="text-sm font-semibold text-foreground">
          {t('settings.language')}
        </h3>
        <RadioGroup
          value={locale}
          onValueChange={(value) => {
            if (value === 'en' || value === 'ja' || value === 'zh-CN') {
              setLocale(value);
              playSound('select');
            }
          }}
          orientation="horizontal"
          aria-label={t('settings.language')}
        >
          <RadioGroupItem value="en" label="English" />
          <RadioGroupItem value="ja" label="日本語" />
          <RadioGroupItem value="zh-CN" label="简体中文" />
        </RadioGroup>
        <p className="text-xs leading-relaxed text-muted-foreground">{t('settings.reducedMotion')}</p>
      </section>
    </div>
  );
}

function ShortcutsContent() {
  const { t } = useI18n();
  const groups: Array<{ title: string; items: Array<{ keys: string[]; label: string }> }> = [
    {
      title: t('shortcuts.groupGeneral'),
      items: [
        { keys: ['Ctrl/⌘', 'K'], label: t('shortcuts.command') },
        { keys: ['?'], label: t('shortcuts.help') },
        { keys: ['Esc'], label: t('shortcuts.escape') },
        { keys: ['Ctrl/⌘', 'S'], label: t('shortcuts.save') },
        { keys: ['Ctrl/⌘', 'Shift', 'E'], label: t('shortcuts.export') },
        { keys: ['Ctrl/⌘', 'Shift', 'P'], label: t('shortcuts.publish') },
      ],
    },
    {
      title: t('shortcuts.groupView'),
      items: [
        { keys: ['R'], label: t('shortcuts.replay') },
        { keys: ['L'], label: t('shortcuts.loop') },
        { keys: ['T'], label: t('shortcuts.themeToggle') },
        { keys: ['F'], label: t('shortcuts.focus') },
        { keys: ['Ctrl/⌘', 'B'], label: t('shortcuts.leftPanel') },
        { keys: ['Ctrl/⌘', 'Alt', 'B'], label: t('shortcuts.rightPanel') },
      ],
    },
    {
      title: t('shortcuts.groupEdit'),
      items: [
        { keys: ['Ctrl/⌘', 'Z'], label: t('shortcuts.undo') },
        { keys: ['Ctrl/⌘', 'Shift', 'Z'], label: t('shortcuts.redo') },
        { keys: ['Ctrl/⌘', 'D'], label: t('shortcuts.duplicate') },
        { keys: ['Ctrl/⌘', 'C'], label: t('common.copy') },
        { keys: ['Ctrl/⌘', 'V'], label: t('shortcuts.paste') },
        { keys: ['Delete'], label: t('shortcuts.delete') },
        { keys: ['Ctrl/⌘', 'A'], label: t('shortcuts.selectAll') },
        { keys: ['←', '↑', '↓', '→'], label: t('shortcuts.nudge') },
        { keys: ['Shift', '←', '↑', '↓', '→'], label: t('shortcuts.nudgeBig') },
      ],
    },
    {
      title: t('shortcuts.groupArrange'),
      items: [
        { keys: ['Ctrl/⌘', 'Shift', ']'], label: t('shortcuts.front') },
        { keys: ['Ctrl/⌘', ']'], label: t('shortcuts.forward') },
        { keys: ['Ctrl/⌘', '['], label: t('shortcuts.backward') },
        { keys: ['Ctrl/⌘', 'Shift', '['], label: t('shortcuts.back') },
      ],
    },
    {
      title: t('shortcuts.groupStage'),
      items: [
        { keys: ['V'], label: t('stage.selectTool') },
        { keys: ['H'], label: t('stage.handTool') },
        { keys: ['Shift', '1'], label: t('shortcuts.zoomFit') },
        { keys: ['Ctrl/⌘', '0'], label: t('stage.zoomReset') },
        { keys: ['Ctrl/⌘', '+'], label: t('shortcuts.zoomIn') },
        { keys: ['Ctrl/⌘', '-'], label: t('shortcuts.zoomOut') },
        { keys: ['Space', 'Drag'], label: t('shortcuts.pan') },
      ],
    },
    {
      title: t('shortcuts.groupTimeline'),
      items: [
        { keys: ['←', '→'], label: t('shortcuts.timelineStep') },
        { keys: ['PgUp', 'PgDn'], label: t('shortcuts.timelinePage') },
        { keys: ['Ctrl/⌘', 'A'], label: t('shortcuts.selectKeys') },
        { keys: ['←', '→'], label: t('shortcuts.nudgeKeys') },
        { keys: ['Shift', '←', '→'], label: t('shortcuts.nudgeKeysBig') },
        { keys: ['Alt', 'Drag'], label: t('shortcuts.disableSnap') },
      ],
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
      {groups.map((group) => (
        <section key={group.title} className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{group.title}</h3>
          <dl className="flex flex-col gap-1.5">
            {group.items.map((item) => (
              <div key={`${item.label}-${item.keys.join('-')}`} className="flex items-center justify-between gap-3 text-xs">
                <dt className="text-muted-foreground">{item.label}</dt>
                <dd className="flex shrink-0 items-center gap-1">
                  {item.keys.map((key) => (
                    <kbd key={key} className="n-mono rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] text-foreground">
                      {key}
                    </kbd>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

export function Dialogs() {
  const { t } = useI18n();
  const modal = useEditorStore((state) => state.modal);
  const setModal = useEditorStore((state) => state.setModal);
  const breakpoint = useBreakpoint();

  const titles: Record<Exclude<typeof modal, null>, { title: string; subtitle?: string; className?: string }> = {
    projects: { title: t('projects.modalTitle'), className: 'max-w-2xl' },
    templates: { title: t('templates.modalTitle'), subtitle: t('templates.subtitle'), className: 'max-w-4xl' },
    settings: { title: t('settings.title'), className: 'max-w-lg' },
    shortcuts: { title: t('shortcuts.title'), className: 'max-w-2xl' },
    starter: { title: t('starter.modalTitle'), subtitle: t('starter.subtitle'), className: 'max-w-3xl' },
    theme: { title: t('theme.modalTitle'), subtitle: t('theme.subtitle'), className: 'max-w-5xl' },
    export: { title: t('export.modalTitle'), subtitle: t('export.subtitle'), className: 'max-w-5xl' },
    publish: { title: t('publish.modalTitle'), subtitle: t('publish.subtitle'), className: 'max-w-3xl' },
  };
  const current = modal ? titles[modal] : null;

  return (
    <AppModal
      viewId={modal}
      onClose={() => {
        setModal(null);
        playSound('close');
      }}
      title={current?.title ?? ''}
      subtitle={current?.subtitle}
      className={current?.className}
      placement={breakpoint === 'phone' ? 'bottom' : 'center'}
      bodyScroll={modal !== 'templates'}
    >
      {modal === 'projects' ? <ProjectsContent /> : null}
      {modal === 'templates' ? <TemplatesContent /> : null}
      {modal === 'settings' ? <SettingsContent /> : null}
      {modal === 'shortcuts' ? <ShortcutsContent /> : null}
      {modal === 'starter' ? <StarterDialogContent /> : null}
      {modal === 'theme' ? <ThemeDialogContent /> : null}
      {modal === 'export' ? <ExportDialogContent /> : null}
      {modal === 'publish' ? <PublishDialogContent /> : null}
    </AppModal>
  );
}
