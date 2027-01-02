import { Crosshair, Focus, Frame, PanelLeft, PanelRight, RotateCcw } from '@keyline-icons/react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import {
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown';
import { useBreakpoint } from '../../hooks/useMediaQuery';
import { useEditorStore } from '../../store';
import { MENU_ROW_CLASS, MenuItemIcon, MenuItemText, MenuSectionLabel } from './MenuKit';
import { toggleLeftPanel, toggleRightPanel } from './panelToggles';
import { MenuShortcut, SHORTCUTS } from './ToolbarKit';

const CHECKBOX_WITH_SHORTCUT = '[&>span:last-child]:ml-1.5';

/**
 * View menu rows shared by the top bar View menu and the phone More menu.
 * Left/right panel items map to drawers on tablet and bottom sheets on phone.
 */
export function ViewMenuItems({ showGroupLabels = true }: { showGroupLabels?: boolean }) {
  const { t } = useI18n();
  const breakpoint = useBreakpoint();
  const isPhone = breakpoint === 'phone';
  const leftOpen = useEditorStore((state) => state.leftOpen);
  const rightOpen = useEditorStore((state) => state.rightOpen);
  const focusMode = useEditorStore((state) => state.focusMode);
  const activeMobilePanel = useEditorStore((state) => state.activeMobilePanel);
  const setFocusMode = useEditorStore((state) => state.setFocusMode);
  const resetPanels = useEditorStore((state) => state.resetPanels);
  const fitStage = useEditorStore((state) => state.fitStage);
  const zoomToSelection = useEditorStore((state) => state.zoomToSelection);

  const leftChecked = isPhone ? activeMobilePanel === 'layers' : leftOpen;
  const rightChecked = isPhone ? activeMobilePanel === 'inspector' : rightOpen;

  return (
    <>
      {showGroupLabels ? <MenuSectionLabel>{t('menu.groupPanels')}</MenuSectionLabel> : null}
      <DropdownMenuCheckboxItem
        checked={leftChecked}
        closeOnSelect
        onCheckedChange={() => toggleLeftPanel()}
        className={cn(MENU_ROW_CLASS, CHECKBOX_WITH_SHORTCUT)}
      >
        <MenuItemIcon icon={PanelLeft} tone={leftChecked ? 'primary' : 'default'} />
        <MenuItemText label={t('view.leftPanel')} description={t('menu.descLeftPanel')} />
        <MenuShortcut keys={SHORTCUTS.leftPanel} />
      </DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem
        checked={rightChecked}
        closeOnSelect
        onCheckedChange={() => toggleRightPanel()}
        className={cn(MENU_ROW_CLASS, CHECKBOX_WITH_SHORTCUT)}
      >
        <MenuItemIcon icon={PanelRight} tone={rightChecked ? 'primary' : 'default'} />
        <MenuItemText label={t('view.rightPanel')} description={t('menu.descRightPanel')} />
        <MenuShortcut keys={SHORTCUTS.rightPanel} />
      </DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem
        checked={focusMode}
        closeOnSelect
        onCheckedChange={(checked) => {
          setFocusMode(checked);
          playSound(checked ? 'collapse' : 'expand');
        }}
        className={cn(MENU_ROW_CLASS, CHECKBOX_WITH_SHORTCUT)}
      >
        <MenuItemIcon icon={Focus} tone={focusMode ? 'primary' : 'default'} />
        <MenuItemText label={t('view.focusMode')} description={t('menu.descFocus')} />
        <MenuShortcut keys={SHORTCUTS.focus} />
      </DropdownMenuCheckboxItem>
      <DropdownMenuSeparator className="my-1.5 bg-border/80" />
      {showGroupLabels ? <MenuSectionLabel>{t('menu.groupZoom')}</MenuSectionLabel> : null}
      <DropdownMenuItem
        className={MENU_ROW_CLASS}
        onSelect={() => {
          fitStage();
          playSound('snap');
        }}
      >
        <MenuItemIcon icon={Frame} />
        <MenuItemText label={t('stage.zoomFit')} description={t('menu.descFit')} />
        <MenuShortcut keys={SHORTCUTS.fit} />
      </DropdownMenuItem>
      <DropdownMenuItem
        className={MENU_ROW_CLASS}
        onSelect={() => {
          zoomToSelection();
        }}
      >
        <MenuItemIcon icon={Crosshair} />
        <MenuItemText label={t('stage.zoomSelection')} description={t('menu.descZoomSelection')} />
      </DropdownMenuItem>
      <DropdownMenuSeparator className="my-1.5 bg-border/80" />
      <DropdownMenuItem
        className={MENU_ROW_CLASS}
        onSelect={() => {
          resetPanels();
          playSound('expand');
        }}
      >
        <MenuItemIcon icon={RotateCcw} />
        <MenuItemText label={t('view.resetPanels')} description={t('menu.descResetPanels')} />
      </DropdownMenuItem>
    </>
  );
}
