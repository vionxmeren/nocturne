import {
  ChevronDown,
  Download,
  FolderOpen,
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
  SaveStatusIndicator,
  SHORTCUTS,
  ToolbarButton,
  ToolbarDivider,
  TooltipHint,
} from './toolbar/ToolbarKit';
import { MoreMenuContent } from './toolbar/MoreMenuContent';
import { ThemePill } from './toolbar/ThemePill';
import { ViewMenuItems } from './toolbar/ViewMenuItems';
import { ZoomControl } from './toolbar/ZoomControl';

interface ProjectTriggerProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  projectName: string;
  label: string;
  compact: boolean;
  maxWidthClass: string;
  flex: boolean;
}

const ProjectTrigger = forwardRef<HTMLButtonElement, ProjectTriggerProps>(function ProjectTrigger(
  { projectName, label, compact, maxWidthClass, flex, ...rest },
  ref,
) {
  return (
    <Tooltip content={projectName} side="bottom">
      <button
        {...rest}
        ref={ref}
        type="button"
        data-testid="project-menu-trigger"
        aria-label={label}
        className={cn(
          'inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 text-xs font-medium text-foreground outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring',
          compact ? 'h-8' : 'h-11',
          maxWidthClass,
          flex ? 'shrink' : 'shrink-0',
        )}
      >
        <span className="truncate">{projectName}</span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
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

  const showViewGroup = layout.view || layout.zoom || layout.theme;
  const showUtilityGroup = layout.undo || layout.redo || layout.replay || layout.loop || layout.search;

  return (
    <header
      data-testid="topbar"
      data-tier={tier}
      data-density={compact ? 'compact' : 'touch'}
      aria-label={t('topbar.region')}
      className={cn(
        'flex shrink-0 items-center border-b border-border bg-card/80 backdrop-blur',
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
      <div className={cn('flex min-w-0 items-center gap-1.5', layout.projectFlex && 'flex-1')}>
        {layout.mark ? (
          <a
            href="../"
            aria-label={t('app.name')}
            className={cn(
              'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring',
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
              label={`${t('topbar.project')}: ${project.name}`}
              compact={compact}
              maxWidthClass={layout.projectMaxWidthClass}
              flex={layout.projectFlex}
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            <DropdownMenuLabel>
              {t('topbar.project')} · {project.name}
            </DropdownMenuLabel>
            <DropdownMenuItem
              onSelect={() => {
                setModal('projects');
                playSound('open');
              }}
            >
              <FolderOpen className="size-4" aria-hidden="true" />
              {t('topbar.projects')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                setModal('starter');
                playSound('open');
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              {t('topbar.newStarter')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                createBlankProjectAction();
                playSound('open');
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              {t('topbar.newBlank')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                setModal('templates');
                playSound('open');
              }}
            >
              <Layout className="size-4" aria-hidden="true" />
              {t('topbar.newFromTemplate')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                setModal('theme');
                playSound('open');
              }}
            >
              <Paintbrush className="size-4" aria-hidden="true" />
              {t('topbar.themeStudio')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                const seed = remixProject();
                showToast(t('toast.remixed', { seed }), 'success');
                playSound('drop');
              }}
            >
              <Shuffle className="size-4" aria-hidden="true" />
              {t('topbar.remix')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={openExport}>
              <Download className="size-4" aria-hidden="true" />
              {t('topbar.export')}...
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={openPublish}>
              <Upload className="size-4" aria-hidden="true" />
              {t('topbar.publish')}...
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={handleExport}>
              <Download className="size-4" aria-hidden="true" />
              {t('topbar.exportProject')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                fileInputRef.current?.click();
                playSound('open');
              }}
            >
              <Upload className="size-4" aria-hidden="true" />
              {t('topbar.importProject')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <Language className="size-4" aria-hidden="true" />
                {t('topbar.language')}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuRadioGroup
                  value={locale}
                  onValueChange={(value) => {
                    if (value === 'en' || value === 'ja' || value === 'zh-CN') {
                      setLocale(value);
                      playSound('select');
                    }
                  }}
                >
                  <DropdownMenuRadioItem value="en" closeOnSelect>
                    English
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="ja" closeOnSelect>
                    日本語
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="zh-CN" closeOnSelect>
                    简体中文
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuItem
              onSelect={() => {
                setModal('settings');
                playSound('open');
              }}
            >
              <Settings className="size-4" aria-hidden="true" />
              {t('topbar.settings')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Group 2: view controls */}
      {showViewGroup ? (
        <>
          {showDividers ? <ToolbarDivider compact={compact} /> : null}
          <div className={cn('flex shrink-0 items-center', compact ? 'gap-0.5' : 'gap-1')}>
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
                <DropdownMenuContent align="start" className="w-72">
                  <ViewMenuItems />
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            {layout.zoom ? <ZoomControl compact={compact} /> : null}
            {layout.theme ? <ThemePill compact={compact} labels={layout.themeLabels} /> : null}
          </div>
        </>
      ) : null}

      {/* Group 3: history, preview and search utilities */}
      {showUtilityGroup ? (
        <>
          {showDividers ? <ToolbarDivider compact={compact} /> : null}
          <div className={cn('flex shrink-0 items-center', compact ? 'gap-0.5' : 'gap-1')}>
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
      <SaveStatusIndicator mode={layout.save} status={saveStatus} label={statusLabel} title={snapshotTitle} />

      {/* Group 5: actions */}
      {showDividers ? <ToolbarDivider compact={compact} /> : null}
      <div className={cn('flex shrink-0 items-center', compact ? 'gap-1' : 'gap-1.5')}>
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
