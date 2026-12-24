import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  LoaderCircle,
  ShieldCheck,
  Shuffle,
  Sparkles,
  User,
} from '@keyline-icons/react';
import { useMemo, useState } from 'react';
import {
  STARTER_CARD_SETS,
  STARTER_DENSITIES,
  STARTER_TEMPLATES,
  generateStarterProject,
  type GitHubSnapshot,
  type StarterCardSet,
  type StarterDensity,
  type StarterTemplate,
  type ThemeName,
} from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import {
  GitHubFetchError,
  fetchAvatarDataUrl,
  getGitHubToken,
  isValidGitHubUsername,
  loadGitHubSnapshot,
  normalizeUsername,
  sampleGitHubResult,
  setGitHubToken,
  type GitHubErrorCode,
  type GitHubLoadResult,
} from '@/lib/github';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { showToast } from '../feedback';
import { activeProjectOf, useEditorStore } from '../store';
import { TemplateThumb } from './TemplateThumb';

type Step = 1 | 2 | 3;

const TEMPLATE_META: Record<StarterTemplate, { labelKey: string; hintKey: string }> = {
  starter: { labelKey: 'starter.templateStarter', hintKey: 'starter.templateStarterHint' },
  portrait: { labelKey: 'starter.templatePortrait', hintKey: 'starter.templatePortraitHint' },
  editorial: { labelKey: 'starter.templateEditorial', hintKey: 'starter.templateEditorialHint' },
};

const CARD_SET_META: Record<StarterCardSet, { labelKey: string; hintKey: string }> = {
  compact: { labelKey: 'starter.setCompact', hintKey: 'starter.setCompactHint' },
  essential: { labelKey: 'starter.setEssential', hintKey: 'starter.setEssentialHint' },
  full: { labelKey: 'starter.setFull', hintKey: 'starter.setFullHint' },
};

function starterProjectName(snapshot: GitHubSnapshot): string {
  const name = snapshot.user.name?.trim();
  return name ? `${name} starter` : `@${snapshot.user.login} starter`;
}

export function StarterDialogContent() {
  const { t } = useI18n();
  const activeProject = useEditorStore(activeProjectOf);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const createProjectFromStarter = useEditorStore((state) => state.createProjectFromStarter);
  const setModal = useEditorStore((state) => state.setModal);

  const [step, setStep] = useState<Step>(1);
  const [handle, setHandle] = useState(() => {
    if (typeof window === 'undefined') return '';
    const raw = new URLSearchParams(window.location.search).get('starter');
    if (!raw || raw === '1') return '';
    return normalizeUsername(raw);
  });
  const [token, setToken] = useState(() => getGitHubToken());
  const [rememberToken, setRememberToken] = useState(() => {
    try {
      return typeof sessionStorage !== 'undefined' && Boolean(sessionStorage.getItem('nocturne.github.token.v1'));
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<GitHubErrorCode | null>(null);
  const [result, setResult] = useState<GitHubLoadResult | null>(null);

  const [template, setTemplate] = useState<StarterTemplate>('starter');
  const [theme, setTheme] = useState<ThemeName>(previewTheme === 'paper' ? 'paper' : 'dusk');
  const [cardSet, setCardSet] = useState<StarterCardSet>('essential');
  const [density, setDensity] = useState<StarterDensity>('comfortable');
  const [seed, setSeed] = useState(() => Math.max(1, Math.trunc(activeProject.remixSeed || 1)));
  const [projectName, setProjectName] = useState('');

  const snapshot = result?.snapshot ?? null;

  const previewProject = useMemo(() => {
    if (!snapshot) return null;
    return generateStarterProject(snapshot, { theme, density, cardSet, template, seed });
  }, [snapshot, theme, density, cardSet, template, seed]);

  const templatePreviews = useMemo(() => {
    if (!snapshot) return [];
    return STARTER_TEMPLATES.map((candidate) => {
      const generated = generateStarterProject(snapshot, {
        theme,
        density: 'comfortable',
        cardSet: 'compact',
        template: candidate,
        seed,
      });
      return { template: candidate, doc: generated.cards[0]! };
    });
  }, [snapshot, theme, seed]);

  const errorMessage = useMemo(() => {
    if (!error) return '';
    const keys: Record<GitHubErrorCode, string> = {
      invalid: 'starter.invalidHandle',
      not_found: 'starter.errorNotFound',
      rate_limit: 'starter.errorRateLimit',
      auth: 'starter.errorAuth',
      network: 'starter.errorNetwork',
    };
    return t(keys[error]);
  }, [error, t]);

  const onContinue = async () => {
    const username = normalizeUsername(handle);
    if (!isValidGitHubUsername(username)) {
      setError('invalid');
      playSound('error');
      return;
    }
    setLoading(true);
    setError(null);
    setGitHubToken(token, rememberToken);
    try {
      const loaded = await loadGitHubSnapshot(username, { token: token.trim() });
      setResult(loaded);
      setProjectName(starterProjectName(loaded.snapshot));
      setStep(2);
      playSound('success');
    } catch (caught) {
      const code = caught instanceof GitHubFetchError ? caught.code : 'network';
      setError(code);
      playSound('error');
    } finally {
      setLoading(false);
    }
  };

  const onUseSample = () => {
    const sample = sampleGitHubResult(handle);
    setResult(sample);
    setProjectName(starterProjectName(sample.snapshot));
    setError(null);
    setStep(2);
    playSound('success');
  };

  const onCreate = async () => {
    if (!result) return;
    setCreating(true);
    try {
      let avatarDataUrl: string | undefined;
      if (template === 'portrait' && result.snapshot.user.avatarUrl) {
        avatarDataUrl = await fetchAvatarDataUrl(result.snapshot.user.avatarUrl);
      }
      const count = previewProject?.cards.length ?? 0;
      createProjectFromStarter({
        username: result.username,
        snapshot: result.snapshot,
        template,
        theme,
        density,
        cardSet,
        seed,
        ...(avatarDataUrl ? { avatarDataUrl } : {}),
        ...(projectName.trim() ? { name: projectName.trim() } : {}),
      });
      showToast(t('starter.created', { count }), 'success');
      playSound('success');
      setModal(null);
    } catch {
      showToast(t('common.error'), 'error');
      playSound('error');
    } finally {
      setCreating(false);
    }
  };

  const steps: Array<{ id: Step; label: string }> = [
    { id: 1, label: t('starter.stepConnect') },
    { id: 2, label: t('starter.stepDesign') },
    { id: 3, label: t('starter.stepCreate') },
  ];

  return (
    <div className="flex flex-col gap-4" data-testid="starter-dialog">
      <ol className="grid grid-cols-3 gap-2" aria-label={t('starter.ariaStep')} data-testid="starter-checklist">
        {steps.map((item) => {
          const state = item.id < step ? 'done' : item.id === step ? 'current' : 'upcoming';
          return (
            <li
              key={item.id}
              data-testid={`starter-checklist-${item.id}`}
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
              className={cn(
                'flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium sm:gap-2 sm:px-2.5 sm:py-2',
                state === 'current' && 'border-primary/60 bg-primary/10 text-foreground',
                state === 'done' && 'border-border bg-background/50 text-muted-foreground',
                state === 'upcoming' && 'border-border/60 bg-background/30 text-muted-foreground/70',
              )}
            >
              <span
                className={cn(
                  'grid size-4 shrink-0 place-items-center rounded-full border text-[9px] sm:size-5 sm:text-[10px]',
                  state === 'done' && 'border-primary bg-primary text-primary-foreground',
                  state === 'current' && 'border-primary text-primary',
                  state === 'upcoming' && 'border-border',
                )}
              >
                {state === 'done' ? (
                  <Check className="size-2.5 sm:size-3" aria-hidden="true" />
                ) : item.id === 1 ? (
                  <User className="size-2.5 sm:size-3" aria-hidden="true" />
                ) : item.id === 2 ? (
                  <Sparkles className="size-2.5 sm:size-3" aria-hidden="true" />
                ) : (
                  '3'
                )}
              </span>
              <span className="truncate">{item.label}</span>
            </li>
          );
        })}
      </ol>

      {step === 1 ? (
        <div className="flex flex-col gap-3" data-testid="starter-step-1">
          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void onContinue();
            }}
          >
            <Input
              label={t('starter.handle')}
              value={handle}
              onChange={(value) => {
                setHandle(value);
                if (error) setError(null);
              }}
              placeholder={t('starter.handlePlaceholder')}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              leftIcon={<User className="size-4" aria-hidden="true" />}
              error={error === 'invalid' ? errorMessage : undefined}
              disabled={loading}
              data-testid="starter-handle"
              classNames={{ field: 'h-10 rounded-xl', input: 'text-sm' }}
            />
            <Input
              label={t('starter.token')}
              value={token}
              onChange={(value) => setToken(value)}
              placeholder={t('starter.tokenPlaceholder')}
              type="password"
              autoComplete="off"
              spellCheck={false}
              leftIcon={<ShieldCheck className="size-4" aria-hidden="true" />}
              disabled={loading}
              data-testid="starter-token"
              classNames={{ field: 'h-10 rounded-xl', input: 'n-mono text-xs' }}
            />
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/50 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-muted-foreground">{t('starter.tokenHint')}</p>
              <div className="flex shrink-0 items-center gap-2">
                <span className="whitespace-nowrap text-[11px] text-muted-foreground">{t('starter.tokenRemember')}</span>
                <Switch
                  checked={rememberToken}
                  onCheckedChange={(checked) => {
                    setRememberToken(checked);
                    playSound(checked ? 'toggleOn' : 'toggleOff');
                  }}
                  ariaLabel={t('starter.tokenRemember')}
                />
              </div>
            </div>

            {error && error !== 'invalid' ? (
              <div
                role="alert"
                data-testid="starter-error"
                className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/5 px-3 py-2 text-xs text-destructive"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                className="h-10 flex-1"
                disabled={loading || !handle.trim()}
                data-testid="starter-continue"
              >
                {loading ? (
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowRight className="size-4" aria-hidden="true" />
                )}
                {loading ? t('starter.loadingProfile') : t('starter.continue')}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10"
                disabled={loading}
                onClick={onUseSample}
                data-testid="starter-sample"
              >
                {t('starter.useSample')}
              </Button>
            </div>
          </form>
          <p className="text-[11px] leading-relaxed text-muted-foreground">{t('starter.privacyNote')}</p>
        </div>
      ) : null}

      {step === 2 && result && snapshot ? (
        <div className="flex flex-col gap-4" data-testid="starter-step-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/50 px-3 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                <User className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{snapshot.user.name || snapshot.user.login}</p>
                <p className="n-mono truncate text-[11px] text-muted-foreground">
                  @{result.username} · {t('starter.repoCount', { count: snapshot.repos.length })}
                </p>
              </div>
            </div>
            <span
              className={cn(
                'n-mono shrink-0 rounded-full border px-2 py-0.5 text-[10px]',
                result.contributionsAreSample
                  ? 'border-border bg-card text-muted-foreground'
                  : 'border-primary/50 bg-primary/10 text-primary',
              )}
              data-testid="starter-contributions-badge"
            >
              {result.contributionsAreSample ? t('starter.sampleBadge') : t('starter.liveBadge')}
            </span>
          </div>

          {result.fromCache ? (
            <p className="text-[11px] text-muted-foreground">
              {result.stale ? t('starter.staleNotice') : t('starter.cachedNotice')}
            </p>
          ) : null}
          {result.contributionsAreSample ? (
            <p className="rounded-lg border border-border bg-card/60 px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
              {t('starter.sampleNotice')}
            </p>
          ) : null}

          <section className="flex flex-col gap-2" aria-label={t('starter.template')}>
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{t('starter.template')}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t('starter.template')}>
              {templatePreviews.map(({ template: candidate, doc }) => {
                const selected = template === candidate;
                const meta = TEMPLATE_META[candidate];
                return (
                  <button
                    key={candidate}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`starter-template-${candidate}`}
                    onClick={() => {
                      setTemplate(candidate);
                      playSound('select');
                    }}
                    className={cn(
                      'flex flex-col gap-1.5 rounded-xl border p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                      selected ? 'border-primary bg-primary/10' : 'border-border bg-card/50 hover:border-primary/40',
                    )}
                  >
                    <TemplateThumb doc={doc} data={{ github: snapshot }} theme={theme} className="border-border/60" />
                    <span className="text-xs font-semibold text-foreground">{t(meta.labelKey)}</span>
                    <span className="text-[10px] leading-snug text-muted-foreground">{t(meta.hintKey)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <section className="flex flex-col gap-2" aria-label={t('starter.theme')}>
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{t('starter.theme')}</h3>
              <Tabs
                value={theme}
                onValueChange={(value) => {
                  if (value === 'dusk' || value === 'paper') {
                    setTheme(value);
                    playSound('toggleOn');
                  }
                }}
                variant="segment"
              >
                <TabsList className="h-9 w-full">
                  <TabsTrigger value="dusk" data-testid="starter-theme-dusk">
                    {t('topbar.themeDusk')}
                  </TabsTrigger>
                  <TabsTrigger value="paper" data-testid="starter-theme-paper">
                    {t('topbar.themePaper')}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </section>

            <section className="flex flex-col gap-2" aria-label={t('starter.density')}>
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{t('starter.density')}</h3>
              <Tabs
                value={density}
                onValueChange={(value) => {
                  if (value === 'compact' || value === 'comfortable') {
                    setDensity(value);
                    playSound('select');
                  }
                }}
                variant="segment"
              >
                <TabsList className="h-9 w-full">
                  <TabsTrigger value="compact" data-testid="starter-density-compact">
                    {t('starter.densityCompact')}
                  </TabsTrigger>
                  <TabsTrigger value="comfortable" data-testid="starter-density-comfortable">
                    {t('starter.densityComfortable')}
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </section>
          </div>

          <section className="flex flex-col gap-2" aria-label={t('starter.cardSet')}>
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{t('starter.cardSet')}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t('starter.cardSet')}>
              {STARTER_CARD_SETS.map((set) => {
                const selected = cardSet === set;
                const meta = CARD_SET_META[set];
                return (
                  <button
                    key={set}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`starter-set-${set}`}
                    onClick={() => {
                      setCardSet(set);
                      playSound('select');
                    }}
                    className={cn(
                      'flex flex-col gap-0.5 rounded-xl border px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
                      selected ? 'border-primary bg-primary/10' : 'border-border bg-card/50 hover:border-primary/40',
                    )}
                  >
                    <span className="text-xs font-semibold text-foreground">{t(meta.labelKey)}</span>
                    <span className="text-[10px] text-muted-foreground">{t(meta.hintKey)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={t('starter.projectName')}
              value={projectName}
              onChange={setProjectName}
              placeholder={starterProjectName(snapshot)}
              classNames={{ field: 'h-10 rounded-xl', input: 'text-sm' }}
            />
            <div className="flex flex-col justify-end">
              <span className="mb-1 block px-0.5 text-[11px] text-muted-foreground">{t('starter.variant')}</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  aria-label={t('starter.variant')}
                  data-testid="starter-seed"
                  min={1}
                  max={9999}
                  value={seed}
                  onChange={(event) => {
                    const next = Number(event.currentTarget.value);
                    setSeed(Number.isFinite(next) ? Math.min(9999, Math.max(1, Math.trunc(next))) : 1);
                  }}
                  className="n-mono h-10 w-24 rounded-xl border border-input bg-card px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10"
                  onClick={() => {
                    setSeed((current) => (current >= 9999 ? 1 : current + 1));
                    playSound('tick');
                  }}
                  data-testid="starter-shuffle"
                >
                  <Shuffle className="size-4" aria-hidden="true" />
                  {t('starter.shuffle')}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10"
              onClick={() => {
                setStep(1);
                playSound('open');
              }}
              data-testid="starter-back"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {t('starter.changeProfile')}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="ml-auto h-10"
              onClick={() => {
                setStep(3);
                playSound('open');
              }}
              data-testid="starter-next"
            >
              {t('starter.review')}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      {step === 3 && result && snapshot && previewProject ? (
        <div className="flex flex-col gap-4" data-testid="starter-step-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{t('starter.review')}</h3>
              <dl className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{t('starter.handle')}</dt>
                  <dd className="n-mono mt-0.5 truncate text-foreground">@{result.username}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{t('starter.template')}</dt>
                  <dd className="mt-0.5 truncate text-foreground">{t(TEMPLATE_META[template].labelKey)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{t('starter.cardSet')}</dt>
                  <dd className="mt-0.5 truncate text-foreground">
                    {t(CARD_SET_META[cardSet].labelKey)} · {t(`starter.density${density === 'compact' ? 'Compact' : 'Comfortable'}`)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{t('starter.theme')}</dt>
                  <dd className="mt-0.5 truncate text-foreground">
                    {t(theme === 'dusk' ? 'topbar.themeDusk' : 'topbar.themePaper')} · {t('starter.variantShort', { seed })}
                  </dd>
                </div>
              </dl>
              <p className="rounded-lg border border-border bg-card/60 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                {t('starter.reviewSummary', { count: previewProject.cards.length, cards: previewProject.cards.map((card) => card.name).slice(0, 4).join(', ') })}
              </p>
              {template === 'portrait' ? (
                <p className="text-[11px] leading-relaxed text-muted-foreground">{t('starter.avatarNote')}</p>
              ) : null}
              {result.contributionsAreSample ? (
                <p className="text-[11px] leading-relaxed text-muted-foreground">{t('starter.sampleNotice')}</p>
              ) : null}
            </div>
            <div className="rounded-xl border border-border bg-background/50 p-2">
              <TemplateThumb
                doc={previewProject.cards[0]!}
                data={{ github: snapshot }}
                theme={theme}
                className="border-border/60"
              />
              <p className="mt-1.5 truncate text-center text-[10px] text-muted-foreground">
                {previewProject.name} · {t('starter.cardCount', { count: previewProject.cards.length })}
              </p>
            </div>
          </div>

          <Input
            label={t('starter.projectName')}
            value={projectName}
            onChange={setProjectName}
            placeholder={starterProjectName(snapshot)}
            classNames={{ field: 'h-10 rounded-xl', input: 'text-sm' }}
          />

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-10"
              disabled={creating}
              onClick={() => {
                setStep(2);
                playSound('open');
              }}
              data-testid="starter-back-to-options"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {t('common.back')}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="ml-auto h-10"
              disabled={creating}
              onClick={() => void onCreate()}
              data-testid="starter-create"
            >
              {creating ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="size-4" aria-hidden="true" />
              )}
              {creating ? t('starter.creating') : t('starter.create')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
