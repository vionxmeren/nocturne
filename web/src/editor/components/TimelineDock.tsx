import { ChevronDown, ChevronUp, Play } from '@keyline-icons/react';
import { useMemo } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import { Switch } from '@/components/ui/switch';
import { activeCardOf, useEditorStore } from '../store';
import { layersTopDown } from '../layerDefaults';

export function TimelineDock({ embedded = false }: { embedded?: boolean }) {
  const { t } = useI18n();
  const card = useEditorStore(activeCardOf);
  const timelineOpen = useEditorStore((state) => state.timelineOpen);
  const setTimelineOpen = useEditorStore((state) => state.setTimelineOpen);
  const replayCard = useEditorStore((state) => state.replayCard);
  const staticPreview = useEditorStore((state) => state.staticPreview);
  const setStaticPreview = useEditorStore((state) => state.setStaticPreview);
  const updateCardSettings = useEditorStore((state) => state.updateCardSettings);

  const duration = Math.max(0.1, card.timeline?.duration ?? 3);
  const loop = card.timeline?.loop ?? false;
  const rows = useMemo(() => {
    const list: Array<{ layerId: string; type: string; property: string | null; keys: Array<{ t: number; v: number | string }> }> = [];
    for (const layer of layersTopDown(card)) {
      const tracks = layer.motion?.tracks ?? [];
      if (tracks.length === 0) {
        list.push({ layerId: layer.id, type: layer.type, property: null, keys: [] });
      } else {
        for (const track of tracks) {
          list.push({ layerId: layer.id, type: layer.type, property: track.property, keys: track.keys.map((key) => ({ t: key.t, v: key.v })) });
        }
      }
    }
    return list;
  }, [card]);

  const open = embedded || timelineOpen;

  return (
    <section
      className={cn(
        'flex min-h-0 flex-col bg-background',
        embedded ? 'h-full' : 'shrink-0 border-t border-border',
      )}
      data-testid="timeline-dock"
      aria-label={t('timeline.title')}
      style={embedded ? undefined : { height: open ? 'var(--timeline-height)' : '40px' }}
    >
      <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-border px-2 sm:px-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t('timeline.title')}</span>
        <span className="n-mono rounded-full border border-border bg-card/60 px-2 py-0.5 text-[10px] text-muted-foreground">
          {duration.toFixed(1)}s
        </span>
        <IconButton
          label={t('topbar.replay')}
          tooltip={t('timeline.replay')}
          size="sm"
          onClick={() => {
            replayCard();
            playSound('play');
          }}
        >
          <Play className="size-4" aria-hidden="true" />
        </IconButton>
        <div className="hidden items-center gap-3 sm:flex">
          <Switch
            checked={staticPreview}
            onCheckedChange={(checked) => {
              setStaticPreview(checked);
              playSound(checked ? 'toggleOn' : 'toggleOff');
            }}
            label={t('timeline.static')}
          />
          <Switch
            checked={loop}
            onCheckedChange={(checked) => {
              updateCardSettings({ timeline: { loop: checked } });
              playSound(checked ? 'toggleOn' : 'toggleOff');
            }}
            label={t('timeline.loop')}
          />
        </div>
        <span className="ml-auto hidden truncate text-[11px] text-muted-foreground lg:inline">{t('timeline.hint')}</span>
        {!embedded ? (
          <IconButton
            label={open ? t('timeline.collapse') : t('timeline.expand')}
            size="sm"
            onClick={() => setTimelineOpen(!timelineOpen)}
          >
            {open ? <ChevronDown className="size-4" aria-hidden="true" /> : <ChevronUp className="size-4" aria-hidden="true" />}
          </IconButton>
        ) : null}
      </div>

      {open ? (
        rows.length === 0 ? (
          <div className="grid min-h-0 flex-1 place-items-center p-4 text-xs text-muted-foreground">{t('timeline.empty')}</div>
        ) : (
          <div className="n-scroll min-h-0 flex-1 overflow-y-auto">
            <div className="relative">
              <div className="sticky top-0 z-10 grid h-6 grid-cols-[168px_1fr] border-b border-border/70 bg-background/95 text-[10px] text-muted-foreground backdrop-blur">
                <div className="flex items-center gap-2 border-r border-border px-3 uppercase tracking-[0.12em]">
                  {t('timeline.tracks')}
                </div>
                <div className="relative">
                  {Array.from({ length: 5 }, (_, index) => {
                    const time = (duration * index) / 4;
                    return (
                      <span
                        key={index}
                        className="n-mono absolute top-1/2 -translate-y-1/2 text-[10px]"
                        style={{ left: `${(index / 4) * 100}%`, transform: `translate(${index === 0 ? '4px' : index === 4 ? 'calc(-100% - 4px)' : '-50%'}, -50%)` }}
                      >
                        {time.toFixed(1)}s
                      </span>
                    );
                  })}
                </div>
              </div>
              {rows.map((row, index) => (
                <div key={`${row.layerId}-${row.property ?? 'static'}-${index}`} className="grid h-7 grid-cols-[168px_1fr] items-stretch border-b border-border/40 last:border-b-0">
                  <div className="flex min-w-0 items-center gap-1.5 border-r border-border px-3 text-[11px]">
                    <span className="truncate text-foreground">{row.layerId}</span>
                    <span className="n-mono shrink-0 text-[10px] text-muted-foreground">{row.property ?? t('timeline.noTracks')}</span>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-x-0 top-1/2 h-px bg-border/70" aria-hidden="true" />
                    {row.keys.map((key, keyIndex) => (
                      <span
                        key={`${key.t}-${keyIndex}`}
                        title={`${row.layerId} · ${row.property} · ${key.t.toFixed(2)}s`}
                        className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-primary bg-card"
                        style={{ left: `${Math.min(100, Math.max(0, (key.t / duration) * 100))}%` }}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 top-0 w-px bg-primary/70"
                style={{ left: 'calc(168px + 0px)' }}
              />
            </div>
          </div>
        )
      ) : null}
    </section>
  );
}
