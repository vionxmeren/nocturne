import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleAlert,
  Code,
  Copy,
  Download,
  FileText,
  Frame,
  GitPullRequest,
  Info,
  Layers,
  LoaderCircle,
  Moon,
  Package,
  Share2,
  ShieldCheck,
  Sun,
  TriangleAlert,
  Upload,
} from '@keyline-icons/react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  DEFAULT_OUT_DIR,
  DEFAULT_PR_BRANCH,
  type CardsActionMode,
  type ThemeName,
} from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import type { IconComponent } from '@/lib/icons';
import { copyText } from '@/lib/clipboard';
import { downloadBytes, downloadTextFile } from '@/lib/download';
import {
  buildProjectFiles,
  buildReadmeSnippet,
  formatBytes,
  isValidBranchName,
  normalizeOutDir,
  renderCardFiles,
  renderCardPng,
  renderProjectCardSvg,
  themesForChoice,
  zipFiles,
  WORKFLOW_PATH,
  type ExportFontsChoice,
  type ExportMode,
  type ExportThemeChoice,
  type PublishSettings,
  type ReadmeWidth,
} from '@/lib/export';
import { buildShareLink } from '@/lib/share';
import { slugifyFilePart } from '@/lib/slug';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { showToast } from '../feedback';
import { activeProjectOf, useEditorStore } from '../store';

type ExportTab = 'cards' | 'project' | 'share';

const sectionTitle = 'text-sm font-semibold leading-5 text-foreground';
const sectionHint = 'text-xs leading-relaxed text-muted-foreground';
const panelClass =
  'flex min-w-0 flex-col gap-3 rounded-2xl border border-border/70 bg-background/40 p-3.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]';
const eyebrowClass =
  'flex min-w-0 items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground';
const fieldLabelClass = 'px-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground';
const fieldClass = 'h-9 rounded-lg border-border/80 bg-card/50 pointer-coarse:h-12';
const codeBlock = 'n-mono n-scroll block max-h-48 w-full max-w-full overflow-auto rounded-b-xl bg-background/60 p-3 text-[11px] leading-relaxed text-foreground';

function FieldEyebrow({ icon: Icon, children, hint }: { icon?: IconComponent; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      <span className={eyebrowClass}>
        {Icon ? <Icon className="size-3 shrink-0 text-[color:var(--nocturne-lilac)]" aria-hidden="true" /> : <span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-primary/80" />}
        <span className="truncate">{children}</span>
      </span>
      {hint ? <span className="shrink-0">{hint}</span> : null}
    </div>
  );
}

function PanelHeader({
  icon,
  title,
  hint,
  aside,
  id,
}: {
  icon: IconComponent;
  title: string;
  hint?: string;
  aside?: ReactNode;
  id?: string;
}) {
  const Icon = icon;
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-xl border border-primary/30 bg-primary/15 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]"
        >
          <Icon className="size-4" />
        </span>
        <div className="min-w-0">
          <h3 id={id} className={sectionTitle}>
            {title}
          </h3>
          {hint ? <p className={cn('mt-0.5', sectionHint)}>{hint}</p> : null}
        </div>
      </div>
      {aside ? <div className="flex shrink-0 items-center gap-1.5">{aside}</div> : null}
    </div>
  );
}

function ChoiceRow({
  value,
  onChange,
  options,
  ariaLabel,
  testId,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  ariaLabel: string;
  testId?: string;
}) {
  return (
    <div data-testid={testId}>
      <Tabs value={value} onValueChange={onChange} variant="segment" className="max-w-full">
        <TabsList className="n-scroll h-9 max-w-full justify-start overflow-x-auto pointer-coarse:h-11">
          {options.map((option) => (
            <TabsTrigger key={option.value} value={option.value} className="text-[11px] pointer-coarse:min-h-11 pointer-coarse:px-3">
              {option.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}

function FileRow({
  path,
  detail,
  kind,
  testId,
  onDownload,
  downloadLabel,
}: {
  path: string;
  detail?: string;
  kind: 'svg' | 'config' | 'workflow' | 'project';
  testId?: string;
  onDownload?: () => void;
  downloadLabel?: string;
}) {
  const Icon = kind === 'svg' ? Frame : FileText;
  return (
    <li className="flex items-center justify-between gap-2.5 rounded-xl border border-border/70 bg-background/40 px-2.5 py-1.5 transition-colors hover:border-primary/30 hover:bg-card/50">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            'grid size-6 shrink-0 place-items-center rounded-lg border shadow-[inset_0_1px_0_rgba(221,221,245,0.05)]',
            kind === 'svg'
              ? 'border-primary/30 bg-primary/10 text-[color:var(--nocturne-lilac)]'
              : 'border-border/70 bg-card/70 text-muted-foreground',
          )}
        >
          <Icon className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="n-mono truncate text-[11px] text-foreground" data-testid={testId ? `${testId}-path` : undefined}>
            {path}
          </p>
          {detail ? <p className="truncate text-[10px] text-muted-foreground">{detail}</p> : null}
        </div>
      </div>
      {onDownload ? (
        <Button
          variant="ghost"
          size="sm"
          className="size-7 shrink-0 rounded-lg border border-border/70 bg-card/50 p-0 text-muted-foreground hover:border-primary/45 hover:text-foreground pointer-coarse:size-11"
          aria-label={downloadLabel}
          title={downloadLabel}
          onClick={onDownload}
        >
          <Download className="size-3.5" aria-hidden="true" />
        </Button>
      ) : null}
    </li>
  );
}

function CodePanel({
  label,
  testId,
  children,
  defaultOpen = false,
  trailing,
}: {
  label: string;
  testId?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  trailing?: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group min-w-0 max-w-full overflow-hidden rounded-xl border border-border/70 bg-background/40">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden="true"
          className="grid size-5 shrink-0 place-items-center rounded-md border border-border/70 bg-card/70"
        >
          <Code className="size-3" />
        </span>
        <span className="n-mono min-w-0 flex-1 truncate text-foreground/90">{label}</span>
        {trailing}
        <ChevronDown className="size-3.5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      {children}
    </details>
  );
}

export function ExportDialogContent() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const previewTheme = useEditorStore((state) => state.previewTheme);
  const setModal = useEditorStore((state) => state.setModal);
  const cardCount = project.cards.length;

  const [tab, setTab] = useState<ExportTab>('cards');
  const [scope, setScope] = useState('all');
  const [themes, setThemes] = useState<ExportThemeChoice>('both');
  const [mode, setMode] = useState<ExportMode>('animated');
  const [fonts, setFonts] = useState<ExportFontsChoice>('card');
  const [width, setWidth] = useState<ReadmeWidth>('100%');
  const [outDir, setOutDir] = useState(DEFAULT_OUT_DIR);
  const [actionMode, setActionMode] = useState<CardsActionMode>('pr');
  const [baseBranch, setBaseBranch] = useState('development');
  const [headBranch, setHeadBranch] = useState(DEFAULT_PR_BRANCH);
  const [busy, setBusy] = useState<'png' | null>(null);
  const [snippetCopied, setSnippetCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const snippetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const linkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (snippetTimer.current) clearTimeout(snippetTimer.current);
      if (linkTimer.current) clearTimeout(linkTimer.current);
    };
  }, []);

  useEffect(() => {
    if (scope !== 'all' && Number(scope) >= cardCount) setScope('all');
  }, [cardCount, scope]);

  const cardIndexes = useMemo(() => {
    if (scope === 'all') return project.cards.map((_, index) => index);
    const index = Number(scope);
    return Number.isInteger(index) && index >= 0 && index < project.cards.length ? [index] : [];
  }, [project.cards, scope]);

  const outDirInvalid = outDir
    .split(/[\\/]/)
    .some((part) => part === '..') || outDir.startsWith('/') || outDir.startsWith('\\');
  const normalizedOutDir = normalizeOutDir(outDir);
  const exportOptions = { themes, mode, fonts };
  const previewThemeResolved: ThemeName = themesForChoice(themes).includes(previewTheme)
    ? previewTheme
    : (themesForChoice(themes)[0] ?? 'dusk');
  const previewCardIndex = cardIndexes[0] ?? 0;
  const previewCard = project.cards[previewCardIndex];
  const previewSvg = useMemo(() => {
    if (!previewCard) return '';
    return renderProjectCardSvg(project, previewCard, previewThemeResolved, { mode, fonts });
  }, [fonts, mode, previewCard, previewThemeResolved, project]);

  const snippet = useMemo(
    () => buildReadmeSnippet(project, cardIndexes, { themes }, width, normalizedOutDir),
    [cardIndexes, normalizedOutDir, project, themes, width],
  );

  const branchInvalid = actionMode === 'direct'
    ? !isValidBranchName(baseBranch)
    : !isValidBranchName(baseBranch) || !isValidBranchName(headBranch) || baseBranch.trim() === headBranch.trim();

  const publishSettings: PublishSettings = useMemo(
    () => ({ mode: actionMode, base: baseBranch.trim(), branch: headBranch.trim(), outDir: normalizedOutDir }),
    [actionMode, baseBranch, headBranch, normalizedOutDir],
  );

  const projectFiles = useMemo(() => {
    if (branchInvalid || outDirInvalid) return [];
    return buildProjectFiles(project, publishSettings);
  }, [branchInvalid, outDirInvalid, project, publishSettings]);

  const totalBytes = useMemo(
    () => projectFiles.reduce((sum, file) => sum + new TextEncoder().encode(file.content).byteLength, 0),
    [projectFiles],
  );
  const configFile = projectFiles.find((file) => file.kind === 'config');
  const workflowFile = projectFiles.find((file) => file.kind === 'workflow');
  const backupFile = projectFiles.find((file) => file.kind === 'project');

  const shareLink = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return buildShareLink(project, `${window.location.origin}${window.location.pathname}`);
  }, [project]);

  const onDownloadSvg = () => {
    if (cardIndexes.length === 0) return;
    const files = renderCardFiles(project, cardIndexes, exportOptions, normalizedOutDir);
    let ok = files.length > 0;
    for (const file of files) {
      ok = downloadTextFile(file.path.split('/').pop() ?? file.path, file.content, 'image/svg+xml') && ok;
    }
    if (ok) {
      showToast(t('export.downloadSuccess', { count: files.length }), 'success');
      playSound('success');
    } else {
      showToast(t('export.downloadFailed'), 'error');
      playSound('error');
    }
  };

  const onDownloadPng = async () => {
    if (cardIndexes.length === 0 || busy) return;
    setBusy('png');
    try {
      const chosenThemes = themesForChoice(themes);
      let count = 0;
      for (const index of cardIndexes) {
        const card = project.cards[index];
        if (!card) continue;
        const slug = slugifyFilePart(card.name || `card-${index + 1}`);
        for (const theme of chosenThemes) {
          const bytes = await renderCardPng(project, index, theme, fonts, 2);
          const ok = downloadBytes(`${slug}-${theme}.png`, bytes, 'image/png');
          if (!ok) throw new Error('download failed');
          count += 1;
        }
      }
      showToast(t('export.downloadSuccess', { count }), 'success');
      playSound('success');
    } catch {
      showToast(t('export.pngFailed'), 'error');
      playSound('error');
    } finally {
      setBusy(null);
    }
  };

  const onCopySnippet = async () => {
    const ok = await copyText(snippet);
    if (!ok) {
      showToast(t('export.copyFailed'), 'error');
      playSound('error');
      return;
    }
    setSnippetCopied(true);
    showToast(t('export.snippetCopied'), 'success');
    playSound('copy');
    if (snippetTimer.current) clearTimeout(snippetTimer.current);
    snippetTimer.current = setTimeout(() => setSnippetCopied(false), 1800);
  };

  const onDownloadZip = () => {
    if (projectFiles.length === 0) return;
    try {
      const bytes = zipFiles(projectFiles);
      const ok = downloadBytes(`${slugifyFilePart(project.name)}-nocturne-cards.zip`, bytes, 'application/zip');
      if (!ok) throw new Error('download failed');
      showToast(t('export.zipSuccess'), 'success');
      playSound('success');
    } catch {
      showToast(t('export.zipFailed'), 'error');
      playSound('error');
    }
  };

  const onCopyShareLink = async () => {
    if (!shareLink) return;
    const ok = await copyText(shareLink.url);
    if (!ok) {
      showToast(t('export.copyFailed'), 'error');
      playSound('error');
      return;
    }
    setLinkCopied(true);
    showToast(t('export.linkCopied'), 'success');
    playSound('copy');
    if (linkTimer.current) clearTimeout(linkTimer.current);
    linkTimer.current = setTimeout(() => setLinkCopied(false), 1800);
  };

  const downloadNamed = (path: string, content: string, mime: string) => {
    if (downloadTextFile(path.split('/').pop() ?? path, content, mime)) playSound('success');
  };

  const tabItems: Array<{ value: ExportTab; label: string; icon: IconComponent }> = [
    { value: 'cards', label: t('export.tabs.cards'), icon: Frame },
    { value: 'project', label: t('export.tabs.project'), icon: FileText },
    { value: 'share', label: t('export.tabs.share'), icon: Share2 },
  ];
  return (
    <div className="flex flex-col gap-4" data-testid="export-dialog">
      <Tabs value={tab} onValueChange={(value) => setTab(value as ExportTab)} variant="segment">
        <TabsList className="h-10 w-full sm:w-auto pointer-coarse:h-11">
          {tabItems.map((item) => {
            const Icon = item.icon;
            return (
              <TabsTrigger
                key={item.value}
                value={item.value}
                className="flex-1 gap-1.5 px-3 text-xs font-medium sm:flex-none pointer-coarse:min-h-11"
              >
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                {item.label}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      {tab === 'cards' ? (
        cardCount === 0 ? (
          <div
            className="flex items-center gap-2.5 rounded-2xl border border-dashed border-border bg-background/40 px-3.5 py-4 text-xs text-muted-foreground"
            data-testid="export-no-cards"
          >
            <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-lg border border-border/70 bg-card/70">
              <Frame className="size-3.5" />
            </span>
            {t('export.noCards')}
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <div className="flex min-w-0 flex-col gap-3">
              <section className={panelClass} aria-labelledby="export-options-heading">
                <PanelHeader
                  id="export-options-heading"
                  icon={Frame}
                  title={t('export.tabs.cards')}
                  hint={t('export.optionsHint')}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <span className={fieldLabelClass}>{t('export.scope')}</span>
                    <Select value={scope} onValueChange={setScope}>
                      <SelectTrigger className="h-9 w-full rounded-lg border-border/80 bg-card/50 text-xs pointer-coarse:h-11">
                        <SelectValue placeholder={t('export.scopeAll', { count: cardCount })} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t('export.scopeAll', { count: cardCount })}</SelectItem>
                        {project.cards.map((card, index) => (
                          <SelectItem key={`${card.name}-${index}`} value={String(index)}>
                            {card.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Input
                    label={t('export.outputFolder')}
                    value={outDir}
                    onChange={setOutDir}
                    placeholder={DEFAULT_OUT_DIR}
                    spellCheck={false}
                    error={outDirInvalid ? t('export.outputFolderInvalid') : undefined}
                    data-testid="export-out-dir"
                    classNames={{ root: 'gap-1.5', label: fieldLabelClass, field: fieldClass, input: 'n-mono text-xs' }}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className={fieldLabelClass}>{t('export.themes')}</span>
                  <ChoiceRow
                    value={themes}
                    onChange={(value) => setThemes(value as ExportThemeChoice)}
                    ariaLabel={t('export.themes')}
                    testId="export-themes"
                    options={[
                      { value: 'both', label: t('export.themeBoth') },
                      { value: 'dusk', label: t('topbar.themeDusk') },
                      { value: 'paper', label: t('topbar.themePaper') },
                    ]}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <span className={fieldLabelClass}>{t('export.mode')}</span>
                    <ChoiceRow
                      value={mode}
                      onChange={(value) => setMode(value as ExportMode)}
                      ariaLabel={t('export.mode')}
                      testId="export-mode"
                      options={[
                        { value: 'animated', label: t('export.modeAnimated') },
                        { value: 'static', label: t('export.modeStatic') },
                      ]}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className={fieldLabelClass}>{t('export.fonts')}</span>
                    <Select value={fonts} onValueChange={(value) => setFonts(value as ExportFontsChoice)}>
                      <SelectTrigger className="h-9 w-full rounded-lg border-border/80 bg-card/50 text-xs pointer-coarse:h-11">
                        <SelectValue placeholder={t('export.fontsCard')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="card">{t('export.fontsCard')}</SelectItem>
                        <SelectItem value="embedded">{t('export.fontsEmbedded')}</SelectItem>
                        <SelectItem value="system">{t('export.fontsSystem')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <p className="flex items-start gap-2 rounded-xl border border-border/60 bg-card/30 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
                  <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>{t('export.outputFolderHint')}</span>
                </p>

                <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="h-9 gap-1.5 rounded-lg px-3 text-xs pointer-coarse:h-11"
                      onClick={onDownloadSvg}
                      data-testid="export-download-svg"
                    >
                      <Download className="size-4" aria-hidden="true" />
                      {t('export.downloadSvg')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-9 gap-1.5 rounded-lg border-border/80 bg-card/60 px-3 text-xs hover:border-primary/45 pointer-coarse:h-11"
                      onClick={onDownloadPng}
                      disabled={busy === 'png'}
                      data-testid="export-download-png"
                    >
                      {busy === 'png' ? (
                        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Download className="size-4" aria-hidden="true" />
                      )}
                      {busy === 'png' ? t('export.exportingPng') : t('export.downloadPng')}
                    </Button>
                  </div>
                </div>
              </section>
            </div>

            <div className="flex min-w-0 flex-col gap-3">
              <section className={cn(panelClass, 'gap-3')} aria-labelledby="export-preview-heading">
                <PanelHeader
                  id="export-preview-heading"
                  icon={previewThemeResolved === 'paper' ? Sun : Moon}
                  title={t('export.preview')}
                  aside={
                    previewCard ? (
                      <span className="n-mono inline-flex h-5 max-w-[10rem] items-center truncate rounded-md border border-border/70 bg-card/70 px-1.5 text-[10px] font-medium text-muted-foreground">
                        {previewCard.name}
                      </span>
                    ) : null
                  }
                />
                <div
                  className="n-card-preview flex min-h-36 items-center justify-center overflow-hidden rounded-xl border border-border/80 bg-background/60 p-3 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]"
                  data-testid="export-preview"
                >
                  {previewSvg ? (
                    <div className="w-full max-w-md [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: previewSvg }} />
                  ) : null}
                </div>
              </section>

              <section className={cn(panelClass, 'gap-2.5')} aria-labelledby="export-readme-heading">
                <PanelHeader
                  id="export-readme-heading"
                  icon={Code}
                  title={t('export.readmeTitle')}
                  hint={t('export.readmeHint')}
                />
                <ChoiceRow
                  value={width}
                  onChange={(value) => setWidth(value as ReadmeWidth)}
                  ariaLabel={t('export.readmeTitle')}
                  testId="export-width"
                  options={[
                    { value: '100%', label: t('export.width100') },
                    { value: '33.333%', label: t('export.width33') },
                  ]}
                />
                <div className="overflow-hidden rounded-xl border border-border/80 bg-background/50">
                  <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-card/50 px-3 py-1.5">
                    <span className="n-mono inline-flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground">
                      <span aria-hidden="true" className="size-1.5 rounded-full bg-primary/70" />
                      README.md
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="h-7 gap-1.5 rounded-lg border-border/80 bg-card/70 px-2 text-[11px] hover:border-primary/45 pointer-coarse:h-11"
                      onClick={onCopySnippet}
                      data-testid="export-copy-snippet"
                    >
                      {snippetCopied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                      {snippetCopied ? t('export.snippetCopied') : t('export.copySnippet')}
                    </Button>
                  </div>
                  <pre tabIndex={0} className={`${codeBlock} whitespace-pre-wrap break-all`} data-testid="export-snippet">{snippet}</pre>
                </div>
              </section>
            </div>
          </div>
        )
      ) : null}

      {tab === 'project' ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <section className={panelClass} aria-labelledby="export-workflow-heading">
              <PanelHeader
                id="export-workflow-heading"
                icon={GitPullRequest}
                title={t('export.workflowTitle')}
                hint={t('export.workflowHint')}
              />
              <div className="flex flex-col gap-1.5">
                <span className={fieldLabelClass}>{t('export.mode')}</span>
                <ChoiceRow
                  value={actionMode}
                  onChange={(value) => setActionMode(value as CardsActionMode)}
                  ariaLabel={t('export.mode')}
                  testId="export-action-mode"
                  options={[
                    { value: 'pr', label: t('export.modePr') },
                    { value: 'direct', label: t('export.modeDirect') },
                  ]}
                />
                <p className={sectionHint}>{actionMode === 'pr' ? t('export.modePrHint') : t('export.modeDirectHint')}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label={actionMode === 'pr' ? t('export.baseBranchPr') : t('export.baseBranchDirect')}
                  value={baseBranch}
                  onChange={setBaseBranch}
                  placeholder="development"
                  spellCheck={false}
                  error={actionMode === 'direct' && !isValidBranchName(baseBranch) ? t('export.invalidBranch') : undefined}
                  data-testid="export-base-branch"
                  classNames={{ root: 'gap-1.5', label: fieldLabelClass, field: fieldClass, input: 'n-mono text-xs' }}
                />
                {actionMode === 'pr' ? (
                  <Input
                    label={t('export.headBranch')}
                    value={headBranch}
                    onChange={setHeadBranch}
                    placeholder={DEFAULT_PR_BRANCH}
                    spellCheck={false}
                    error={
                      !isValidBranchName(headBranch) || baseBranch.trim() === headBranch.trim()
                        ? t('export.invalidBranch')
                        : undefined
                    }
                    data-testid="export-head-branch"
                    classNames={{ root: 'gap-1.5', label: fieldLabelClass, field: fieldClass, input: 'n-mono text-xs' }}
                  />
                ) : null}
              </div>
              <p className="flex items-start gap-2 rounded-xl border border-border/60 bg-card/30 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{t('export.branchHint')}</span>
              </p>
            </section>

            <section className={panelClass} aria-labelledby="export-bundle-heading">
              <PanelHeader
                id="export-bundle-heading"
                icon={Package}
                title={t('export.bundleTitle')}
                hint={t('export.bundleHint')}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  className="h-9 gap-1.5 rounded-lg px-3 text-xs pointer-coarse:h-11"
                  onClick={onDownloadZip}
                  disabled={projectFiles.length === 0}
                  data-testid="export-download-zip"
                >
                  <Download className="size-4" aria-hidden="true" />
                  {t('export.downloadZip')}
                </Button>
                <span
                  className="n-mono inline-flex h-6 items-center rounded-md border border-border/70 bg-card/70 px-2 text-[10px] font-medium text-muted-foreground"
                  data-testid="export-bundle-size"
                >
                  {t('export.fileCount', { count: projectFiles.length, size: formatBytes(totalBytes) })}
                </span>
              </div>
              <div className="border-t border-border/60 pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 rounded-lg border-border/80 bg-card/40 px-3 text-xs hover:border-primary/45 pointer-coarse:h-11"
                  onClick={() => {
                    setModal('publish');
                    playSound('open');
                  }}
                  data-testid="export-open-publish"
                >
                  <Upload className="size-4" aria-hidden="true" />
                  {t('topbar.publish')}
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            </section>
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <section className={cn(panelClass, 'gap-2.5')} aria-labelledby="export-files-heading">
              <PanelHeader
                id="export-files-heading"
                icon={Layers}
                title={t('export.filesTitle')}
                aside={
                  <span className="n-mono inline-flex h-5 items-center rounded-full border border-border/70 bg-card/70 px-1.5 text-[10px] font-medium text-muted-foreground">
                    {projectFiles.length}
                  </span>
                }
              />
              <ul className="n-scroll flex max-h-[300px] flex-col gap-1.5 overflow-y-auto pr-1" data-testid="export-file-list">
                {backupFile ? (
                  <FileRow
                    path={backupFile.path}
                    detail={t('export.downloadProject')}
                    kind="project"
                    testId="export-file-project"
                    onDownload={() => downloadNamed(backupFile.path, backupFile.content, 'application/json')}
                    downloadLabel={t('export.downloadProject')}
                  />
                ) : null}
                {configFile ? (
                  <FileRow
                    path={configFile.path}
                    kind="config"
                    testId="export-file-config"
                    onDownload={() => downloadNamed(configFile.path, configFile.content, 'application/json')}
                    downloadLabel={t('export.downloadConfig')}
                  />
                ) : null}
                {workflowFile ? (
                  <FileRow
                    path={WORKFLOW_PATH}
                    kind="workflow"
                    testId="export-file-workflow"
                    onDownload={() => downloadNamed(workflowFile.path, workflowFile.content, 'text/yaml')}
                    downloadLabel={t('export.downloadWorkflow')}
                  />
                ) : null}
                {projectFiles
                  .filter((file) => file.kind === 'svg')
                  .map((file) => (
                    <FileRow key={file.path} path={file.path} kind="svg" testId="export-file-svg" />
                  ))}
              </ul>
            </section>

            <div className="flex flex-col gap-2">
              {configFile ? (
                <CodePanel label={t('export.configPreview')} defaultOpen>
                  <pre tabIndex={0} className={`${codeBlock} border-t border-border/60`} data-testid="export-config-preview">{configFile.content}</pre>
                </CodePanel>
              ) : null}
              {workflowFile ? (
                <CodePanel label={t('export.workflowPreview')}>
                  <pre tabIndex={0} className={`${codeBlock} border-t border-border/60`} data-testid="export-workflow-preview">{workflowFile.content}</pre>
                </CodePanel>
              ) : null}
            </div>

            {(branchInvalid || outDirInvalid) && configFile === undefined ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/50 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
              >
                <span
                  aria-hidden="true"
                  className="grid size-5 shrink-0 place-items-center rounded-md border border-destructive/35 bg-destructive/10"
                >
                  <CircleAlert className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1">{outDirInvalid ? t('export.outputFolderInvalid') : t('export.invalidBranch')}</span>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === 'share' ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]" data-testid="export-share-panel">
          <div className="flex min-w-0 flex-col gap-3">
            {shareLink ? (
              <section className={panelClass} aria-labelledby="export-share-heading">
                <PanelHeader id="export-share-heading" icon={Share2} title={t('export.shareTitle')} />
                <label className="flex flex-col gap-1.5">
                  <textarea
                    readOnly
                    value={shareLink.url}
                    rows={4}
                    data-testid="export-share-url"
                    onFocus={(event) => event.currentTarget.select()}
                    className="n-mono n-scroll w-full resize-none rounded-xl border border-border/80 bg-background/60 px-3 py-2.5 text-[11px] leading-relaxed text-foreground shadow-[inset_0_1px_2px_rgba(0,0,0,0.22)] outline-none transition-colors focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="h-9 gap-1.5 rounded-lg px-3 text-xs pointer-coarse:h-11"
                    onClick={onCopyShareLink}
                    data-testid="export-copy-link"
                  >
                    {linkCopied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                    {linkCopied ? t('export.linkCopied') : t('export.copyLink')}
                  </Button>
                  <span
                    className="n-mono inline-flex h-6 items-center rounded-md border border-border/70 bg-card/70 px-2 text-[10px] font-medium text-muted-foreground"
                    data-testid="export-share-length"
                  >
                    {t('export.length', { count: shareLink.url.length })}
                  </span>
                </div>
              </section>
            ) : null}

            {shareLink?.tooLong ? (
              <div
                role="status"
                data-testid="export-share-too-long"
                className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-200"
              >
                <span
                  aria-hidden="true"
                  className="grid size-5 shrink-0 place-items-center rounded-md border border-amber-500/40 bg-amber-500/10"
                >
                  <TriangleAlert className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1 leading-relaxed">{t('export.tooLong', { count: shareLink.url.length })}</span>
              </div>
            ) : null}
            {shareLink && shareLink.excludedImages > 0 ? (
              <div
                role="status"
                data-testid="export-share-excluded"
                className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-200"
              >
                <span
                  aria-hidden="true"
                  className="grid size-5 shrink-0 place-items-center rounded-md border border-amber-500/40 bg-amber-500/10"
                >
                  <TriangleAlert className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1 leading-relaxed">{t('export.excluded', { count: shareLink.excludedImages })}</span>
              </div>
            ) : null}
          </div>

          <aside className={cn(panelClass, 'h-fit gap-2.5')}>
            <PanelHeader icon={ShieldCheck} title={t('export.tabs.share')} />
            <p className={sectionHint}>{t('export.shareHint')}</p>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
