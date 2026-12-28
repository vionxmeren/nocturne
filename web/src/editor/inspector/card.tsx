import { useEffect, useId, useState } from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import {
  CANVAS_COLOR_TOKENS,
  CONTROL_CLASS,
  ColorControl,
  FieldFrame,
  NumberControl,
  SegmentedControl,
  SwitchRow,
} from './controls';
import { InspectorSection } from './sections';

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
  const duration = card.timeline?.duration ?? 3;
  const loop = card.timeline?.loop ?? false;
  const fontMode = card.export?.fonts ?? 'embedded';
  const snapshot = project.github.snapshot;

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
          <div className="flex items-end">
            <div className="w-full pb-0.5 pointer-coarse:pb-0">
              <SwitchRow
                label={t('timeline.loop')}
                checked={loop}
                onChange={(checked) => {
                  updateCardSettings({ timeline: { loop: checked } });
                  playSound(checked ? 'toggleOn' : 'toggleOff');
                }}
              />
            </div>
          </div>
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
        <p className="text-[11px] leading-relaxed text-muted-foreground">{t('inspector.fontModeShort')}</p>
      </InspectorSection>

      <InspectorSection
        scope="card"
        id="snapshot"
        title={t('inspector.dataSnapshot')}
        defaultOpen={false}
        testId="inspector-section"
      >
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[11px]">
          <dt className="text-muted-foreground">{t('inspector.snapshot.account')}</dt>
          <dd className="n-mono truncate text-right text-foreground" title={`@${project.github.username}`}>
            @{project.github.username}
          </dd>
          <dt className="text-muted-foreground">{t('inspector.snapshot.source')}</dt>
          <dd className="truncate text-right text-foreground">{t('status.snapshot')}</dd>
          <dt className="text-muted-foreground">{t('inspector.snapshot.fetched')}</dt>
          <dd className="n-mono text-right text-foreground">{snapshot.fetchedAt.slice(0, 10)}</dd>
          <dt className="text-muted-foreground">{t('inspector.snapshot.repositories')}</dt>
          <dd className="n-mono text-right text-foreground">{snapshot.repos.length}</dd>
          <dt className="text-muted-foreground">{t('inspector.snapshot.contributionDays')}</dt>
          <dd className="n-mono text-right text-foreground">{snapshot.contributions.days.length}</dd>
        </dl>
      </InspectorSection>
    </>
  );
}
