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
  Group as GroupIcon,
  Ungroup as UngroupIcon,
  Grid3x3,
  Image as ImageIcon,
  Language,
  Lock,
  Minus,
  SlidersHorizontal,
  Sparkles,
  Square,
  Tag,
  Unlock,
  User,
} from '@keyline-icons/react';
import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { Layer } from '@nocturne/core';
import type { IconComponent } from '@/lib/icons';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { FileTree, FileTreeFile, FileTreeFolder } from '@/components/ui/file-tree';
import { IconButton } from '@/components/ui/icon-button';
import { MorphingTabs, type MorphingTabsItem } from '@/components/ui/tabs';
import { showUndoToast } from '../feedback';
import { LAYER_TYPES, isDescendant, layerSummary, layersTopDown, rootLayers } from '../layerDefaults';
import { TEMPLATE_META, projectData, projectThemeConfig, templateById } from '../project';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import { CardsSection } from './CardsPanel';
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
  group: FolderOpen,
  shape: Frame,
  icon: Sparkles,
  quote: BookOpen,
  sparkline: Activity,
  progress: SlidersHorizontal,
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
      <div className="grid grid-cols-2 gap-1" role="list">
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
                'group flex min-h-10 cursor-grab items-center gap-1.5 rounded-xl border border-border bg-card/70 px-2 py-1.5 text-left text-[11px] font-medium text-foreground transition-colors outline-none',
                'hover:border-primary/50 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing pointer-coarse:min-h-12',
              )}
              title={t(`blocks.${type}`)}
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-muted text-primary">
                <Icon className="size-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1 truncate">{t(`blocks.${type}`)}</span>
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
  const groupLayers = useEditorStore((state) => state.groupLayers);
  const ungroupLayers = useEditorStore((state) => state.ungroupLayers);
  const setLayerParent = useEditorStore((state) => state.setLayerParent);

  const groupIds = useMemo(() => card.layers.filter((layer) => layer.type === 'group').map((layer) => layer.id), [card]);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const expandedIds = useMemo(() => groupIds.filter((id) => !collapsedGroups.has(id)), [groupIds, collapsedGroups]);
  const rows = useMemo(() => {
    const expanded = new Set(expandedIds);
    const topDown = layersTopDown(card);
    const build = (parentId: string | undefined): Layer[] =>
      topDown
        .filter((layer) => layer.parentId === parentId)
        .flatMap((layer) => [layer, ...(layer.type === 'group' && expanded.has(layer.id) ? build(layer.id) : [])]);
    return build(undefined);
  }, [card, expandedIds]);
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
      const draggedLayer = rows.find((layer) => layer.id === drag.layerId);
      const targetLayer = rows[targetIndex];
      if (draggedLayer && targetLayer && targetLayer.id !== draggedLayer.id) {
        if (
          targetLayer.type === 'group' &&
          !isDescendant(card, targetLayer.id, draggedLayer.id) &&
          setLayerParent(draggedLayer.id, targetLayer.id)
        ) {
          playSound('drop');
          return;
        }
        if (draggedLayer.parentId && !targetLayer.parentId && setLayerParent(draggedLayer.id, null)) {
          playSound('drop');
          return;
        }
      }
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

  const renderRow = (layer: Layer): ReactNode => {
    const layerUi = ui[layer.id] ?? {};
    const Icon = layerUi.hidden ? EyeOff : layerUi.locked ? Lock : BLOCK_ICONS[layer.type];
    const summary = layerSummary(layer);
    const label = summary ? `${t(`blocks.${layer.type}`)} · ${summary}` : t(`blocks.${layer.type}`);
    const className = cn(layerUi.hidden && 'opacity-50', layerUi.locked && 'text-muted-foreground');
    if (layer.type === 'group') {
      const children = layersTopDown(card).filter((item) => item.parentId === layer.id);
      return (
        <FileTreeFolder
          key={layer.id}
          value={layer.id}
          name={label}
          icon={<Icon className="size-4" aria-hidden="true" />}
          className={className}
        >
          {children.map((child) => renderRow(child))}
        </FileTreeFolder>
      );
    }
    return (
      <FileTreeFile
        key={layer.id}
        value={layer.id}
        name={label}
        icon={<Icon className="size-4" aria-hidden="true" />}
        className={className}
      />
    );
  };

  return (
    <div className="flex min-h-0 flex-col">
      <CardsSection />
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
          <IconButton
            label={t('layers.group')}
            size="sm"
            disabled={selected.length === 0}
            onClick={() => {
              if (groupLayers()) playSound('drop');
            }}
          >
            <GroupIcon className="size-4" aria-hidden="true" />
          </IconButton>
          <IconButton
            label={t('layers.ungroup')}
            size="sm"
            disabled={!selected.some((layer) => layer.type === 'group')}
            onClick={() => {
              const count = ungroupLayers(selected.filter((layer) => layer.type === 'group').map((layer) => layer.id));
              if (count > 0) playSound('drop');
            }}
          >
            <UngroupIcon className="size-4" aria-hidden="true" />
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
              expandedIds={expandedIds}
              onExpandedChange={(ids) => setCollapsedGroups(new Set(groupIds.filter((id) => !ids.includes(id))))}
              ariaLabel={t('left.layers')}
              className="min-h-0"
              classNames={{
                tree: 'gap-0.5',
                item: 'min-h-9 rounded-lg px-2 text-xs',
                label: 'truncate',
                icon: 'text-muted-foreground',
              }}
            >
              {rootLayers(card).reverse().map((layer) => renderRow(layer))}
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
              <TemplateThumb doc={first} data={data} theme={projectThemeConfig(project, previewTheme)} className="border-border/60" />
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
      content: <BlocksPanel />,
    },
    {
      id: 'layers',
      label: t('left.layers'),
      content: <LayersPanel />,
    },
    {
      id: 'templates',
      label: t('left.templates'),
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
        className="flex h-full min-h-0 flex-col"
        classNames={{
          root: 'flex h-full min-h-0 flex-col rounded-none bg-background text-foreground [&>div:first-child]:shrink-0',
          tab: 'px-2 text-xs pointer-coarse:min-h-11',
          label: 'text-[11px]',
          content: 'n-scroll mx-0 min-h-0 flex-1 overflow-y-auto rounded-none bg-background text-foreground',
        }}
      />
    </div>
  );
}
