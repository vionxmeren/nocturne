import {
  Activity,
  BarChart2 as FileBarChart,
  Bin as Trash,
  BookOpen,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Frame,
  Grid3x3,
  Image as ImageIcon,
  Language,
  Layers,
  Lock,
  Minus,
  PanelsTopLeft as Layout,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Square,
  Tag,
  Unlock,
  User,
} from '@keyline-icons/react';
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Layer } from '@nocturne/core';
import type { IconComponent } from '@/lib/icons';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { FileTree, FileTreeFile } from '@/components/ui/file-tree';
import { IconButton } from '@/components/ui/icon-button';
import { MorphingTabs, type MorphingTabsItem } from '@/components/ui/tabs';
import { showUndoToast } from '../feedback';
import { LAYER_TYPES, layerSummary, layersTopDown } from '../layerDefaults';
import { TEMPLATE_META, projectData, templateById } from '../project';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import { CardFilmstrip } from './Filmstrip';
import { TemplateThumb } from './TemplateThumb';

const BLOCK_ICONS: Record<Layer['type'], IconComponent> = {
  identity: User,
  text: FileText,
  avatar: ImageIcon,
  stat: Activity,
  tile: Frame,
  panel: Square,
  'bar-chart': FileBarChart,
  heatmap: Grid3x3,
  'repo-card': FolderOpen,
  'language-bar': Language,
  'stats-panel': SlidersHorizontal,
  'section-title': BookOpen,
  badge: Tag,
  divider: Minus,
  lines: Sparkles,
};

export const LAYER_ICONS = BLOCK_ICONS;

export function BlocksPanel() {
  const { t } = useI18n();
  const addLayer = useEditorStore((state) => state.addLayer);

  const onAdd = (type: Layer['type']) => {
    addLayer(type);
    playSound('drop');
    showUndoToast(t('toast.addedBlock', { type: t(`blocks.${type}`) }));
  };

  return (
    <div className="flex flex-col gap-3 p-3">
      <p className="text-xs leading-relaxed text-muted-foreground">{t('left.blocksHint')}</p>
      <div className="grid grid-cols-2 gap-1.5" role="list">
        {LAYER_TYPES.map((type) => {
          const Icon = BLOCK_ICONS[type];
          return (
            <button
              key={type}
              type="button"
              role="listitem"
              draggable
              data-testid={`block-item-${type}`}
              onDragStart={(event) => {
                event.dataTransfer.setData('application/x-nocturne-block', type);
                event.dataTransfer.setData('text/plain', type);
                event.dataTransfer.effectAllowed = 'copy';
                playSound('dragStart');
              }}
              onClick={() => onAdd(type)}
              className={cn(
                'group flex min-h-11 cursor-grab items-center gap-2 rounded-xl border border-border bg-card/60 px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors outline-none',
                'hover:border-primary/50 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing pointer-coarse:min-h-12',
              )}
              title={t(`blocks.${type}`)}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-primary">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 truncate">{t(`blocks.${type}`)}</span>
              <Plus className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface DragState {
  layerId: string;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
}

export function LayersPanel() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const selectLayer = useEditorStore((state) => state.selectLayer);
  const toggleLayerHidden = useEditorStore((state) => state.toggleLayerHidden);
  const toggleLayersLock = useEditorStore((state) => state.toggleLayersLock);
  const duplicateLayers = useEditorStore((state) => state.duplicateLayers);
  const deleteLayers = useEditorStore((state) => state.deleteLayers);
  const bringForward = useEditorStore((state) => state.bringForward);
  const sendBackward = useEditorStore((state) => state.sendBackward);
  const moveLayerToDisplayIndex = useEditorStore((state) => state.moveLayerToDisplayIndex);

  const rows = useMemo(() => layersTopDown(card), [card]);
  const selected = useMemo(() => rows.filter((layer) => selectedIds.includes(layer.id)), [rows, selectedIds]);
  const ui = project.layerState[card.name] ?? {};
  const allLocked = selected.length > 0 && selected.every((layer) => ui[layer.id]?.locked === true);
  const anyHidden = selected.length > 0 && selected.every((layer) => ui[layer.id]?.hidden === true);
  const singleSelectedId = selected.length === 1 ? selected[0]!.id : null;

  const wrapperRef = useRef<HTMLDivElement>(null);
  const modifierRef = useRef<'replace' | 'toggle' | 'add'>('replace');
  const dragRef = useRef<DragState | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const onPointerDownCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
    modifierRef.current = event.metaKey || event.ctrlKey ? 'toggle' : event.shiftKey ? 'add' : 'replace';
    if (event.pointerType === 'touch') return;
    const row = (event.target as HTMLElement).closest('[role="treeitem"]');
    if (!row || !wrapperRef.current) return;
    const rowIndex = Array.from(wrapperRef.current.querySelectorAll('[role="treeitem"]')).indexOf(row);
    const layer = rows[rowIndex];
    if (!layer) return;
    dragRef.current = {
      layerId: layer.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6) {
      drag.moved = true;
      setDraggingId(drag.layerId);
      wrapperRef.current?.setPointerCapture(event.pointerId);
      playSound('dragStart');
    }
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDraggingId(null);
    if (wrapperRef.current?.hasPointerCapture(event.pointerId)) {
      wrapperRef.current.releasePointerCapture(event.pointerId);
    }
    if (!drag.moved || cancelled) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[role="treeitem"]');
    const rowElements = Array.from(wrapperRef.current?.querySelectorAll('[role="treeitem"]') ?? []);
    const targetIndex = target ? rowElements.indexOf(target) : -1;
    if (targetIndex >= 0) {
      moveLayerToDisplayIndex(drag.layerId, targetIndex);
      playSound('reorder');
    }
  };

  const onToggleLock = () => {
    if (selected.length === 0) return;
    const locked = toggleLayersLock(selected.map((layer) => layer.id));
    playSound(locked ? 'toggleOn' : 'toggleOff');
  };

  const onToggleHidden = () => {
    if (selected.length === 0) return;
    const ids = selected.map((layer) => layer.id);
    for (const id of ids) toggleLayerHidden(id);
    playSound(anyHidden ? 'toggleOn' : 'toggleOff');
  };

  const onDuplicate = () => {
    if (selected.length === 0) return;
    const created = duplicateLayers(selected.map((layer) => layer.id));
    if (created.length > 0) {
      playSound('copy');
      showUndoToast(t('toast.duplicated', { count: created.length }));
    }
  };

  const onDelete = () => {
    if (selected.length === 0) return;
    const count = deleteLayers(selected.map((layer) => layer.id));
    if (count > 0) {
      playSound('delete');
      showUndoToast(t('toast.deletedLayers', { count }));
    }
  };

  return (
    <div className="flex min-h-0 flex-col">
      <div className="flex flex-col gap-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">{t('left.layersHint')}</span>
        </div>
        <div className="flex flex-wrap items-center gap-0.5 rounded-xl border border-border bg-card/50 p-1" role="toolbar" aria-label={t('left.layers')}>
          <IconButton
            label={t('layers.moveUp')}
            size="sm"
            disabled={!singleSelectedId}
            onClick={() => {
              if (singleSelectedId) {
                bringForward(singleSelectedId);
                playSound('reorder');
              }
            }}
          >
            <ChevronRight className="size-4 -rotate-90" aria-hidden="true" />
          </IconButton>
          <IconButton
            label={t('layers.moveDown')}
            size="sm"
            disabled={!singleSelectedId}
            onClick={() => {
              if (singleSelectedId) {
                sendBackward(singleSelectedId);
                playSound('reorder');
              }
            }}
          >
            <ChevronRight className="size-4 rotate-90" aria-hidden="true" />
          </IconButton>
          <IconButton
            label={allLocked ? t('layers.unlock') : t('layers.lock')}
            size="sm"
            disabled={selected.length === 0}
            active={allLocked}
            onClick={onToggleLock}
          >
            {allLocked ? <Unlock className="size-4" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
          </IconButton>
          <IconButton
            label={anyHidden ? t('layers.show') : t('layers.hide')}
            size="sm"
            disabled={selected.length === 0}
            active={anyHidden}
            onClick={onToggleHidden}
          >
            {anyHidden ? <Eye className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}
          </IconButton>
          <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />
          <IconButton label={t('common.duplicate')} size="sm" disabled={selected.length === 0} onClick={onDuplicate}>
            <Copy className="size-4" aria-hidden="true" />
          </IconButton>
          <IconButton label={t('common.delete')} size="sm" tone="danger" disabled={selected.length === 0} onClick={onDelete}>
            <Trash className="size-4" aria-hidden="true" />
          </IconButton>
        </div>
      </div>
      <div className="min-h-0 flex-1 px-2">
        {rows.length === 0 ? (
          <p className="px-2 py-4 text-xs leading-relaxed text-muted-foreground">{t('left.layersEmpty')}</p>
        ) : (
          <div
            ref={wrapperRef}
            data-testid="layers-tree"
            className={cn('touch-pan-y select-none', draggingId && 'opacity-80')}
            onPointerDownCapture={onPointerDownCapture}
            onPointerMove={onPointerMove}
            onPointerUp={(event) => finishDrag(event, false)}
            onPointerCancel={(event) => finishDrag(event, true)}
          >
            <FileTree
              value={selected.length === 1 ? selected[0]!.id : null}
              onValueChange={(value) => selectLayer(value, modifierRef.current)}
              ariaLabel={t('left.layers')}
              className="min-h-0"
              classNames={{
                tree: 'gap-0.5',
                item: 'min-h-9 rounded-lg px-2 text-xs',
                label: 'truncate',
                icon: 'text-muted-foreground',
              }}
            >
              {rows.map((layer) => {
                const layerUi = ui[layer.id] ?? {};
                const Icon = layerUi.hidden ? EyeOff : layerUi.locked ? Lock : BLOCK_ICONS[layer.type];
                const summary = layerSummary(layer);
                const label = summary ? `${t(`blocks.${layer.type}`)} · ${summary}` : t(`blocks.${layer.type}`);
                return (
                  <FileTreeFile
                    key={layer.id}
                    value={layer.id}
                    name={label}
                    icon={<Icon className="size-4" aria-hidden="true" />}
                    className={cn(
                      layerUi.hidden && 'opacity-50',
                      layerUi.locked && 'text-muted-foreground',
                    )}
                  />
                );
              })}
            </FileTree>
          </div>
        )}
      </div>
      <div className="px-3 py-1 text-[11px] text-muted-foreground">
        {selected.length > 1 ? t('layers.selected', { count: selected.length }) : null}
      </div>
      <CardFilmstrip />
    </div>
  );
}

export function TemplatesPanel() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const openTemplateAsNewProject = useEditorStore((state) => state.openTemplateAsNewProject);
  const appendTemplate = useEditorStore((state) => state.appendTemplate);
  const data = projectData(project);
  const previewTheme = useEditorStore((state) => state.previewTheme);

  return (
    <div className="flex flex-col gap-3 p-3">
      <p className="text-xs leading-relaxed text-muted-foreground">{t('left.templatesHint')}</p>
      <div className="flex flex-col gap-2">
        {TEMPLATE_META.map((meta) => {
          const entry = templateById(meta.id);
          if (!entry) return null;
          const docs = entry.build();
          const first = docs[0];
          if (!first) return null;
          const count = docs.length;
          const label = t(meta.labelKey);
          return (
            <article key={meta.id} className="rounded-xl border border-border bg-card/50 p-2">
              <TemplateThumb doc={first} data={data} theme={previewTheme} className="border-border/60" />
              <div className="mt-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-xs font-semibold text-foreground">{label}</h3>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {t(meta.categoryKey)}
                    {count > 1 ? ` · ${t('templates.count', { count })}` : ''}
                  </p>
                </div>
              </div>
              <div className="mt-2 flex gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-8 flex-1 px-2 text-[11px] pointer-coarse:h-11"
                  onClick={() => {
                    const opened = openTemplateAsNewProject(meta.id, label);
                    if (opened) {
                      playSound('success');
                      showUndoToast(t('toast.templateOpened', { name: label }));
                    }
                  }}
                >
                  {t('common.open')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 flex-1 px-2 text-[11px] pointer-coarse:h-11"
                  onClick={() => {
                    const added = appendTemplate(meta.id);
                    if (added > 0) {
                      playSound('drop');
                      showUndoToast(t('toast.templateAppended', { name: label }));
                    }
                  }}
                >
                  {t('common.add')}
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function LeftPanel() {
  const { t } = useI18n();
  const leftTab = useEditorStore((state) => state.leftTab);
  const setLeftTab = useEditorStore((state) => state.setLeftTab);

  const items: MorphingTabsItem[] = [
    {
      id: 'blocks',
      label: t('left.blocks'),
      icon: <Plus className="size-4" aria-hidden="true" />,
      content: <BlocksPanel />,
    },
    {
      id: 'layers',
      label: t('left.layers'),
      icon: <Layers className="size-4" aria-hidden="true" />,
      content: <LayersPanel />,
    },
    {
      id: 'templates',
      label: t('left.templates'),
      icon: <Layout className="size-4" aria-hidden="true" />,
      content: <TemplatesPanel />,
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-background" data-testid="left-panel">
      <MorphingTabs
        items={items}
        value={leftTab}
        onValueChange={(id) => {
          if (id === 'blocks' || id === 'layers' || id === 'templates') {
            setLeftTab(id);
            playSound('select');
          }
        }}
        ariaLabel={t('left.tabsLabel')}
        className="flex h-full min-h-0 flex-col gap-0"
        classNames={{
          root: 'flex h-full min-h-0 flex-col',
          rail: 'mx-3 mt-3 mb-1 border-border bg-card/60',
          tab: 'text-xs pointer-coarse:min-h-11',
          label: 'text-xs',
          content: 'n-scroll min-h-0 flex-1 overflow-y-auto',
        }}
      />
    </div>
  );
}
