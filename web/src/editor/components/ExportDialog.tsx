import {
  ArrowRight,
  Check,
  CircleAlert,
  Copy,
  Download,
  FileText,
  LoaderCircle,
  Moon,
  Sun,
  Upload,
} from '@keyline-icons/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_OUT_DIR,
  DEFAULT_PR_BRANCH,
  type CardsActionMode,
  type ThemeName,
} from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { showToast } from '../feedback';
import { activeProjectOf, useEditorStore } from '../store';

type ExportTab = 'cards' | 'project' | 'share';

const sectionTitle = 'text-sm font-semibold text-foreground';
const sectionHint = 'text-xs leading-relaxed text-muted-foreground';
const codeBlock = 'n-mono n-scroll max-h-48 overflow-auto rounded-xl border border-border bg-background/60 p-3 text-[11px] leading-relaxed text-foreground';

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
            <TabsTrigger key={option.value} value={option.value} className="pointer-coarse:min-h-11 pointer-coarse:px-3">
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
  testId,
  onDownload,
  downloadLabel,
}: {
  path: string;
  detail?: string;
  testId?: string;
  onDownload?: () => void;
  downloadLabel?: string;
}) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/40 px-2.5 py-1.5">
      <div className="min-w-0">
        <p className="n-mono truncate text-[11px] text-foreground" data-testid={testId ? `${testId}-path` : undefined}>
          {path}
        </p>
        {detail ? <p className="text-[10px] text-muted-foreground">{detail}</p> : null}
      </div>
      {onDownload ? (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 shrink-0 px-2 text-[11px]"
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

  return (
    <div className="flex flex-col gap-4">
      <Tabs value={tab} onValueChange={(value) => setTab(value as ExportTab)} variant="segment">
        <TabsList className="h-9 pointer-coarse:h-11">
          <TabsTrigger value="cards" className="pointer-coarse:min-h-11">{t('export.tabs.cards')}</TabsTrigger>
          <TabsTrigger value="project" className="pointer-coarse:min-h-11">{t('export.tabs.project')}</TabsTrigger>
          <TabsTrigger value="share" className="pointer-coarse:min-h-11">{t('export.tabs.share')}</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'cards' ? (
        cardCount === 0 ? (
          <p className="rounded-xl border border-border bg-background/40 px-3 py-4 text-xs text-muted-foreground" data-testid="export-no-cards">
            {t('export.noCards')}
          </p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
            <div className="flex flex-col gap-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <span className="px-0.5 text-[11px] font-medium text-muted-foreground">{t('export.scope')}</span>
                  <Select value={scope} onValueChange={setScope}>
                    <SelectTrigger className="h-9 w-full rounded-lg text-xs pointer-coarse:h-11">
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
                  classNames={{ root: 'gap-1.5', label: 'px-0.5 text-[11px] font-medium text-muted-foreground', field: 'h-9 rounded-lg pointer-coarse:h-12', input: 'n-mono text-xs' }}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="px-0.5 text-[11px] font-medium text-muted-foreground">{t('export.themes')}</span>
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
                  <span className="px-0.5 text-[11px] font-medium text-muted-foreground">{t('export.mode')}</span>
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
                  <span className="px-0.5 text-[11px] font-medium text-muted-foreground">{t('export.fonts')}</span>
                  <Select value={fonts} onValueChange={(value) => setFonts(value as ExportFontsChoice)}>
                    <SelectTrigger className="h-9 w-full rounded-lg text-xs pointer-coarse:h-11">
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

              <p className={sectionHint}>{t('export.outputFolderHint')}</p>

              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    className="h-9 pointer-coarse:h-11"
                    onClick={onDownloadSvg}
                    data-testid="export-download-svg"
                  >
                    <Download className="size-4" aria-hidden="true" />
                    {t('export.downloadSvg')}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-9 pointer-coarse:h-11"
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
            </div>

            <div className="flex flex-col gap-3">
              <span className="text-[11px] font-medium text-muted-foreground">{t('export.preview')}</span>
              <div
                className="flex min-h-36 items-center justify-center overflow-hidden rounded-xl border border-border bg-background/50 p-3"
                data-testid="export-preview"
              >
                {previewSvg ? (
                  <div className="w-full max-w-md [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: previewSvg }} />
                ) : null}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                {previewThemeResolved === 'paper' ? (
                  <Sun className="size-3.5" aria-hidden="true" />
                ) : (
                  <Moon className="size-3.5" aria-hidden="true" />
                )}
                <span>{previewCard?.name}</span>
              </div>

              <section className="flex flex-col gap-2 rounded-xl border border-border bg-background/40 p-3" aria-labelledby="export-readme-heading">
                <div>
                  <h3 id="export-readme-heading" className={sectionTitle}>{t('export.readmeTitle')}</h3>
                  <p className={`mt-0.5 ${sectionHint}`}>{t('export.readmeHint')}</p>
                </div>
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
                <pre tabIndex={0} className={`${codeBlock} whitespace-pre-wrap break-all`} data-testid="export-snippet">{snippet}</pre>
                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-8 pointer-coarse:h-11"
                    onClick={onCopySnippet}
                    data-testid="export-copy-snippet"
                  >
                    {snippetCopied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                    {snippetCopied ? t('export.snippetCopied') : t('export.copySnippet')}
                  </Button>
                </div>
              </section>
            </div>
          </div>
        )
      ) : null}

      {tab === 'project' ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-4">
            <section className="flex flex-col gap-3" aria-labelledby="export-workflow-heading">
              <div>
                <h3 id="export-workflow-heading" className={sectionTitle}>{t('export.workflowTitle')}</h3>
                <p className={`mt-0.5 ${sectionHint}`}>{t('export.workflowHint')}</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="px-0.5 text-[11px] font-medium text-muted-foreground">{t('export.mode')}</span>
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
                  classNames={{ root: 'gap-1.5', label: 'px-0.5 text-[11px] font-medium text-muted-foreground', field: 'h-9 rounded-lg pointer-coarse:h-12', input: 'n-mono text-xs' }}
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
                    classNames={{ root: 'gap-1.5', label: 'px-0.5 text-[11px] font-medium text-muted-foreground', field: 'h-9 rounded-lg pointer-coarse:h-12', input: 'n-mono text-xs' }}
                  />
                ) : null}
              </div>
              <p className={sectionHint}>{t('export.branchHint')}</p>
            </section>

            <section className="flex flex-col gap-2 rounded-xl border border-border bg-background/40 p-3" aria-labelledby="export-bundle-heading">
              <div>
                <h3 id="export-bundle-heading" className={sectionTitle}>{t('export.bundleTitle')}</h3>
                <p className={`mt-0.5 ${sectionHint}`}>{t('export.bundleHint')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  className="h-9 pointer-coarse:h-11"
                  onClick={onDownloadZip}
                  disabled={projectFiles.length === 0}
                  data-testid="export-download-zip"
                >
                  <Download className="size-4" aria-hidden="true" />
                  {t('export.downloadZip')}
                </Button>
                <span className="n-mono text-[11px] text-muted-foreground" data-testid="export-bundle-size">
                  {t('export.fileCount', { count: projectFiles.length, size: formatBytes(totalBytes) })}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-9 self-start"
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
            </section>
          </div>

          <div className="flex flex-col gap-3">
            <ul className="flex flex-col gap-1.5" data-testid="export-file-list">
              {backupFile ? (
                <FileRow
                  path={backupFile.path}
                  detail={t('export.downloadProject')}
                  testId="export-file-project"
                  onDownload={() => downloadNamed(backupFile.path, backupFile.content, 'application/json')}
                  downloadLabel={t('export.downloadProject')}
                />
              ) : null}
              {configFile ? (
                <FileRow
                  path={configFile.path}
                  testId="export-file-config"
                  onDownload={() => downloadNamed(configFile.path, configFile.content, 'application/json')}
                  downloadLabel={t('export.downloadConfig')}
                />
              ) : null}
              {workflowFile ? (
                <FileRow
                  path={WORKFLOW_PATH}
                  testId="export-file-workflow"
                  onDownload={() => downloadNamed(workflowFile.path, workflowFile.content, 'text/yaml')}
                  downloadLabel={t('export.downloadWorkflow')}
                />
              ) : null}
              {projectFiles
                .filter((file) => file.kind === 'svg')
                .map((file) => (
                  <FileRow key={file.path} path={file.path} testId="export-file-svg" />
                ))}
            </ul>
            {configFile ? (
              <details className="rounded-xl border border-border bg-background/40 px-3 py-2" open>
                <summary className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <FileText className="size-3.5" aria-hidden="true" />
                  {t('export.configPreview')}
                </summary>
                <pre tabIndex={0} className={`${codeBlock} mt-2`} data-testid="export-config-preview">{configFile.content}</pre>
              </details>
            ) : null}
            {workflowFile ? (
              <details className="rounded-xl border border-border bg-background/40 px-3 py-2">
                <summary className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <FileText className="size-3.5" aria-hidden="true" />
                  {t('export.workflowPreview')}
                </summary>
                <pre tabIndex={0} className={`${codeBlock} mt-2`} data-testid="export-workflow-preview">{workflowFile.content}</pre>
              </details>
            ) : null}
            {(branchInvalid || outDirInvalid) && configFile === undefined ? (
              <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{outDirInvalid ? t('export.outputFolderInvalid') : t('export.invalidBranch')}</span>
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {tab === 'share' ? (
        <div className="flex flex-col gap-3" data-testid="export-share-panel">
          <p className={sectionHint}>{t('export.shareHint')}</p>
          {shareLink ? (
            <>
              <label className="flex flex-col gap-1.5">
                <span className="px-0.5 text-[11px] font-medium text-muted-foreground">{t('export.shareTitle')}</span>
                <textarea
                  readOnly
                  value={shareLink.url}
                  rows={4}
                  data-testid="export-share-url"
                  onFocus={(event) => event.currentTarget.select()}
                  className="n-mono n-scroll w-full resize-none rounded-xl border border-border bg-background/50 px-3 py-2 text-[11px] leading-relaxed text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" size="sm" className="h-9 pointer-coarse:h-11" onClick={onCopyShareLink} data-testid="export-copy-link">
                  {linkCopied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                  {linkCopied ? t('export.linkCopied') : t('export.copyLink')}
                </Button>
                <span className="n-mono text-[11px] text-muted-foreground" data-testid="export-share-length">
                  {t('export.length', { count: shareLink.url.length })}
                </span>
              </div>
              {shareLink.tooLong ? (
                <p
                  role="status"
                  data-testid="export-share-too-long"
                  className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs text-amber-600 dark:text-amber-300"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{t('export.tooLong', { count: shareLink.url.length })}</span>
                </p>
              ) : null}
              {shareLink.excludedImages > 0 ? (
                <p
                  role="status"
                  data-testid="export-share-excluded"
                  className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-xs text-amber-600 dark:text-amber-300"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>{t('export.excluded', { count: shareLink.excludedImages })}</span>
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
