import type { Layer } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { ContextMenuItem, ContextMenuLabel, ContextMenuSeparator } from '@/components/ui/context-menu';
import { inlineTextProp } from '../inline';

export type StageReorderAction = 'front' | 'forward' | 'backward' | 'back';

export interface StageContextMenuItemsProps {
  selectedLayers: Layer[];
  contextLayer: Layer | null;
  contextAllLocked: boolean;
  contextHidden: boolean;
  stageLabel: string;
  onEditText: (layer: Layer) => void;
  onDuplicate: () => void;
  onToggleLock: () => void;
  onToggleHidden: (layer: Layer) => void;
  onReorder: (action: StageReorderAction) => void;
  onDelete: () => void;
  onSelectAll: () => void;
}

/** Menu rows for the right-click / long-press stage context menu. */
export function StageContextMenuItems({
  selectedLayers,
  contextLayer,
  contextAllLocked,
  contextHidden,
  stageLabel,
  onEditText,
  onDuplicate,
  onToggleLock,
  onToggleHidden,
  onReorder,
  onDelete,
  onSelectAll,
}: StageContextMenuItemsProps) {
  const { t } = useI18n();
  const contextInlineProp = contextLayer ? inlineTextProp(contextLayer) : null;

  return (
    <>
      {contextLayer ? (
        <ContextMenuLabel>
          {t(`blocks.${contextLayer.type}`)}
          {contextLayer.id !== contextLayer.type ? ` · ${contextLayer.id}` : ''}
        </ContextMenuLabel>
      ) : (
        <ContextMenuLabel>{stageLabel}</ContextMenuLabel>
      )}
      {selectedLayers.length > 0 ? (
        <>
          {contextLayer && contextInlineProp ? (
            <ContextMenuItem onSelect={() => onEditText(contextLayer)}>{t('context.editText')}</ContextMenuItem>
          ) : null}
          <ContextMenuItem onSelect={onDuplicate}>{t('context.duplicate')}</ContextMenuItem>
          <ContextMenuItem onSelect={onToggleLock}>{contextAllLocked ? t('context.unlock') : t('context.lock')}</ContextMenuItem>
          {contextLayer ? (
            <ContextMenuItem onSelect={() => onToggleHidden(contextLayer)}>
              {contextHidden ? t('layers.show') : t('layers.hide')}
            </ContextMenuItem>
          ) : null}
          <ContextMenuSeparator />
          <ContextMenuItem disabled={!contextLayer} onSelect={() => onReorder('front')}>
            {t('context.front')}
          </ContextMenuItem>
          <ContextMenuItem disabled={!contextLayer} onSelect={() => onReorder('forward')}>
            {t('context.forward')}
          </ContextMenuItem>
          <ContextMenuItem disabled={!contextLayer} onSelect={() => onReorder('backward')}>
            {t('context.backward')}
          </ContextMenuItem>
          <ContextMenuItem disabled={!contextLayer} onSelect={() => onReorder('back')}>
            {t('context.back')}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem tone="destructive" onSelect={onDelete}>
            {t('context.delete')}
          </ContextMenuItem>
        </>
      ) : (
        <ContextMenuItem onSelect={onSelectAll}>{t('context.selectAll')}</ContextMenuItem>
      )}
    </>
  );
}
