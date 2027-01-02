import {
  Bin as Trash,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Group as GroupIcon,
  Layers as LayersIcon,
  Lock,
  MoreHorizontal,
  Ungroup as UngroupIcon,
  Unlock,
} from '@keyline-icons/react';
import { useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { Layer } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown';
import { IconButton } from '@/components/ui/icon-button';
import { showUndoToast } from '../feedback';
import { isDescendant, layerSummary, layersTopDown } from '../layerDefaults';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import { BLOCK_ICONS } from './BlocksPanel';
import { CardsSection } from './CardsPanel';

interface TreeRow {
  layer: Layer;
  depth: number;
  parentId: string | null;
  position: number;
  setSize: number;
  isGroup: boolean;
  expanded: boolean;
}

interface DragState {
  layerId: string;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
}

const SELECTION_BUTTON_CLASS = 'h-7 w-7 pointer-coarse:h-11 pointer-coarse:w-11';
const ROW_INDENT = 14;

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

  const groupIds = useMemo(
    () => card.layers.filter((layer) => layer.type === 'group').map((layer) => layer.id),
    [card],
  );
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const expandedIds = useMemo(
    () => new Set(groupIds.filter((id) => !collapsedGroups.has(id))),
    [groupIds, collapsedGroups],
  );
  const rows = useMemo<TreeRow[]>(() => {
    const topDown = layersTopDown(card);
    const groupSet = new Set(card.layers.filter((layer) => layer.type === 'group').map((layer) => layer.id));
    const parentOf = (layer: Layer) => (layer.parentId && groupSet.has(layer.parentId) ? layer.parentId : null);
    const build = (parentId: string | null, depth: number): TreeRow[] => {
      const siblings = topDown.filter((layer) => parentOf(layer) === parentId);
      return siblings.flatMap((layer, index) => {
        const isGroup = layer.type === 'group';
        const expanded = isGroup && expandedIds.has(layer.id);
        const row: TreeRow = {
          layer,
          depth,
          parentId,
          position: index + 1,
          setSize: siblings.length,
          isGroup,
          expanded,
        };
        return expanded ? [row, ...build(layer.id, depth + 1)] : [row];
      });
    };
    return build(null, 0);
  }, [card, expandedIds]);

  const selected = useMemo(
    () => card.layers.filter((layer) => selectedIds.includes(layer.id)),
    [card.layers, selectedIds],
  );
  const ui = project.layerState[card.name] ?? {};
  const allLocked = selected.length > 0 && selected.every((layer) => ui[layer.id]?.locked === true);
  const anyHidden = selected.length > 0 && selected.every((layer) => ui[layer.id]?.hidden === true);
  const singleSelectedId = selected.length === 1 ? selected[0]!.id : null;
  const allCollapsed = groupIds.length > 0 && groupIds.every((id) => collapsedGroups.has(id));

  const wrapperRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const modifierRef = useRef<'replace' | 'toggle' | 'add'>('replace');
  const dragRef = useRef<DragState | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const focusedRowId =
    focusedId && rows.some((row) => row.layer.id === focusedId)
      ? focusedId
      : (rows.find((row) => selectedIds.includes(row.layer.id))?.layer.id ?? rows[0]?.layer.id ?? null);

  const focusRow = (id: string | null | undefined) => {
    if (!id) return;
    setFocusedId(id);
    const node = rowRefs.current.get(id);
    if (node) node.focus();
    else if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => rowRefs.current.get(id)?.focus());
  };

  const toggleGroup = (id: string) => {
    setCollapsedGroups((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onPointerDownCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
    modifierRef.current = event.metaKey || event.ctrlKey ? 'toggle' : event.shiftKey ? 'add' : 'replace';
    if (event.pointerType === 'touch') return;
    const target = event.target as HTMLElement;
    if (target.closest('button')) return;
    const row = target.closest('[role="treeitem"]');
    if (!row || !wrapperRef.current) return;
    const rowIndex = Array.from(wrapperRef.current.querySelectorAll('[role="treeitem"]')).indexOf(row);
    const layer = rows[rowIndex]?.layer;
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
      const draggedLayer = rows.find((row) => row.layer.id === drag.layerId)?.layer;
      const targetLayer = rows[targetIndex]?.layer;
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

  const onRowKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>, row: TreeRow, index: number) => {
    const id = row.layer.id;
    const targetIsNestedButton = event.target !== event.currentTarget;
    if (targetIsNestedButton && (event.key === 'Enter' || event.key === ' ')) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        event.stopPropagation();
        focusRow(rows[index + 1]?.layer.id);
        break;
      case 'ArrowUp':
        event.preventDefault();
        event.stopPropagation();
        focusRow(rows[index - 1]?.layer.id);
        break;
      case 'Home':
        event.preventDefault();
        event.stopPropagation();
        focusRow(rows[0]?.layer.id);
        break;
      case 'End':
        event.preventDefault();
        event.stopPropagation();
        focusRow(rows[rows.length - 1]?.layer.id);
        break;
      case 'ArrowRight':
        event.preventDefault();
        event.stopPropagation();
        if (row.isGroup) {
          if (!row.expanded) toggleGroup(id);
          else if (rows[index + 1]?.parentId === id) focusRow(rows[index + 1]!.layer.id);
        }
        break;
      case 'ArrowLeft':
        event.preventDefault();
        event.stopPropagation();
        if (row.isGroup && row.expanded) toggleGroup(id);
        else if (row.parentId) focusRow(row.parentId);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        event.stopPropagation();
        if (targetIsNestedButton) return;
        selectLayer(id, event.shiftKey ? 'add' : event.metaKey || event.ctrlKey ? 'toggle' : 'replace');
        if (row.isGroup) toggleGroup(id);
        break;
      default:
        break;
    }
  };

  const renderRow = (row: TreeRow, index: number) => {
    const { layer } = row;
    const layerUi = ui[layer.id] ?? {};
    const hidden = layerUi.hidden === true;
    const locked = layerUi.locked === true;
    const isSelected = selectedIds.includes(layer.id);
    const summary = layerSummary(layer);
    const typeName = t(`blocks.${layer.type}`);
    const label = summary ? `${typeName} · ${summary}` : typeName;
    const Icon = BLOCK_ICONS[layer.type];
    const id = layer.id;
    return (
      <div
        key={id}
        ref={(node) => {
          if (node) rowRefs.current.set(id, node);
          else rowRefs.current.delete(id);
        }}
        role="treeitem"
        aria-level={row.depth + 1}
        aria-posinset={row.position}
        aria-setsize={row.setSize}
        aria-selected={isSelected}
        aria-expanded={row.isGroup ? row.expanded : undefined}
        tabIndex={focusedRowId === id ? 0 : -1}
        data-testid={`layer-row-${id}`}
        data-hidden={hidden ? 'true' : undefined}
        data-locked={locked ? 'true' : undefined}
        data-selected={isSelected ? 'true' : undefined}
        data-group={row.isGroup ? 'true' : undefined}
        style={{ paddingLeft: 6 + row.depth * ROW_INDENT }}
        onFocus={(event) => {
          if (event.target === event.currentTarget) setFocusedId(id);
        }}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('button')) return;
          selectLayer(id, modifierRef.current);
          if (row.isGroup) toggleGroup(id);
        }}
        onKeyDown={(event) => onRowKeyDown(event, row, index)}
        className={cn(
          'group/row relative flex h-8 w-full min-w-0 cursor-pointer items-center gap-1 rounded-lg pr-1 text-xs text-foreground/85 outline-none transition-colors select-none',
          'hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:h-11',
          isSelected && 'bg-primary/15 font-medium text-foreground ring-1 ring-inset ring-primary/45',
          hidden && 'opacity-50',
          locked && 'text-muted-foreground/70',
          draggingId === id && 'bg-primary/10 opacity-80 ring-1 ring-primary/40',
        )}
      >
        {Array.from({ length: row.depth }).map((_, level) => (
          <span
            key={level}
            aria-hidden="true"
            data-depth-rail={level}
            className="pointer-events-none absolute top-0.5 bottom-0.5 w-px bg-border/80"
            style={{ left: 6 + level * ROW_INDENT + 7 }}
          />
        ))}
        {isSelected ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 left-0 w-0.5 rounded-full bg-primary"
          />
        ) : null}
        <span
          aria-hidden="true"
          className="grid size-3.5 shrink-0 place-items-center text-muted-foreground/30 transition-colors group-hover/row:text-muted-foreground/70"
        >
          <GripVertical className="size-3" />
        </span>
        {row.isGroup ? (
          <span
            aria-hidden="true"
            data-testid={`layer-disclosure-${id}`}
            className={cn(
              'grid size-3.5 shrink-0 place-items-center rounded-[4px] text-muted-foreground transition-colors group-hover/row:text-foreground',
              row.expanded && 'text-foreground',
            )}
          >
            <ChevronRight
              className={cn('size-3 transition-transform duration-150 motion-reduce:transition-none', row.expanded && 'rotate-90')}
            />
          </span>
        ) : (
          <span className="size-3.5 shrink-0" aria-hidden="true" />
        )}
        <span
          aria-hidden="true"
          className={cn(
            'grid size-6 shrink-0 place-items-center rounded-[7px] border transition-colors',
            isSelected
              ? 'border-primary/50 bg-primary/20 text-foreground'
              : 'border-primary/20 bg-primary/10 text-[color:var(--nocturne-lilac)] group-hover/row:border-primary/35 group-hover/row:text-foreground',
            locked && !isSelected && 'border-border/70 bg-card/40 text-muted-foreground',
          )}
        >
          <Icon className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate text-xs" title={label}>
          <span className="font-medium">{typeName}</span>
          {summary ? (
            <span className={cn('font-normal', locked ? 'text-current opacity-75' : 'text-muted-foreground')}>
              {' '}
              · {summary}
            </span>
          ) : null}
        </span>
        {hidden || locked ? (
          <span
            aria-hidden="true"
            data-state-dot={locked ? 'locked' : 'hidden'}
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              locked ? 'bg-primary' : 'border border-muted-foreground/80',
            )}
          />
        ) : null}
        <span
          data-testid={`layer-actions-${id}`}
          className="flex shrink-0 items-center opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100 pointer-coarse:opacity-100"
        >
          <IconButton
            label={hidden ? t('layers.show') : t('layers.hide')}
            tooltip={hidden ? t('layers.show') : t('layers.hide')}
            size="sm"
            data-testid={`layer-hide-${id}`}
            data-state={hidden ? 'hidden' : 'visible'}
            className={cn(
              'h-7 w-7 pointer-coarse:h-11 pointer-coarse:w-11',
              hidden && 'bg-primary/20 text-foreground ring-1 ring-inset ring-primary/45',
            )}
            onClick={(event) => {
              event.stopPropagation();
              const next = toggleLayerHidden(id);
              playSound(next ? 'toggleOff' : 'toggleOn');
            }}
          >
            {hidden ? <EyeOff className="size-3.5" aria-hidden="true" /> : <Eye className="size-3.5" aria-hidden="true" />}
          </IconButton>
          <IconButton
            label={locked ? t('layers.unlock') : t('layers.lock')}
            tooltip={locked ? t('layers.unlock') : t('layers.lock')}
            size="sm"
            data-testid={`layer-lock-${id}`}
            data-state={locked ? 'locked' : 'unlocked'}
            className={cn(
              'h-7 w-7 pointer-coarse:h-11 pointer-coarse:w-11',
              locked && 'bg-primary/20 text-foreground ring-1 ring-inset ring-primary/45',
            )}
            onClick={(event) => {
              event.stopPropagation();
              const next = toggleLayersLock([id]);
              playSound(next ? 'toggleOn' : 'toggleOff');
            }}
          >
            {locked ? <Lock className="size-3.5" aria-hidden="true" /> : <Unlock className="size-3.5" aria-hidden="true" />}
          </IconButton>
        </span>
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CardsSection />
      <section className="flex min-h-0 flex-1 flex-col" aria-labelledby="layers-heading">
        <header className="flex shrink-0 items-center justify-between gap-2 px-3 pb-1.5 pt-2.5">
          <h3 id="layers-heading" className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-foreground">
            <span className="size-1.5 shrink-0 rounded-full bg-primary/80" aria-hidden="true" />
            <span className="truncate">{t('left.layers')}</span>
            <span className="n-mono inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border border-border/70 bg-card/60 px-1.5 text-[10px] font-medium leading-none text-muted-foreground">
              {card.layers.length}
            </span>
          </h3>
          <IconButton
            label={allCollapsed ? t('layers.expandAll') : t('layers.collapseAll')}
            tooltip={allCollapsed ? t('layers.expandAll') : t('layers.collapseAll')}
            size="sm"
            data-testid="layers-toggle-groups"
            disabled={groupIds.length === 0}
            onClick={() => {
              setCollapsedGroups(allCollapsed ? new Set() : new Set(groupIds));
              playSound(allCollapsed ? 'expand' : 'collapse');
            }}
          >
            {allCollapsed ? (
              <ChevronsUpDown className="size-4" aria-hidden="true" />
            ) : (
              <ChevronsDownUp className="size-4" aria-hidden="true" />
            )}
          </IconButton>
        </header>
        <p id="layers-hint" className="sr-only">
          {t('left.layersHint')}
        </p>
        {selected.length > 0 ? (
          <div
            role="toolbar"
            aria-label={t('layers.actions')}
            data-testid="layers-selection-bar"
            className="n-scroll mx-2 mb-1.5 flex min-h-9 shrink-0 flex-nowrap items-center gap-0.5 overflow-x-auto rounded-xl border border-primary/30 bg-primary/[0.07] p-1 shadow-[inset_0_1px_0_rgba(221,221,245,0.06)] pointer-coarse:min-h-12"
          >
            <span
              data-testid="layers-selection-count"
              aria-hidden="true"
              title={t('layers.selected', { count: selected.length })}
              className="n-mono grid h-6 min-w-6 shrink-0 place-items-center rounded-lg bg-primary/25 px-1 text-[10px] font-semibold text-foreground ring-1 ring-inset ring-primary/40"
            >
              {selected.length}
            </span>
            <span className="sr-only" role="status" aria-live="polite">
              {t('layers.selected', { count: selected.length })}
            </span>
            <span aria-hidden="true" data-selection-separator="" className="mx-0.5 h-4 w-px shrink-0 bg-border" />
            <IconButton
              label={t('layers.moveUp')}
              tooltip={t('layers.moveUp')}
              size="sm"
              className={SELECTION_BUTTON_CLASS}
              disabled={!singleSelectedId}
              onClick={() => {
                if (singleSelectedId) {
                  bringForward(singleSelectedId);
                  playSound('reorder');
                }
              }}
            >
              <ChevronRight className="size-3.5 -rotate-90" aria-hidden="true" />
            </IconButton>
            <IconButton
              label={t('layers.moveDown')}
              tooltip={t('layers.moveDown')}
              size="sm"
              className={SELECTION_BUTTON_CLASS}
              disabled={!singleSelectedId}
              onClick={() => {
                if (singleSelectedId) {
                  sendBackward(singleSelectedId);
                  playSound('reorder');
                }
              }}
            >
              <ChevronRight className="size-3.5 rotate-90" aria-hidden="true" />
            </IconButton>
            <span aria-hidden="true" data-selection-separator="" className="mx-0.5 h-4 w-px shrink-0 bg-border" />
            <IconButton
              label={t('common.duplicate')}
              tooltip={t('common.duplicate')}
              size="sm"
              className={SELECTION_BUTTON_CLASS}
              onClick={onDuplicate}
            >
              <Copy className="size-3.5" aria-hidden="true" />
            </IconButton>
            <IconButton
              label={t('layers.group')}
              tooltip={t('layers.group')}
              size="sm"
              className={SELECTION_BUTTON_CLASS}
              onClick={() => {
                if (groupLayers()) playSound('drop');
              }}
            >
              <GroupIcon className="size-3.5" aria-hidden="true" />
            </IconButton>
            <IconButton
              label={t('layers.ungroup')}
              tooltip={t('layers.ungroup')}
              size="sm"
              className={SELECTION_BUTTON_CLASS}
              disabled={!selected.some((layer) => layer.type === 'group')}
              onClick={() => {
                const count = ungroupLayers(selected.filter((layer) => layer.type === 'group').map((layer) => layer.id));
                if (count > 0) playSound('drop');
              }}
            >
              <UngroupIcon className="size-3.5" aria-hidden="true" />
            </IconButton>
            <span aria-hidden="true" data-selection-separator="" className="mx-0.5 h-4 w-px shrink-0 bg-border" />
            <IconButton
              label={t('common.delete')}
              tooltip={t('common.delete')}
              size="sm"
              tone="danger"
              className={SELECTION_BUTTON_CLASS}
              onClick={onDelete}
            >
              <Trash className="size-3.5" aria-hidden="true" />
            </IconButton>
            <DropdownMenu>
              <DropdownMenuTrigger>
                <IconButton
                  label={t('left.moreActions')}
                  tooltip={t('left.moreActions')}
                  size="sm"
                  className={SELECTION_BUTTON_CLASS}
                  data-testid="layers-more-actions"
                >
                  <MoreHorizontal className="size-3.5" aria-hidden="true" />
                </IconButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="bottom">
                <DropdownMenuItem onSelect={onToggleLock}>
                  {allLocked ? (
                    <Unlock className="size-4" aria-hidden="true" />
                  ) : (
                    <Lock className="size-4" aria-hidden="true" />
                  )}
                  <span>{allLocked ? t('layers.unlock') : t('layers.lock')}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onToggleHidden}>
                  {anyHidden ? (
                    <Eye className="size-4" aria-hidden="true" />
                  ) : (
                    <EyeOff className="size-4" aria-hidden="true" />
                  )}
                  <span>{anyHidden ? t('layers.show') : t('layers.hide')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : null}
        <div
          ref={wrapperRef}
          data-testid="layers-tree"
          className="n-scroll min-h-0 flex-1 touch-pan-y overflow-y-auto px-2 pb-2 select-none"
          onPointerDownCapture={onPointerDownCapture}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => finishDrag(event, false)}
          onPointerCancel={(event) => finishDrag(event, true)}
        >
          {rows.length === 0 ? (
            <div className="mt-1 flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card/30 px-4 py-6 text-center">
              <span
                className="grid size-9 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-[color:var(--nocturne-lilac)]"
                aria-hidden="true"
              >
                <LayersIcon className="size-4" />
              </span>
              <p className="text-xs leading-relaxed text-muted-foreground">{t('left.layersEmpty')}</p>
            </div>
          ) : (
            <div
              role="tree"
              aria-label={t('left.layers')}
              aria-multiselectable="true"
              aria-orientation="vertical"
              aria-describedby="layers-hint"
              className="flex min-w-0 flex-col gap-0.5"
            >
              {rows.map((row, index) => renderRow(row, index))}
            </div>
          )}
        </div>
        <div
          aria-hidden="true"
          data-testid="layers-key-hints"
          className="hidden shrink-0 items-center gap-3 border-t border-border/60 px-3 py-1.5 text-[10px] leading-4 text-muted-foreground pointer-fine:flex"
        >
          <span className="flex items-center gap-1.5">
            <kbd className="n-mono grid h-4 min-w-4 place-items-center rounded border border-border/80 bg-card/60 px-1 text-[9px] leading-none">↑↓</kbd>
            {t('layers.hintNavigate')}
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="n-mono grid h-4 min-w-4 place-items-center rounded border border-border/80 bg-card/60 px-1 text-[9px] leading-none">←→</kbd>
            {t('layers.hintGroups')}
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="n-mono grid h-4 min-w-4 place-items-center rounded border border-border/80 bg-card/60 px-1 text-[9px] leading-none">⇧</kbd>
            {t('layers.hintMulti')}
          </span>
        </div>
      </section>
    </div>
  );
}
