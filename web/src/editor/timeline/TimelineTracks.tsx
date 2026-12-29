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
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown';
import { activeCardOf, useEditorStore, type KeyframeRef } from '../store';
import { currentTrackValue, formatMotionValue } from '../motion';
import { LAYER_ICONS } from '../components/LeftPanel';
import { TimelineKeyframeButton } from './TimelineKeyframes';
import {
  addableProperties,
  buildLayerRows,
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
  onToggleSelectedOnly: () => void;
  onCollapseAll: () => void;
  onExpandAll: () => void;
}

export function TimelineTracksHeaderCell({
  layout,
  selectedOnly,
  allExpanded,
  onToggleSelectedOnly,
  onCollapseAll,
  onExpandAll,
}: TimelineTracksHeaderCellProps) {
  const { t } = useI18n();
  const toggleClass =
    'inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11';
  return (
    <div
      className="sticky left-0 z-40 flex h-full min-w-0 items-center gap-1 border-r border-border bg-background px-1.5"
      data-testid="timeline-tracks-header"
    >
      <span
        className="min-w-0 flex-1 truncate text-[11px] font-medium text-muted-foreground"
        title={t('timeline.hint')}
      >
        {t('timeline.tracks')}
      </span>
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
          selectedOnly && 'bg-primary/20 text-foreground ring-1 ring-inset ring-primary/50 hover:bg-primary/25',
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
 * under their parent, expanded layers show existing tracks plus Opacity and an
 * Add property row, and the summary lane keeps an always-visible key overview.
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

  if (visibleRows.length === 0) {
    return (
      <div className="grid min-h-10 border-b border-border/40 text-[11px]" style={gridStyle} data-testid="timeline-filter-empty">
        <div className="sticky left-0 z-20 flex min-w-0 items-center border-r border-border bg-background px-2.5 text-muted-foreground">
          <span className="truncate">{t('timeline.filterEmpty')}</span>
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
        const layerRowStyle: CSSProperties = {
          ...gridStyle,
          paddingLeft: undefined,
        };
        return (
          <div key={layer.id} data-testid={`timeline-layer-${layer.id}`} data-layer-depth={depth}>
            <div
              className={cn('grid border-b border-border/50 text-xs transition-colors', rowHeightClass, selectedLayer ? 'bg-primary/10' : 'hover:bg-card/40')}
              style={layerRowStyle}
            >
              <div
                data-testid={`timeline-layer-row-${layer.id}`}
                onClick={(event) => {
                  if (event.target === event.currentTarget) onSelectLayer(layer.id);
                }}
                className={cn(
                  'sticky left-0 z-20 flex min-w-0 items-center border-r border-border',
                  dense ? 'gap-0 pl-1 pr-1' : 'gap-1 pr-1.5',
                  selectedLayer
                    ? 'bg-[color-mix(in_srgb,var(--primary)_10%,var(--background))]'
                    : 'bg-background',
                  layerUi.hidden && 'opacity-55',
                )}
                style={{ paddingLeft: (dense ? 4 : 8) + depth * indentStep }}
              >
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
                  className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
                >
                  {expanded ? <ChevronDown className="size-3.5" aria-hidden="true" /> : <ChevronRight className="size-3.5" aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  aria-pressed={selectedLayer}
                  title={`${layer.id} · ${t('timeline.trackKeySummary', { tracks: summary.tracks, keys: summary.keys })}`}
                  onClick={() => onSelectLayer(layer.id)}
                  className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showRowExtras ? <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
                  <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-foreground">{layer.id}</span>
                  {showRowExtras && summary.keys > 0 ? (
                    <span
                      aria-hidden="true"
                      className="n-mono shrink-0 rounded-full border border-border bg-card/80 px-1.5 text-[10px] leading-4 text-muted-foreground"
                    >
                      {summary.keys}
                    </span>
                  ) : null}
                </button>
              </div>
              <div
                data-testid={`timeline-summary-lane-${layer.id}`}
                className="relative cursor-pointer"
                onClick={() => onSummaryClick(layer.id, expanded)}
              >
                <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-border/50" />
                {summaryKeys.map((key, index) => (
                  <span
                    key={`${key.t}-${index}-${String(key.v)}`}
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute top-1/2 block size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-primary',
                      selectedLayer ? 'bg-primary/55' : 'bg-primary/25',
                    )}
                    style={{ left: `${duration > 0 ? (key.t / duration) * 100 : 0}%` }}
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
                  return (
                    <div
                      key={`${layer.id}-${property}`}
                      data-testid={`timeline-track-${layer.id}-${property}`}
                      className={cn('grid border-b border-border/30 text-[11px]', trackHeightClass)}
                      style={gridStyle}
                      onContextMenu={(event) => {
                        if (hasTrack) onTrackContextMenu(event, layer, property);
                      }}
                    >
                      <div
                        className={cn(
                          'group/track sticky left-0 z-20 flex min-w-0 items-center gap-1 border-r border-border pr-1',
                          selectedTrack
                            ? 'bg-[color-mix(in_srgb,var(--primary)_10%,var(--background))]'
                            : 'bg-background',
                        )}
                        style={{ paddingLeft: dense ? 8 + depth * indentStep : 16 + depth * indentStep }}
                      >
                        <span className="shrink-0 truncate text-[11px] font-medium text-muted-foreground" title={label}>
                          {label}
                        </span>
                        {layout.showValues ? (
                          <span
                            className="n-mono min-w-0 flex-1 truncate text-right text-[10px] text-foreground/80"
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
                          onClick={(event) => {
                            event.stopPropagation();
                            onAddKeyAtPlayhead(layer, property);
                          }}
                          className={cn(
                            'grid size-6 shrink-0 cursor-pointer place-items-center rounded-md outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11',
                            atPlayhead >= 0 ? 'text-primary' : 'text-muted-foreground',
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              'block size-2 rotate-45 border',
                              atPlayhead >= 0 ? 'border-primary bg-primary' : 'border-muted-foreground bg-transparent',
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
                            className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-destructive/20 hover:text-destructive focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover/track:opacity-100 pointer-coarse:size-11"
                          >
                            <Trash className="size-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </div>
                      <div
                        className="relative cursor-crosshair touch-none"
                        data-testid={`timeline-lane-${layer.id}-${property}`}
                        onPointerDown={(event) => onLanePointerDown(event, layer, property)}
                        onContextMenu={(event) => onLaneContextMenu(event, layer, property)}
                      >
                        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-border/50" />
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
                        'sticky left-0 z-20 flex min-w-0 items-center border-r border-border',
                        selectedLayer
                          ? 'bg-[color-mix(in_srgb,var(--primary)_10%,var(--background))]'
                          : 'bg-background',
                      )}
                      style={{ paddingLeft: dense ? 10 + depth * indentStep : 18 + depth * indentStep }}
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger>
                          <button
                            type="button"
                            aria-label={t('timeline.addProperty')}
                            title={t('timeline.addProperty')}
                            data-testid={`timeline-add-property-${layer.id}`}
                            className="inline-flex h-6 max-w-full cursor-pointer items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
                          >
                            <Plus className="size-3.5 shrink-0" aria-hidden="true" />
                            {!dense ? <span className="truncate">{t('timeline.addProperty')}</span> : null}
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-44">
                          <DropdownMenuLabel>{t('timeline.addProperty')}</DropdownMenuLabel>
                          {addableProperties(layer).map((property) => (
                            <DropdownMenuItem
                              key={property}
                              onSelect={() => {
                                onAddProperty(layer.id, property);
                                playSound('tick');
                              }}
                            >
                              <span>{t(`motion.props.${property}`)}</span>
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
