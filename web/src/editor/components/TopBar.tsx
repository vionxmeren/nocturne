import {
  ChevronDown,
  Download,
  FolderOpen,
  GalleryVertical,
  Language,
  LayoutDashboard,
  MoreHorizontal,
  Paintbrush,
  PanelsTopLeft as Layout,
  Plus,
  Redo,
  Replay,
  Repeat,
  Search,
  Settings,
  Shuffle,
  Sparkles,
  Undo,
  Upload,
} from '@keyline-icons/react';
import { forwardRef, useRef, type ButtonHTMLAttributes } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown';
import { NocturneMark } from '@/components/ui/mark';
import { downloadTextFile, showToast, slugifyFilePart } from '../feedback';
import { useIsCoarsePointer, useToolbarTier } from '../hooks/useMediaQuery';
import { resolveToolbarLayout } from '../toolbarLayout';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import {
  MenuShortcut,
  SaveStatusIndicator,
  SHORTCUTS,
  ToolbarButton,
  TOPBAR_TOOLTIP_OFFSET,
  ToolbarDivider,
  TooltipHint,
} from './toolbar/ToolbarKit';
import {
  MENU_PANEL_CLASS,
  MENU_ROW_CLASS,
  MenuItemIcon,
  MenuItemText,
  MenuSectionLabel,
  MenuValueChip,
} from './toolbar/MenuKit';
import { MoreMenuContent } from './toolbar/MoreMenuContent';
import { ThemePill } from './toolbar/ThemePill';
import { ViewMenuItems } from './toolbar/ViewMenuItems';

interface ProjectTriggerProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  projectName: string;
  /** Micro caption shown above the name on the phone tier. */
  caption: string;
  label: string;
  compact: boolean;
  /** Phone keeps a two-line name without the leading glyph chip to fit 320px bars. */
  stacked: boolean;
  maxWidthClass: string;
  flex: boolean;
}

const ProjectTrigger = forwardRef<HTMLButtonElement, ProjectTriggerProps>(function ProjectTrigger(
  { projectName, caption, label, compact, stacked, maxWidthClass, flex, ...rest },
  ref,
) {
  return (
    <Tooltip content={projectName} side="bottom" sideOffset={TOPBAR_TOOLTIP_OFFSET}>
      <button
        {...rest}
        ref={ref}
        type="button"
        data-testid="project-menu-trigger"
        aria-label={label}
        className={cn(
          'group inline-flex min-w-0 cursor-pointer items-center rounded-xl border border-border bg-card/70 text-left text-xs font-medium text-foreground outline-none transition-[color,background-color,border-color,box-shadow] duration-150',
          'shadow-[inset_0_1px_0_rgba(221,221,245,0.05)] hover:border-primary/45 hover:bg-card focus-visible:ring-2 focus-visible:ring-ring',
          'data-[state=open]:border-primary/55 data-[state=open]:bg-primary/10',
          compact ? 'h-8 gap-1.5 px-2' : 'h-11 gap-2 px-2.5',
          stacked && 'gap-1.5 px-2.5 max-[359px]:gap-1 max-[359px]:px-2',
          maxWidthClass,
          flex ? 'shrink' : 'shrink-0',
        )}
      >
        {stacked ? null : (
          <span
            aria-hidden="true"
            className={cn(
              'grid shrink-0 place-items-center rounded-md border border-primary/25 bg-primary/12 text-[color:var(--nocturne-lilac)]',
              compact ? 'size-5' : 'size-7',
            )}
          >
            <GalleryVertical className={compact ? 'size-3' : 'size-3.5'} />
          </span>
        )}
        {stacked ? (
          <span className="flex min-w-0 flex-col items-start gap-1 leading-none">
            <span
              aria-hidden="true"
              className="w-full truncate text-[9px] font-semibold uppercase leading-none tracking-[0.1em] text-muted-foreground max-[359px]:hidden"
            >
              {caption}
            </span>
            <span className="w-full truncate text-xs font-medium leading-none text-foreground">{projectName}</span>
          </span>
        ) : (
          <span className="truncate">{projectName}</span>
        )}
        <span
          aria-hidden="true"
          className={cn(
            'grid shrink-0 place-items-center rounded-md text-muted-foreground transition-colors group-hover:text-foreground',
            compact || stacked ? 'size-4' : 'size-6',
          )}
        >
          <ChevronDown
            className={cn(
              'transition-transform duration-150 group-data-[state=open]:rotate-180',
              compact ? 'size-3.5' : 'size-4',
            )}
          />
        </span>
      </button>
    </Tooltip>
  );
});

export function TopBar() {
  const { t, locale, setLocale } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const pastCount = useEditorStore((state) => state.past.length);
  const futureCount = useEditorStore((state) => state.future.length);
  const setModal = useEditorStore((state) => state.setModal);
  const setCommandOpen = useEditorStore((state) => state.setCommandOpen);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const replayCard = useEditorStore((state) => state.replayCard);
  const createBlankProjectAction = useEditorStore((state) => state.createBlankProjectAction);
  const remixProject = useEditorStore((state) => state.remixProject);
  const exportProjectJson = useEditorStore((state) => state.exportProjectJson);
  const importProjectFromJson = useEditorStore((state) => state.importProjectFromJson);
  const updateCardSettings = useEditorStore((state) => state.updateCardSettings);

  const tier = useToolbarTier();
  const coarsePointer = useIsCoarsePointer();
  const layout = resolveToolbarLayout(tier, coarsePointer);
  const compact = layout.compact;
  const showDividers = tier !== 'phone';
  const loop = card.timeline?.loop ?? false;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const openExport = () => {
    setModal('export');
    playSound('open');
  };

  const openPublish = () => {
    setModal('publish');
    playSound('open');
  };

  const handleReplay = () => {
    replayCard();
    playSound('play');
  };

  const handleLoop = (checked: boolean) => {
    updateCardSettings({ timeline: { loop: checked } });
    playSound(checked ? 'toggleOn' : 'toggleOff');
  };

  const openPalette = () => {
    setCommandOpen(true);
    playSound('open');
  };

  const handleExport = () => {
    const json = exportProjectJson();
    if (!json) return;
    const downloaded = downloadTextFile(`${slugifyFilePart(project.name)}.nocturne.json`, json);
    if (downloaded) {
      showToast(t('toast.exported'), 'success');
      playSound('success');
    }
  };

  const handleImportFile = async (file: File | null | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const ok = importProjectFromJson(text);
      if (ok) {
        showToast(t('toast.imported'), 'success');
        playSound('success');
      } else {
        showToast(t('projects.importError'), 'error');
        playSound('error');
      }
    } catch {
      showToast(t('projects.importError'), 'error');
    }
  };

  const statusLabel = saveStatus === 'saved' ? t('status.saved') : saveStatus === 'saving' ? t('status.saving') : t('status.error');
  const snapshotTitle = `${t('status.snapshot')} · @${project.github.username} · ${project.github.snapshot.fetchedAt.slice(0, 10)}`;

  const showViewGroup = layout.view || layout.theme;
  const showUtilityGroup = layout.undo || layout.redo || layout.replay || layout.loop || layout.search;

  return (
    <header
      data-testid="topbar"
      data-tier={tier}
      data-density={compact ? 'compact' : 'touch'}
      aria-label={t('topbar.region')}
      className={cn(
        'relative flex shrink-0 items-center border-b border-border bg-card/85 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] backdrop-blur-md',
        layout.barClass,
        tier === 'phone' ? 'gap-1 px-2' : 'gap-1 px-2.5 sm:px-3',
      )}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        data-testid="import-file-input"
        onChange={(event) => {
          const file = event.target.files?.[0];
          void handleImportFile(file);
          event.target.value = '';
        }}
      />

      {/* Group 1: identity */}
      <div
        data-toolbar-group="identity"
        className={cn('flex min-w-0 items-center gap-1.5', layout.projectFlex && 'flex-1')}
      >
        {layout.mark ? (
          <a
            href="../"
            aria-label={t('app.name')}
            className={cn(
              'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring',
              compact ? 'h-8 min-w-8 px-1' : 'h-11 min-w-11 px-1.5',
            )}
          >
            <NocturneMark className={compact ? 'size-5' : 'size-6'} />
            {layout.wordmark ? (
              <span className="n-display text-sm font-semibold tracking-tight text-foreground">nocturne</span>
            ) : null}
          </a>
        ) : null}

        <DropdownMenu>
          <DropdownMenuTrigger>
            <ProjectTrigger
              projectName={project.name}
              caption={t('topbar.project')}
              label={`${t('topbar.project')}: ${project.name}`}
              compact={compact}
              stacked={tier === 'phone'}
              maxWidthClass={layout.projectMaxWidthClass}
              flex={layout.projectFlex}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className={cn(MENU_PANEL_CLASS, 'w-[min(22rem,calc(100vw-1rem))]')}>
            <DropdownMenuLabel className="p-0 pb-1.5">
              <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/70 p-2 shadow-[inset_0_1px_0_rgba(221,221,245,0.05)]">
                <span
                  aria-hidden="true"
                  className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/35 bg-primary/15 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.10)]"
                >
                  <GalleryVertical className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-semibold leading-4 text-foreground">{project.name}</span>
                    <span className="inline-flex h-4 shrink-0 items-center rounded-full border border-primary/30 bg-primary/15 px-1.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-[color:var(--nocturne-lilac)]">
                      {t('projects.current')}
                    </span>
                  </div>
                  <p className="n-mono mt-1 truncate text-[10px] text-muted-foreground">
                    {t(project.cards.length === 1 ? 'projects.cardCountOne' : 'projects.cardCount', {
                      count: project.cards.length,
                    })}{' '}
                    · @{project.github.username}
                  </p>
                </div>
              </div>
            </DropdownMenuLabel>
            <MenuSectionLabel>{t('commands.groupProjects')}</MenuSectionLabel>
            <DropdownMenuItem
              className={MENU_ROW_CLASS}
              onSelect={() => {
                setModal('projects');
                playSound('open');
              }}
            >
              <MenuItemIcon icon={FolderOpen} tone="primary" />
              <MenuItemText label={t('topbar.projects')} description={t('menu.descProjects')} />
            </DropdownMenuItem>
            <DropdownMenuItem
              className={MENU_ROW_CLASS}
              onSelect={() => {
                setModal('starter');
                playSound('open');
              }}
            >
              <MenuItemIcon icon={Sparkles} />
              <MenuItemText label={t('topbar.newStarter')} description={t('menu.descStarter')} />
            </DropdownMenuItem>
            <DropdownMenuItem
              className={MENU_ROW_CLASS}
              onSelect={() => {
                createBlankProjectAction();
                playSound('open');
              }}
            >
              <MenuItemIcon icon={Plus} />
              <MenuItemText label={t('topbar.newBlank')} description={t('menu.descBlank')} />
            </DropdownMenuItem>
            <DropdownMenuItem
              className={MENU_ROW_CLASS}
              onSelect={() => {
                setModal('templates');
                playSound('open');
              }}
            >
              <MenuItemIcon icon={Layout} />
              <MenuItemText label={t('topbar.newFromTemplate')} description={t('menu.descTemplate')} />
            </DropdownMenuItem>
            <DropdownMenuSeparator className="my-1.5 bg-border/80" />
            <MenuSectionLabel>{t('menu.groupStudio')}</MenuSectionLabel>
            <DropdownMenuItem
              className={MENU_ROW_CLASS}
              onSelect={() => {
                setModal('theme');
                playSound('open');
              }}
            >
              <MenuItemIcon icon={Paintbrush} />
              <MenuItemText label={t('topbar.themeStudio')} description={t('menu.descTheme')} />
            </DropdownMenuItem>
            <DropdownMenuItem
              className={MENU_ROW_CLASS}
              onSelect={() => {
                const seed = remixProject();
                showToast(t('toast.remixed', { seed }), 'success');
                playSound('drop');
              }}
            >
              <MenuItemIcon icon={Shuffle} />
              <MenuItemText label={t('topbar.remix')} description={t('menu.descRemix')} />
            </DropdownMenuItem>
            <DropdownMenuSeparator className="my-1.5 bg-border/80" />
            <MenuSectionLabel>{t('commands.groupShare')}</MenuSectionLabel>
            <DropdownMenuItem className={MENU_ROW_CLASS} onSelect={openExport}>
              <MenuItemIcon icon={Download} tone="primary" />
              <MenuItemText label={`${t('topbar.export')}...`} description={t('menu.descExportDialog')} />
              <MenuShortcut keys={SHORTCUTS.export} />
            </DropdownMenuItem>
            <DropdownMenuItem className={MENU_ROW_CLASS} onSelect={openPublish}>
              <MenuItemIcon icon={Upload} tone="primary" />
              <MenuItemText label={`${t('topbar.publish')}...`} description={t('menu.descPublish')} />
              <MenuShortcut keys={SHORTCUTS.publish} />
            </DropdownMenuItem>
            <DropdownMenuItem className={MENU_ROW_CLASS} onSelect={handleExport}>
              <MenuItemIcon icon={Download} />
              <MenuItemText label={t('topbar.exportProject')} />
            </DropdownMenuItem>
            <DropdownMenuItem
              className={MENU_ROW_CLASS}
              onSelect={() => {
                fileInputRef.current?.click();
                playSound('open');
              }}
            >
              <MenuItemIcon icon={Upload} />
              <MenuItemText label={t('topbar.importProject')} />
            </DropdownMenuItem>
            <DropdownMenuSeparator className="my-1.5 bg-border/80" />
            <MenuSectionLabel>{t('menu.groupPreferences')}</MenuSectionLabel>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className={MENU_ROW_CLASS} textValue={t('topbar.language')}>
                <MenuItemIcon icon={Language} />
                <MenuItemText label={t('topbar.language')} />
                <MenuValueChip>
                  {locale === 'ja' ? '日本語' : locale === 'zh-CN' ? '简体中文' : 'English'}
                </MenuValueChip>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className={cn(MENU_PANEL_CLASS, 'min-w-44')}>
                <DropdownMenuRadioGroup
                  value={locale}
                  onValueChange={(value) => {
                    if (value === 'en' || value === 'ja' || value === 'zh-CN') {
                      setLocale(value);
                      playSound('select');
                    }
                  }}
                >
                  <DropdownMenuRadioItem value="en" closeOnSelect className={MENU_ROW_CLASS}>
                    <span aria-hidden="true" className="n-mono w-5 shrink-0 text-[10px] font-medium text-muted-foreground">
                      EN
                    </span>
                    English
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="ja" closeOnSelect className={MENU_ROW_CLASS}>
                    <span aria-hidden="true" className="n-mono w-5 shrink-0 text-[10px] font-medium text-muted-foreground">
                      JA
                    </span>
                    日本語
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="zh-CN" closeOnSelect className={MENU_ROW_CLASS}>
                    <span aria-hidden="true" className="n-mono w-5 shrink-0 text-[10px] font-medium text-muted-foreground">
                      ZH
                    </span>
                    简体中文
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem
              className={MENU_ROW_CLASS}
              onSelect={() => {
                setModal('settings');
                playSound('open');
              }}
            >
              <MenuItemIcon icon={Settings} />
              <MenuItemText label={t('topbar.settings')} />
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Group 2: view controls */}
      {showViewGroup ? (
        <>
          {showDividers ? <ToolbarDivider compact={compact} /> : null}
          <div
            data-toolbar-group="view"
            className={cn('flex shrink-0 items-center', compact ? 'gap-1' : 'gap-1.5')}
          >
            {layout.view ? (
              <DropdownMenu>
                <DropdownMenuTrigger>
                  <ToolbarButton
                    data-testid="view-menu-trigger"
                    label={t('topbar.view')}
                    compact={compact}
                    showLabel={layout.viewLabel}
                    icon={<LayoutDashboard className="size-4" aria-hidden="true" />}
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className={cn(MENU_PANEL_CLASS, 'w-[min(21rem,calc(100vw-1rem))]')}>
                  <ViewMenuItems />
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            {layout.theme ? <ThemePill compact={compact} labels={layout.themeLabels} /> : null}
          </div>
        </>
      ) : null}

      {/* Group 3: history, preview and search utilities */}
      {showUtilityGroup ? (
        <>
          {showDividers ? <ToolbarDivider compact={compact} /> : null}
          <div
            data-toolbar-group="utility"
            className={cn(
              'flex shrink-0 items-center gap-0.5',
              tier !== 'phone' &&
                'rounded-xl border border-border/60 bg-background/40 p-0.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]',
            )}
          >
            {layout.undo ? (
              <ToolbarButton
                label={t('topbar.undo')}
                compact={compact}
                softDisabled={pastCount === 0}
                tooltip={<TooltipHint label={pastCount === 0 ? t('topbar.undoNothing') : t('topbar.undo')} keys={SHORTCUTS.undo} />}
                onClick={() => undo()}
                icon={<Undo className="size-4" aria-hidden="true" />}
              />
            ) : null}
            {layout.redo ? (
              <ToolbarButton
                label={t('topbar.redo')}
                compact={compact}
                softDisabled={futureCount === 0}
                tooltip={<TooltipHint label={futureCount === 0 ? t('topbar.redoNothing') : t('topbar.redo')} keys={SHORTCUTS.redo} />}
                onClick={() => redo()}
                icon={<Redo className="size-4" aria-hidden="true" />}
              />
            ) : null}
            {(layout.replay || layout.loop || layout.search) && tier !== 'phone' ? (
              <span
                aria-hidden="true"
                data-toolbar-separator="utility"
                className="mx-0.5 h-4 w-px shrink-0 bg-border/80"
              />
            ) : null}
            {layout.replay ? (
              <ToolbarButton
                label={t('topbar.replay')}
                compact={compact}
                shortcut={SHORTCUTS.replay}
                onClick={handleReplay}
                icon={<Replay className="size-4" aria-hidden="true" />}
              />
            ) : null}
            {layout.loop ? (
              <ToolbarButton
                label={t('topbar.loop')}
                compact={compact}
                pressed={loop}
                shortcut={SHORTCUTS.loop}
                onClick={() => handleLoop(!loop)}
                icon={<Repeat className="size-4" aria-hidden="true" />}
              />
            ) : null}
            {layout.search && (layout.replay || layout.loop) ? (
              <span
                aria-hidden="true"
                data-toolbar-separator="utility"
                className="mx-0.5 h-4 w-px shrink-0 bg-border/80"
              />
            ) : null}
            {layout.search ? (
              <ToolbarButton
                label={t('topbar.command')}
                compact={compact}
                shortcut={SHORTCUTS.palette}
                onClick={openPalette}
                icon={<Search className="size-4" aria-hidden="true" />}
              />
            ) : null}
          </div>
        </>
      ) : null}

      {layout.projectFlex ? null : <div className="min-w-0 flex-1" aria-hidden="true" />}

      {/* Group 4: save status */}
      {showDividers ? <ToolbarDivider compact={compact} /> : null}
      <div data-toolbar-group="status" className="flex shrink-0 items-center">
        <SaveStatusIndicator
          mode={layout.save}
          status={saveStatus}
          label={statusLabel}
          title={snapshotTitle}
          compact={compact}
        />
      </div>

      {/* Group 5: actions */}
      {showDividers ? <ToolbarDivider compact={compact} /> : null}
      <div data-toolbar-group="actions" className={cn('flex shrink-0 items-center', compact ? 'gap-1' : 'gap-1.5')}>
        {layout.export ? (
          <ToolbarButton
            label={t('topbar.export')}
            compact={compact}
            variant="secondary"
            showLabel
            shortcut={SHORTCUTS.export}
            onClick={openExport}
            icon={<Download className="size-4" aria-hidden="true" />}
          />
        ) : null}
        <ToolbarButton
          label={t('topbar.publish')}
          compact={compact}
          variant="primary"
          showLabel={layout.publish === 'labeled'}
          shortcut={SHORTCUTS.publish}
          onClick={openPublish}
          icon={<Upload className="size-[18px]" aria-hidden="true" />}
        />
        <DropdownMenu>
          <DropdownMenuTrigger>
            <ToolbarButton
              data-testid="more-menu-trigger"
              label={t('topbar.more')}
              compact={compact}
              icon={<MoreHorizontal className="size-4" aria-hidden="true" />}
            />
          </DropdownMenuTrigger>
          <MoreMenuContent layout={layout} onExport={openExport} />
        </DropdownMenu>
      </div>
    </header>
  );
}
