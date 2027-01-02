import {
  ArrowDownToLine,
  ArrowUpToLine,
  Bin as Trash,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Lock,
  SquareDashed,
  Unlock,
} from '@keyline-icons/react';
import type { Layer } from '@nocturne/core';
import type { IconComponent } from '@/lib/icons';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import { ContextMenuItem, ContextMenuLabel, ContextMenuSeparator } from '@/components/ui/context-menu';
import { BLOCK_ICONS } from '../components/BlocksPanel';
import {
  MENU_PANEL_CLASS,
  MENU_ROW_CLASS,
  MenuItemIcon,
  MenuItemText,
  MenuSectionLabel,
} from '../components/toolbar/MenuKit';
import { MenuShortcut, SHORTCUTS } from '../components/toolbar/ToolbarKit';
import { inlineTextProp } from '../inline';

export type StageReorderAction = 'front' | 'forward' | 'backward' | 'back';

/** Elevated panel surface shared with the command bar menus. */
export const STAGE_CONTEXT_MENU_CLASS = cn(MENU_PANEL_CLASS, 'w-[min(18.5rem,calc(100vw-1rem))]');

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

function ContextRow({
  icon,
  label,
  keys,
  tone = 'default',
  disabled,
  onSelect,
}: {
  icon: IconComponent;
  label: string;
  keys?: readonly string[];
  tone?: 'default' | 'destructive';
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <ContextMenuItem className={MENU_ROW_CLASS} tone={tone} disabled={disabled} onSelect={onSelect}>
      <MenuItemIcon icon={icon} tone={tone === 'destructive' ? 'destructive' : 'default'} />
      <MenuItemText label={label} tone={tone} />
      {keys && keys.length > 0 ? <MenuShortcut keys={keys} /> : null}
    </ContextMenuItem>
  );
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
  const TypeIcon: IconComponent = contextLayer ? BLOCK_ICONS[contextLayer.type] : SquareDashed;
  const headerTitle = contextLayer ? t(`blocks.${contextLayer.type}`) : stageLabel;
  const headerMeta = contextLayer
    ? contextLayer.id !== contextLayer.type
      ? contextLayer.id
      : t('stage.selectedCount', { count: selectedLayers.length })
    : selectedLayers.length > 0
      ? t('stage.selectedCount', { count: selectedLayers.length })
      : null;
  const singleSelection = selectedLayers.length === 1;

  return (
    <>
      <ContextMenuLabel className="p-0 pb-1.5">
        <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-card/70 p-2 shadow-[inset_0_1px_0_rgba(221,221,245,0.05)]">
          <span
            aria-hidden="true"
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-lg border shadow-[inset_0_1px_0_rgba(221,221,245,0.10)]',
              contextLayer
                ? 'border-primary/35 bg-primary/15 text-[color:var(--nocturne-lilac)]'
                : 'border-border/70 bg-background/50 text-muted-foreground',
            )}
          >
            <TypeIcon className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold uppercase leading-4 tracking-[0.09em] text-foreground">
              {headerTitle}
            </p>
            {headerMeta ? (
              <p className="n-mono mt-0.5 truncate text-[10px] normal-case leading-4 tracking-normal text-muted-foreground">
                {headerMeta}
              </p>
            ) : null}
          </div>
        </div>
      </ContextMenuLabel>
      {selectedLayers.length > 0 ? (
        <>
          <MenuSectionLabel>{t('menu.groupLayer')}</MenuSectionLabel>
          {contextLayer && contextInlineProp ? (
            <ContextRow icon={FileText} label={t('context.editText')} onSelect={() => onEditText(contextLayer)} />
          ) : null}
          <ContextRow icon={Copy} label={t('context.duplicate')} keys={SHORTCUTS.duplicate} onSelect={onDuplicate} />
          <ContextRow
            icon={contextAllLocked ? Unlock : Lock}
            label={contextAllLocked ? t('context.unlock') : t('context.lock')}
            onSelect={onToggleLock}
          />
          {contextLayer ? (
            <ContextRow
              icon={contextHidden ? Eye : EyeOff}
              label={contextHidden ? t('layers.show') : t('layers.hide')}
              onSelect={() => onToggleHidden(contextLayer)}
            />
          ) : null}
          <ContextMenuSeparator className="my-1.5 bg-border/80" />
          <MenuSectionLabel>{t('menu.groupOrder')}</MenuSectionLabel>
          <ContextRow
            icon={ArrowUpToLine}
            label={t('context.front')}
            keys={singleSelection ? SHORTCUTS.front : undefined}
            disabled={!contextLayer}
            onSelect={() => onReorder('front')}
          />
          <ContextRow
            icon={ChevronUp}
            label={t('context.forward')}
            keys={singleSelection ? SHORTCUTS.forward : undefined}
            disabled={!contextLayer}
            onSelect={() => onReorder('forward')}
          />
          <ContextRow
            icon={ChevronDown}
            label={t('context.backward')}
            keys={singleSelection ? SHORTCUTS.backward : undefined}
            disabled={!contextLayer}
            onSelect={() => onReorder('backward')}
          />
          <ContextRow
            icon={ArrowDownToLine}
            label={t('context.back')}
            keys={singleSelection ? SHORTCUTS.back : undefined}
            disabled={!contextLayer}
            onSelect={() => onReorder('back')}
          />
          <ContextMenuSeparator className="my-1.5 bg-border/80" />
          <ContextRow
            icon={Trash}
            tone="destructive"
            label={t('context.delete')}
            keys={SHORTCUTS.deleteSelection}
            onSelect={onDelete}
          />
        </>
      ) : (
        <>
          <MenuSectionLabel>{t('menu.groupSelection')}</MenuSectionLabel>
          <ContextRow icon={SquareDashed} label={t('context.selectAll')} keys={SHORTCUTS.selectAll} onSelect={onSelectAll} />
        </>
      )}
    </>
  );
}
