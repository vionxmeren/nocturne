import {
  Check,
  Copy,
  Download,
  Focus,
  FolderOpen,
  Frame,
  Keyboard,
  Language,
  Layers,
  PanelsTopLeft as Layout,
  Moon,
  Paintbrush,
  PanelLeft,
  PanelRight,
  Play,
  Plus,
  Redo,
  Repeat,
  RotateCcw,
  Settings,
  Shuffle,
  Sun,
  Bin as Trash,
  Undo,
  Upload,
} from '@keyline-icons/react';
import { useMemo } from 'react';
import { useI18n } from '@/i18n/provider';
import { getSoundSettings, playSound, setSoundEnabled } from '@/lib/sound';
import { useSoundSettings } from '@/lib/useSoundSettings';
import { CommandPalette, type CommandItem } from '@/components/ui/command';
import { downloadTextFile, showToast, showUndoToast, slugifyFilePart } from '../feedback';
import { toggleLeftPanel, toggleRightPanel } from './toolbar/panelToggles';
import { LAYER_TYPES } from '../layerDefaults';
import { TEMPLATE_META, templateById, projectData } from '../project';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';

export function CommandPaletteLayer() {
  const { t, catalog } = useI18n();
  const open = useEditorStore((state) => state.commandOpen);
  const setOpen = useEditorStore((state) => state.setCommandOpen);
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const projects = useEditorStore((state) => state.projects);
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const selected = useMemo(() => card.layers.filter((layer) => selectedIds.includes(layer.id)), [card.layers, selectedIds]);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const timelineOpen = useEditorStore((state) => state.timelineOpen);
  const snapEnabled = useEditorStore((state) => state.snapEnabled);
  const sound = useSoundSettings();
  const hasSelection = selected.length > 0;
  const singleSelected = selected.length === 1 ? selected[0]! : null;

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];
    const state = () => useEditorStore.getState();

    // Actions and view ------------------------------------------------
    list.push(
      {
        id: 'action-undo',
        label: t('topbar.undo'),
        group: t('commands.groupActions'),
        hint: 'Ctrl/⌘ Z',
        keywords: ['undo', 'revert'],
        icon: Undo,
        onSelect: () => state().undo(),
      },
      {
        id: 'action-redo',
        label: t('topbar.redo'),
        group: t('commands.groupActions'),
        hint: 'Ctrl/⌘ ⇧ Z',
        keywords: ['redo'],
        icon: Redo,
        onSelect: () => state().redo(),
      },
      {
        id: 'action-shortcuts',
        label: t('commands.shortcuts'),
        group: t('commands.groupActions'),
        hint: '?',
        keywords: ['shortcuts', 'keys', 'keyboard'],
        icon: Keyboard,
        onSelect: () => state().setModal('shortcuts'),
      },
      {
        id: 'action-settings',
        label: t('commands.settings'),
        group: t('commands.groupActions'),
        keywords: ['settings', 'preferences', 'sound', 'language'],
        icon: Settings,
        onSelect: () => state().setModal('settings'),
      },
      {
        id: 'action-sound',
        label: t('commands.toggleSound'),
        group: t('commands.groupActions'),
        keywords: ['sound', 'audio', 'mute'],
        icon: sound.enabled ? Check : Play,
        onSelect: () => {
          const next = !getSoundSettings().enabled;
          setSoundEnabled(next);
          playSound(next ? 'toggleOn' : 'toggleOff');
          showToast(t(next ? 'toast.soundOn' : 'toast.soundOff'), 'neutral');
        },
      },
      {
        id: 'action-snap',
        label: t('commands.toggleSnap'),
        group: t('commands.groupActions'),
        keywords: ['snap', 'grid', 'snapping'],
        icon: snapEnabled ? Check : Plus,
        onSelect: () => {
          state().setSnapEnabled(!state().snapEnabled);
          playSound(state().snapEnabled ? 'toggleOn' : 'toggleOff');
        },
      },
      {
        id: 'action-fit',
        label: t('commands.fitStage'),
        group: t('commands.groupActions'),
        hint: 'Shift 1',
        keywords: ['fit', 'zoom', 'stage'],
        icon: Frame,
        onSelect: () => state().fitStage(),
      },
      {
        id: 'action-zoom-selection',
        label: t('commands.zoomToSelection'),
        group: t('commands.groupActions'),
        keywords: ['zoom', 'selection'],
        icon: Frame,
        onSelect: () => state().zoomToSelection(),
      },
      {
        id: 'action-theme-dusk',
        label: t('commands.themeDusk'),
        group: t('commands.groupActions'),
        keywords: ['dusk', 'dark', 'theme', 'preview'],
        icon: Moon,
        onSelect: () => {
          state().setPreviewTheme('dusk');
          playSound('toggleOn');
        },
      },
      {
        id: 'action-theme-paper',
        label: t('commands.themePaper'),
        group: t('commands.groupActions'),
        keywords: ['paper', 'light', 'theme', 'preview'],
        icon: Sun,
        onSelect: () => {
          state().setPreviewTheme('paper');
          playSound('toggleOn');
        },
      },
      {
        id: 'action-timeline',
        label: t('commands.toggleTimeline'),
        group: t('commands.groupActions'),
        keywords: ['timeline', 'dock'],
        icon: Play,
        onSelect: () => state().setTimelineOpen(!state().timelineOpen),
      },
      {
        id: 'action-replay',
        label: t('topbar.replay'),
        group: t('commands.groupActions'),
        keywords: ['play', 'replay', 'animation'],
        icon: Play,
        onSelect: () => state().replayCard(),
      },
      {
        id: 'action-theme-studio',
        label: t('commands.openTheme'),
        group: t('commands.groupActions'),
        keywords: ['theme', 'color', 'palette', 'tokens', 'contrast', 'dusk', 'paper'],
        icon: Paintbrush,
        onSelect: () => state().setModal('theme'),
      },
      {
        id: 'action-remix',
        label: t('commands.remixProject'),
        group: t('commands.groupActions'),
        keywords: ['remix', 'shuffle', 'variant', 'palette', 'motion'],
        icon: Shuffle,
        onSelect: () => {
          const seed = state().remixProject();
          showToast(t('toast.remixed', { seed }), 'success');
          playSound('drop');
        },
      },
    );

    // Projects --------------------------------------------------------
    list.push(
      {
        id: 'project-projects',
        label: t('commands.openProjects'),
        group: t('commands.groupProjects'),
        keywords: ['projects', 'manager', 'rename'],
        icon: FolderOpen,
        onSelect: () => state().setModal('projects'),
      },
      {
        id: 'project-new-starter',
        label: t('commands.startGithub'),
        group: t('commands.groupProjects'),
        keywords: ['new', 'starter', 'template', 'github', 'profile', 'username'],
        icon: Plus,
        onSelect: () => {
          state().setModal('starter');
          playSound('open');
        },
      },
      {
        id: 'project-new-blank',
        label: t('commands.newBlank'),
        group: t('commands.groupProjects'),
        keywords: ['new', 'blank', 'empty'],
        icon: Plus,
        onSelect: () => state().createBlankProjectAction(),
      },
      {
        id: 'project-export',
        label: t('commands.exportProject'),
        group: t('commands.groupProjects'),
        keywords: ['export', 'backup', 'json', 'download'],
        icon: Download,
        onSelect: () => {
          const json = state().exportProjectJson();
          const projectNow = activeProjectOf(state());
          if (json && downloadTextFile(`${slugifyFilePart(projectNow.name)}.nocturne.json`, json)) {
            showToast(t('toast.exported'), 'success');
            playSound('success');
          }
        },
      },
      {
        id: 'project-import',
        label: t('commands.importProject'),
        group: t('commands.groupProjects'),
        keywords: ['import', 'json', 'open file'],
        icon: Upload,
        onSelect: () => {
          const input = document.querySelector<HTMLInputElement>('[data-testid="import-file-input"]');
          input?.click();
        },
      },
      {
        id: 'project-duplicate',
        label: t('commands.duplicateProject'),
        group: t('commands.groupProjects'),
        keywords: ['duplicate', 'copy', 'project'],
        icon: Copy,
        onSelect: () => {
          state().duplicateProject();
          playSound('copy');
        },
      },
      {
        id: 'project-templates',
        label: t('commands.openTemplates'),
        group: t('commands.groupProjects'),
        keywords: ['templates', 'gallery', 'picker'],
        icon: Layout,
        onSelect: () => state().setModal('templates'),
      },
    );

    // Add blocks ------------------------------------------------------
    for (const type of LAYER_TYPES) {
      list.push({
        id: `block-${type}`,
        label: t('commands.addBlock', { type: t(`blocks.${type}`) }),
        group: t('commands.groupBlocks'),
        keywords: [type, 'block', 'add', 'insert'],
        icon: Plus,
        onSelect: () => {
          state().addLayer(type);
          playSound('drop');
          showUndoToast(t('toast.addedBlock', { type: t(`blocks.${type}`) }));
        },
      });
    }

    // View and preview ------------------------------------------------
    list.push(
      {
        id: 'action-focus-mode',
        label: t('commands.toggleFocus'),
        group: t('commands.groupView'),
        hint: 'F',
        keywords: ['focus', 'zen', 'panels', 'timeline', 'hide'],
        icon: Focus,
        onSelect: () => {
          const wasFocused = state().focusMode;
          state().toggleFocusMode();
          playSound(wasFocused ? 'expand' : 'collapse');
        },
      },
      {
        id: 'action-left-panel',
        label: t('commands.toggleLeftPanel'),
        group: t('commands.groupView'),
        hint: 'Ctrl/⌘ B',
        keywords: ['left', 'panel', 'sidebar', 'layers', 'blocks'],
        icon: PanelLeft,
        onSelect: () => toggleLeftPanel(),
      },
      {
        id: 'action-right-panel',
        label: t('commands.toggleRightPanel'),
        group: t('commands.groupView'),
        hint: 'Ctrl/⌘ Alt B',
        keywords: ['right', 'panel', 'inspector', 'sidebar'],
        icon: PanelRight,
        onSelect: () => toggleRightPanel(),
      },
      {
        id: 'action-reset-panels',
        label: t('commands.resetPanels'),
        group: t('commands.groupView'),
        keywords: ['reset', 'panels', 'layout', 'workspace'],
        icon: RotateCcw,
        onSelect: () => {
          state().resetPanels();
          playSound('expand');
        },
      },
      {
        id: 'action-toggle-loop',
        label: t('commands.toggleLoop'),
        group: t('commands.groupView'),
        hint: 'L',
        keywords: ['loop', 'repeat', 'timeline', 'playback'],
        icon: Repeat,
        onSelect: () => {
          const next = !(activeCardOf(state()).timeline?.loop ?? false);
          state().updateCardSettings({ timeline: { loop: next } });
          playSound(next ? 'toggleOn' : 'toggleOff');
        },
      },
      {
        id: 'action-toggle-theme',
        label: t('commands.toggleTheme'),
        group: t('commands.groupView'),
        hint: 'T',
        keywords: ['theme', 'dusk', 'paper', 'toggle', 'preview'],
        icon: Moon,
        onSelect: () => {
          state().setPreviewTheme(state().previewTheme === 'dusk' ? 'paper' : 'dusk');
          playSound('toggleOn');
        },
      },
      {
        id: 'action-open-export',
        label: t('commands.openExport'),
        group: t('commands.groupShare'),
        hint: 'Ctrl/⌘ ⇧ E',
        keywords: ['export', 'svg', 'png', 'download', 'share'],
        icon: Download,
        onSelect: () => {
          state().setModal('export');
          playSound('open');
        },
      },
      {
        id: 'action-open-publish',
        label: t('commands.openPublish'),
        group: t('commands.groupShare'),
        hint: 'Ctrl/⌘ ⇧ P',
        keywords: ['publish', 'github', 'deploy', 'release'],
        icon: Upload,
        onSelect: () => {
          state().setModal('publish');
          playSound('open');
        },
      },
    );

    // Cards -----------------------------------------------------------
    list.push(
      {
        id: 'card-add-blank',
        label: t('commands.addCardBlank'),
        group: t('commands.groupCards'),
        keywords: ['card', 'add', 'new', 'blank'],
        icon: Plus,
        onSelect: () => {
          state().addBlankCard();
          playSound('open');
        },
      },
      {
        id: 'card-duplicate',
        label: t('commands.duplicateCard'),
        group: t('commands.groupCards'),
        keywords: ['card', 'duplicate', 'copy'],
        icon: Copy,
        onSelect: () => {
          state().duplicateCard();
          playSound('copy');
        },
      },
    );
    if (project.cards.length > 1) {
      list.push({
        id: 'card-delete',
        label: t('commands.deleteCard'),
        group: t('commands.groupCards'),
        keywords: ['card', 'delete', 'remove'],
        icon: Trash,
        onSelect: () => {
          const count = state().deleteCard();
          if (count > 0) {
            playSound('delete');
            showUndoToast(t('toast.cardDeleted'));
          }
        },
      });
    }
    project.cards.forEach((item, index) => {
      if (item.name === card.name) return;
      list.push({
        id: `card-switch-${item.name}`,
        label: t('commands.switchCard', { name: item.name }),
        group: t('commands.groupCards'),
        keywords: ['card', 'switch', item.name],
        icon: Frame,
        onSelect: () => {
          state().setActiveCard(index);
          playSound('select');
        },
      });
    });

    // Templates -------------------------------------------------------
    for (const meta of TEMPLATE_META) {
      const entry = templateById(meta.id);
      if (!entry) continue;
      const label = t(meta.labelKey);
      list.push(
        {
          id: `template-new-${meta.id}`,
          label: t('commands.useTemplate', { name: label }),
          group: t('commands.groupTemplates'),
          keywords: ['template', 'new', 'project', meta.id, meta.category],
          icon: Layout,
          onSelect: () => {
            state().openTemplateAsNewProject(meta.id, label);
            playSound('success');
            showToast(t('toast.templateOpened', { name: label }), 'success');
          },
        },
        {
          id: `template-append-${meta.id}`,
          label: t('commands.appendTemplate', { name: label }),
          group: t('commands.groupTemplates'),
          keywords: ['template', 'append', 'card', meta.id, meta.category],
          icon: Plus,
          onSelect: () => {
            const added = state().appendTemplate(meta.id);
            if (added > 0) {
              playSound('drop');
              showUndoToast(t('toast.templateAppended', { name: label }));
            }
          },
        },
      );
    }

    // Layers and selection -------------------------------------------
    if (hasSelection) {
      list.push(
        {
          id: 'selection-duplicate',
          label: t('stage.duplicate'),
          group: t('commands.groupActions'),
          keywords: ['duplicate', 'selection', 'copy'],
          icon: Copy,
          onSelect: () => {
            const created = state().duplicateLayers(state().selectedLayerIds);
            if (created.length > 0) {
              playSound('copy');
              showUndoToast(t('toast.duplicated', { count: created.length }));
            }
          },
        },
        {
          id: 'selection-delete',
          label: t('stage.delete'),
          group: t('commands.groupActions'),
          keywords: ['delete', 'selection', 'remove'],
          icon: Trash,
          onSelect: () => {
            const count = state().deleteLayers(state().selectedLayerIds);
            if (count > 0) {
              playSound('delete');
              showUndoToast(t('toast.deletedLayers', { count }));
            }
          },
        },
        {
          id: 'selection-lock',
          label: t('stage.lock'),
          group: t('commands.groupActions'),
          keywords: ['lock', 'selection'],
          icon: Check,
          onSelect: () => {
            const locked = state().toggleLayersLock(state().selectedLayerIds);
            playSound(locked ? 'toggleOn' : 'toggleOff');
          },
        },
      );
    }
    if (selected.length >= 2) {
      list.push(
        { id: 'align-left', label: t('commands.alignLeft'), group: t('commands.groupView'), keywords: ['align', 'left'], icon: Layers, onSelect: () => state().alignSelection('left') },
        { id: 'align-center-x', label: t('commands.alignCenterX'), group: t('commands.groupView'), keywords: ['align', 'center', 'horizontal'], icon: Layers, onSelect: () => state().alignSelection('centerX') },
        { id: 'align-right', label: t('commands.alignRight'), group: t('commands.groupView'), keywords: ['align', 'right'], icon: Layers, onSelect: () => state().alignSelection('right') },
        { id: 'align-top', label: t('commands.alignTop'), group: t('commands.groupView'), keywords: ['align', 'top'], icon: Layers, onSelect: () => state().alignSelection('top') },
        { id: 'align-center-y', label: t('commands.alignCenterY'), group: t('commands.groupView'), keywords: ['align', 'center', 'vertical'], icon: Layers, onSelect: () => state().alignSelection('centerY') },
        { id: 'align-bottom', label: t('commands.alignBottom'), group: t('commands.groupView'), keywords: ['align', 'bottom'], icon: Layers, onSelect: () => state().alignSelection('bottom') },
      );
    }
    if (selected.length >= 3) {
      list.push(
        { id: 'distribute-x', label: t('commands.distributeX'), group: t('commands.groupView'), keywords: ['distribute', 'horizontal'], icon: Layers, onSelect: () => state().distributeSelection('x') },
        { id: 'distribute-y', label: t('commands.distributeY'), group: t('commands.groupView'), keywords: ['distribute', 'vertical'], icon: Layers, onSelect: () => state().distributeSelection('y') },
      );
    }
    if (singleSelected) {
      list.push(
        { id: 'layer-front', label: t('context.front'), group: t('commands.groupActions'), keywords: ['front', 'order', 'layer'], icon: Layers, onSelect: () => state().bringToFront(singleSelected.id) },
        { id: 'layer-forward', label: t('context.forward'), group: t('commands.groupActions'), keywords: ['forward', 'order', 'layer'], icon: Layers, onSelect: () => state().bringForward(singleSelected.id) },
        { id: 'layer-backward', label: t('context.backward'), group: t('commands.groupActions'), keywords: ['backward', 'order', 'layer'], icon: Layers, onSelect: () => state().sendBackward(singleSelected.id) },
        { id: 'layer-back', label: t('context.back'), group: t('commands.groupActions'), keywords: ['back', 'order', 'layer'], icon: Layers, onSelect: () => state().sendToBack(singleSelected.id) },
      );
    }
    for (const layer of card.layers) {
      if (state().selectedLayerIds.includes(layer.id)) continue;
      list.push({
        id: `select-layer-${layer.id}`,
        label: t('commands.selectLayer', { name: layer.id }),
        group: t('commands.groupLayers'),
        keywords: ['layer', 'select', layer.type, layer.id],
        icon: Layers,
        onSelect: () => {
          state().selectLayer(layer.id, 'replace');
          playSound('select');
        },
      });
    }

    // Projects switcher ----------------------------------------------
    for (const item of projects) {
      if (item.id === project.id) continue;
      list.push({
        id: `project-switch-${item.id}`,
        label: t('commands.switchProject', { name: item.name }),
        group: t('commands.groupProjects'),
        keywords: ['project', 'switch', 'open', item.name],
        icon: FolderOpen,
        onSelect: () => {
          state().openProject(item.id);
          playSound('open');
        },
      });
    }

    // Settings --------------------------------------------------------
    list.push({
      id: 'action-language',
      label: t('topbar.language'),
      group: t('commands.groupSettings'),
      keywords: ['language', 'locale', 'english', '日本語', '简体中文'],
      icon: Language,
      onSelect: () => state().setModal('settings'),
    });

    return list;
  }, [t, projects, project.cards, project.id, card.name, card.layers, selected.length, singleSelected, hasSelection, previewTheme, timelineOpen, snapEnabled, sound.enabled]);

  return (
    <CommandPalette
      items={items}
      open={open}
      onOpenChange={setOpen}
      shortcut="k"
      recent="nocturne.commands.recent"
      recentLimit={6}
      labels={catalog.beui.commandPalette}
    />
  );
}
