import { ArrowRight, BookOpen } from '@keyline-icons/react';
import { Magnetic, MagneticButton } from '@/components/ui/magnetic';
import { ScrollReveal } from '@/components/ui/scroll';
import { TextReveal } from '@/components/ui/text-motion';

export interface LandingCtaLabels {
  title: string;
  body: string;
  open: string;
  docs: string;
  start: string;
}

export function LandingCta({ labels, base }: { labels: LandingCtaLabels; base: string }) {
  const editorHref = `${base}editor/`;
  return (
    <ScrollReveal y={20} blur={6}>
      <section className="relative overflow-hidden rounded-[1.75rem] border border-border bg-card/60 px-6 py-10 sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 left-1/4 size-72 rounded-full bg-[var(--nocturne-lilac)]/10 blur-3xl"
        />
        <div className="relative flex max-w-2xl flex-col gap-4">
          <TextReveal
            as="h2"
            text={labels.title}
            split="word"
            whileInView
            blur={0}
            yOffset="20%"
            className="n-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
          />
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{labels.body}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <MagneticButton
              variant="primary"
              size="lg"
              className="h-12 px-6"
              onClick={() => window.location.assign(`${editorHref}?starter=1`)}
            >
              {labels.start}
              <ArrowRight className="size-4" aria-hidden="true" />
            </MagneticButton>
            <Magnetic strength={0.2}>
              <a
                href={editorHref}
                className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-background/60 px-5 text-sm font-medium text-foreground outline-none transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring"
              >
                {labels.open}
              </a>
            </Magnetic>
            <a
              href={`${base}docs/`}
              className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BookOpen className="size-4" aria-hidden="true" />
              {labels.docs}
            </a>
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}
