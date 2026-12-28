import { Crosshair, Focus, Frame, PanelLeft, PanelRight, RotateCcw } from '@keyline-icons/react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import {
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown';
import { useBreakpoint } from '../../hooks/useMediaQuery';
import { useEditorStore } from '../../store';
import { toggleLeftPanel, toggleRightPanel } from './panelToggles';
import { MenuShortcut, SHORTCUTS } from './ToolbarKit';

const CHECKBOX_WITH_SHORTCUT = '[&>span:last-child]:ml-1.5';

/**
 * View menu rows shared by the top bar View menu and the phone More menu.
 * Left/right panel items map to drawers on tablet and bottom sheets on phone.
 */
export function ViewMenuItems() {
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
      <DropdownMenuCheckboxItem
        checked={leftChecked}
        closeOnSelect
        onCheckedChange={() => toggleLeftPanel()}
        className={CHECKBOX_WITH_SHORTCUT}
      >
        <PanelLeft className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('view.leftPanel')}</span>
        <MenuShortcut keys={SHORTCUTS.leftPanel} />
      </DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem
        checked={rightChecked}
        closeOnSelect
        onCheckedChange={() => toggleRightPanel()}
        className={CHECKBOX_WITH_SHORTCUT}
      >
        <PanelRight className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('view.rightPanel')}</span>
        <MenuShortcut keys={SHORTCUTS.rightPanel} />
      </DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem
        checked={focusMode}
        closeOnSelect
        onCheckedChange={(checked) => {
          setFocusMode(checked);
          playSound(checked ? 'collapse' : 'expand');
        }}
        className={CHECKBOX_WITH_SHORTCUT}
      >
        <Focus className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('view.focusMode')}</span>
        <MenuShortcut keys={SHORTCUTS.focus} />
      </DropdownMenuCheckboxItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        onSelect={() => {
          fitStage();
          playSound('snap');
        }}
      >
        <Frame className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('stage.zoomFit')}</span>
        <MenuShortcut keys={SHORTCUTS.fit} />
      </DropdownMenuItem>
      <DropdownMenuItem
        onSelect={() => {
          zoomToSelection();
        }}
      >
        <Crosshair className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('stage.zoomSelection')}</span>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem
        onSelect={() => {
          resetPanels();
          playSound('expand');
        }}
      >
        <RotateCcw className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('view.resetPanels')}</span>
      </DropdownMenuItem>
    </>
  );
}
