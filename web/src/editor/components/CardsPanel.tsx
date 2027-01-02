import { Bin as Trash, ChevronRight, Copy, GripVertical, PenLine, Plus } from '@keyline-icons/react';
import { memo, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { CardDoc, ThemeName } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { projectData, projectThemeConfig, type NocturneProject } from '../project';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';
import { TemplateThumb, type CardPreviewTheme } from './TemplateThumb';

interface CardDragState {
  index: number;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
}

const LIST_ID = 'cards-section-list';

/** Keeps the preview data reference stable while edits deep-clone the project every frame. */
function useStablePreviewData(project: NocturneProject): Record<string, unknown> {
  const snapshotKey = JSON.stringify(project.github.snapshot);
  const cacheRef = useRef<{ key: string; value: Record<string, unknown> } | null>(null);
  if (!cacheRef.current || cacheRef.current.key !== snapshotKey) {
    cacheRef.current = { key: snapshotKey, value: projectData(project) };
  }
  return cacheRef.current.value;
}

/** Keeps the preview theme config stable unless the active theme overrides change. */
function useStablePreviewTheme(project: NocturneProject, previewTheme: ThemeName): CardPreviewTheme {
  const overrides = project.themeOverrides?.[previewTheme] ?? {};
  const key = `${previewTheme}:${JSON.stringify(overrides)}`;
  const cacheRef = useRef<{ key: string; value: CardPreviewTheme } | null>(null);
  if (!cacheRef.current || cacheRef.current.key !== key) {
    cacheRef.current = { key, value: projectThemeConfig(project, previewTheme) };
  }
  return cacheRef.current.value;
}

interface CardRowPreviewProps {
  doc: CardDoc;
  docKey: string;
  data: Record<string, unknown>;
  theme: CardPreviewTheme;
}

/**
 * Compact static preview at the end of a card row. Memoized by document
 * content so a stage drag (which deep-clones the project every frame) only
 * re-renders the preview of the card being edited.
 */
const CardRowPreview = memo(function CardRowPreview({ doc, data, theme }: CardRowPreviewProps) {
  return (
    <TemplateThumb
      doc={doc}
      data={data}
      theme={theme}
      fit="contain"
      className="n-card-preview-compact w-12 shrink-0"
    />
  );
}, (previous, next) => previous.docKey === next.docKey && previous.data === next.data && previous.theme === next.theme);

/**
 * Collapsible Cards section above the layer tree. Each row shows an index chip,
 * the card name, layer and size metadata and a framed live preview of the card
 * in the current preview theme. Rows select the card, drag from the handle to
 * reorder, and move with Alt plus the arrow keys. The footer edits the active
 * card: rename, duplicate and delete.
 */
export function CardsSection() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const activeIndex = useEditorStore((state) => state.activeCardIndex);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const setActiveCard = useEditorStore((state) => state.setActiveCard);
  const reorderCards = useEditorStore((state) => state.reorderCards);
  const addBlankCard = useEditorStore((state) => state.addBlankCard);
  const duplicateCard = useEditorStore((state) => state.duplicateCard);
  const deleteCard = useEditorStore((state) => state.deleteCard);
  const updateCardSettings = useEditorStore((state) => state.updateCardSettings);

  const [open, setOpen] = useState(true);
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listRef = useRef<HTMLUListElement>(null);
  const dragRef = useRef<CardDragState | null>(null);
  const activeName = project.cards[activeIndex]?.name ?? '';
  const onlyOne = project.cards.length <= 1;
  const previewData = useStablePreviewData(project);
  const previewThemeConfig = useStablePreviewTheme(project, previewTheme);
  const pad = (value: number) => String(value).padStart(2, '0');

  // Keep the active row visible when the card changes from the palette, shortcuts, template or add card.
  // Scroll only the capped list, never the outer Layers panel.
  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const row = rowRefs.current[activeIndex]?.closest<HTMLElement>('[data-card-row]');
    if (!list || !row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }, [open, activeIndex, activeName, project.cards.length]);

  const onHandlePointerDown = (event: ReactPointerEvent<HTMLSpanElement>, index: number) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragRef.current = { index, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false };
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is unavailable in synthetic tests and some touch browsers.
    }
  };

  const onHandlePointerMove = (event: ReactPointerEvent<HTMLSpanElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 4) {
      drag.moved = true;
      setDraggingIndex(drag.index);
      playSound('dragStart');
    }
  };

  const finishPointerDrag = (event: ReactPointerEvent<HTMLSpanElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDraggingIndex(null);
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    if (!drag.moved || cancelled) return;
    const target = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(event.clientX, event.clientY) : null;
    const row = target?.closest<HTMLElement>('[data-card-row]');
    const to = row ? Number(row.getAttribute('data-card-index')) : Number.NaN;
    if (!Number.isInteger(to) || to === drag.index) return;
    const moved = project.cards[drag.index]?.name ?? '';
    reorderCards(drag.index, to);
    playSound('reorder');
    setAnnouncement(t('left.cardMoved', { name: moved, position: to + 1 }));
  };

  const onRowKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    const to = event.key === 'ArrowUp' ? index - 1 : index + 1;
    if (to < 0 || to >= project.cards.length) return;
    event.preventDefault();
    event.stopPropagation();
    const moved = project.cards[index]?.name ?? '';
    reorderCards(index, to);
    playSound('reorder');
    setAnnouncement(t('left.cardMoved', { name: moved, position: to + 1 }));
    const focusMoved = () => rowRefs.current[to]?.focus({ preventScroll: true });
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(focusMoved);
    else focusMoved();
  };

  return (
    <section className="shrink-0 border-b border-border" data-testid="cards-section" aria-label={t('left.cards')}>
      <div className="flex items-center justify-between gap-1 px-2 pb-1.5 pt-2.5">
        <button
          type="button"
          data-testid="cards-toggle"
          aria-expanded={open}
          aria-controls={LIST_ID}
          title={open ? t('left.cardsCollapse') : t('left.cardsExpand')}
          onClick={() => setOpen((value) => !value)}
          className="group/cards inline-flex min-h-8 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-lg px-1 text-left text-xs font-semibold text-foreground outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
        >
          <span
            className="grid size-4 shrink-0 place-items-center rounded-[4px] border border-border/70 bg-card/50 text-muted-foreground transition-colors group-hover/cards:border-primary/40 group-hover/cards:text-foreground"
            aria-hidden="true"
          >
            <ChevronRight
              className={cn('size-3 transition-transform duration-150 motion-reduce:transition-none', open && 'rotate-90')}
            />
          </span>
          <span className="truncate">{t('left.cards')}</span>
          <span className="n-mono inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border border-border/70 bg-card/60 px-1.5 text-[10px] font-medium leading-none text-muted-foreground">
            {project.cards.length}
          </span>
        </button>
        <IconButton
          label={t('left.addBlankCard')}
          tooltip={t('left.addBlankCard')}
          size="sm"
          data-testid="cards-add"
          className="border border-border/70 bg-card/50 hover:border-primary/45 hover:bg-card/70"
          onClick={() => addBlankCard()}
        >
          <Plus className="size-4" aria-hidden="true" />
        </IconButton>
      </div>
      <p id="cards-hint" className="sr-only">
        {t('left.cardsHint')}
      </p>
      {open ? (
        <>
          <ul
            ref={listRef}
            id={LIST_ID}
            data-testid="cards-list"
            aria-describedby="cards-hint"
            className="n-scroll relative flex max-h-[min(15.5rem,30dvh)] flex-col gap-1 overflow-y-auto overscroll-contain px-2 pb-1.5"
          >
            {project.cards.map((item, index) => {
              const active = index === activeIndex;
              const layerCount = item.layers.length;
              return (
                <li
                  key={item.name}
                  data-card-row
                  data-card-index={index}
                  data-testid={`card-item-${index}`}
                  data-active={active ? 'true' : undefined}
                  className={cn(
                    'group relative flex shrink-0 items-center gap-1 rounded-xl border p-1 transition-colors',
                    active
                      ? 'border-primary/45 bg-primary/10 shadow-[inset_0_1px_0_rgba(221,221,245,0.06)]'
                      : 'border-border/70 bg-card/40 hover:border-primary/25 hover:bg-card/60',
                    draggingIndex === index && 'border-primary/50 bg-primary/10 opacity-75 ring-1 ring-primary/40',
                  )}
                >
                  {active ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary"
                    />
                  ) : null}
                  <span
                    aria-hidden="true"
                    data-testid={`card-row-handle-${index}`}
                    onPointerDown={(event) => onHandlePointerDown(event, index)}
                    onPointerMove={onHandlePointerMove}
                    onPointerUp={(event) => finishPointerDrag(event, false)}
                    onPointerCancel={(event) => finishPointerDrag(event, true)}
                    className="grid h-9 w-5 shrink-0 cursor-grab touch-none place-items-center rounded-md text-muted-foreground/50 transition-colors group-hover:text-muted-foreground hover:bg-muted/60 hover:text-foreground active:cursor-grabbing pointer-coarse:h-11 pointer-coarse:w-6"
                  >
                    <GripVertical className="size-3.5" aria-hidden="true" />
                  </span>
                  <button
                    ref={(node) => {
                      rowRefs.current[index] = node;
                    }}
                    type="button"
                    data-testid={`card-row-${index}`}
                    aria-current={active ? 'true' : undefined}
                    onClick={() => {
                      setActiveCard(index);
                      playSound('select');
                    }}
                    onKeyDown={(event) => onRowKeyDown(event, index)}
                    className={cn(
                      'inline-flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-1 text-left text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11',
                      active ? 'font-medium text-foreground' : 'text-foreground/80 hover:text-foreground',
                    )}
                  >
                    <span
                      className={cn(
                        'n-mono inline-flex h-5 w-6 shrink-0 items-center justify-center rounded-md border text-[10px] font-medium leading-none transition-colors',
                        active
                          ? 'border-primary/45 bg-primary/20 text-foreground'
                          : 'border-border/60 bg-card/50 text-muted-foreground group-hover:border-primary/30 group-hover:text-foreground',
                      )}
                    >
                      {pad(index + 1)}
                    </span>{' '}
                    <span className="min-w-0 flex-1 truncate">{item.name}</span>
                  </button>
                  <span
                    data-card-meta={index}
                    title={t('inspector.footerCard', {
                      count: layerCount,
                      width: Math.round(item.canvas.width),
                      height: Math.round(item.canvas.height),
                    })}
                    className="flex shrink-0 flex-col items-end gap-0.5 text-right leading-none"
                  >
                    <span className="text-[10px] font-medium leading-none text-muted-foreground">
                      {t(layerCount === 1 ? 'left.cardMetaLayersOne' : 'left.cardMetaLayers', { count: layerCount })}
                    </span>
                    <span className="n-mono text-[9px] leading-none text-muted-foreground">
                      {Math.round(item.canvas.width)}×{Math.round(item.canvas.height)}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    data-card-preview-frame={index}
                    className={cn(
                      'shrink-0 rounded-[10px] border p-0.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.05)] transition-colors',
                      active
                        ? 'border-primary/40 bg-primary/10'
                        : 'border-border/70 bg-card/50 group-hover:border-primary/30',
                    )}
                  >
                    <CardRowPreview doc={item} docKey={JSON.stringify(item)} data={previewData} theme={previewThemeConfig} />
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mx-2 mb-2 flex flex-col gap-1.5 rounded-xl border border-border/80 bg-card/40 p-1.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span
                aria-hidden="true"
                className="flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground"
              >
                <span className="size-1 shrink-0 rounded-full bg-primary/80" />
                <span className="truncate">{t('left.cardName')}</span>
              </span>
              <span className="n-mono shrink-0 text-[10px] leading-none text-muted-foreground">
                {pad(activeIndex + 1)} / {pad(project.cards.length)}
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-1">
              <Input
                label={t('left.cardName')}
                value={card.name}
                onChange={(value) => updateCardSettings({ name: value }, `card-name:${card.name}`)}
                aria-label={t('left.renameCard')}
                leftIcon={<PenLine className="size-3.5" aria-hidden="true" />}
                classNames={{
                  root: 'min-w-0 flex-1',
                  label: 'sr-only',
                  field:
                    'h-[34px] rounded-lg border-border bg-card/50 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)] hover:border-primary/45 focus-within:border-primary/70 pointer-coarse:h-[46px]',
                  input: 'text-xs font-medium',
                }}
              />
              <IconButton
                label={t('left.duplicateCard')}
                tooltip={t('left.duplicateCard')}
                size="sm"
                data-testid="cards-duplicate"
                className="border border-border/70 bg-card/50 hover:border-primary/45 hover:bg-card/70"
                onClick={() => {
                  duplicateCard();
                  playSound('copy');
                }}
              >
                <Copy className="size-4" aria-hidden="true" />
              </IconButton>
              <IconButton
                label={t('left.deleteCard')}
                tooltip={t('left.deleteCard')}
                size="sm"
                tone="danger"
                data-testid="cards-delete"
                disabled={onlyOne}
                className="border border-border/70 bg-card/50 hover:border-destructive/45 hover:bg-destructive/15"
                onClick={() => {
                  deleteCard();
                  playSound('delete');
                }}
              >
                <Trash className="size-4" aria-hidden="true" />
              </IconButton>
            </div>
          </div>
        </>
      ) : null}
      <span className="sr-only" role="status" aria-live="polite" data-testid="cards-live">
        {announcement}
      </span>
    </section>
  );
}
