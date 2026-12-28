import { Blocks, Layers, PanelsTopLeft } from '@keyline-icons/react';
import { useId, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { useEditorStore, type LeftTab } from '../store';
import { BlocksPanel } from './BlocksPanel';
import { LayersPanel } from './LayersPanel';
import { TemplatesPanel } from './TemplatesPanel';

export { BlocksPanel } from './BlocksPanel';
export { LayersPanel } from './LayersPanel';
export { TemplatesPanel } from './TemplatesPanel';
export { BLOCK_ICONS as LAYER_ICONS } from './BlocksPanel';

const TABS: Array<{ id: LeftTab; labelKey: string; Icon: typeof Blocks }> = [
  { id: 'blocks', labelKey: 'left.blocks', Icon: Blocks },
  { id: 'layers', labelKey: 'left.layers', Icon: Layers },
  { id: 'templates', labelKey: 'left.templates', Icon: PanelsTopLeft },
];

function PanelTabs({
  value,
  onChange,
  idPrefix,
}: {
  value: LeftTab;
  onChange: (id: LeftTab) => void;
  idPrefix: string;
}) {
  const { t } = useI18n();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    else return;
    event.preventDefault();
    event.stopPropagation();
    const id = TABS[next]!.id;
    onChange(id);
    refs.current[id]?.focus();
  };

  return (
    <div
      role="tablist"
      aria-label={t('left.tabsLabel')}
      aria-orientation="horizontal"
      className="flex h-10 shrink-0 items-center gap-0.5 border-b border-border bg-background px-1 pointer-coarse:h-11"
    >
      {TABS.map((tab, index) => {
        const active = tab.id === value;
        const Icon = tab.Icon;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              refs.current[tab.id] = node;
            }}
            id={`${idPrefix}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${tab.id}`}
            tabIndex={active ? 0 : -1}
            data-testid={`left-tab-${tab.id}`}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'inline-flex h-8 min-w-0 flex-1 basis-0 cursor-pointer items-center justify-center gap-1 rounded-lg px-0.5 text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11',
              active
                ? 'bg-primary/20 text-foreground ring-1 ring-inset ring-primary/50'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
            )}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t(tab.labelKey)}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Shared left panel body: segmented tabs plus all three tab panels mounted at
 * once so Cards collapse state, group collapse state, filters and per-tab
 * scroll positions survive tab switches. Used by the desktop sidebar, the
 * tablet drawer and the phone Blocks and Layers bottom sheets.
 */
export function LeftPanelBody() {
  const uid = useId();
  const leftTab = useEditorStore((state) => state.leftTab);
  const setLeftTab = useEditorStore((state) => state.setLeftTab);

  const change = (id: LeftTab) => {
    if (id === leftTab) return;
    setLeftTab(id);
    playSound('select');
  };

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      <PanelTabs value={leftTab} onChange={change} idPrefix={uid} />
      <div
        id={`${uid}-panel-blocks`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-blocks`}
        hidden={leftTab !== 'blocks'}
        className={cn('min-h-0 flex-1 overflow-hidden', leftTab === 'blocks' && 'flex flex-col')}
      >
        <BlocksPanel />
      </div>
      <div
        id={`${uid}-panel-layers`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-layers`}
        hidden={leftTab !== 'layers'}
        className={cn('min-h-0 flex-1 overflow-hidden', leftTab === 'layers' && 'flex flex-col')}
      >
        <LayersPanel />
      </div>
      <div
        id={`${uid}-panel-templates`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-templates`}
        hidden={leftTab !== 'templates'}
        className={cn('min-h-0 flex-1 overflow-hidden', leftTab === 'templates' && 'flex flex-col')}
      >
        <TemplatesPanel />
      </div>
    </div>
  );
}

export function LeftPanel() {
  return (
    <div className="flex h-full min-h-0 flex-col bg-background" data-testid="left-panel">
      <LeftPanelBody />
    </div>
  );
}
