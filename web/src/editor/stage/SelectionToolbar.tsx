import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Group as GroupIcon,
  MoreHorizontal,
  Ungroup as UngroupIcon,
  Lock,
  Unlock,
  Bin as Trash,
} from '@keyline-icons/react';
import { motion } from 'motion/react';
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { IconButton } from '@/components/ui/icon-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown';
import { showUndoToast } from '../feedback';
import { selectionBounds } from '../geometry';
import { inlineTextProp } from '../inline';
import { layersTopDown } from '../layerDefaults';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import { placeSelectionToolbar, type Bounds, type FloatingPlacement } from './layout';

/** Below this stage width, or on coarse pointers, secondary actions fold into Arrange. */
export const COMPACT_TOOLBAR_WIDTH = 760;

export interface SelectionToolbarProps {
  stageRef: RefObject<HTMLDivElement | null>;
  coarsePointer: boolean;
}

/**
 * Contextual selection toolbar. It measures its own size, clamps itself inside
 * the stage, prefers sitting outside the card frame, and avoids the tool rail,
 * zoom HUD and focus exit. Narrow or coarse stages keep primary actions direct
 * and fold reorder, align and distribute into a labelled Arrange menu.
 */
export function SelectionToolbar({ stageRef, coarsePointer }: SelectionToolbarProps) {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const zoom = useEditorStore((state) => state.zoom);
  const pan = useEditorStore((state) => state.pan);
  const viewport = useEditorStore((state) => state.viewport);
  const editingLayerId = useEditorStore((state) => state.editingLayerId);
  const duplicateLayers = useEditorStore((state) => state.duplicateLayers);
  const deleteLayers = useEditorStore((state) => state.deleteLayers);
  const toggleLayersLock = useEditorStore((state) => state.toggleLayersLock);
  const bringForward = useEditorStore((state) => state.bringForward);
  const sendBackward = useEditorStore((state) => state.sendBackward);
  const alignSelection = useEditorStore((state) => state.alignSelection);
  const distributeSelection = useEditorStore((state) => state.distributeSelection);
  const groupLayers = useEditorStore((state) => state.groupLayers);
  const ungroupLayers = useEditorStore((state) => state.ungroupLayers);
  const setEditingLayerId = useEditorStore((state) => state.setEditingLayerId);

  const barRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<FloatingPlacement | null>(null);

  const selected = useMemo(() => layersTopDown(card).filter((layer) => selectedIds.includes(layer.id)), [card, selectedIds]);
  const bounds = useMemo(() => selectionBounds(selected), [selected]);
  const ui = project.layerState[card.name] ?? {};
  const allLocked = selected.length > 0 && selected.every((layer) => ui[layer.id]?.locked === true);
  const inlineTarget = selected.length === 1 ? selected[0]! : null;
  const inlineProp = inlineTarget ? inlineTextProp(inlineTarget) : null;
  const hasUngroup = selected.some((layer) => layer.type === 'group');
  const compact = coarsePointer || viewport.width < COMPACT_TOOLBAR_WIDTH;
  const visible = selected.length > 0 && !editingLayerId;

  const measure = useCallback(() => {
    const stageEl = stageRef.current;
    const barEl = barRef.current;
    if (!stageEl || !barEl) return;
    const stageRect = stageEl.getBoundingClientRect();
    const barRect = barEl.getBoundingClientRect();
    const width = barEl.offsetWidth || barRect.width;
    const height = barEl.offsetHeight || barRect.height;
    if (stageRect.width <= 0 || stageRect.height <= 0 || width <= 0 || height <= 0) return;
    const avoid: Bounds[] = [];
    stageEl.querySelectorAll<HTMLElement>('[data-stage-chrome]').forEach((node) => {
      if (node.getAttribute('data-stage-chrome') === 'hint') return;
      const rect = node.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      avoid.push({
        left: rect.left - stageRect.left,
        top: rect.top - stageRect.top,
        right: rect.right - stageRect.left,
        bottom: rect.bottom - stageRect.top,
      });
    });
    const exit = document.querySelector<HTMLElement>('[data-testid="focus-exit"]');
    if (exit) {
      const rect = exit.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        avoid.push({
          left: rect.left - stageRect.left,
          top: rect.top - stageRect.top,
          right: rect.right - stageRect.left,
          bottom: rect.bottom - stageRect.top,
        });
      }
    }
    const next = placeSelectionToolbar({
      selection: {
        left: pan.x + bounds.x * zoom,
        top: pan.y + bounds.y * zoom,
        right: pan.x + (bounds.x + bounds.w) * zoom,
        bottom: pan.y + (bounds.y + bounds.h) * zoom,
      },
      card: {
        left: pan.x,
        top: pan.y,
        right: pan.x + card.canvas.width * zoom,
        bottom: pan.y + card.canvas.height * zoom,
      },
      stage: { width: stageRect.width, height: stageRect.height },
      size: { width, height },
      avoid,
    });
    setPlacement((current) =>
      current && current.left === next.left && current.top === next.top && current.side === next.side ? current : next,
    );
  }, [stageRef, pan.x, pan.y, bounds.x, bounds.y, bounds.w, bounds.h, zoom, card.canvas.width, card.canvas.height]);

  useLayoutEffect(() => {
    if (!visible) return;
    measure();
    const barEl = barRef.current;
    const stageEl = stageRef.current;
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      if (barEl) observer.observe(barEl);
      if (stageEl) observer.observe(stageEl);
    }
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [visible, measure, compact, selectedIds, inlineProp, hasUngroup, allLocked, selected.length, editingLayerId, viewport.width, viewport.height, stageRef]);

  if (!visible) return null;

  const onDuplicate = () => {
    const ids = selected.map((layer) => layer.id);
    const created = duplicateLayers(ids);
    if (created.length > 0) {
      playSound('copy');
      showUndoToast(t('toast.duplicated', { count: created.length }));
    }
  };
  const onDelete = () => {
    const ids = selected.map((layer) => layer.id);
    const count = deleteLayers(ids);
    if (count > 0) {
      playSound('delete');
      showUndoToast(t('toast.deletedLayers', { count }));
    }
  };
  const onToggleLock = () => {
    const locked = toggleLayersLock(selected.map((layer) => layer.id));
    playSound(locked ? 'toggleOn' : 'toggleOff');
  };
  const onForward = () => {
    if (!inlineTarget) return;
    bringForward(inlineTarget.id);
    playSound('reorder');
  };
  const onBackward = () => {
    if (!inlineTarget) return;
    sendBackward(inlineTarget.id);
    playSound('reorder');
  };

  return (
    <motion.div
      ref={barRef}
      key="selection-toolbar"
      data-testid="selection-toolbar"
      data-overlay="true"
      data-compact={compact ? 'true' : 'false'}
      data-placement={placement?.side ?? 'pending'}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.6 }}
      onPointerDown={(event) => event.stopPropagation()}
      className="absolute z-30 flex items-center gap-0.5 rounded-full border border-border bg-card/95 p-1 shadow-2xl backdrop-blur"
      style={placement ? { left: placement.left, top: placement.top } : undefined}
      role="toolbar"
      aria-label={t('stage.toolbar')}
    >
      {inlineProp && inlineTarget ? (
        <IconButton
          label={t('stage.editText')}
          size="sm"
          tooltipSide="top"
          onClick={() => {
            setEditingLayerId(inlineTarget.id);
            playSound('open');
          }}
        >
          <FileText className="size-4" aria-hidden="true" />
        </IconButton>
      ) : null}
      <IconButton label={t('stage.duplicate')} size="sm" tooltipSide="top" onClick={onDuplicate}>
        <Copy className="size-4" aria-hidden="true" />
      </IconButton>
      <IconButton
        label={t('stage.group')}
        size="sm"
        tooltipSide="top"
        onClick={() => {
          const id = groupLayers();
          if (id) playSound('drop');
        }}
      >
        <GroupIcon className="size-4" aria-hidden="true" />
      </IconButton>
      {hasUngroup ? (
        <IconButton
          label={t('stage.ungroup')}
          size="sm"
          tooltipSide="top"
          onClick={() => {
            const count = ungroupLayers(selected.filter((layer) => layer.type === 'group').map((layer) => layer.id));
            if (count > 0) playSound('drop');
          }}
        >
          <UngroupIcon className="size-4" aria-hidden="true" />
        </IconButton>
      ) : null}
      <IconButton
        label={allLocked ? t('stage.unlock') : t('stage.lock')}
        size="sm"
        tooltipSide="top"
        active={allLocked}
        onClick={onToggleLock}
      >
        {allLocked ? <Unlock className="size-4" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
      </IconButton>

      {compact ? (
        <DropdownMenu>
          <DropdownMenuTrigger>
            <button
              type="button"
              data-testid="selection-arrange"
              aria-label={t('stage.arrange')}
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11 pointer-coarse:w-11"
            >
              <MoreHorizontal className="size-4" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="end" className="w-56">
            <DropdownMenuItem disabled={!inlineTarget} onSelect={onForward}>
              <ChevronUp className="size-4" aria-hidden="true" />
              {t('stage.forward')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!inlineTarget} onSelect={onBackward}>
              <ChevronDown className="size-4" aria-hidden="true" />
              {t('stage.backward')}
            </DropdownMenuItem>
            {selected.length >= 2 ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <AlignStartVertical className="size-4" aria-hidden="true" />
                    {t('stage.align')}
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-56">
                    <DropdownMenuItem onSelect={() => alignSelection('left')}>
                      <AlignStartVertical className="size-4" aria-hidden="true" />
                      {t('stage.alignLeft')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => alignSelection('centerX')}>
                      <AlignCenterVertical className="size-4" aria-hidden="true" />
                      {t('stage.alignCenterX')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => alignSelection('right')}>
                      <AlignEndVertical className="size-4" aria-hidden="true" />
                      {t('stage.alignRight')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => alignSelection('top')}>
                      <AlignStartHorizontal className="size-4" aria-hidden="true" />
                      {t('stage.alignTop')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => alignSelection('centerY')}>
                      <AlignCenterHorizontal className="size-4" aria-hidden="true" />
                      {t('stage.alignCenterY')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => alignSelection('bottom')}>
                      <AlignEndHorizontal className="size-4" aria-hidden="true" />
                      {t('stage.alignBottom')}
                    </DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              </>
            ) : null}
            {selected.length >= 3 ? (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <AlignHorizontalDistributeCenter className="size-4" aria-hidden="true" />
                  {t('stage.distribute')}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="w-56">
                  <DropdownMenuItem onSelect={() => distributeSelection('x')}>
                    <AlignHorizontalDistributeCenter className="size-4" aria-hidden="true" />
                    {t('stage.distributeX')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => distributeSelection('y')}>
                    <AlignVerticalDistributeCenter className="size-4" aria-hidden="true" />
                    {t('stage.distributeY')}
                  </DropdownMenuItem>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <>
          <IconButton label={t('stage.forward')} size="sm" tooltipSide="top" disabled={!inlineTarget} onClick={onForward}>
            <ChevronUp className="size-4" aria-hidden="true" />
          </IconButton>
          <IconButton label={t('stage.backward')} size="sm" tooltipSide="top" disabled={!inlineTarget} onClick={onBackward}>
            <ChevronDown className="size-4" aria-hidden="true" />
          </IconButton>
          {selected.length >= 2 ? (
            <>
              <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
              <IconButton label={t('stage.alignLeft')} size="sm" tooltipSide="top" onClick={() => alignSelection('left')}>
                <AlignStartVertical className="size-4" aria-hidden="true" />
              </IconButton>
              <IconButton label={t('stage.alignCenterX')} size="sm" tooltipSide="top" onClick={() => alignSelection('centerX')}>
                <AlignCenterVertical className="size-4" aria-hidden="true" />
              </IconButton>
              <IconButton label={t('stage.alignRight')} size="sm" tooltipSide="top" onClick={() => alignSelection('right')}>
                <AlignEndVertical className="size-4" aria-hidden="true" />
              </IconButton>
              <IconButton label={t('stage.alignTop')} size="sm" tooltipSide="top" onClick={() => alignSelection('top')}>
                <AlignStartHorizontal className="size-4" aria-hidden="true" />
              </IconButton>
              <IconButton label={t('stage.alignCenterY')} size="sm" tooltipSide="top" onClick={() => alignSelection('centerY')}>
                <AlignCenterHorizontal className="size-4" aria-hidden="true" />
              </IconButton>
              <IconButton label={t('stage.alignBottom')} size="sm" tooltipSide="top" onClick={() => alignSelection('bottom')}>
                <AlignEndHorizontal className="size-4" aria-hidden="true" />
              </IconButton>
            </>
          ) : null}
          {selected.length >= 3 ? (
            <>
              <IconButton label={t('stage.distributeX')} size="sm" tooltipSide="top" onClick={() => distributeSelection('x')}>
                <AlignHorizontalDistributeCenter className="size-4" aria-hidden="true" />
              </IconButton>
              <IconButton label={t('stage.distributeY')} size="sm" tooltipSide="top" onClick={() => distributeSelection('y')}>
                <AlignVerticalDistributeCenter className="size-4" aria-hidden="true" />
              </IconButton>
            </>
          ) : null}
        </>
      )}
      <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
      <IconButton label={t('stage.delete')} size="sm" tooltipSide="top" tone="danger" onClick={onDelete}>
        <Trash className="size-4" aria-hidden="true" />
      </IconButton>
    </motion.div>
  );
}
