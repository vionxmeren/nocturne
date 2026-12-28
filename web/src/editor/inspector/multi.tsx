import { Bin as Trash, Copy, Layers } from '@keyline-icons/react';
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

export function MultiSelectionHeader({ count }: { count: number }) {
  const { t } = useI18n();
  return (
    <div className="flex shrink-0 items-center gap-1.5 border-b border-border px-4 py-2.5">
      <Layers className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 truncate text-[13px] font-semibold text-foreground">
        {t('inspector.multiHeader', { count })}
      </span>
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
          className="flex items-start gap-2 rounded-lg border border-border bg-card/50 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground"
        >
          <span>{t('inspector.multiLockedNotice')}</span>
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
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] leading-4 text-muted-foreground">{t('stage.toolbar')}</span>
        <div
          role="group"
          aria-label={t('stage.toolbar')}
          className="flex flex-nowrap gap-0.5 overflow-x-auto rounded-lg border border-border bg-card/40 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {ALIGN_BUTTONS.map((item) => (
            <IconButton
              key={item.edge}
              label={t(item.labelKey)}
              size="sm"
              className="shrink-0"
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
            className="shrink-0"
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
            className="shrink-0"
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
