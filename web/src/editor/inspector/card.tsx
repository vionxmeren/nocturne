import { Bin as Trash, Info, Plus, Tag } from '@keyline-icons/react';
import { useEffect, useId, useState } from 'react';
import {
  CANVAS_PATTERNS,
  CANVAS_PATTERN_DEFAULT_OPACITY,
  type BadgeLayer,
  type CanvasPattern,
} from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import { Switch } from '@/components/ui/switch';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import {
  CANVAS_COLOR_TOKENS,
  CONTROL_CLASS,
  ColorControl,
  FieldFrame,
  NumberControl,
  OpacityControl,
  SECONDARY_BUTTON,
  SegmentedControl,
} from './controls';
import { InspectorSection } from './sections';

type PatternChoice = 'none' | CanvasPattern;
const PATTERN_CHOICES: PatternChoice[] = ['none', ...CANVAS_PATTERNS];

function PatternSwatch({ pattern }: { pattern: PatternChoice }) {
  const lineProps = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.1,
    strokeLinecap: 'round' as const,
  };
  const diagonal: string[] = [];
  const cross: string[] = [];
  for (let c = 8; c <= 64; c += 9) diagonal.push(`M${c} 0 L${c - 24} 24`);
  for (let c = 8; c <= 64; c += 9) cross.push(`M${c} 0 L${c - 24} 24`);
  for (let c = -28; c <= 44; c += 9) cross.push(`M0 ${-c} L24 ${24 - c}`);
  let shape = null;
  if (pattern === 'none') {
    shape = <line x1="9" y1="19" x2="35" y2="5" {...lineProps} strokeDasharray="2 3" opacity="0.65" />;
  } else if (pattern === 'dot-grid') {
    shape = (
      <g fill="currentColor" opacity="0.85">
        {[6, 17, 28, 39].flatMap((cx) =>
          [6, 17].map((cy) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.35" />),
        )}
      </g>
    );
  } else if (pattern === 'grain') {
    shape = (
      <g fill="currentColor" opacity="0.85">
        {[
          [6, 6, 1.4, 0.8],
          [15, 4, 0.8, 0.5],
          [24, 9, 1.7, 0.7],
          [33, 5, 1, 0.9],
          [39, 11, 1.3, 0.5],
          [9, 16, 1.6, 0.6],
          [19, 19, 1, 0.85],
          [28, 15, 0.8, 0.7],
          [36, 20, 1.5, 0.6],
          [13, 11, 0.7, 0.4],
        ].map(([cx, cy, r, opacity], index) => (
          <circle key={index} cx={cx} cy={cy} r={r} opacity={opacity} />
        ))}
      </g>
    );
  } else if (pattern === 'staff') {
    shape = (
      <g {...lineProps} opacity="0.85">
        {[6, 12, 18].map((y) => (
          <line key={y} x1="2" y1={y} x2="42" y2={y} />
        ))}
      </g>
    );
  } else if (pattern === 'grid') {
    shape = (
      <g {...lineProps} opacity="0.8">
        {[11, 22, 33].map((x) => (
          <line key={`v${x}`} x1={x} y1="1" x2={x} y2="23" />
        ))}
        {[8, 16].map((y) => (
          <line key={`h${y}`} x1="1" y1={y} x2="43" y2={y} />
        ))}
      </g>
    );
  } else if (pattern === 'diagonal') {
    shape = <path d={diagonal.join(' ')} {...lineProps} opacity="0.8" />;
  } else if (pattern === 'crosshatch') {
    shape = <path d={cross.join(' ')} {...lineProps} opacity="0.75" />;
  } else {
    shape = (
      <g {...lineProps} opacity="0.85">
        {[6, 13, 20].map((y) => (
          <path key={y} d={`M0 ${y} q5.5 -3.6 11 0 t11 0 t11 0 t11 0`} />
        ))}
      </g>
    );
  }
  return (
    <svg viewBox="0 0 44 24" className="h-6 w-full" aria-hidden="true" focusable="false">
      {shape}
    </svg>
  );
}

function BackgroundPatternPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CanvasPattern | undefined;
  onChange: (next: CanvasPattern | null) => void;
}) {
  const { t } = useI18n();
  const labelId = useId();
  const selected: PatternChoice = value ?? 'none';
  return (
    <FieldFrame labelId={labelId} label={label}>
      <div role="group" aria-labelledby={labelId} className="grid grid-cols-4 gap-1.5">
        {PATTERN_CHOICES.map((choice) => {
          const active = choice === selected;
          const text = t(choice === 'none' ? 'inspector.patternNone' : `inspector.options.linesVariant.${choice}`);
          return (
            <button
              key={choice}
              type="button"
              aria-pressed={active}
              aria-label={text}
              title={text}
              data-pattern={choice}
              onClick={() => onChange(choice === 'none' ? null : choice)}
              className={cn(
                'flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-lg border p-1 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11',
                active
                  ? 'border-primary/50 bg-primary/20 text-foreground ring-1 ring-inset ring-primary/30'
                  : 'border-border bg-card/40 text-muted-foreground hover:border-primary/40 hover:bg-muted/60 hover:text-foreground',
              )}
            >
              <span className="flex h-7 w-full items-center justify-center rounded-md bg-card/60 px-1">
                <PatternSwatch pattern={choice} />
              </span>
              <span className="w-full truncate text-center text-[10px] leading-3">{text}</span>
            </button>
          );
        })}
      </div>
    </FieldFrame>
  );
}

const FONT_MODE_OPTIONS = [
  { value: 'embedded', labelKey: 'inspector.options.fontMode.embedded' },
  { value: 'system', labelKey: 'inspector.options.fontMode.system' },
];

function CardNameInput() {
  const { t } = useI18n();
  const card = useEditorStore(activeCardOf);
  const renameCard = useEditorStore((state) => state.renameCard);
  const activeIndex = useEditorStore((state) => state.activeCardIndex);
  const id = useId();
  const [value, setValue] = useState(card.name);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setValue(card.name);
    setInvalid(false);
  }, [card.name]);
  const commit = () => {
    const next = value.trim();
    if (next === card.name) {
      setInvalid(false);
      return;
    }
    const ok = renameCard(activeIndex, next);
    if (ok) {
      setInvalid(false);
      playSound('check');
    } else {
      setInvalid(true);
      setValue(card.name);
    }
  };
  return (
    <FieldFrame
      htmlFor={id}
      label={t('left.cardName')}
      error={
        invalid ? (
          <span role="alert">{t('inspector.invalidName')}</span>
        ) : undefined
      }
    >
      <input
        id={id}
        type="text"
        autoComplete="off"
        spellCheck={false}
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(event) => {
          setValue(event.target.value);
          setInvalid(false);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.blur();
          }
          event.stopPropagation();
        }}
        className={cn(CONTROL_CLASS, invalid && 'border-destructive ring-2 ring-destructive/25')}
      />
    </FieldFrame>
  );
}

export function CardSettingsPanel() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const updateCardSettings = useEditorStore((state) => state.updateCardSettings);
  const selectLayer = useEditorStore((state) => state.selectLayer);
  const deleteLayers = useEditorStore((state) => state.deleteLayers);
  const addBadge = useEditorStore((state) => state.addBadge);
  const loopFieldId = useId();
  const duration = card.timeline?.duration ?? 3;
  const loop = card.timeline?.loop ?? false;
  const fontMode = card.export?.fonts ?? 'embedded';
  const snapshot = project.github.snapshot;
  const pattern = card.canvas.pattern;
  const patternOpacity = pattern
    ? card.canvas.patternOpacity ?? CANVAS_PATTERN_DEFAULT_OPACITY[pattern]
    : 0;
  const badges = card.layers.filter((layer): layer is BadgeLayer => layer.type === 'badge');

  return (
    <>
      <InspectorSection scope="card" id="canvas" title={t('inspector.canvas')} defaultOpen testId="inspector-section">
        <CardNameInput />
        <div className="grid grid-cols-2 gap-2">
          <NumberControl
            label={t('inspector.w')}
            value={card.canvas.width}
            min={64}
            max={4096}
            step={1}
            unit="px"
            onChange={(value) => {
              if (value !== undefined) updateCardSettings({ canvas: { width: value } }, `canvas-w:${card.name}`);
            }}
          />
          <NumberControl
            label={t('inspector.h')}
            value={card.canvas.height}
            min={64}
            max={4096}
            step={1}
            unit="px"
            onChange={(value) => {
              if (value !== undefined) updateCardSettings({ canvas: { height: value } }, `canvas-h:${card.name}`);
            }}
          />
        </div>
        <NumberControl
          label={t('inspector.radius')}
          value={card.canvas.radius ?? 14}
          min={0}
          max={200}
          step={1}
          unit="px"
          onReset={
            card.canvas.radius !== undefined
              ? () => updateCardSettings({ canvas: { radius: null } }, `canvas-r:${card.name}`)
              : undefined
          }
          resetLabel={t('inspector.resetField', { field: t('inspector.radius') })}
          onChange={(value) => {
            if (value !== undefined) updateCardSettings({ canvas: { radius: value } }, `canvas-r:${card.name}`);
          }}
        />
        <ColorControl
          label={t('inspector.background')}
          value={card.canvas.background}
          defaultToken="bg"
          tokens={CANVAS_COLOR_TOKENS}
          onChange={(value) => updateCardSettings({ canvas: { background: value ?? null } })}
          onReset={
            card.canvas.background !== undefined
              ? () => updateCardSettings({ canvas: { background: null } })
              : undefined
          }
          resetLabel={t('inspector.resetField', { field: t('inspector.background') })}
        />
        <BackgroundPatternPicker
          label={t('inspector.pattern')}
          value={pattern}
          onChange={(next) => {
            if (next === null) updateCardSettings({ canvas: { pattern: null, patternOpacity: null } });
            else updateCardSettings({ canvas: { pattern: next } });
            playSound(next === null ? 'toggleOff' : 'select');
          }}
        />
        {pattern ? (
          <OpacityControl
            label={t('inspector.patternIntensity')}
            value={patternOpacity}
            min={0.05}
            max={1}
            onReset={
              card.canvas.patternOpacity !== undefined
                ? () => updateCardSettings({ canvas: { patternOpacity: null } }, `canvas-po:${card.name}`)
                : undefined
            }
            resetLabel={t('inspector.resetField', { field: t('inspector.patternIntensity') })}
            onChange={(next) => updateCardSettings({ canvas: { patternOpacity: next } }, `canvas-po:${card.name}`)}
          />
        ) : null}
      </InspectorSection>

      <InspectorSection
        scope="card"
        id="badges"
        title={t('inspector.badges')}
        defaultOpen
        badge={badges.length > 0 ? badges.length : undefined}
        testId="inspector-section"
      >
        {badges.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card/30 px-3 py-4 text-center">
            <span
              className="grid size-8 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-[color:var(--nocturne-lilac)]"
              aria-hidden="true"
            >
              <Tag className="size-3.5" />
            </span>
            <p className="text-[11px] leading-relaxed text-muted-foreground">{t('inspector.noBadges')}</p>
          </div>
        ) : (
          <ul className="flex min-w-0 flex-col gap-1" aria-label={t('inspector.badges')}>
            {badges.map((badge) => {
              const label = badge.props.label?.trim() || t('blocks.badge');
              const hasDot = badge.props.dot === true;
              return (
                <li
                  key={badge.id}
                  className="flex min-w-0 items-center gap-1 rounded-xl border border-border/80 bg-card/40 p-0.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] transition-colors hover:border-primary/35"
                  data-testid={`card-badge-row-${badge.id}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      selectLayer(badge.id);
                      playSound('select');
                    }}
                    aria-label={t('inspector.selectBadge', { label })}
                    title={t('inspector.selectBadge', { label })}
                    className="flex min-h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-2 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
                  >
                    <span
                      className={cn(
                        'size-1.5 shrink-0 rounded-full',
                        hasDot ? 'bg-primary shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_25%,transparent)]' : 'border border-border',
                      )}
                      aria-hidden="true"
                    />
                    <span className="n-mono min-w-0 flex-1 truncate text-[11px] uppercase leading-4 tracking-wide text-foreground">
                      {label}
                    </span>
                  </button>
                  <IconButton
                    label={t('inspector.removeBadge', { label })}
                    size="sm"
                    tone="danger"
                    onClick={() => {
                      if (deleteLayers([badge.id]) > 0) playSound('drop');
                    }}
                  >
                    <Trash className="size-3.5" aria-hidden="true" />
                  </IconButton>
                </li>
              );
            })}
          </ul>
        )}
        <button
          type="button"
          onClick={() => {
            addBadge();
            playSound('drop');
          }}
          className={cn(SECONDARY_BUTTON, 'w-full')}
        >
          <Plus className="size-3.5" aria-hidden="true" />
          <span>{t('inspector.addBadge')}</span>
        </button>
      </InspectorSection>

      <InspectorSection scope="card" id="playback" title={t('inspector.playback')} defaultOpen testId="inspector-section">
        <div className="grid grid-cols-2 gap-2">
          <NumberControl
            label={t('timeline.duration')}
            value={duration}
            min={0.1}
            max={120}
            step={0.1}
            unit="s"
            onReset={
              duration !== 3
                ? () => updateCardSettings({ timeline: { duration: 3 } }, `timeline-d:${card.name}`)
                : undefined
            }
            resetLabel={t('inspector.resetField', { field: t('timeline.duration') })}
            onChange={(value) => {
              if (value !== undefined) updateCardSettings({ timeline: { duration: value } }, `timeline-d:${card.name}`);
            }}
          />
          <FieldFrame labelId={loopFieldId} label={t('timeline.loop')}>
            <div className="flex h-8 items-center rounded-lg border border-border/80 bg-card/40 px-2.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] pointer-coarse:h-11">
              <Switch
                checked={loop}
                ariaLabel={t('timeline.loop')}
                onCheckedChange={(checked) => {
                  updateCardSettings({ timeline: { loop: checked } });
                  playSound(checked ? 'toggleOn' : 'toggleOff');
                }}
                controlClassName="pointer-coarse:h-11 pointer-coarse:w-14"
              />
            </div>
          </FieldFrame>
        </div>
      </InspectorSection>

      <InspectorSection scope="card" id="export" title={t('inspector.export')} defaultOpen testId="inspector-section">
        <SegmentedControl
          label={t('inspector.fontMode')}
          value={fontMode}
          options={FONT_MODE_OPTIONS}
          onReset={card.export?.fonts !== undefined && fontMode !== 'embedded' ? () => updateCardSettings({ export: { fonts: 'embedded' } }) : undefined}
          resetLabel={t('inspector.resetField', { field: t('inspector.fontMode') })}
          onChange={(next) => {
            if (next === 'embedded' || next === 'system') {
              updateCardSettings({ export: { fonts: next } });
              playSound('select');
            }
          }}
        />
        <p className="flex items-start gap-2 rounded-lg border border-border/60 bg-card/30 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-primary/80" aria-hidden="true" />
          <span className="min-w-0">{t('inspector.fontModeShort')}</span>
        </p>
      </InspectorSection>

      <InspectorSection
        scope="card"
        id="snapshot"
        title={t('inspector.dataSnapshot')}
        defaultOpen={false}
        testId="inspector-section"
      >
        <dl className="flex min-w-0 flex-col rounded-xl border border-border/80 bg-card/40 px-3 py-1 text-[11px] shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]">
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border/50 py-1.5">
            <dt className="shrink-0 text-muted-foreground">{t('inspector.snapshot.account')}</dt>
            <dd className="n-mono min-w-0 truncate text-right text-foreground" title={`@${project.github.username}`}>
              @{project.github.username}
            </dd>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border/50 py-1.5">
            <dt className="shrink-0 text-muted-foreground">{t('inspector.snapshot.source')}</dt>
            <dd className="min-w-0 truncate text-right text-foreground">{t('status.snapshot')}</dd>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border/50 py-1.5">
            <dt className="shrink-0 text-muted-foreground">{t('inspector.snapshot.fetched')}</dt>
            <dd className="n-mono text-right text-foreground">{snapshot.fetchedAt.slice(0, 10)}</dd>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 border-b border-border/50 py-1.5">
            <dt className="shrink-0 text-muted-foreground">{t('inspector.snapshot.repositories')}</dt>
            <dd className="n-mono text-right text-foreground">{snapshot.repos.length}</dd>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 py-1.5">
            <dt className="shrink-0 text-muted-foreground">{t('inspector.snapshot.contributionDays')}</dt>
            <dd className="n-mono text-right text-foreground">{snapshot.contributions.days.length}</dd>
          </div>
        </dl>
      </InspectorSection>
    </>
  );
}
