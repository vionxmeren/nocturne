import { Download, Keyboard, Moon, Repeat, Replay, Search, Sun, Volume, VolumeX } from '@keyline-icons/react';
import { Fragment, type ReactNode } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound, setSoundEnabled } from '@/lib/sound';
import { useSoundSettings } from '@/lib/useSoundSettings';
import {
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown';
import type { ToolbarLayout } from '../../toolbarLayout';
import { activeCardOf, useEditorStore } from '../../store';
import { MenuShortcut, SHORTCUTS } from './ToolbarKit';
import { ViewMenuItems } from './ViewMenuItems';

const CHECKBOX_WITH_SHORTCUT = '[&>span:last-child]:ml-1.5';

/**
 * Global More menu. Always carries Sound and Keyboard shortcuts, plus every
 * control the current responsive tier moved out of the bar.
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

  const sections: ReactNode[] = [];

  if (layout.overflow.export) {
    sections.push([
      <DropdownMenuItem key="export" onSelect={onExport}>
        <Download className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('topbar.export')}</span>
        <MenuShortcut keys={SHORTCUTS.export} />
      </DropdownMenuItem>,
    ]);
  }

  if (layout.overflow.viewSection) {
    sections.push([
      <DropdownMenuLabel key="view-label">{t('commands.groupView')}</DropdownMenuLabel>,
      <ViewMenuItems key="view-items" />,
    ]);
  }

  if (layout.overflow.theme) {
    sections.push([
      <DropdownMenuLabel key="theme-label">{t('topbar.theme')}</DropdownMenuLabel>,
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
        <DropdownMenuRadioItem value="dusk" closeOnSelect>
          <Moon className="size-4" aria-hidden="true" />
          <span className="whitespace-nowrap">{t('topbar.themeDusk')}</span>
        </DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="paper" closeOnSelect>
          <Sun className="size-4" aria-hidden="true" />
          <span className="whitespace-nowrap">{t('topbar.themePaper')}</span>
        </DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>,
    ]);
  }

  const previewItems: ReactNode[] = [];
  if (layout.overflow.replay) {
    previewItems.push(
      <DropdownMenuItem
        key="replay"
        onSelect={() => {
          replayCard();
          playSound('play');
        }}
      >
        <Replay className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('topbar.replay')}</span>
        <MenuShortcut keys={SHORTCUTS.replay} />
      </DropdownMenuItem>,
    );
  }
  if (layout.overflow.loop) {
    previewItems.push(
      <DropdownMenuCheckboxItem
        key="loop"
        checked={loop}
        onCheckedChange={(checked) => {
          updateCardSettings({ timeline: { loop: checked } });
          playSound(checked ? 'toggleOn' : 'toggleOff');
        }}
        className={CHECKBOX_WITH_SHORTCUT}
      >
        <Repeat className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('topbar.loop')}</span>
        <MenuShortcut keys={SHORTCUTS.loop} />
      </DropdownMenuCheckboxItem>,
    );
  }
  if (layout.overflow.search) {
    previewItems.push(
      <DropdownMenuItem
        key="search"
        onSelect={() => {
          setCommandOpen(true);
          playSound('open');
        }}
      >
        <Search className="size-4" aria-hidden="true" />
        <span className="whitespace-nowrap">{t('topbar.command')}</span>
        <MenuShortcut keys={SHORTCUTS.palette} />
      </DropdownMenuItem>,
    );
  }
  if (previewItems.length > 0) sections.push(previewItems);

  sections.push([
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
    >
      {sound.enabled ? <Volume className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
      <span className="whitespace-nowrap">{t('topbar.sound')}</span>
    </DropdownMenuCheckboxItem>,
    <DropdownMenuItem
      key="shortcuts"
      onSelect={() => {
        setModal('shortcuts');
        playSound('open');
      }}
    >
      <Keyboard className="size-4" aria-hidden="true" />
      <span className="whitespace-nowrap">{t('topbar.shortcuts')}</span>
      <MenuShortcut keys={SHORTCUTS.shortcuts} />
    </DropdownMenuItem>,
  ]);

  return (
    <DropdownMenuContent align="end" className="w-72">
      {sections.map((section, index) => (
        <Fragment key={index}>
          {index > 0 ? <DropdownMenuSeparator /> : null}
          {section}
        </Fragment>
      ))}
    </DropdownMenuContent>
  );
}
