import { Activity, Eye, EyeOff, Info, Link2, Lock, Unlink, Unlock } from '@keyline-icons/react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import type { IconName, Layer } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import { BLOCK_ICONS } from '../components/BlocksPanel';
import { BINDING_SUGGESTIONS } from '../layerDefaults';
import { activeCardOf, activeProjectOf, layerUiStateOf, useEditorStore } from '../store';
import {
  AlignControl,
  AssetControl,
  BoundField,
  CONTROL_CLASS,
  ColorControl,
  IconPicker,
  NumberControl,
  OpacityControl,
  SegmentedControl,
  SwitchRow,
  TextControl,
  TextareaControl,
  ValuesControl,
} from './controls';
import { booleanValue, defaultPropValue, hasProp, type Props } from './defaults';
import { MotionPathEditor } from './motionPath';
import {
  bindingSuggestion,
  getBindableFields,
  getBlockSpec,
  isFieldModified,
  type FieldDef,
} from './registry';
import { InspectorSection } from './sections';

function LayerNameInput({ layer }: { layer: Layer }) {
  const { t } = useI18n();
  const renameLayer = useEditorStore((state) => state.renameLayer);
  const id = useId();
  const [value, setValue] = useState(layer.id);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setValue(layer.id);
    setInvalid(false);
  }, [layer.id]);
  const commit = () => {
    const next = value.trim();
    if (next === layer.id) {
      setInvalid(false);
      return;
    }
    const ok = renameLayer(layer.id, next);
    if (ok) {
      setInvalid(false);
      playSound('check');
    } else {
      setInvalid(true);
      setValue(layer.id);
    }
  };
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <div className="flex min-w-0 items-center gap-2">
        <label htmlFor={id} className="shrink-0 text-[11px] leading-4 text-muted-foreground">
          {t('inspector.layerName')}
        </label>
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
          className={cn(CONTROL_CLASS, 'n-mono min-w-0 flex-1', invalid && 'border-destructive ring-2 ring-destructive/25')}
        />
      </div>
      {invalid ? (
        <p role="alert" className="text-[11px] leading-4 text-destructive">
          {t('inspector.invalidName')}
        </p>
      ) : null}
    </div>
  );
}

export function LayerContextHeader({ layer }: { layer: Layer }) {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const toggleLayerHidden = useEditorStore((state) => state.toggleLayerHidden);
  const toggleLayersLock = useEditorStore((state) => state.toggleLayersLock);
  const ui = layerUiStateOf(project, card.name, layer.id);
  const visible = ui.hidden !== true;
  const locked = ui.locked === true;
  const Icon = BLOCK_ICONS[layer.type];
  const index = card.layers.findIndex((entry) => entry.id === layer.id) + 1;
  const boundCount = Object.keys(layer.bind ?? {}).length;
  const trackCount = layer.motion?.tracks?.length ?? 0;
  const chips: Array<{ key: string; label: string; className: string; icon: ReactNode }> = [];
  if (!visible) {
    chips.push({
      key: 'hidden',
      label: t('inspector.stateHidden'),
      className: 'border-border bg-card/60 text-muted-foreground',
      icon: <EyeOff className="size-3" aria-hidden="true" />,
    });
  }
  if (locked) {
    chips.push({
      key: 'locked',
      label: t('inspector.stateLocked'),
      className: 'border-primary/35 bg-primary/12 text-foreground',
      icon: <Lock className="size-3" aria-hidden="true" />,
    });
  }
  if (boundCount > 0) {
    chips.push({
      key: 'bound',
      label: t('inspector.boundCount', { count: boundCount }),
      className: 'border-primary/35 bg-primary/12 text-foreground',
      icon: <Link2 className="size-3" aria-hidden="true" />,
    });
  }
  if (trackCount > 0) {
    chips.push({
      key: 'tracks',
      label: t('inspector.tracksCount', { count: trackCount }),
      className: 'border-border bg-card/50 text-muted-foreground',
      icon: <Activity className="size-3 text-primary/80" aria-hidden="true" />,
    });
  }
  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-b border-border/80 bg-card/20 px-4 py-3">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-[10px] border border-primary/30 bg-primary/12 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.10)]"
            aria-hidden="true"
          >
            <Icon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="min-w-0 truncate text-[13px] font-semibold leading-5 text-foreground">{t(`blocks.${layer.type}`)}</span>
            <span className="n-mono truncate text-[10px] leading-3 text-muted-foreground">
              {t('inspector.layerPosition', { index, count: card.layers.length })}
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <IconButton
            label={t('inspector.visible')}
            size="sm"
            className={cn('-my-1', visible && 'bg-primary/20 text-foreground ring-1 ring-inset ring-primary/50')}
            active={visible}
            onClick={() => {
              const hidden = toggleLayerHidden(layer.id);
              playSound(hidden ? 'toggleOff' : 'toggleOn');
            }}
          >
            {visible ? <Eye className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}
          </IconButton>
          <IconButton
            label={t('inspector.locked')}
            size="sm"
            className={cn('-my-1', locked && 'bg-primary/20 text-foreground ring-1 ring-inset ring-primary/50')}
            active={locked}
            onClick={() => {
              const next = toggleLayersLock([layer.id]);
              playSound(next ? 'toggleOn' : 'toggleOff');
            }}
          >
            {locked ? <Lock className="size-4" aria-hidden="true" /> : <Unlock className="size-4" aria-hidden="true" />}
          </IconButton>
        </div>
      </div>
      <LayerNameInput layer={layer} />
      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5" data-testid="inspector-state-chips">
          {chips.map((chip) => (
            <span
              key={chip.key}
              className={cn(
                'inline-flex h-5 items-center gap-1 rounded-full border px-2 text-[10px] font-medium leading-none',
                chip.className,
              )}
            >
              {chip.icon}
              {chip.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function textValueOf(layer: Layer, key: string): string {
  const raw = (layer.props as Props)[key];
  if (typeof raw === 'string') return raw;
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  const fallback = defaultPropValue(layer, key);
  if (typeof fallback === 'string' || typeof fallback === 'number') return String(fallback);
  return '';
}

function numberValueOf(layer: Layer, field: FieldDef): number | undefined {
  const raw = (layer.props as Props)[field.key];
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw))) return Number(raw);
  if (field.allowAuto) return undefined;
  const fallback = defaultPropValue(layer, field.key);
  if (typeof fallback === 'number' && Number.isFinite(fallback)) return fallback;
  return field.min ?? 0;
}

function optionValueOf(layer: Layer, field: FieldDef): string {
  const raw = (layer.props as Props)[field.key];
  const fallback = defaultPropValue(layer, field.key);
  const stored =
    typeof raw === 'string' && raw !== ''
      ? raw
      : typeof fallback === 'string'
        ? fallback
        : (field.options?.[0]?.value ?? '');
  if (field.storedValues) {
    const entry = Object.entries(field.storedValues).find(([, storedValue]) => storedValue === stored);
    if (entry) return entry[0];
  }
  const options = field.options ?? [];
  if (options.some((option) => option.value === stored)) return stored;
  return options[0]?.value ?? '';
}

function BindingRow({
  layer,
  propKey,
  labelKey,
  placeholder,
  disabled,
}: {
  layer: Layer;
  propKey: string;
  labelKey: string;
  placeholder: string;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const setLayerBind = useEditorStore((state) => state.setLayerBind);
  const id = useId();
  const binds = layer.bind ?? {};
  const boundPath = binds[propKey] ?? '';
  const bound = boundPath !== '';
  const label = t(labelKey);
  const suggestion = placeholder || bindingSuggestion(layer.type, propKey) || t('inspector.bindingPlaceholder');
  return (
    <div className="flex min-w-0 flex-col gap-1" data-binding-prop={propKey}>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[11px] leading-4 text-muted-foreground">{label}</span>
        <span
          className={cn(
            'shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] leading-none',
            bound
              ? 'border-primary/40 bg-primary/15 text-foreground'
              : 'border-border bg-card/40 text-muted-foreground',
          )}
        >
          {bound ? t('inspector.boundTag') : t('inspector.notBound')}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-1">
        <input
          id={id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          list="nocturne-binding-suggestions"
          value={boundPath}
          disabled={disabled}
          placeholder={suggestion}
          aria-label={t('inspector.bindingFor', { label })}
          onChange={(event) => {
            const next = event.target.value;
            setLayerBind(layer.id, propKey, next.trim() === '' ? null : next);
          }}
          onKeyDown={(event) => event.stopPropagation()}
          className={cn(CONTROL_CLASS, 'n-mono min-w-0 flex-1 text-[11px]')}
        />
        {bound ? (
          <IconButton
            label={t('inspector.unbindField', { field: label })}
            size="sm"
            disabled={disabled}
            className="-my-1"
            onClick={() => {
              setLayerBind(layer.id, propKey, null);
              playSound('delete');
            }}
          >
            <Unlink className="size-3.5" aria-hidden="true" />
          </IconButton>
        ) : null}
      </div>
    </div>
  );
}

function DataSection({ layer, spec, disabled }: { layer: Layer; spec: ReturnType<typeof getBlockSpec>; disabled?: boolean }) {
  const { t } = useI18n();
  const bindable = getBindableFields(spec);
  const binds = layer.bind ?? {};
  const boundCount = Object.keys(binds).length;
  if (bindable.length === 0) return null;
  return (
    <InspectorSection
      scope="layer"
      id="data"
      title={t('inspector.data')}
      defaultOpen={false}
      badge={boundCount > 0 ? t('inspector.boundCount', { count: boundCount }) : undefined}
      testId="inspector-section"
    >
      <datalist id="nocturne-binding-suggestions">
        {BINDING_SUGGESTIONS.map((path) => (
          <option key={path} value={path} />
        ))}
      </datalist>
      {boundCount > 0 ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground">{t('inspector.bindingNotAvailable')}</p>
      ) : null}
      <div className="flex flex-col gap-2.5">
        {bindable.map((item) => (
          <BindingRow
            key={item.key}
            layer={layer}
            propKey={item.key}
            labelKey={item.labelKey}
            placeholder={item.placeholder}
            disabled={disabled}
          />
        ))}
      </div>
    </InspectorSection>
  );
}

function MotionSection({ layer, disabled }: { layer: Layer; disabled?: boolean }) {
  const { t } = useI18n();
  const tracks = layer.motion?.tracks ?? [];
  const hasPath = (layer.motion?.path?.points.length ?? 0) >= 2;
  const badgeParts: string[] = [];
  if (tracks.length > 0) badgeParts.push(t('inspector.tracksCount', { count: tracks.length }));
  if (hasPath) badgeParts.push(t('timeline.motionPath'));
  return (
    <InspectorSection
      scope="layer"
      id="motion"
      title={t('inspector.motion')}
      defaultOpen={false}
      badge={badgeParts.length > 0 ? badgeParts.join(' · ') : undefined}
      testId="inspector-section"
    >
      <p className="text-[11px] leading-relaxed text-muted-foreground">{t('inspector.motionShort')}</p>
      <MotionPathEditor layer={layer} disabled={disabled} />
      {tracks.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">{t('timeline.noTracks')}</p>
      ) : (
        <div className="flex flex-wrap gap-1">
          {tracks.map((track) => {
            const key = `motion.props.${track.property}`;
            const label = t(key);
            return (
              <span
                key={track.property}
                className="n-mono rounded-full border border-border bg-card/70 px-2 py-0.5 text-[10px] text-foreground"
              >
                {(label === key ? track.property : label)} · {track.keys.length}
              </span>
            );
          })}
        </div>
      )}
    </InspectorSection>
  );
}

export function SingleLayerInspector({ layer }: { layer: Layer }) {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const updateLayer = useEditorStore((state) => state.updateLayer);
  const updateLayerProps = useEditorStore((state) => state.updateLayerProps);
  const ui = layerUiStateOf(project, card.name, layer.id);
  const locked = ui.locked === true;
  const props = layer.props as Props;
  const binds = layer.bind ?? {};
  const spec = getBlockSpec(layer.type);

  const commitProp = (key: string, value: unknown, coalesceKey?: string) => {
    updateLayerProps(layer.id, { [key]: value }, coalesceKey ?? `prop:${layer.id}:${key}`);
  };
  const resetProp = (key: string) => {
    updateLayerProps(layer.id, { [key]: undefined }, `prop:${layer.id}:${key}`);
  };

  const renderField = (field: FieldDef) => {
    const label = t(field.labelKey);
    const boundPath = binds[field.key];
    if (boundPath) return <BoundField key={field.key} label={label} path={boundPath} />;
    const modified = isFieldModified(layer, field);
    const resetLabel = t('inspector.resetField', { field: label });
    const onReset = modified ? () => resetProp(field.key) : undefined;

    if (field.control === 'text') {
      return (
        <TextControl
          key={field.key}
          label={label}
          value={textValueOf(layer, field.key)}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          monospace={field.monospace}
          onChange={(next) => commitProp(field.key, next)}
        />
      );
    }
    if (field.control === 'textarea') {
      return (
        <TextareaControl
          key={field.key}
          label={label}
          value={textValueOf(layer, field.key)}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          rows={field.rows ?? 3}
          monospace={field.monospace}
          onChange={(next) => commitProp(field.key, next)}
        />
      );
    }
    if (field.control === 'number') {
      return (
        <NumberControl
          key={field.key}
          label={label}
          value={numberValueOf(layer, field)}
          min={field.min}
          max={field.max}
          step={field.step ?? 1}
          unit={field.unit}
          allowAuto={field.allowAuto}
          placeholder={field.placeholderKey ? t(field.placeholderKey) : undefined}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          onChange={(next) => commitProp(field.key, next === undefined ? undefined : next)}
        />
      );
    }
    if (field.control === 'switch') {
      return (
        <SwitchRow
          key={field.key}
          label={label}
          checked={booleanValue(layer, field.key)}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          onChange={(next) => {
            commitProp(field.key, next);
            playSound(next ? 'toggleOn' : 'toggleOff');
          }}
        />
      );
    }
    if (field.control === 'segmented') {
      return (
        <SegmentedControl
          key={field.key}
          label={label}
          value={optionValueOf(layer, field)}
          options={field.options ?? []}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          onChange={(next) => commitProp(field.key, field.storedValues?.[next] ?? next)}
        />
      );
    }
    if (field.control === 'align') {
      return (
        <AlignControl
          key={field.key}
          label={label}
          value={optionValueOf(layer, field)}
          options={field.options ?? []}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          onChange={(next) => commitProp(field.key, field.storedValues?.[next] ?? next)}
        />
      );
    }
    if (field.control === 'color') {
      const raw = props[field.key];
      const fallback = defaultPropValue(layer, field.key);
      return (
        <ColorControl
          key={field.key}
          label={label}
          value={typeof raw === 'string' ? raw : undefined}
          defaultToken={typeof fallback === 'string' ? fallback : undefined}
          allowAuto={field.allowAutoColor}
          previewToken={field.previewToken}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          onChange={(next) => commitProp(field.key, next)}
        />
      );
    }
    if (field.control === 'values') {
      const raw = props[field.key];
      const values = Array.isArray(raw) ? raw.filter((entry): entry is number => typeof entry === 'number' && Number.isFinite(entry)) : [];
      return (
        <ValuesControl
          key={field.key}
          label={label}
          value={values}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          onChange={(next) => commitProp(field.key, next)}
        />
      );
    }
    if (field.control === 'asset') {
      return (
        <AssetControl
          key={field.key}
          label={label}
          value={typeof props[field.key] === 'string' ? (props[field.key] as string) : ''}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          onChange={(next) => commitProp(field.key, next)}
        />
      );
    }
    if (field.control === 'icon') {
      const raw = props[field.key];
      const fallback = defaultPropValue(layer, field.key);
      const value = typeof raw === 'string' ? raw : typeof fallback === 'string' ? fallback : 'sparkles';
      return (
        <IconPicker
          key={field.key}
          label={label}
          value={value as IconName}
          options={field.options ?? []}
          disabled={locked}
          onReset={onReset}
          resetLabel={resetLabel}
          onChange={(next) => commitProp(field.key, next)}
        />
      );
    }
    return null;
  };

  return (
    <>
      {locked ? (
        <div
          role="status"
          className="mx-4 mt-3 flex items-start gap-2.5 rounded-xl border border-primary/35 bg-primary/10 px-3 py-2.5 text-[11px] leading-relaxed text-foreground/85"
        >
          <span
            className="mt-px grid size-5 shrink-0 place-items-center rounded-md border border-primary/40 bg-primary/20 text-foreground"
            aria-hidden="true"
          >
            <Lock className="size-3" />
          </span>
          <span className="min-w-0">{t('inspector.lockedNotice')}</span>
        </div>
      ) : null}
      <InspectorSection scope="layer" id="layout" title={t('inspector.layout')} defaultOpen testId="inspector-section">
        <div className="grid grid-cols-2 gap-2">
          <NumberControl
            label={t('inspector.x')}
            value={layer.x}
            step={1}
            unit="px"
            disabled={locked}
            onChange={(next) => {
              if (next !== undefined) updateLayer(layer.id, { x: next }, `layout:${layer.id}:x`);
            }}
          />
          <NumberControl
            label={t('inspector.y')}
            value={layer.y}
            step={1}
            unit="px"
            disabled={locked}
            onChange={(next) => {
              if (next !== undefined) updateLayer(layer.id, { y: next }, `layout:${layer.id}:y`);
            }}
          />
          <NumberControl
            label={t('inspector.w')}
            value={layer.w}
            min={4}
            step={1}
            unit="px"
            disabled={locked}
            onChange={(next) => {
              if (next !== undefined) updateLayer(layer.id, { w: next }, `layout:${layer.id}:w`);
            }}
          />
          <NumberControl
            label={t('inspector.h')}
            value={layer.h}
            min={4}
            step={1}
            unit="px"
            disabled={locked}
            onChange={(next) => {
              if (next !== undefined) updateLayer(layer.id, { h: next }, `layout:${layer.id}:h`);
            }}
          />
          <NumberControl
            label={t('inspector.rotation')}
            value={layer.rotate ?? 0}
            min={-180}
            max={180}
            step={1}
            unit="°"
            disabled={locked}
            onReset={hasProp(layer as unknown as Props, 'rotate') || layer.rotate !== undefined ? () => updateLayer(layer.id, { rotate: 0 }, `layout:${layer.id}:rotate`) : undefined}
            resetLabel={t('inspector.resetField', { field: t('inspector.rotation') })}
            onChange={(next) => {
              if (next !== undefined) updateLayer(layer.id, { rotate: next }, `layout:${layer.id}:rotate`);
            }}
          />
          <NumberControl
            label={t('inspector.z')}
            value={layer.z ?? 0}
            min={-999}
            max={999}
            step={1}
            disabled={locked}
            onReset={layer.z !== undefined ? () => updateLayer(layer.id, { z: 0 }, `layout:${layer.id}:z`) : undefined}
            resetLabel={t('inspector.resetField', { field: t('inspector.z') })}
            onChange={(next) => {
              if (next !== undefined) updateLayer(layer.id, { z: Math.round(next) }, `layout:${layer.id}:z`);
            }}
          />
        </div>
        <OpacityControl
          label={t('inspector.opacity')}
          value={layer.opacity ?? 1}
          disabled={locked}
          onReset={
            layer.opacity !== undefined && layer.opacity !== 1
              ? () => updateLayer(layer.id, { opacity: 1 }, `layout:${layer.id}:opacity`)
              : undefined
          }
          resetLabel={t('inspector.resetField', { field: t('inspector.opacity') })}
          onChange={(next) => updateLayer(layer.id, { opacity: next }, `layout:${layer.id}:opacity`)}
        />
      </InspectorSection>

      {spec.groups.map((group) => {
        const fields = spec.fields.filter(
          (field) => field.group === group.id && (!field.visible || field.visible(props)),
        );
        const notes = (spec.notes ?? []).filter(
          (note) => note.group === group.id && (!note.visible || note.visible(props)),
        );
        if (fields.length === 0 && notes.length === 0) return null;
        return (
          <InspectorSection
            key={group.id}
            scope="layer"
            id={group.id}
            title={t(`inspector.${group.id}`)}
            defaultOpen={group.defaultOpen ?? true}
            testId="inspector-section"
          >
            {fields.map(renderField)}
            {notes.map((note) => (
              <p
                key={note.textKey}
                className="flex items-start gap-2 rounded-lg border border-border/60 bg-card/30 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground"
              >
                <Info className="mt-0.5 size-3.5 shrink-0 text-primary/80" aria-hidden="true" />
                <span className="min-w-0">{t(note.textKey)}</span>
              </p>
            ))}
          </InspectorSection>
        );
      })}

      <DataSection layer={layer} spec={spec} disabled={locked} />
      <MotionSection layer={layer} disabled={locked} />
    </>
  );
}
