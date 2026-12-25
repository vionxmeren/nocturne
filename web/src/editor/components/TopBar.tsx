import {
  ChevronDown,
  Download,
  FolderOpen,
  Keyboard,
  Language,
  Moon,
  PanelsTopLeft as Layout,
  Paintbrush,
  PanelLeft,
  PanelRight,
  Play,
  Plus,
  Redo,
  Search,
  Settings,
  Shuffle,
  Sun,
  Undo,
  Upload,
  Volume,
  VolumeX,
} from '@keyline-icons/react';
import { useRef } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound, setSoundEnabled } from '@/lib/sound';
import { useSoundSettings } from '@/lib/useSoundSettings';
import { ActionSwapBlurButton, StatefulButton, type ActionSwapItem } from '@/components/ui/button';
import { AnimatedBadge } from '@/components/ui/badge';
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
import { IconButton } from '@/components/ui/icon-button';
import { NocturneMark } from '@/components/ui/mark';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { downloadTextFile, showToast, slugifyFilePart } from '../feedback';
import { CardChips } from './Filmstrip';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';

export function TopBar() {
  const { t, locale, setLocale } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const saveStatus = useEditorStore((state) => state.saveStatus);
  const pastCount = useEditorStore((state) => state.past.length);
  const futureCount = useEditorStore((state) => state.future.length);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const setPreviewTheme = useEditorStore((state) => state.setPreviewTheme);
  const leftOpen = useEditorStore((state) => state.leftOpen);
  const rightOpen = useEditorStore((state) => state.rightOpen);
  const setLeftOpen = useEditorStore((state) => state.setLeftOpen);
  const setRightOpen = useEditorStore((state) => state.setRightOpen);
  const setModal = useEditorStore((state) => state.setModal);
  const setCommandOpen = useEditorStore((state) => state.setCommandOpen);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const replayCard = useEditorStore((state) => state.replayCard);
  const createBlankProjectAction = useEditorStore((state) => state.createBlankProjectAction);
  const remixProject = useEditorStore((state) => state.remixProject);
  const exportProjectJson = useEditorStore((state) => state.exportProjectJson);
  const importProjectFromJson = useEditorStore((state) => state.importProjectFromJson);
  const zoom = useEditorStore((state) => state.zoom);
  const viewport = useEditorStore((state) => state.viewport);
  const setViewport = useEditorStore((state) => state.setViewport);
  const fitStage = useEditorStore((state) => state.fitStage);
  const zoomToSelection = useEditorStore((state) => state.zoomToSelection);

  const sound = useSoundSettings();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const exportItems: ActionSwapItem[] = [
    { id: 'export', label: t('topbar.export'), icon: <Download className="size-4" aria-hidden="true" />, ariaLabel: t('topbar.export') },
  ];

  const openExport = () => {
    setModal('export');
    playSound('open');
  };

  const openPublish = () => {
    setModal('publish');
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

  const toggleSound = () => {
    if (sound.enabled) {
      playSound('toggleOff');
      setSoundEnabled(false);
    } else {
      setSoundEnabled(true);
      playSound('toggleOn');
    }
  };

  const setZoomPercent = (percent: number) => {
    const nextZoom = percent / 100;
    const state = useEditorStore.getState();
    const cardNow = activeCardOf(state);
    setViewport(nextZoom, {
      x: (viewport.width - cardNow.canvas.width * nextZoom) / 2,
      y: (viewport.height - cardNow.canvas.height * nextZoom) / 2,
    });
  };

  const statusKind = saveStatus === 'saved' ? 'success' : saveStatus === 'saving' ? 'loading' : 'danger';
  const statusLabel = saveStatus === 'saved' ? t('status.saved') : saveStatus === 'saving' ? t('status.saving') : t('status.error');
  const snapshotTitle = `${t('status.snapshot')} · @${project.github.username} · ${project.github.snapshot.fetchedAt.slice(0, 10)}`;

  return (
    <header
      className="flex h-14 shrink-0 items-center gap-1 border-b border-border bg-card/80 px-2 backdrop-blur sm:gap-1.5 sm:px-3"
      data-testid="topbar"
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

      <IconButton
        label={t('left.tabsLabel')}
        size="sm"
        active={leftOpen}
        className="hidden md:inline-flex"
        onClick={() => {
          setLeftOpen(!leftOpen);
          playSound(leftOpen ? 'collapse' : 'expand');
        }}
      >
        <PanelLeft className="size-4" aria-hidden="true" />
      </IconButton>

      <a
        href="../"
        aria-label={t('app.name')}
        className="hidden items-center gap-2 rounded-lg px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
      >
        <NocturneMark />
        <span className="n-display hidden text-sm font-semibold tracking-tight text-foreground xl:inline">nocturne</span>
      </a>

      <DropdownMenu>
        <DropdownMenuTrigger>
          <button
            type="button"
            className="inline-flex h-9 max-w-28 items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 text-xs font-medium text-foreground outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 sm:max-w-56"
            aria-label={`${t('topbar.project')}: ${project.name}`}
            title={project.name}
            data-testid="project-menu-trigger"
          >
            <span className="truncate">{project.name}</span>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>{t('topbar.project')} · {project.name}</DropdownMenuLabel>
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
              setModal('shortcuts');
              playSound('open');
            }}
          >
            <Keyboard className="size-4" aria-hidden="true" />
            {t('topbar.shortcuts')}
          </DropdownMenuItem>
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

      <div className="hidden min-w-0 flex-1 md:flex">
        <CardChips />
      </div>
      <div className="min-w-0 flex-1 md:hidden" />

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <IconButton
          label={t('topbar.undo')}
          size="sm"
          disabled={pastCount === 0}
          onClick={() => {
            undo();
          }}
        >
          <Undo className="size-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={t('topbar.redo')}
          size="sm"
          disabled={futureCount === 0}
          onClick={() => {
            redo();
          }}
        >
          <Redo className="size-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={t('topbar.replay')}
          size="sm"
          onClick={() => {
            replayCard();
            playSound('play');
          }}
        >
          <Play className="size-4" aria-hidden="true" />
        </IconButton>

        <div className="hidden lg:block">
          <Tabs
            value={previewTheme}
            onValueChange={(value) => {
              if (value === 'dusk' || value === 'paper') {
                setPreviewTheme(value);
                playSound('toggleOn');
              }
            }}
            variant="segment"
            className="shrink-0"
          >
            <TabsList className="h-9">
              <TabsTrigger value="dusk" icon={<Moon className="size-3.5" aria-hidden="true" />}>
                {t('topbar.themeDusk')}
              </TabsTrigger>
              <TabsTrigger value="paper" icon={<Sun className="size-3.5" aria-hidden="true" />}>
                {t('topbar.themePaper')}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger>
            <button
              type="button"
              className="hidden h-9 items-center gap-1 rounded-full border border-border bg-card/60 px-2.5 text-xs text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 lg:inline-flex"
              aria-label={`${t('topbar.zoom')} ${Math.round(zoom * 100)}%`}
              title={t('topbar.zoom')}
            >
              <span className="n-mono">{Math.round(zoom * 100)}%</span>
              <ChevronDown className="size-3" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>{t('topbar.zoom')}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={fitStage}>{t('stage.zoomFit')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setZoomPercent(50)}>50%</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setZoomPercent(100)}>100%</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setZoomPercent(200)}>200%</DropdownMenuItem>
            <DropdownMenuItem onSelect={zoomToSelection}>{t('stage.zoomSelection')}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <span className="hidden xl:inline-flex" title={snapshotTitle}>
          <AnimatedBadge status={statusKind} size="sm" contentKey={statusLabel}>
            {statusLabel}
          </AnimatedBadge>
        </span>

        <IconButton
          label={t('topbar.sound')}
          tooltip={sound.enabled ? t('topbar.soundOff') : t('topbar.soundOn')}
          size="sm"
          active={sound.enabled}
          className="hidden md:inline-flex"
          onClick={toggleSound}
        >
          {sound.enabled ? <Volume className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
        </IconButton>

        <IconButton
          label={t('topbar.command')}
          size="sm"
          className="hidden md:inline-flex"
          onClick={() => {
            setCommandOpen(true);
            playSound('open');
          }}
        >
          <Search className="size-4" aria-hidden="true" />
        </IconButton>

        <div className="hidden sm:block">
          <ActionSwapBlurButton
            items={exportItems}
            value="export"
            variant="secondary"
            size="sm"
            cycle={false}
            onClick={openExport}
            className="h-9 pointer-coarse:h-11"
          />
        </div>
        <IconButton label={t('topbar.export')} size="sm" className="sm:hidden" onClick={openExport}>
          <Download className="size-4" aria-hidden="true" />
        </IconButton>

        <div className="hidden sm:block">
          <StatefulButton
            state="idle"
            variant="primary"
            size="sm"
            className="h-9 pointer-coarse:h-11"
            aria-label={t('topbar.publish')}
            onClick={openPublish}
          >
            {t('topbar.publish')}
          </StatefulButton>
        </div>
        <IconButton label={t('topbar.publish')} size="sm" className="sm:hidden" onClick={openPublish}>
          <Upload className="size-4" aria-hidden="true" />
        </IconButton>

        <IconButton
          label={t('inspector.title')}
          size="sm"
          active={rightOpen}
          className="hidden md:inline-flex"
          onClick={() => {
            setRightOpen(!rightOpen);
            playSound(rightOpen ? 'collapse' : 'expand');
          }}
        >
          <PanelRight className="size-4" aria-hidden="true" />
        </IconButton>
      </div>
    </header>
  );
}
