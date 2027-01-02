import { Bin as Trash, Copy, EyeOff, Layers, Lock } from '@keyline-icons/react';
import { useMemo } from 'react';
import type { Layer } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import { showUndoToast } from '../feedback';
import { selectionBounds } from '../geometry';
import { activeCardOf, activeProjectOf, layerUiStateOf, useEditorStore } from '../store';
import { AlignIcon, DANGER_BUTTON, NumberControl, OpacityControl, SECONDARY_BUTTON, SwitchRow } from './controls';
import { InspectorSection } from './sections';

type AlignEdge = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom';

const ALIGN_BUTTONS: Array<{ edge: AlignEdge; labelKey: string }> = [
  { edge: 'left', labelKey: 'stage.alignLeft' },
  { edge: 'centerX', labelKey: 'stage.alignCenterX' },
  { edge: 'right', labelKey: 'stage.alignRight' },
  { edge: 'top', labelKey: 'stage.alignTop' },
  { edge: 'centerY', labelKey: 'stage.alignCenterY' },
  { edge: 'bottom', labelKey: 'stage.alignBottom' },
];

function allEqual(values: number[], epsilon = 0.01): boolean {
  if (values.length < 2) return true;
  const first = values[0]!;
  return values.every((value) => Math.abs(value - first) <= epsilon);
}

export function MultiSelectionHeader({ count, layers = [] }: { count: number; layers?: Layer[] }) {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const ui = project.layerState[card.name] ?? {};
  const lockedCount = layers.filter((layer) => ui[layer.id]?.locked === true).length;
  const hiddenCount = layers.filter((layer) => ui[layer.id]?.hidden === true).length;
  const chips: Array<{ key: string; label: string; value: number; className: string; icon: typeof Lock }> = [];
  if (lockedCount > 0) {
    chips.push({
      key: 'locked',
      label: t('inspector.stateLocked'),
      value: lockedCount,
      className: 'border-primary/35 bg-primary/12 text-foreground',
      icon: Lock,
    });
  }
  if (hiddenCount > 0) {
    chips.push({
      key: 'hidden',
      label: t('inspector.stateHidden'),
      value: hiddenCount,
      className: 'border-border bg-card/60 text-muted-foreground',
      icon: EyeOff,
    });
  }
  return (
    <div className="flex shrink-0 flex-col gap-2 border-b border-border/80 bg-card/20 px-4 py-3">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-primary/30 bg-primary/12 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.10)]"
            aria-hidden="true"
          >
            <Layers className="size-4" />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="min-w-0 truncate text-[13px] font-semibold leading-5 text-foreground">
              {t('inspector.multiHeader', { count })}
            </span>
            <span className="n-mono truncate text-[10px] leading-3 text-muted-foreground">
              {count} / {card.layers.length}
            </span>
          </div>
        </div>
      </div>
      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5" data-testid="inspector-state-chips">
          {chips.map((chip) => {
            const ChipIcon = chip.icon;
            return (
              <span
                key={chip.key}
                className={cn(
                  'inline-flex h-5 items-center gap-1 rounded-sm border px-2 text-[10px] font-medium leading-none',
                  chip.className,
                )}
              >
                <ChipIcon className="size-3" aria-hidden="true" />
                {chip.label}
                <span className="n-mono">{chip.value}</span>
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function MultiSelectionPanel({ layers }: { layers: Layer[] }) {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const selectedIds = useEditorStore((state) => state.selectedLayerIds);
  const setSelectionPosition = useEditorStore((state) => state.setSelectionPosition);
  const setSelectionOpacity = useEditorStore((state) => state.setSelectionOpacity);
  const setSelectionSize = useEditorStore((state) => state.setSelectionSize);
  const setSelectionRotation = useEditorStore((state) => state.setSelectionRotation);
  const setLayersHidden = useEditorStore((state) => state.setLayersHidden);
  const toggleLayersLock = useEditorStore((state) => state.toggleLayersLock);
  const alignSelection = useEditorStore((state) => state.alignSelection);
  const distributeSelection = useEditorStore((state) => state.distributeSelection);
  const duplicateLayers = useEditorStore((state) => state.duplicateLayers);
  const deleteLayers = useEditorStore((state) => state.deleteLayers);
  const bounds = useMemo(() => selectionBounds(layers), [layers]);

  const widthMixed = !allEqual(layers.map((layer) => layer.w));
  const heightMixed = !allEqual(layers.map((layer) => layer.h));
  const rotationMixed = !allEqual(layers.map((layer) => layer.rotate ?? 0), 0.001);
  const opacityMixed = !allEqual(layers.map((layer) => layer.opacity ?? 1), 0.001);
  const opacityAverage = layers.reduce((sum, layer) => sum + (layer.opacity ?? 1), 0) / Math.max(1, layers.length);
  const hiddenStates = layers.map((layer) => layerUiStateOf(project, card.name, layer.id).hidden === true);
  const lockedStates = layers.map((layer) => layerUiStateOf(project, card.name, layer.id).locked === true);
  const hiddenCount = hiddenStates.filter(Boolean).length;
  const lockedCount = lockedStates.filter(Boolean).length;
  const allVisible = hiddenCount === 0;
  const visibleMixed = hiddenCount > 0 && hiddenCount < layers.length;
  const allLocked = lockedCount === layers.length;
  const lockedMixed = lockedCount > 0 && lockedCount < layers.length;
  const disabled = allLocked;
  const ids = selectedIds.length > 0 ? selectedIds : layers.map((layer) => layer.id);
  const coalesceSuffix = ids.join(',');

  return (
    <InspectorSection scope="layer" id="layout" title={t('inspector.layout')} defaultOpen testId="inspector-section">
      {allLocked ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-primary/35 bg-primary/10 px-3 py-2.5 text-[11px] leading-relaxed text-foreground/85"
        >
          <span
            className="mt-px grid size-5 shrink-0 place-items-center rounded-md border border-primary/40 bg-primary/20 text-foreground"
            aria-hidden="true"
          >
            <Lock className="size-3" />
          </span>
          <span className="min-w-0">{t('inspector.multiLockedNotice')}</span>
        </div>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <NumberControl
          label={t('inspector.x')}
          value={bounds.x}
          step={1}
          unit="px"
          disabled={disabled}
          onChange={(next) => {
            if (next !== undefined) setSelectionPosition(next, bounds.y);
          }}
        />
        <NumberControl
          label={t('inspector.y')}
          value={bounds.y}
          step={1}
          unit="px"
          disabled={disabled}
          onChange={(next) => {
            if (next !== undefined) setSelectionPosition(bounds.x, next);
          }}
        />
        <NumberControl
          label={t('inspector.w')}
          value={widthMixed ? undefined : layers[0]!.w}
          defaultValue={layers[0]!.w}
          mixed={widthMixed}
          placeholder={t('inspector.mixed')}
          min={4}
          step={1}
          unit="px"
          disabled={disabled}
          onChange={(next) => {
            if (next !== undefined) setSelectionSize(next, undefined, `size:${coalesceSuffix}`);
          }}
        />
        <NumberControl
          label={t('inspector.h')}
          value={heightMixed ? undefined : layers[0]!.h}
          defaultValue={layers[0]!.h}
          mixed={heightMixed}
          placeholder={t('inspector.mixed')}
          min={4}
          step={1}
          unit="px"
          disabled={disabled}
          onChange={(next) => {
            if (next !== undefined) setSelectionSize(undefined, next, `size:${coalesceSuffix}`);
          }}
        />
        <NumberControl
          label={t('inspector.rotation')}
          value={rotationMixed ? undefined : (layers[0]!.rotate ?? 0)}
          defaultValue={layers[0]!.rotate ?? 0}
          mixed={rotationMixed}
          placeholder={t('inspector.mixed')}
          min={-180}
          max={180}
          step={1}
          unit="°"
          disabled={disabled}
          onChange={(next) => {
            if (next !== undefined) setSelectionRotation(next, `rotate:${coalesceSuffix}`);
          }}
        />
      </div>
      <OpacityControl
        label={t('inspector.opacity')}
        value={opacityAverage}
        mixed={opacityMixed}
        disabled={disabled}
        onChange={(next) => setSelectionOpacity(next)}
      />
      <SwitchRow
        label={t('inspector.visible')}
        checked={allVisible}
        indeterminate={visibleMixed}
        disabled={disabled}
        onChange={(next) => {
          setLayersHidden(ids, !next);
          playSound(next ? 'toggleOn' : 'toggleOff');
        }}
      />
      <SwitchRow
        label={t('inspector.locked')}
        checked={allLocked && layers.length > 0}
        indeterminate={lockedMixed}
        onChange={() => {
          const next = toggleLayersLock(ids);
          playSound(next ? 'toggleOn' : 'toggleOff');
        }}
      />
      <div className="flex flex-col gap-1">
        <span className="text-[11px] font-medium leading-4 text-muted-foreground">{t('stage.toolbar')}</span>
        <div
          role="group"
          aria-label={t('stage.toolbar')}
          className="flex flex-nowrap gap-0.5 overflow-x-auto rounded-xl border border-border/80 bg-card/40 p-1 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {ALIGN_BUTTONS.map((item) => (
            <IconButton
              key={item.edge}
              label={t(item.labelKey)}
              size="sm"
              className="shrink-0 rounded-md"
              disabled={disabled || layers.length < 2}
              onClick={() => {
                alignSelection(item.edge);
                playSound('drop');
              }}
            >
              <AlignIcon edge={item.edge} />
            </IconButton>
          ))}
          <IconButton
            label={t('stage.distributeX')}
            size="sm"
            className="shrink-0 rounded-md"
            disabled={disabled || layers.length < 3}
            onClick={() => {
              distributeSelection('x');
              playSound('drop');
            }}
          >
            <AlignIcon edge="distributeX" />
          </IconButton>
          <IconButton
            label={t('stage.distributeY')}
            size="sm"
            className="shrink-0 rounded-md"
            disabled={disabled || layers.length < 3}
            onClick={() => {
              distributeSelection('y');
              playSound('drop');
            }}
          >
            <AlignIcon edge="distributeY" />
          </IconButton>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          className={cn(SECONDARY_BUTTON, 'w-full')}
          onClick={() => {
            const created = duplicateLayers(ids);
            if (created.length > 0) {
              playSound('copy');
              showUndoToast(t('toast.duplicated', { count: created.length }));
            }
          }}
        >
          <Copy className="size-3.5" aria-hidden="true" />
          {t('stage.duplicate')}
        </button>
        <button
          type="button"
          className={cn(DANGER_BUTTON, 'w-full border-transparent bg-transparent')}
          onClick={() => {
            const count = deleteLayers(ids);
            if (count > 0) {
              playSound('delete');
              showUndoToast(t('toast.deletedLayers', { count }));
            }
          }}
        >
          <Trash className="size-3.5" aria-hidden="true" />
          {t('stage.delete')}
        </button>
      </div>
    </InspectorSection>
  );
}
