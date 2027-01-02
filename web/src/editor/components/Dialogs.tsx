import {
  ArrowUpRight,
  Bin as Trash,
  CircleUser,
  CircleVolumeLow,
  Clock,
  Copy,
  Download,
  Eye,
  FolderOpen,
  Frame,
  GalleryVertical,
  Info,
  Keyboard,
  Keyframes,
  Language,
  Layers,
  Palette,
  PencilRuler,
  Play,
  Plus,
  Ruler,
  SearchX,
  Sparkles,
  Upload,
} from '@keyline-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '@/i18n/provider';
import type { IconComponent } from '@/lib/icons';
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

/* Shared dialog rhythm for the project manager, settings and shortcuts sheets. */
const DIALOG_CARD =
  'rounded-xl border border-border/70 bg-background/40 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]';
const DIALOG_EYEBROW =
  'flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground';

function DialogIconChip({
  icon: Icon,
  tone = 'primary',
  className,
}: {
  icon: IconComponent;
  tone?: 'primary' | 'neutral';
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-xl border shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]',
        tone === 'primary'
          ? 'border-primary/30 bg-primary/15 text-[color:var(--nocturne-lilac)]'
          : 'border-border/70 bg-card/70 text-muted-foreground',
        className,
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

function DialogEyebrow({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className={DIALOG_EYEBROW}>
      <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-primary/80" />
      <span className="min-w-0 truncate">{children}</span>
      {hint ? <span className="ml-auto shrink-0">{hint}</span> : null}
    </div>
  );
}

function DialogKeycap({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'accent' }) {
  return (
    <kbd
      className={cn(
        'n-mono inline-flex h-6 min-w-6 shrink-0 items-center justify-center whitespace-nowrap rounded-md border px-1.5 text-[10px] font-medium leading-none shadow-[0_1px_0_rgba(0,0,0,0.4),inset_0_1px_0_rgba(221,221,245,0.08)]',
        tone === 'accent'
          ? 'border-primary/40 bg-primary/15 text-[color:var(--nocturne-lilac)]'
          : 'border-border/80 bg-background/70 text-foreground/90',
      )}
    >
      {children}
    </kbd>
  );
}

function DialogSectionHead({
  id,
  icon,
  title,
  hint,
  aside,
}: {
  id: string;
  icon: IconComponent;
  title: string;
  hint?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <DialogIconChip icon={icon} />
        <div className="min-w-0">
          <h3 id={id} className="text-sm font-semibold leading-5 text-foreground">
            {title}
          </h3>
          {hint ? <p className="mt-0.5 max-w-md text-xs leading-relaxed text-muted-foreground">{hint}</p> : null}
        </div>
      </div>
      {aside ? <div className="flex shrink-0 items-center gap-2">{aside}</div> : null}
    </div>
  );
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
        label: 'px-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground',
        field: 'h-10 rounded-xl border-border/80 bg-card/60 shadow-[inset_0_1px_2px_rgba(0,0,0,0.2)] pointer-coarse:h-11',
        input: 'text-sm font-semibold',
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
  const projectCardCount = (count: number) => t(count === 1 ? 'projects.cardCountOne' : 'projects.cardCount', { count });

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
    <div className="flex flex-col gap-5" data-testid="projects-dialog">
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

      <section
        className={cn(DIALOG_CARD, 'flex flex-col gap-3 border-primary/25 bg-primary/[0.045] p-3.5')}
        aria-labelledby="projects-active-heading"
        data-testid="projects-active"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <DialogIconChip icon={GalleryVertical} />
            <div className="min-w-0">
              <div className={DIALOG_EYEBROW}>
                <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-primary/80" />
                <span id="projects-active-heading" className="truncate">
                  {t('projects.activeProject')}
                </span>
              </div>
              <p className="n-mono mt-1 truncate text-[11px] text-muted-foreground">
                {projectCardCount(activeProject.cards.length)} · {relativeTime(activeProject.updatedAt, t)}
              </p>
            </div>
          </div>
          <AnimatedBadge status="info" size="sm">
            {t('projects.current')}
          </AnimatedBadge>
        </div>
        <ProjectNameInput project={activeProject} />
      </section>

      <div className="grid grid-cols-1 gap-3 min-[440px]:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-2" aria-label={t('projects.createLabel')}>
          <DialogEyebrow>{t('projects.createLabel')}</DialogEyebrow>
          <div className="flex flex-col gap-1.5">
            <Button
              variant="primary"
              size="sm"
              className="h-9 justify-start gap-2 rounded-xl px-3 text-xs shadow-[0_8px_20px_-12px_rgba(169,173,224,0.8)] pointer-coarse:h-11"
              onClick={() => {
                useEditorStore.getState().setModal('starter');
                playSound('open');
              }}
            >
              <Sparkles className="size-4 shrink-0" aria-hidden="true" />
              {t('topbar.newStarter')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="h-9 justify-start gap-2 rounded-xl border-border/80 bg-card/60 px-3 text-xs hover:border-primary/40 hover:bg-muted/60 pointer-coarse:h-11"
              onClick={() => {
                createBlankProjectAction();
                playSound('open');
              }}
            >
              <Plus className="size-4 shrink-0" aria-hidden="true" />
              {t('topbar.newBlank')}
            </Button>
          </div>
        </section>
        <section className="flex min-w-0 flex-col gap-2" aria-label={t('projects.backupLabel')}>
          <DialogEyebrow>{t('projects.backupLabel')}</DialogEyebrow>
          <div className="flex flex-col gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-9 justify-start gap-2 rounded-xl border-border/80 bg-card/40 px-3 text-xs hover:border-primary/40 hover:bg-muted/50 pointer-coarse:h-11"
              onClick={() => {
                const json = exportProjectJson();
                if (json && downloadTextFile(`${slugifyFilePart(activeProject.name)}.nocturne.json`, json)) {
                  showToast(t('toast.exported'), 'success');
                  playSound('success');
                }
              }}
            >
              <Download className="size-4 shrink-0" aria-hidden="true" />
              {t('topbar.exportProject')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 justify-start gap-2 rounded-xl border-border/80 bg-card/40 px-3 text-xs hover:border-primary/40 hover:bg-muted/50 pointer-coarse:h-11"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="size-4 shrink-0" aria-hidden="true" />
              {t('topbar.importProject')}
            </Button>
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-2.5" aria-labelledby="projects-list-heading">
        <DialogEyebrow
          hint={
            <span className="n-mono rounded-full border border-border/70 bg-card/70 px-1.5 text-[10px] font-medium normal-case leading-4 tracking-normal text-muted-foreground">
              {projects.length}
            </span>
          }
        >
          <span id="projects-list-heading">{t('projects.yourProjects')}</span>
        </DialogEyebrow>
        <ul className="flex flex-col gap-2" data-testid="project-list">
          {projects.map((project) => {
            const active = project.id === activeProjectId;
            const when = relativeTime(project.updatedAt, t);
            return (
              <li key={project.id} data-testid={`project-card-${project.id}`} data-active={active ? 'true' : 'false'}>
                <article
                  className={cn(
                    'relative flex flex-col gap-2.5 overflow-hidden rounded-2xl border p-3 transition-colors',
                    active
                      ? 'border-primary/45 bg-[color-mix(in_srgb,var(--primary)_8%,var(--card))] shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]'
                      : 'border-border/80 bg-card/50 hover:border-primary/35 hover:bg-card/70',
                  )}
                >
                  {active ? (
                    <span aria-hidden="true" className="absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-primary" />
                  ) : null}
                  <div className="flex items-start gap-3 pl-1">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-9 shrink-0 place-items-center rounded-xl border shadow-[inset_0_1px_0_rgba(221,221,245,0.06)]',
                        active
                          ? 'border-primary/35 bg-primary/15 text-[color:var(--nocturne-lilac)]'
                          : 'border-border/70 bg-background/50 text-muted-foreground',
                      )}
                    >
                      <GalleryVertical className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="min-w-0 truncate text-sm font-semibold leading-5 text-foreground" title={project.name}>
                          {project.name}
                        </h3>
                        {active ? (
                          <AnimatedBadge status="info" size="sm">
                            {t('projects.current')}
                          </AnimatedBadge>
                        ) : null}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Layers className="size-3 shrink-0" aria-hidden="true" />
                          {projectCardCount(project.cards.length)}
                        </span>
                        <span aria-hidden="true" className="h-3 w-px bg-border" />
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3 shrink-0" aria-hidden="true" />
                          {t('projects.updated', { when })}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pl-1 pt-2.5">
                    <span className="n-mono inline-flex min-w-0 items-center gap-1.5 text-[10px] text-muted-foreground">
                      <CircleUser className="size-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">@{project.github.username}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{project.github.snapshot.fetchedAt.slice(0, 10)}</span>
                    </span>
                    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg border-border/80 bg-card/70 px-2.5 text-[11px] hover:border-primary/45 pointer-coarse:h-11"
                        disabled={active}
                        onClick={() => {
                          openProject(project.id);
                          playSound('open');
                        }}
                      >
                        <FolderOpen className="size-3.5 shrink-0" aria-hidden="true" />
                        {t('projects.open')}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg border-border/80 bg-card/70 px-2.5 text-[11px] hover:border-primary/45 pointer-coarse:h-11"
                        onClick={() => {
                          duplicateProject(project.id);
                          playSound('copy');
                        }}
                      >
                        <Copy className="size-3.5 shrink-0" aria-hidden="true" />
                        {t('topbar.duplicateProject')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 gap-1.5 rounded-lg border border-transparent px-2.5 text-[11px] text-muted-foreground hover:border-destructive/40 hover:bg-destructive/15 hover:text-destructive pointer-coarse:h-11"
                        onClick={() => onDelete(project)}
                      >
                        <Trash className="size-3.5 shrink-0" aria-hidden="true" />
                        {t('topbar.deleteProject')}
                      </Button>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </section>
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
  const soundSwitchLabel = sound.enabled ? t('topbar.soundOn') : t('topbar.soundOff');
  const soundStateLabel = sound.enabled ? t('settings.on') : t('settings.off');
  const languages: Array<{ value: 'en' | 'ja' | 'zh-CN'; label: string }> = [
    { value: 'en', label: 'English' },
    { value: 'ja', label: '日本語' },
    { value: 'zh-CN', label: '简体中文' },
  ];
  const fieldCaption = 'flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground';

  return (
    <div className="flex flex-col gap-5" data-testid="settings-dialog">
      <section className="flex flex-col gap-3" aria-labelledby="settings-sound-heading">
        <DialogSectionHead
          id="settings-sound-heading"
          icon={CircleVolumeLow}
          title={t('settings.sound')}
          hint={t('settings.soundHint')}
          aside={
            <>
              <span
                aria-hidden="true"
                data-testid="settings-sound-state"
                className={cn(
                  'inline-flex h-5 items-center rounded-full border px-2 text-[10px] font-semibold uppercase tracking-[0.08em]',
                  sound.enabled
                    ? 'border-primary/40 bg-primary/15 text-[color:var(--nocturne-lilac)]'
                    : 'border-border/70 bg-background/50 text-muted-foreground',
                )}
              >
                {soundStateLabel}
              </span>
              <Switch
                checked={sound.enabled}
                ariaLabel={soundSwitchLabel}
                controlClassName="pointer-coarse:h-11 pointer-coarse:w-[52px]"
                onCheckedChange={(checked) => {
                  setSoundEnabled(checked);
                  playSound(checked ? 'toggleOn' : 'toggleOff');
                }}
              />
            </>
          }
        />
        <div className={cn(DIALOG_CARD, 'flex flex-col gap-3.5 p-3.5')} data-disabled={sound.enabled ? 'false' : 'true'}>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className={fieldCaption}>
                <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-primary/70" />
                {t('settings.volume')}
              </span>
              <span className="n-mono inline-flex h-5 items-center rounded-md border border-border/70 bg-card/70 px-1.5 text-[10px] font-medium tabular-nums text-foreground/90">
                {Math.round(localSound.volume * 100)}%
              </span>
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
          </div>
          <div className="h-px bg-border/60" aria-hidden="true" />
          <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <span className={cn(fieldCaption, 'mb-1 block px-0.5')}>{t('settings.feel')}</span>
              <Select
                value={sound.pack}
                onValueChange={(value) => {
                  setSoundPack(value as SoundSettings['pack']);
                  setLocalSound((current) => ({ ...current, pack: value as SoundSettings['pack'] }));
                }}
                disabled={!sound.enabled}
              >
                <SelectTrigger className="h-9 w-full rounded-lg border-border/80 bg-card/50 px-2.5 text-xs pointer-coarse:h-11">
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
              className="h-9 gap-1.5 rounded-lg border-border/80 bg-card/60 px-3 text-xs hover:border-primary/45 pointer-coarse:h-11"
              disabled={!sound.enabled}
              onClick={() => previewSound('drop')}
            >
              <Play className="size-3.5 shrink-0" aria-hidden="true" />
              {t('settings.preview')}
            </Button>
          </div>
        </div>
      </section>

      <div className="h-px bg-border/70" aria-hidden="true" />

      <section className="flex flex-col gap-3" aria-labelledby="settings-language-heading">
        <DialogSectionHead
          id="settings-language-heading"
          icon={Language}
          title={t('settings.language')}
          hint={t('settings.languageHint')}
        />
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
          className="grid grid-cols-1 gap-1.5 sm:grid-cols-3"
        >
          {languages.map((language) => (
            <RadioGroupItem
              key={language.value}
              value={language.value}
              label={language.label}
              className="min-h-10 w-full rounded-xl border border-border/70 bg-background/40 px-3 py-2 text-xs transition-colors hover:border-primary/45 hover:bg-muted/40 pointer-coarse:min-h-11"
            />
          ))}
        </RadioGroup>
      </section>

      <div className={cn(DIALOG_CARD, 'flex items-start gap-2.5 px-3 py-2.5')}>
        <span
          aria-hidden="true"
          className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border border-border/70 bg-card/70 text-muted-foreground"
        >
          <Info className="size-3" />
        </span>
        <p className="text-[11px] leading-relaxed text-muted-foreground">{t('settings.reducedMotion')}</p>
      </div>
    </div>
  );
}

function ShortcutsContent() {
  const { t } = useI18n();
  const groups: Array<{ title: string; icon: IconComponent; items: Array<{ keys: string[]; label: string }> }> = [
    {
      title: t('shortcuts.groupGeneral'),
      icon: Keyboard,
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
      icon: Eye,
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
      icon: PencilRuler,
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
      icon: Layers,
      items: [
        { keys: ['Ctrl/⌘', 'Shift', ']'], label: t('shortcuts.front') },
        { keys: ['Ctrl/⌘', ']'], label: t('shortcuts.forward') },
        { keys: ['Ctrl/⌘', '['], label: t('shortcuts.backward') },
        { keys: ['Ctrl/⌘', 'Shift', '['], label: t('shortcuts.back') },
      ],
    },
    {
      title: t('shortcuts.groupStage'),
      icon: Frame,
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
      icon: Keyframes,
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
  const totalShortcuts = groups.reduce((total, group) => total + group.items.length, 0);

  return (
    <div className="flex flex-col gap-4" data-testid="shortcuts-dialog">
      <div className={cn(DIALOG_CARD, 'flex items-start justify-between gap-3 px-3.5 py-3')}>
        <div className="flex min-w-0 items-start gap-2.5">
          <DialogIconChip icon={Keyboard} />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">
              {t('shortcuts.summary', { count: totalShortcuts, groups: groups.length })}
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{t('shortcuts.reopenHint')}</p>
          </div>
        </div>
        <span className="flex shrink-0 items-center gap-1 pt-0.5" aria-hidden="true">
          <DialogKeycap tone="accent">?</DialogKeycap>
        </span>
      </div>

      <div className="columns-1 gap-3 sm:columns-2">
        {groups.map((group) => {
          const Icon = group.icon;
          return (
            <section
              key={group.title}
              aria-label={group.title}
              className={cn(DIALOG_CARD, 'mb-3 flex break-inside-avoid flex-col overflow-hidden bg-card/40')}
            >
              <div className="flex items-center gap-2 border-b border-border/60 bg-background/30 px-3 py-2">
                <span
                  aria-hidden="true"
                  className="grid size-5 shrink-0 place-items-center rounded-md border border-primary/30 bg-primary/15 text-[color:var(--nocturne-lilac)]"
                >
                  <Icon className="size-3" />
                </span>
                <h3 className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground/90">
                  {group.title}
                </h3>
                <span
                  aria-hidden="true"
                  className="n-mono shrink-0 rounded-full border border-border/70 bg-card/70 px-1.5 text-[10px] font-medium leading-4 text-muted-foreground"
                >
                  {group.items.length}
                </span>
              </div>
              <dl className="flex flex-col p-1">
                {group.items.map((item, index) => (
                  <div
                    key={`${item.label}-${index}`}
                    data-shortcut-row=""
                    className="flex items-start justify-between gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/40"
                  >
                    <dt className="min-w-0 flex-1 pt-0.5 text-[11px] leading-snug text-muted-foreground">{item.label}</dt>
                    <dd className="flex max-w-[60%] shrink-0 flex-wrap items-center justify-end gap-1">
                      {item.keys.map((key, keyIndex) => (
                        <DialogKeycap key={`${key}-${keyIndex}`}>{key}</DialogKeycap>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}
      </div>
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
    settings: { title: t('settings.title'), className: 'max-w-xl' },
    shortcuts: { title: t('shortcuts.title'), className: 'max-w-3xl' },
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
