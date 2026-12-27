import { Braces, Database, Palette, Timer } from '@keyline-icons/react';
import type { IconComponent } from '@/lib/icons';
import { ScrollProgress, ScrollReveal } from '@/components/ui/scroll';
import { TextShimmer } from '@/components/ui/text-motion';
import { LandingStatValue } from './LandingStatValue';

export interface FeatureItem {
  id: string;
  title: string;
  body: string;
}

export interface LandingFeaturesProps {
  eyebrow: string;
  title: string;
  hint: string;
  stats: Array<{ value: string; label: string }>;
  items: FeatureItem[];
}

const ICONS: Record<string, IconComponent> = {
  data: Database,
  timeline: Timer,
  theme: Palette,
  export: Braces,
};

export function LandingFeatures({ eyebrow, title, hint, stats, items }: LandingFeaturesProps) {
  return (
    <div className="flex flex-col gap-10">
      <ScrollProgress className="bg-primary" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map((stat, index) => (
          <ScrollReveal key={stat.label} delay={index * 0.06} y={12} blur={4} className="n-stat-reveal">
            <div className="flex items-baseline gap-3 rounded-2xl border border-border bg-card/50 px-5 py-4" data-testid="landing-stat">
              <LandingStatValue value={stat.value} delay={index * 0.06} />
              <span className="text-xs uppercase tracking-[0.12em] text-foreground/80" data-testid="landing-stat-label">
                {stat.label}
              </span>
            </div>
          </ScrollReveal>
        ))}
      </div>

      <div className="flex max-w-2xl flex-col gap-3">
        <p className="n-mono text-[11px] font-medium uppercase tracking-[0.22em] text-primary">{eyebrow}</p>
        <TextShimmer as="h2" className="n-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {title}
        </TextShimmer>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{hint}</p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {items.map((item, index) => {
          const Icon = ICONS[item.id] ?? Database;
          return (
            <ScrollReveal key={item.id} delay={index * 0.07} y={18} blur={6}>
              <article className="flex h-full flex-col gap-3 rounded-2xl border border-border bg-card/55 p-5 transition-colors hover:border-primary/35">
                <span className="grid size-10 place-items-center rounded-xl border border-border bg-background/60 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </article>
            </ScrollReveal>
          );
        })}
      </div>
    </div>
  );
}
