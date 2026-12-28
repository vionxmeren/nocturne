import { useEffect, useRef } from 'react';
import type { Layer } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { inlineTextValue } from '../inline';
import { useEditorStore } from '../store';
import { inlineEditorBox } from './layout';

/**
 * Inline canvas text editor rendered in screen space so it stays readable at
 * any zoom: fixed 15 px type, 20 px line height, at least 52 px tall (two
 * lines) and clamped inside the stage. Changes apply live with history coalescing;
 * Escape or Ctrl/Cmd+Enter finishes editing, and blur commits.
 */
export function InlineTextEditor({ layer, prop }: { layer: Layer; prop: string }) {
  const { t } = useI18n();
  const updateLayerProps = useEditorStore((state) => state.updateLayerProps);
  const setEditingLayerId = useEditorStore((state) => state.setEditingLayerId);
  const zoom = useEditorStore((state) => state.zoom);
  const pan = useEditorStore((state) => state.pan);
  const viewport = useEditorStore((state) => state.viewport);
  const ref = useRef<HTMLTextAreaElement>(null);
  const value = inlineTextValue(layer, prop);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.focus();
    node.select();
  }, [layer.id, prop]);

  const box = inlineEditorBox({ layer, pan, zoom, stage: { width: viewport.width, height: viewport.height } });

  return (
    <textarea
      ref={ref}
      data-testid="inline-text-editor"
      data-overlay="true"
      aria-label={t('stage.textEditor', { label: t(`blocks.${layer.type}`) })}
      value={value}
      onChange={(event) => updateLayerProps(layer.id, { [prop]: event.target.value }, `text:${layer.id}:${prop}`)}
      onBlur={() => setEditingLayerId(null)}
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          setEditingLayerId(null);
        }
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          setEditingLayerId(null);
        }
      }}
      className="absolute z-30 resize-none rounded-lg border-2 border-primary bg-card/95 px-2 py-1 text-[15px] leading-5 text-foreground shadow-2xl outline-none"
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        transform: layer.rotate ? `rotate(${layer.rotate}deg)` : undefined,
        transformOrigin: 'center',
        fontFamily: 'var(--font-sans-family)',
      }}
    />
  );
}
