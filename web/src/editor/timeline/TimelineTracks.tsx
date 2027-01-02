import {
  Bin as Trash,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Filter,
  Plus,
} from '@keyline-icons/react';
import { useMemo, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { CardDoc, Layer, MotionProperty } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown';
import { activeCardOf, useEditorStore, type KeyframeRef } from '../store';
import { currentTrackValue, formatMotionValue } from '../motion';
import { LAYER_ICONS } from '../components/LeftPanel';
import { MENU_PANEL_CLASS, MENU_ROW_CLASS, MenuItemIcon, MenuItemText, MenuSectionLabel } from '../components/toolbar/MenuKit';
import { TimelineKeyframeButton } from './TimelineKeyframes';
import {
  addableProperties,
  buildLayerRows,
  keySpanPercent,
  layerTrackSummary,
  refEquals,
  trackByProperty,
  visibleProperties,
  type TimelineLayout,
} from './timelineLayout';

export interface TimelineTracksHeaderCellProps {
  layout: TimelineLayout;
  selectedOnly: boolean;
  allExpanded: boolean;
  /** Visible layer rows after the Selected only filter. */
  count?: number;
  onToggleSelectedOnly: () => void;
  onCollapseAll: () => void;
  onExpandAll: () => void;
}

export function TimelineTracksHeaderCell({
  layout,
  selectedOnly,
  allExpanded,
  count,
  onToggleSelectedOnly,
  onCollapseAll,
  onExpandAll,
}: TimelineTracksHeaderCellProps) {
  const { t } = useI18n();
  const toggleClass =
    'inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11';
  return (
    <div
      className="sticky left-0 z-40 flex h-full min-w-0 items-center gap-1 border-r border-border bg-background px-1.5"
      data-testid="timeline-tracks-header"
    >
      <span
        className="flex min-w-0 flex-1 items-center gap-1.5 text-[11px] font-medium text-muted-foreground"
        title={t('timeline.hint')}
      >
        <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-primary/80" />
        <span className="truncate">{t('timeline.tracks')}</span>
      </span>
      {!layout.compact && typeof count === 'number' ? (
        <span
          aria-hidden="true"
          data-testid="timeline-tracks-count"
          className="n-mono shrink-0 rounded-full border border-border/70 bg-card/70 px-1.5 text-[10px] font-medium leading-4 text-muted-foreground"
        >
          {count}
        </span>
      ) : null}
      <button
        type="button"
        aria-label={t('timeline.selectedOnly')}
        aria-pressed={selectedOnly}
        title={t('timeline.selectedOnly')}
        data-testid="timeline-filter-selected"
        onClick={() => {
          onToggleSelectedOnly();
          playSound(selectedOnly ? 'toggleOff' : 'toggleOn');
        }}
        className={cn(
          toggleClass,
          selectedOnly &&
            'bg-primary/20 text-foreground shadow-[inset_0_1px_0_rgba(221,221,245,0.12)] ring-1 ring-inset ring-primary/50 hover:bg-primary/25',
        )}
      >
        <Filter className="size-3.5" aria-hidden="true" />
      </button>
      {!layout.compact ? (
        <button
          type="button"
          aria-label={allExpanded ? t('timeline.collapseAll') : t('timeline.expandAll')}
          title={allExpanded ? t('timeline.collapseAll') : t('timeline.expandAll')}
          data-testid="timeline-toggle-all"
          onClick={() => {
            if (allExpanded) onCollapseAll();
            else onExpandAll();
            playSound(allExpanded ? 'collapse' : 'expand');
          }}
          className={toggleClass}
        >
          {allExpanded ? <ChevronsDownUp className="size-3.5" aria-hidden="true" /> : <ChevronsUpDown className="size-3.5" aria-hidden="true" />}
        </button>
      ) : null}
    </div>
  );
}

export interface TimelineTracksProps {
  card: CardDoc;
  project: { layerState: Record<string, Record<string, { hidden?: boolean; locked?: boolean }>> };
  layout: TimelineLayout;
  coarse: boolean;
  gridStyle: CSSProperties;
  duration: number;
  playhead: number;
  selectedLayerIds: string[];
  expandedTimelineLayers: string[];
  keySelection: KeyframeRef[];
  selectedOnly: boolean;
  onSelectLayer: (layerId: string) => void;
  onToggleExpand: (layerId: string, expanded: boolean) => void;
  onSummaryClick: (layerId: string, expanded: boolean) => void;
  onAddKeyAtPlayhead: (layer: Layer, property: MotionProperty) => void;
  onRemoveTrack: (layerId: string, property: MotionProperty) => void;
  onAddProperty: (layerId: string, property: MotionProperty) => void;
  onKeyPointerDown: (event: ReactPointerEvent<HTMLButtonElement>, ref: KeyframeRef) => void;
  onKeyClick: (event: ReactMouseEvent<HTMLButtonElement>, ref: KeyframeRef) => void;
  onKeyContextMenu: (event: ReactMouseEvent, ref: KeyframeRef) => void;
  onKeyKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>, ref: KeyframeRef) => void;
  onLanePointerDown: (event: ReactPointerEvent<HTMLDivElement>, layer: Layer, property: MotionProperty) => void;
  onLaneContextMenu: (event: ReactMouseEvent, layer: Layer, property: MotionProperty) => void;
  onTrackContextMenu: (event: ReactMouseEvent, layer: Layer, property: MotionProperty) => void;
}

/**
 * Sticky track list and lanes. Layers follow z-order with group children nested
 * under their parent behind hairline depth rails, expanded layers show existing
 * tracks plus Opacity and an Add property row, and the summary lane keeps an
 * always-visible key overview with a quiet range band between first and last key.
 */
export function TimelineTracks({
  card,
  project,
  layout,
  coarse,
  gridStyle,
  duration,
  playhead,
  selectedLayerIds,
  expandedTimelineLayers,
  keySelection,
  selectedOnly,
  onSelectLayer,
  onToggleExpand,
  onSummaryClick,
  onAddKeyAtPlayhead,
  onRemoveTrack,
  onAddProperty,
  onKeyPointerDown,
  onKeyClick,
  onKeyContextMenu,
  onKeyKeyDown,
  onLanePointerDown,
  onLaneContextMenu,
  onTrackContextMenu,
}: TimelineTracksProps) {
  const { t } = useI18n();
  const rows = useMemo(() => buildLayerRows(card), [card]);
  const visibleRows = selectedOnly
    ? rows.filter((row) => selectedLayerIds.includes(row.layer.id))
    : rows;
  const dense = layout.dense;
  // Tight left columns save space by hiding the type icon and key badge and
  // tightening child indentation so names stay readable at 152 px and below.
  const tightLeft = dense || (coarse && layout.leftColumn < 196);
  const showRowExtras = !tightLeft;
  const indentStep = tightLeft ? 6 : 14;
  const rowHeightClass = dense ? 'h-11' : 'h-8 pointer-coarse:h-11';
  const trackHeightClass = dense ? 'h-11' : 'h-7 pointer-coarse:h-11';
  const railBase = dense ? 4 : 8;

  const depthRails = (depth: number, tone: 'layer' | 'track') =>
    Array.from({ length: depth }).map((_, level) => (
      <span
        key={level}
        aria-hidden="true"
        data-depth-rail={level}
        className={cn(
          'pointer-events-none absolute inset-y-0 w-px',
          tone === 'layer' ? 'bg-border/80' : 'bg-border/55',
        )}
        style={{ left: railBase + level * indentStep + 10 }}
      />
    ));

  if (visibleRows.length === 0) {
    return (
      <div className="grid min-h-10 border-b border-border/40 text-[11px]" style={gridStyle} data-testid="timeline-filter-empty">
        <div className="sticky left-0 z-20 flex min-w-0 items-center gap-2 border-r border-border bg-background px-2.5 text-muted-foreground">
          <span
            aria-hidden="true"
            className="grid size-5 shrink-0 place-items-center rounded-md border border-border/70 bg-card/70"
          >
            <Filter className="size-3" />
          </span>
          <span className="truncate" title={t('timeline.filterEmpty')}>
            {t('timeline.filterEmpty')}
          </span>
        </div>
        <div className="min-h-10" />
      </div>
    );
  }

  return (
    <>
      {visibleRows.map(({ layer, depth }) => {
        const expanded = expandedTimelineLayers.includes(layer.id);
        const selectedLayer = selectedLayerIds.includes(layer.id);
        const layerUi = project.layerState[card.name]?.[layer.id] ?? {};
        const Icon = LAYER_ICONS[layer.type];
        const tracks = layer.motion?.tracks ?? [];
        const summary = layerTrackSummary(layer);
        const summaryKeys = tracks.flatMap((track) => track.keys);
        const summarySpan = keySpanPercent(
          summaryKeys.map((key) => key.t),
          duration,
        );
        const layerRowStyle: CSSProperties = {
          ...gridStyle,
          paddingLeft: undefined,
        };
        return (
          <div key={layer.id} data-testid={`timeline-layer-${layer.id}`} data-layer-depth={depth} className="group/layer">
            <div
              className={cn(
                'grid border-b border-border/50 text-xs transition-colors',
                rowHeightClass,
                selectedLayer ? 'bg-primary/[0.06]' : 'hover:bg-card/25',
              )}
              style={layerRowStyle}
            >
              <div
                data-testid={`timeline-layer-row-${layer.id}`}
                onClick={(event) => {
                  if (event.target === event.currentTarget) onSelectLayer(layer.id);
                }}
                className={cn(
                  'relative sticky left-0 z-20 flex min-w-0 items-center border-r border-border transition-colors',
                  dense ? 'gap-0 pl-1 pr-1' : 'gap-1 pr-1.5',
                  selectedLayer
                    ? 'bg-[color-mix(in_srgb,var(--primary)_11%,var(--background))]'
                    : 'bg-background group-hover/layer:bg-[color-mix(in_srgb,var(--card)_42%,var(--background))]',
                  layerUi.hidden && 'opacity-55',
                )}
                style={{ paddingLeft: railBase + depth * indentStep }}
              >
                {depthRails(depth, 'layer')}
                {selectedLayer ? (
                  <span aria-hidden="true" className="absolute inset-y-1 left-0 w-[2px] rounded-r-full bg-primary" />
                ) : null}
                <button
                  type="button"
                  aria-label={expanded ? t('timeline.collapseLayer') : t('timeline.expandLayer')}
                  aria-expanded={expanded}
                  data-testid={`timeline-expand-${layer.id}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onToggleExpand(layer.id, expanded);
                    playSound(expanded ? 'collapse' : 'expand');
                  }}
                  className={cn(
                    'relative z-[1] grid size-6 shrink-0 cursor-pointer place-items-center rounded-md outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11',
                    expanded ? 'bg-card/70 text-foreground/85' : 'text-muted-foreground',
                  )}
                >
                  {expanded ? <ChevronDown className="size-3.5" aria-hidden="true" /> : <ChevronRight className="size-3.5" aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  aria-pressed={selectedLayer}
                  title={`${layer.id} · ${t('timeline.trackKeySummary', { tracks: summary.tracks, keys: summary.keys })}`}
                  onClick={() => onSelectLayer(layer.id)}
                  className="relative z-[1] flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showRowExtras ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-5 shrink-0 place-items-center rounded-md border shadow-[inset_0_1px_0_rgba(221,221,245,0.05)] transition-colors',
                        selectedLayer
                          ? 'border-primary/40 bg-primary/15 text-[color:var(--nocturne-lilac)]'
                          : 'border-border/70 bg-card/60 text-muted-foreground group-hover/layer:text-foreground',
                      )}
                    >
                      <Icon className="size-3" />
                    </span>
                  ) : null}
                  <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-foreground">{layer.id}</span>
                  {showRowExtras && summary.keys > 0 ? (
                    <span
                      aria-hidden="true"
                      data-testid={`timeline-layer-keys-${layer.id}`}
                      className="n-mono inline-flex h-4 shrink-0 items-center rounded-full border border-primary/25 bg-primary/10 px-1.5 text-[10px] font-medium leading-none text-[color:var(--nocturne-lilac)]"
                    >
                      {summary.keys}
                    </span>
                  ) : null}
                </button>
              </div>
              <div
                data-testid={`timeline-summary-lane-${layer.id}`}
                className="relative cursor-pointer overflow-hidden"
                onClick={() => onSummaryClick(layer.id, expanded)}
              >
                <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-border/60" />
                {summarySpan ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full',
                      selectedLayer ? 'bg-primary/35' : 'bg-primary/20',
                    )}
                    style={{ left: `${summarySpan.start}%`, width: `${summarySpan.end - summarySpan.start}%` }}
                  />
                ) : null}
                {summaryKeys.map((key, index) => (
                  <span
                    key={`${key.t}-${index}-${String(key.v)}`}
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute top-1/2 block size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border transition-colors',
                      selectedLayer
                        ? 'border-primary bg-primary shadow-[0_0_0_2px_color-mix(in_srgb,var(--primary)_24%,transparent)]'
                        : 'border-primary/80 bg-[color-mix(in_srgb,var(--primary)_28%,var(--background))] group-hover/layer:bg-primary/45',
                    )}
                    style={{ left: `clamp(6px, ${duration > 0 ? (key.t / duration) * 100 : 0}%, calc(100% - 6px))` }}
                  />
                ))}
              </div>
            </div>

            {expanded ? (
              <>
                {visibleProperties(layer).map((property) => {
                  const track = trackByProperty(layer, property);
                  const keys = track?.keys ?? [];
                  const label = t(`motion.props.${property}`);
                  const value = currentTrackValue(layer, property, playhead);
                  const atPlayhead = keys.findIndex((key) => Math.abs(key.t - playhead) < 0.03);
                  const hasTrack = Boolean(track && keys.length > 0);
                  const showRemove = hasTrack && !dense && !(coarse && layout.leftColumn < 196);
                  const selectedTrack = selectedLayer;
                  const span = keySpanPercent(
                    keys.map((key) => key.t),
                    duration,
                  );
                  return (
                    <div
                      key={`${layer.id}-${property}`}
                      data-testid={`timeline-track-${layer.id}-${property}`}
                      className={cn(
                        'group/trackrow grid border-b border-border/30 text-[11px] transition-colors',
                        trackHeightClass,
                        selectedTrack ? 'bg-primary/[0.025]' : 'hover:bg-card/20',
                      )}
                      style={gridStyle}
                      onContextMenu={(event) => {
                        if (hasTrack) onTrackContextMenu(event, layer, property);
                      }}
                    >
                      <div
                        className={cn(
                          'group/track relative sticky left-0 z-20 flex min-w-0 items-center gap-1 border-r border-border pr-1 transition-colors',
                          selectedTrack
                            ? 'bg-[color-mix(in_srgb,var(--primary)_9%,var(--background))]'
                            : 'bg-background group-hover/trackrow:bg-[color-mix(in_srgb,var(--card)_42%,var(--background))]',
                        )}
                        style={{ paddingLeft: dense ? 8 + depth * indentStep : 16 + depth * indentStep }}
                      >
                        {depthRails(depth, 'track')}
                        {!dense ? (
                          <span
                            aria-hidden="true"
                            className={cn(
                              'relative z-[1] block size-1.5 shrink-0 rotate-45 border transition-colors',
                              hasTrack ? 'border-primary bg-primary/70' : 'border-muted-foreground/60 bg-transparent',
                            )}
                          />
                        ) : null}
                        <span
                          className="relative z-[1] min-w-0 shrink truncate text-[11px] font-medium text-muted-foreground"
                          title={label}
                        >
                          {label}
                        </span>
                        {layout.showValues ? (
                          <span
                            className="n-mono relative z-[1] ml-auto min-w-0 max-w-[52px] shrink truncate rounded-md border border-border/60 bg-card/60 px-1 text-[10px] leading-4 tabular-nums text-foreground/85"
                            title={formatMotionValue(value)}
                          >
                            {formatMotionValue(value)}
                          </span>
                        ) : (
                          <span className="min-w-0 flex-1" />
                        )}
                        <button
                          type="button"
                          aria-label={t('timeline.addKeyAtPlayhead')}
                          title={`${t('timeline.addKeyAtPlayhead')} · ${label}`}
                          data-testid={`timeline-add-key-${layer.id}-${property}`}
                          data-key-at-playhead={atPlayhead >= 0 ? 'true' : 'false'}
                          onClick={(event) => {
                            event.stopPropagation();
                            onAddKeyAtPlayhead(layer, property);
                          }}
                          className={cn(
                            'relative z-[1] grid size-6 shrink-0 cursor-pointer place-items-center rounded-md border outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11',
                            atPlayhead >= 0
                              ? 'border-primary/45 bg-primary/15 text-primary hover:bg-primary/20'
                              : 'border-transparent text-muted-foreground hover:border-border/70 hover:bg-muted hover:text-foreground',
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              'block size-2 rotate-45 border transition-colors',
                              atPlayhead >= 0
                                ? 'border-primary bg-primary shadow-[0_0_0_2px_color-mix(in_srgb,var(--primary)_20%,transparent)]'
                                : 'border-muted-foreground bg-transparent',
                            )}
                          />
                        </button>
                        {showRemove ? (
                          <button
                            type="button"
                            aria-label={t('timeline.removeTrack', { property: label })}
                            title={t('timeline.removeTrack', { property: label })}
                            data-testid={`timeline-remove-track-${layer.id}-${property}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              onRemoveTrack(layer.id, property);
                            }}
                            className="relative z-[1] grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-destructive/20 hover:text-destructive focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover/track:opacity-100 pointer-coarse:size-11"
                          >
                            <Trash className="size-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                      <div
                        className="group/lane relative cursor-crosshair touch-none transition-colors hover:bg-[color-mix(in_srgb,var(--primary)_4%,transparent)] focus-within:bg-[color-mix(in_srgb,var(--primary)_4%,transparent)]"
                        data-testid={`timeline-lane-${layer.id}-${property}`}
                        onPointerDown={(event) => onLanePointerDown(event, layer, property)}
                        onContextMenu={(event) => onLaneContextMenu(event, layer, property)}
                      >
                        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-border/60" />
                        {span ? (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-[5px] rounded-md bg-primary/[0.055] ring-1 ring-inset ring-primary/10"
                            style={{ left: `${span.start}%`, width: `${span.end - span.start}%` }}
                          />
                        ) : null}
                        {keys.map((key, index) => {
                          const ref: KeyframeRef = { layerId: layer.id, property, index };
                          return (
                            <TimelineKeyframeButton
                              key={`${key.t}-${index}-${String(key.v)}`}
                              layerId={layer.id}
                              property={property}
                              index={index}
                              time={key.t}
                              value={key.v}
                              ease={key.ease}
                              duration={duration}
                              selected={keySelection.some((item) => refEquals(item, ref))}
                              onPointerDown={(event) => onKeyPointerDown(event, ref)}
                              onClick={(event) => onKeyClick(event, ref)}
                              onContextMenu={(event) => onKeyContextMenu(event, ref)}
                              onKeyDown={(event) => onKeyKeyDown(event, ref)}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {addableProperties(layer).length > 0 ? (
                  <div
                    className={cn('grid border-b border-border/30', rowHeightClass)}
                    style={gridStyle}
                    data-testid={`timeline-add-property-row-${layer.id}`}
                  >
                    <div
                      className={cn(
                        'relative sticky left-0 z-20 flex min-w-0 items-center border-r border-border',
                        selectedLayer
                          ? 'bg-[color-mix(in_srgb,var(--primary)_9%,var(--background))]'
                          : 'bg-background',
                      )}
                      style={{ paddingLeft: dense ? 10 + depth * indentStep : 18 + depth * indentStep }}
                    >
                      {depthRails(depth, 'track')}
                      <DropdownMenu>
                        <DropdownMenuTrigger>
                          <button
                            type="button"
                            aria-label={t('timeline.addProperty')}
                            title={t('timeline.addProperty')}
                            data-testid={`timeline-add-property-${layer.id}`}
                            className="relative z-[1] inline-flex h-6 max-w-full cursor-pointer items-center gap-1 rounded-lg border border-dashed border-border/80 bg-transparent px-1.5 text-[11px] font-medium text-muted-foreground outline-none transition-colors hover:border-primary/50 hover:bg-primary/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
                          >
                            <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                            {!dense ? <span className="truncate">{t('timeline.addProperty')}</span> : null}
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className={cn(MENU_PANEL_CLASS, 'w-48')}>
                          <MenuSectionLabel>{t('timeline.addProperty')}</MenuSectionLabel>
                          {addableProperties(layer).map((property) => (
                            <DropdownMenuItem
                              key={property}
                              className={MENU_ROW_CLASS}
                              onSelect={() => {
                                onAddProperty(layer.id, property);
                                playSound('tick');
                              }}
                            >
                              <MenuItemIcon icon={Plus} />
                              <MenuItemText label={t(`motion.props.${property}`)} />
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <div />
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        );
      })}
    </>
  );
}

/** Snapshot of the active card for track rows, exported for tests that need it. */
export function useTimelineCard(): CardDoc {
  return useEditorStore(activeCardOf);
}
