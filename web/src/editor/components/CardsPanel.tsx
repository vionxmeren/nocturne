import { Bin as Trash, ChevronRight, Copy, GripVertical, Plus } from '@keyline-icons/react';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useI18n } from '@/i18n/provider';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { activeCardOf, activeProjectOf, useEditorStore } from '../store';

interface CardDragState {
  index: number;
  pointerId: number;
  startX: number;
  startY: number;
  moved: boolean;
}

const LIST_ID = 'cards-section-list';

/**
 * Collapsible Cards section above the layer tree. Each row selects a card,
 * drags from its handle to reorder, and moves with Alt plus the arrow keys.
 * The footer edits the active card: rename, duplicate and delete.
 */
export function CardsSection() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const card = useEditorStore(activeCardOf);
  const activeIndex = useEditorStore((state) => state.activeCardIndex);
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

  // Keep the active row visible when the card changes from the palette, shortcuts, template or add card.
  // Scroll only the capped list, never the outer Layers panel.
  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const row = rowRefs.current[activeIndex];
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
      <div className="flex items-center justify-between gap-1 px-2 pb-1 pt-2">
        <button
          type="button"
          data-testid="cards-toggle"
          aria-expanded={open}
          aria-controls={LIST_ID}
          title={open ? t('left.cardsCollapse') : t('left.cardsExpand')}
          onClick={() => setOpen((value) => !value)}
          className="inline-flex min-h-8 min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-1 text-left text-xs font-semibold text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
        >
          <ChevronRight
            className={cn('size-3.5 shrink-0 transition-transform', open && 'rotate-90')}
            aria-hidden="true"
          />
          <span className="truncate">{t('left.cards')}</span>
          <span className="n-mono text-[10px] font-normal text-muted-foreground">{project.cards.length}</span>
        </button>
        <IconButton
          label={t('left.addBlankCard')}
          tooltip={t('left.addBlankCard')}
          size="sm"
          data-testid="cards-add"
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
            className="n-scroll relative flex max-h-[min(14rem,28dvh)] flex-col gap-0.5 overflow-y-auto overscroll-contain px-2 pb-1.5"
          >
            {project.cards.map((item, index) => {
              const active = index === activeIndex;
              return (
                <li
                  key={item.name}
                  data-card-row
                  data-card-index={index}
                  data-testid={`card-item-${index}`}
                  className={cn(
                    'group flex items-center gap-0.5 rounded-lg',
                    draggingIndex === index && 'bg-primary/10 opacity-70 ring-1 ring-primary/40',
                  )}
                >
                  <span
                    aria-hidden="true"
                    data-testid={`card-row-handle-${index}`}
                    onPointerDown={(event) => onHandlePointerDown(event, index)}
                    onPointerMove={onHandlePointerMove}
                    onPointerUp={(event) => finishPointerDrag(event, false)}
                    onPointerCancel={(event) => finishPointerDrag(event, true)}
                    className="grid h-8 w-5 shrink-0 cursor-grab touch-none place-items-center rounded text-muted-foreground/60 transition-colors group-hover:text-muted-foreground active:cursor-grabbing pointer-coarse:h-11 pointer-coarse:w-6"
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
                      'inline-flex h-8 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-1.5 text-left text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11',
                      active
                        ? 'bg-primary/15 font-medium text-foreground ring-1 ring-inset ring-primary/45'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )}
                  >
                    <span className="n-mono w-5 shrink-0 text-[10px] font-normal text-muted-foreground">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate">{item.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center gap-1 px-2 pb-2 pt-1">
            <Input
              label={t('left.cardName')}
              value={card.name}
              onChange={(value) => updateCardSettings({ name: value }, `card-name:${card.name}`)}
              aria-label={t('left.renameCard')}
              classNames={{
                root: 'min-w-0 flex-1',
                label: 'sr-only',
                field: 'h-[34px] rounded-lg pointer-coarse:h-[46px]',
                input: 'text-xs',
              }}
            />
            <IconButton
              label={t('left.duplicateCard')}
              tooltip={t('left.duplicateCard')}
              size="sm"
              data-testid="cards-duplicate"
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
              onClick={() => {
                deleteCard();
                playSound('delete');
              }}
            >
              <Trash className="size-4" aria-hidden="true" />
            </IconButton>
          </div>
        </>
      ) : null}
      <span className="sr-only" role="status" aria-live="polite" data-testid="cards-live">
        {announcement}
      </span>
    </section>
  );
}
