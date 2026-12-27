import { ArrowRight, Shapes } from '@keyline-icons/react';
import { AnimatePresence, motion, useIsPresent, useReducedMotion, type Variants } from 'motion/react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  createRepoDocs,
  FIXTURE_SNAPSHOT,
  renderCard,
  TEMPLATES,
  type CardDoc,
} from '@nocturne/core';
import { Pagination } from '@/components/ui/pagination';
import { ScrollReveal } from '@/components/ui/scroll';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TextCascade } from '@/components/ui/text-motion';
import { WaveReveal } from '@/components/ui/wave-reveal';
import { EASE_OUT } from '@/lib/ease';
import { cn } from '@/lib/utils';

export interface GalleryLabels {
  eyebrow: string;
  title: string;
  hint: string;
  themeLabel: string;
  open: string;
  count: string;
  repoSlot: string;
  by: string;
  themeDusk: string;
  themePaper: string;
  templates: Record<string, string>;
  categories: Record<string, string>;
  pagination: Record<string, string>;
}

export interface CommunityGalleryEntry {
  slug: string;
  title: string;
  description: string;
  author: string;
  license: string;
  category: string;
  templateId: string;
  href?: string;
  doc: CardDoc;
}

export interface LandingGalleryProps {
  base: string;
  labels: GalleryLabels;
  community?: CommunityGalleryEntry[];
}

interface GalleryEntry {
  id: string;
  category: string;
  label: string;
  templateId: string;
  doc: CardDoc;
  href?: string;
  author?: string;
}

const PAGE_SIZE = 6;
const CATEGORY_IDS = ['all', 'profile', 'tiles', 'stats', 'repos', 'titles', 'utility'] as const;
const WAVE_COLORS = ['#8085C9', '#A9ADE0', '#474A7C', '#262644'];
const PREVIEW_ASPECT_RATIO = 880 / 432;

const GRID_VARIANTS: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
  exit: { opacity: 0, transition: { duration: 0.14, ease: EASE_OUT } },
};

const CARD_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_OUT } },
};

function buildEntries(labels: GalleryLabels, community: CommunityGalleryEntry[] = []): GalleryEntry[] {
  const entries: GalleryEntry[] = community.map((entry) => ({
    id: `community-${entry.slug}`,
    category: entry.category,
    label: entry.title,
    templateId: entry.templateId,
    doc: entry.doc,
    ...(entry.href ? { href: entry.href } : {}),
    author: entry.author,
  }));
  for (const entry of TEMPLATES) {
    if (entry.id === 'starter-profile') continue;
    const doc = entry.build()[0];
    if (!doc) continue;
    entries.push({
      id: entry.id,
      category: entry.category,
      label: labels.templates[entry.id] ?? entry.name,
      templateId: entry.id,
      doc,
    });
  }
  // The core repo builder produces six repo slots. The editor template picker
  // opens slot one; the landing gallery shows all six so every card template
  // in packages/core/templates is represented.
  const repoDocs = createRepoDocs();
  for (let index = 1; index < repoDocs.length; index += 1) {
    const doc = repoDocs[index]!;
    entries.push({
      id: `repo-slot-${index + 1}`,
      category: 'repos',
      label: labels.repoSlot.replace('{index}', String(index + 1)),
      templateId: 'repo-data-analytics-core',
      doc,
    });
  }
  return entries;
}

function GalleryGridLayer({
  entries,
  theme,
  base,
  labels,
  animate,
  enhanced,
  reduce,
}: {
  entries: GalleryEntry[];
  theme: 'dusk' | 'paper';
  base: string;
  labels: GalleryLabels;
  animate: boolean;
  enhanced: boolean;
  reduce: boolean;
}) {
  const present = useIsPresent();
  const rendered = useMemo(
    () =>
      entries.map((entry) => ({
        entry,
        // Cards narrower than the standard gallery frame are height-constrained,
        // so inset them to keep breathing room above and below the preview.
        inset: entry.doc.canvas.width / entry.doc.canvas.height < PREVIEW_ASPECT_RATIO,
        svg: enhanced
          ? renderCard(entry.doc, {
              themeOverride: theme,
              dataOverride: { github: FIXTURE_SNAPSHOT },
              fonts: 'system',
              static: !animate,
              idSalt: `landing-${entry.id}-${theme}`,
            })
          : '',
      })),
    [entries, theme, animate, enhanced],
  );
  const placeholders = Math.max(0, PAGE_SIZE - rendered.length);

  return (
    <motion.div
      variants={reduce ? undefined : GRID_VARIANTS}
      initial={reduce ? false : 'hidden'}
      animate={reduce ? undefined : 'show'}
      exit={reduce ? undefined : 'exit'}
      aria-hidden={present ? undefined : true}
      inert={!present}
      className={cn(
        'grid grid-cols-1 gap-4 [grid-area:1/1] sm:grid-cols-2 lg:grid-cols-3',
        !present && 'pointer-events-none',
      )}
    >
      {rendered.map(({ entry, inset, svg }) => (
        <motion.article
          key={entry.id}
          data-testid={`gallery-card-${entry.id}`}
          variants={reduce ? undefined : CARD_VARIANTS}
          className="group flex min-w-0 flex-col rounded-2xl border border-border bg-card/55 p-3 transition-colors hover:border-primary/40"
        >
          {enhanced ? (
            <div
              data-gallery-preview=""
              className={cn(
                'n-landing-card n-gallery-preview pointer-events-none w-full overflow-hidden rounded-xl border border-border/60 bg-background',
                inset && 'n-gallery-preview-inset',
              )}
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          ) : (
            <div
              data-gallery-preview=""
              className={cn(
                'n-landing-card n-gallery-preview pointer-events-none w-full rounded-xl border border-border/60 bg-background',
                inset && 'n-gallery-preview-inset',
              )}
              aria-hidden="true"
            />
          )}
          <div className="mt-3 flex h-10 items-end justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-foreground">{entry.label}</h3>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {labels.categories[entry.category] ?? entry.category}
                {entry.author ? ` · ${labels.by.replace('{author}', entry.author)}` : ''}
              </p>
            </div>
            <a
              href={entry.href ?? `${base}editor/?template=${encodeURIComponent(entry.templateId)}`}
              aria-label={`${labels.open}: ${entry.label}`}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-background/70 px-3 text-[11px] font-medium text-foreground outline-none transition-colors hover:border-primary/50 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
            >
              {labels.open}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </motion.article>
      ))}
      {Array.from({ length: placeholders }, (_, index) => (
        <div
          key={`gallery-placeholder-${index}`}
          aria-hidden="true"
          className="invisible flex min-w-0 flex-col rounded-2xl border border-border bg-card/55 p-3"
        >
          <div className="n-landing-card n-gallery-preview pointer-events-none w-full rounded-xl border border-border/60 bg-background" />
          <div className="mt-3 flex h-10 items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold">&nbsp;</div>
              <div className="mt-0.5 text-[11px]">&nbsp;</div>
            </div>
            <span className="inline-flex h-9 w-24 shrink-0" />
          </div>
        </div>
      ))}
    </motion.div>
  );
}

function GalleryGrid({
  entries,
  theme,
  base,
  labels,
  animate,
  enhanced,
}: {
  entries: GalleryEntry[];
  theme: 'dusk' | 'paper';
  base: string;
  labels: GalleryLabels;
  animate: boolean;
  enhanced: boolean;
}) {
  const reduce = useReducedMotion() ?? false;

  if (entries.length === 0) return null;

  const layerKey = entries.map((entry) => entry.id).join('|');

  return (
    <div className="grid" data-theme={theme}>
      <AnimatePresence initial={false}>
        <GalleryGridLayer
          key={layerKey}
          entries={entries}
          theme={theme}
          base={base}
          labels={labels}
          animate={animate}
          enhanced={enhanced}
          reduce={reduce}
        />
      </AnimatePresence>
    </div>
  );
}

export function LandingGallery({ base, labels, community = [] }: LandingGalleryProps) {
  const entries = useMemo(() => buildEntries(labels, community), [labels, community]);
  const [theme, setTheme] = useState<'dusk' | 'paper'>('dusk');
  const [category, setCategory] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [wavePoint, setWavePoint] = useState<{ x: number; y: number } | null>(null);
  const themeControlRef = useRef<HTMLElement | null>(null);
  const themePointerRef = useRef<{ x: number; y: number } | null>(null);
  const themeTriggerWave = {
    onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => {
      themePointerRef.current = { x: event.clientX, y: event.clientY };
    },
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => {
      themeControlRef.current = event.currentTarget;
      const pointer = event.detail > 0 ? themePointerRef.current : null;
      setWavePoint(pointer);
      themePointerRef.current = null;
    },
  };
  // Server-rendered previews stay static and single-theme. Once the island
  // hydrates in view, they switch to live playback and the wave transition.
  const [enhanced, setEnhanced] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setEnhanced(true), 250);
    return () => window.clearTimeout(timer);
  }, []);

  const filtered = useMemo(
    () => (category === 'all' ? entries : entries.filter((entry) => entry.category === category)),
    [entries, category],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const grid = (gridTheme: 'dusk' | 'paper') => (
    <GalleryGrid
      entries={visible}
      theme={gridTheme}
      base={base}
      labels={labels}
      animate={enhanced}
      enhanced={enhanced}
    />
  );

  return (
    <div className="flex flex-col gap-6" data-testid="landing-gallery">
      <ScrollReveal y={16} blur={5}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex max-w-2xl flex-col gap-3">
            <p className="n-mono flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] text-primary">
              <Shapes className="size-3.5" aria-hidden="true" />
              {labels.eyebrow}
            </p>
            <h2 className="n-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{labels.title}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{labels.hint}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[11px] text-muted-foreground">{labels.themeLabel}</span>
            <Tabs
              value={theme}
              onValueChange={(value) => {
                if (value === 'dusk' || value === 'paper') setTheme(value);
              }}
              variant="segment"
            >
              <TabsList className="h-9 pointer-coarse:h-11">
                <TabsTrigger
                  value="dusk"
                  data-testid="gallery-theme-dusk"
                  className="pointer-coarse:min-h-11"
                  {...themeTriggerWave}
                >
                  {labels.themeDusk}
                </TabsTrigger>
                <TabsTrigger
                  value="paper"
                  data-testid="gallery-theme-paper"
                  className="pointer-coarse:min-h-11"
                  {...themeTriggerWave}
                >
                  {labels.themePaper}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>
      </ScrollReveal>

      <div className="flex flex-col gap-4">
        <Tabs
          value={category}
          onValueChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
          variant="pill"
          className="min-w-0"
        >
          <TabsList className="w-full justify-start overflow-x-auto pointer-coarse:h-11">
            {CATEGORY_IDS.map((id) => (
              <TabsTrigger key={id} value={id} data-testid={`gallery-category-${id}`} className="pointer-coarse:min-h-11">
                {labels.categories[id] ?? id}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <p className="n-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground" data-testid="gallery-count">
          <TextCascade text={labels.count.replace('{count}', String(filtered.length))} />
        </p>

        {enhanced ? (
          // Keep the wave wrapper square: a corner radius larger than the cards
          // would clip the outer cards' rounded borders at the grid corners.
          <WaveReveal
            revealed={theme === 'paper'}
            type="vertical"
            duration={0.8}
            distortion={0}
            colors={WAVE_COLORS}
            clipSelector="[data-gallery-preview]"
            sourceRef={themeControlRef}
            sourcePoint={wavePoint}
            data-testid="gallery-wave"
            revealedContent={grid('paper')}
          >
            {grid('dusk')}
          </WaveReveal>
        ) : (
          grid(theme)
        )}

        <div
          aria-hidden={totalPages <= 1 ? true : undefined}
          inert={totalPages <= 1}
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3',
            totalPages <= 1 && 'invisible',
          )}
        >
          <span className="n-mono text-[11px] text-muted-foreground">
            {safePage} / {totalPages}
          </span>
          {totalPages > 1 ? (
            <Pagination
              totalPages={totalPages}
              page={safePage}
              onPageChange={(next) => setPage(next)}
              labels={labels.pagination}
            />
          ) : (
            <span aria-hidden="true" className="h-8 w-9 sm:h-9" />
          )}
        </div>
      </div>
    </div>
  );
}
