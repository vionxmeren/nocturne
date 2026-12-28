import { useEffect, useRef } from 'react';
import { Reorder } from 'motion/react';
import { Copy, Plus, Trash2 } from '@keyline-icons/react/shadcn';
import { useI18n } from '@/i18n/provider';
import { cn } from '@/lib/utils';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { activeProjectOf, activeCardOf, useEditorStore } from '../store';
import { projectData, projectThemeConfig } from '../project';
import { TemplateThumb } from './TemplateThumb';

function reorderNames(cards: { name: string }[], next: string[]): { from: number; to: number } | null {
  const current = cards.map((card) => card.name);
  if (current.length !== next.length) return null;
  if (current.every((name, index) => name === next[index])) return null;
  // Motion Reorder moves one item at a time; find the single move that yields next.
  for (let from = 0; from < current.length; from += 1) {
    const name = current[from]!;
    const rest = current.filter((_, index) => index !== from);
    for (let to = 0; to < current.length; to += 1) {
      if (to === from) continue;
      const candidate = [...rest];
      candidate.splice(to, 0, name);
      if (candidate.every((item, index) => item === next[index])) return { from, to };
    }
  }
  return null;
}

/** Layers-tab filmstrip: thumbnails to switch cards, one-card actions, rename. */
export function CardFilmstrip() {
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
  const data = projectData(project);
  const names = project.cards.map((item) => item.name);
  const onlyOne = project.cards.length <= 1;
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);

  // Reveal the active thumbnail in the horizontal strip without scrolling the outer panel.
  useEffect(() => {
    const node = itemRefs.current[activeIndex];
    const strip = node?.parentElement;
    if (!node || !strip) return;
    const left = node.offsetLeft;
    const right = left + node.offsetWidth;
    if (left < strip.scrollLeft) strip.scrollLeft = left;
    else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth;
  }, [activeIndex, project.id, project.cards.length]);

  return (
    <section className="flex flex-col gap-2 border-t border-border px-3 py-3" aria-label={t('left.cards')}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t('left.cards')}</h3>
        <span className="n-mono text-[10px] text-muted-foreground">{project.cards.length}</span>
      </div>
      <Reorder.Group
        axis="x"
        values={names}
        onReorder={(next) => {
          const move = reorderNames(project.cards, next);
          if (move) reorderCards(move.from, move.to);
        }}
        className="n-scroll relative flex gap-2 overflow-x-auto pb-1"
        aria-label={t('topbar.cardChips')}
      >
        {project.cards.map((item, index) => {
          const active = index === activeIndex;
          return (
            <Reorder.Item
              key={item.name}
              value={item.name}
              ref={(node: HTMLLIElement | null) => {
                itemRefs.current[index] = node;
              }}
              tabIndex={-1}
              className="w-32 shrink-0 list-none"
              whileDrag={{ scale: 1.04, zIndex: 20 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            >
              <button
                type="button"
                onClick={() => setActiveCard(index)}
                aria-current={active ? 'true' : undefined}
                aria-label={item.name}
                className={cn(
                  'flex w-full flex-col gap-1 rounded-xl border p-1.5 text-left transition-colors outline-none',
                  'focus-visible:ring-2 focus-visible:ring-ring',
                  active ? 'border-primary/70 bg-primary/10' : 'border-border bg-card/50 hover:border-primary/40',
                )}
              >
                <TemplateThumb
                  doc={item}
                  data={data}
                  theme={projectThemeConfig(project, previewTheme)}
                  className="rounded-md border-border/60"
                />
                <span className={cn('truncate px-0.5 text-[11px] font-medium', active ? 'text-foreground' : 'text-muted-foreground')}>
                  {item.name}
                </span>
              </button>
            </Reorder.Item>
          );
        })}
      </Reorder.Group>
      <Input
        label={t('left.cardName')}
        value={card.name}
        onChange={(value) => updateCardSettings({ name: value }, `card-name:${card.name}`)}
        aria-label={t('left.renameCard')}
        classNames={{ root: 'gap-1', label: 'px-0.5 text-[11px] text-muted-foreground', field: 'h-9 rounded-lg' }}
      />
      <div className="flex items-center gap-1">
        <IconButton label={t('left.addBlankCard')} tooltip={t('left.addBlankCard')} size="sm" onClick={() => addBlankCard()}>
          <Plus className="size-4" aria-hidden="true" />
        </IconButton>
        <IconButton label={t('left.duplicateCard')} tooltip={t('left.duplicateCard')} size="sm" onClick={() => duplicateCard()}>
          <Copy className="size-4" aria-hidden="true" />
        </IconButton>
        <IconButton
          label={t('left.deleteCard')}
          tooltip={t('left.deleteCard')}
          size="sm"
          tone="danger"
          disabled={onlyOne}
          onClick={() => deleteCard()}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </IconButton>
      </div>
    </section>
  );
}
