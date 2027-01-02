import { Download, Keyboard, Moon, Repeat, Replay, Search, Sun, Volume, VolumeX } from '@keyline-icons/react';
import { Fragment, type ReactNode } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound, setSoundEnabled } from '@/lib/sound';
import { useSoundSettings } from '@/lib/useSoundSettings';
import { cn } from '@/lib/utils';
import {
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown';
import type { ToolbarLayout } from '../../toolbarLayout';
import { activeCardOf, useEditorStore } from '../../store';
import { MENU_PANEL_CLASS, MENU_ROW_CLASS, MenuItemIcon, MenuItemText, MenuSectionLabel } from './MenuKit';
import { MenuShortcut, SHORTCUTS } from './ToolbarKit';
import { ViewMenuItems } from './ViewMenuItems';

const CHECKBOX_WITH_SHORTCUT = '[&>span:last-child]:ml-1.5';

interface MenuSection {
  id: string;
  label?: string;
  items: ReactNode[];
}

/**
 * Global More menu. Always carries Sound and Keyboard shortcuts, plus every
 * control the current responsive tier moved out of the bar, grouped into
 * labeled sections with framed icon chips, descriptions and shortcut keycaps.
 */
export function MoreMenuContent({ layout, onExport }: { layout: ToolbarLayout; onExport: () => void }) {
  const { t } = useI18n();
  const sound = useSoundSettings();
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const setPreviewTheme = useEditorStore((state) => state.setPreviewTheme);
  const replayCard = useEditorStore((state) => state.replayCard);
  const setCommandOpen = useEditorStore((state) => state.setCommandOpen);
  const setModal = useEditorStore((state) => state.setModal);
  const updateCardSettings = useEditorStore((state) => state.updateCardSettings);
  const loop = useEditorStore((state) => activeCardOf(state).timeline?.loop ?? false);

  const sections: MenuSection[] = [];

  const actionItems: ReactNode[] = [];
  if (layout.overflow.export) {
    actionItems.push(
      <DropdownMenuItem key="export" className={MENU_ROW_CLASS} onSelect={onExport}>
        <MenuItemIcon icon={Download} tone="primary" />
        <MenuItemText label={t('topbar.export')} description={t('menu.descExportDialog')} />
        <MenuShortcut keys={SHORTCUTS.export} />
      </DropdownMenuItem>,
    );
  }
  if (layout.overflow.search) {
    actionItems.push(
      <DropdownMenuItem
        key="search"
        className={MENU_ROW_CLASS}
        onSelect={() => {
          setCommandOpen(true);
          playSound('open');
        }}
      >
        <MenuItemIcon icon={Search} tone="primary" />
        <MenuItemText label={t('topbar.command')} description={t('menu.descPalette')} />
        <MenuShortcut keys={SHORTCUTS.palette} />
      </DropdownMenuItem>,
    );
  }
  if (actionItems.length > 0) {
    sections.push({ id: 'actions', label: t('commands.groupActions'), items: actionItems });
  }

  if (layout.overflow.viewSection) {
    sections.push({
      id: 'view',
      label: t('commands.groupView'),
      items: [<ViewMenuItems key="view-items" showGroupLabels={false} />],
    });
  }

  if (layout.overflow.theme) {
    sections.push({
      id: 'theme',
      label: t('topbar.theme'),
      items: [
        <DropdownMenuRadioGroup
          key="theme-group"
          value={previewTheme}
          onValueChange={(value) => {
            if (value === 'dusk' || value === 'paper') {
              setPreviewTheme(value);
              playSound('toggleOn');
            }
          }}
        >
          <DropdownMenuRadioItem value="dusk" closeOnSelect className={MENU_ROW_CLASS}>
            <MenuItemIcon icon={Moon} tone={previewTheme === 'dusk' ? 'primary' : 'default'} />
            <MenuItemText label={t('topbar.themeDusk')} />
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="paper" closeOnSelect className={MENU_ROW_CLASS}>
            <MenuItemIcon icon={Sun} tone={previewTheme === 'paper' ? 'primary' : 'default'} />
            <MenuItemText label={t('topbar.themePaper')} />
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>,
      ],
    });
  }

  const playbackItems: ReactNode[] = [];
  if (layout.overflow.replay) {
    playbackItems.push(
      <DropdownMenuItem
        key="replay"
        className={MENU_ROW_CLASS}
        onSelect={() => {
          replayCard();
          playSound('play');
        }}
      >
        <MenuItemIcon icon={Replay} tone="primary" />
        <MenuItemText label={t('topbar.replay')} description={t('menu.descReplay')} />
        <MenuShortcut keys={SHORTCUTS.replay} />
      </DropdownMenuItem>,
    );
  }
  if (layout.overflow.loop) {
    playbackItems.push(
      <DropdownMenuCheckboxItem
        key="loop"
        checked={loop}
        onCheckedChange={(checked) => {
          updateCardSettings({ timeline: { loop: checked } });
          playSound(checked ? 'toggleOn' : 'toggleOff');
        }}
        className={cn(MENU_ROW_CLASS, CHECKBOX_WITH_SHORTCUT)}
      >
        <MenuItemIcon icon={Repeat} tone={loop ? 'primary' : 'default'} />
        <MenuItemText label={t('topbar.loop')} />
        <MenuShortcut keys={SHORTCUTS.loop} />
      </DropdownMenuCheckboxItem>,
    );
  }
  if (playbackItems.length > 0) {
    sections.push({ id: 'playback', label: t('menu.groupPlayback'), items: playbackItems });
  }

  sections.push({
    id: 'preferences',
    label: t('menu.groupPreferences'),
    items: [
      <DropdownMenuCheckboxItem
        key="sound"
        checked={sound.enabled}
        closeOnSelect={false}
        onCheckedChange={(checked) => {
          if (checked) {
            setSoundEnabled(true);
            playSound('toggleOn');
          } else {
            playSound('toggleOff');
            setSoundEnabled(false);
          }
        }}
        className={MENU_ROW_CLASS}
      >
        <MenuItemIcon icon={sound.enabled ? Volume : VolumeX} tone={sound.enabled ? 'primary' : 'default'} />
        <MenuItemText label={t('topbar.sound')} description={t('menu.descSound')} />
      </DropdownMenuCheckboxItem>,
      <DropdownMenuItem
        key="shortcuts"
        className={MENU_ROW_CLASS}
        onSelect={() => {
          setModal('shortcuts');
          playSound('open');
        }}
      >
        <MenuItemIcon icon={Keyboard} />
        <MenuItemText label={t('topbar.shortcuts')} description={t('menu.descShortcuts')} />
        <MenuShortcut keys={SHORTCUTS.shortcuts} />
      </DropdownMenuItem>,
    ],
  });

  return (
    <DropdownMenuContent align="end" className={cn(MENU_PANEL_CLASS, 'w-[min(19.5rem,calc(100vw-1rem))]')}>
      {sections.map((section, index) => (
        <Fragment key={section.id}>
          {index > 0 ? <DropdownMenuSeparator className="my-1.5 bg-border/80" /> : null}
          {section.label ? <MenuSectionLabel>{section.label}</MenuSectionLabel> : null}
          {section.items}
        </Fragment>
      ))}
    </DropdownMenuContent>
  );
}
