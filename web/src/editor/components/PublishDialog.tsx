import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  FileText,
  GitBranch,
  GitPullRequest,
  Info,
  Layers,
  LoaderCircle,
  ShieldCheck,
  TriangleAlert,
  Upload,
  User,
} from '@keyline-icons/react';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { DEFAULT_OUT_DIR, DEFAULT_PR_BRANCH } from '@nocturne/core';
import { useI18n } from '@/i18n/provider';
import type { IconComponent } from '@/lib/icons';
import {
  GitHubPublishError,
  PUBLISH_PR_TITLE_DEFAULT,
  PUBLISH_TOKEN_KEY,
  clearPublishToken,
  getPublishToken,
  parseRepoInput,
  publishFiles,
  releasePublishTokenMemory,
  setPublishToken,
  verifyPublishAccess,
  type PublishErrorCode,
  type PublishFileReport,
  type PublishReport,
  type PublishVerification,
} from '@/lib/publish';
import { buildProjectFiles, formatBytes, isValidBranchName, normalizeOutDir, WORKFLOW_PATH } from '@/lib/export';
import { oauthBrokerUrl, startOAuthBrokerFlow } from '@/lib/oauth';
import { playSound } from '@/lib/sound';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { showToast } from '../feedback';
import { activeProjectOf, useEditorStore } from '../store';

type Step = 'connect' | 'files' | 'result';

const stepTitle = 'text-sm font-semibold leading-5 text-foreground';
const sectionHint = 'text-xs leading-relaxed text-muted-foreground';
const publishPanel =
  'flex flex-col gap-3 rounded-2xl border border-border/70 bg-background/40 p-3.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]';
const fieldLabelClass = 'px-0.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground';
const fieldClass = 'h-9 rounded-lg border-border/80 bg-card/50 pointer-coarse:h-12';
const infoNoteClass =
  'flex items-start gap-2 rounded-xl border border-border/60 bg-card/30 px-2.5 py-2 text-[11px] leading-relaxed text-muted-foreground';

function PublishPanelHeader({
  id,
  icon: Icon,
  title,
  hint,
  aside,
}: {
  id?: string;
  icon: IconComponent;
  title: string;
  hint?: string;
  aside?: ReactNode;
}) {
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
          <h3 id={id} className={stepTitle}>{title}</h3>
          {hint ? <p className={cn('mt-0.5', sectionHint)}>{hint}</p> : null}
        </div>
      </div>
      {aside ? <div className="flex shrink-0 items-center gap-1.5">{aside}</div> : null}
    </div>
  );
}

function asPublishError(error: unknown): GitHubPublishError {
  if (error instanceof GitHubPublishError) return error;
  return new GitHubPublishError('unknown', error instanceof Error ? error.message : String(error));
}

function usePublishErrorMessage() {
  const { t } = useI18n();
  return (error: GitHubPublishError): string => {
    const map: Record<PublishErrorCode, string> = {
      invalid_repo: 'publish.invalidRepo',
      missing_token: 'publish.missingToken',
      auth: 'publish.authError',
      forbidden: 'publish.forbiddenError',
      not_found: 'publish.notFoundError',
      rate_limit: 'publish.rateLimitError',
      conflict: 'publish.conflictError',
      validation: 'publish.validationError',
      network: 'publish.networkError',
      branch_missing: 'publish.branchMissing',
      branch_invalid: 'publish.branchInvalid',
      same_branch: 'publish.sameBranch',
      no_files: 'publish.noFiles',
      oauth: 'publish.oauthFailed',
      unknown: 'publish.unknownError',
    };
    const key = map[error.code] ?? 'publish.unknownError';
    return t(key, { message: error.message });
  };
}

function StepIndicator({ step }: { step: Step }) {
  const { t } = useI18n();
  const steps: Array<{ id: Step; label: string }> = [
    { id: 'connect', label: t('publish.stepConnect') },
    { id: 'files', label: t('publish.stepFiles') },
    { id: 'result', label: t('publish.stepResult') },
  ];
  const order: Step[] = ['connect', 'files', 'result'];
  const currentIndex = order.indexOf(step);
  return (
    <ol
      className="flex items-center gap-1.5 rounded-2xl border border-border/70 bg-background/40 p-1.5 text-[11px] shadow-[inset_0_1px_0_rgba(221,221,245,0.04)]"
      aria-label={t('publish.modalTitle')}
    >
      {steps.map((item, index) => {
        const state = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'upcoming';
        const last = index === steps.length - 1;
        return (
          <li
            key={item.id}
            className={cn('flex min-w-0 items-center gap-1.5', !last && 'flex-1')}
            data-testid={`publish-step-${item.id}`}
            data-state={state}
          >
            <span
              className={cn(
                'inline-flex min-w-0 shrink-0 items-center gap-1.5 rounded-xl px-1.5 py-1 transition-colors',
                state === 'current' && 'bg-primary/15 ring-1 ring-inset ring-primary/40',
              )}
            >
              <span
                className={cn(
                  'grid size-5 shrink-0 place-items-center rounded-lg border text-[10px] font-semibold',
                  state === 'current' &&
                    'border-primary bg-primary text-primary-foreground shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_22%,transparent)]',
                  state === 'done' && 'border-primary/40 bg-primary/15 text-[color:var(--nocturne-lilac)]',
                  state === 'upcoming' && 'border-border/80 bg-card/50 text-muted-foreground',
                )}
                aria-hidden="true"
              >
                {state === 'done' ? <Check className="size-3" /> : index + 1}
              </span>
              <span
                className={cn(
                  'truncate font-medium',
                  state === 'upcoming' ? 'text-muted-foreground' : 'text-foreground',
                )}
              >
                {item.label}
              </span>
            </span>
            {!last ? (
              <span
                aria-hidden="true"
                className={cn('h-px min-w-2 flex-1 rounded-full', index < currentIndex ? 'bg-primary/60' : 'bg-border')}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function StatusBadge({ status }: { status: PublishFileReport['status'] }) {
  const { t } = useI18n();
  const labels: Record<PublishFileReport['status'], string> = {
    created: t('publish.statusCreated'),
    updated: t('publish.statusUpdated'),
    unchanged: t('publish.statusUnchanged'),
    failed: t('publish.statusFailed'),
  };
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium',
        status === 'failed' && 'border-destructive/50 bg-destructive/10 text-destructive',
        status === 'created' && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        status === 'updated' && 'border-primary/40 bg-primary/10 text-foreground',
        status === 'unchanged' && 'border-border/80 bg-background/60 text-muted-foreground',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'block size-1.5 shrink-0 rounded-full',
          status === 'failed' && 'bg-destructive',
          status === 'created' && 'bg-emerald-500 dark:bg-emerald-300',
          status === 'updated' && 'bg-primary',
          status === 'unchanged' && 'bg-muted-foreground',
        )}
      />
      {labels[status]}
    </span>
  );
}

export function PublishDialogContent() {
  const { t } = useI18n();
  const project = useEditorStore(activeProjectOf);
  const setModal = useEditorStore((state) => state.setModal);
  const errorMessage = usePublishErrorMessage();
  const rememberRef = useRef(false);

  const [step, setStep] = useState<Step>('connect');
  const [repoInput, setRepoInput] = useState('');
  const [token, setToken] = useState(() => getPublishToken());
  const [oauthBusy, setOauthBusy] = useState(false);
  const brokerUrl = oauthBrokerUrl();
  const [remember, setRemember] = useState(() => {
    try {
      return typeof sessionStorage !== 'undefined' && Boolean(sessionStorage.getItem(PUBLISH_TOKEN_KEY));
    } catch {
      return false;
    }
  });
  rememberRef.current = remember;
  const [verifying, setVerifying] = useState(false);
  const [connectError, setConnectError] = useState<GitHubPublishError | null>(null);
  const [verification, setVerification] = useState<PublishVerification | null>(null);

  const [mode, setMode] = useState<'direct' | 'pr'>('pr');
  const [baseBranch, setBaseBranch] = useState('development');
  const [headBranch, setHeadBranch] = useState(DEFAULT_PR_BRANCH);
  const [outDir, setOutDir] = useState(DEFAULT_OUT_DIR);
  const [commitMessage, setCommitMessage] = useState('chore(cards): update profile cards');
  const [prTitle, setPrTitle] = useState(PUBLISH_PR_TITLE_DEFAULT);
  const [deselected, setDeselected] = useState<Set<string>>(new Set());

  const [publishing, setPublishing] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [liveReports, setLiveReports] = useState<Record<string, PublishFileReport>>({});
  const [publishError, setPublishError] = useState<GitHubPublishError | null>(null);
  const [report, setReport] = useState<PublishReport | null>(null);

  // Release the in-memory publish token when the dialog unmounts. A session
  // copy stays only when the user explicitly asked to remember it.
  useEffect(() => {
    return () => {
      if (rememberRef.current) releasePublishTokenMemory();
      else clearPublishToken();
    };
  }, []);

  const outDirInvalid =
    outDir.split(/[\\/]/).some((part) => part === '..') || outDir.startsWith('/') || outDir.startsWith('\\');
  const normalizedOutDir = normalizeOutDir(outDir);
  const baseInvalid = !isValidBranchName(baseBranch);
  const headInvalid = mode === 'pr' && (!isValidBranchName(headBranch) || baseBranch.trim() === headBranch.trim());
  const branchInvalid = baseInvalid || headInvalid;

  const projectFiles = useMemo(() => {
    if (!verification || branchInvalid || outDirInvalid) return [];
    return buildProjectFiles(project, {
      mode,
      base: baseBranch.trim(),
      branch: headBranch.trim(),
      outDir: normalizedOutDir,
    });
  }, [baseBranch, branchInvalid, headBranch, mode, normalizedOutDir, outDirInvalid, project, verification]);

  const keyForFile = (file: { kind: string; cardIndex?: number; theme?: string }): string => {
    if (file.kind === 'svg') return `svg:${file.cardIndex ?? 0}:${file.theme ?? 'dusk'}`;
    return file.kind;
  };
  const selectedFiles = projectFiles.filter((file) => !deselected.has(keyForFile(file)));
  const totalBytes = selectedFiles.reduce((sum, file) => sum + new TextEncoder().encode(file.content).byteLength, 0);
  const cardSvgFiles = projectFiles.filter((file) => file.kind === 'svg');
  const otherFiles = projectFiles.filter((file) => file.kind !== 'svg');

  const toggleFile = (key: string, checked: boolean) => {
    setDeselected((current) => {
      const next = new Set(current);
      if (checked) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const onVerify = async (event: FormEvent) => {
    event.preventDefault();
    if (verifying) return;
    setConnectError(null);
    if (!parseRepoInput(repoInput)) {
      setConnectError(new GitHubPublishError('invalid_repo', 'Enter a repository as owner/name'));
      playSound('error');
      return;
    }
    if (!token.trim()) {
      setConnectError(new GitHubPublishError('missing_token', 'Enter a token'));
      playSound('error');
      return;
    }
    setVerifying(true);
    try {
      const result = await verifyPublishAccess({ repo: repoInput, token: token.trim() });
      setVerification(result);
      setMode(result.suggestedMode);
      setBaseBranch(result.suggestedBase);
      setHeadBranch(DEFAULT_PR_BRANCH);
      setOutDir(DEFAULT_OUT_DIR);
      setDeselected(new Set());
      setPublishError(null);
      setReport(null);
      setLiveReports({});
      setPublishToken(token, remember);
      setStep('files');
      playSound('success');
    } catch (error) {
      setConnectError(asPublishError(error));
      playSound('error');
    } finally {
      setVerifying(false);
    }
  };

  const onOAuthConnect = async () => {
    if (!brokerUrl) return;
    setOauthBusy(true);
    if (connectError) setConnectError(null);
    try {
      const result = await startOAuthBrokerFlow(brokerUrl);
      setToken(result.token);
      showToast(t('publish.oauthConnected'), 'success');
      playSound('success');
    } catch (error) {
      setConnectError(new GitHubPublishError('oauth', error instanceof Error ? error.message : 'oauth_failed'));
      playSound('error');
    } finally {
      setOauthBusy(false);
    }
  };

  const onPublish = async () => {
    if (!verification || publishing) return;
    setPublishError(null);
    if (baseInvalid || headInvalid) {
      const code = baseInvalid || (mode === 'pr' && !isValidBranchName(headBranch)) ? 'branch_invalid' : 'same_branch';
      setPublishError(new GitHubPublishError(code, 'Invalid branch'));
      playSound('error');
      return;
    }
    if (outDirInvalid) {
      showToast(t('export.outputFolderInvalid'), 'error');
      playSound('error');
      return;
    }
    if (selectedFiles.length === 0) {
      setPublishError(new GitHubPublishError('no_files', 'No files selected'));
      playSound('error');
      return;
    }
    setPublishing(true);
    setProgress({ done: 0, total: selectedFiles.length });
    setLiveReports({});
    try {
      const result = await publishFiles({
        owner: verification.repo.owner,
        name: verification.repo.name,
        token: token.trim(),
        mode,
        baseBranch: baseBranch.trim(),
        headBranch: mode === 'pr' ? headBranch.trim() : undefined,
        files: selectedFiles.map((file) => ({ path: file.path, content: file.content })),
        commitMessage,
        prTitle,
        onFileDone: (fileReport) => {
          setLiveReports((current) => ({ ...current, [fileReport.path]: fileReport }));
          setProgress((current) => (current ? { done: current.done + 1, total: current.total } : current));
        },
      });
      setReport(result);
      setStep('result');
      const hasFailure = result.files.some((file) => file.status === 'failed') || Boolean(result.error);
      playSound(hasFailure ? 'warning' : 'success');
    } catch (error) {
      setPublishError(asPublishError(error));
      playSound('error');
    } finally {
      setPublishing(false);
      setProgress(null);
    }
  };

  const onBackToFiles = () => {
    setStep('files');
    setReport(null);
    setPublishError(null);
    setLiveReports({});
    setProgress(null);
  };

  const closeModal = () => setModal(null);

  const renderError = (error: GitHubPublishError, testId: string, prefix?: string) => (
    <div
      role="alert"
      data-testid={testId}
      className="flex items-start gap-2.5 rounded-xl border border-destructive/50 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
    >
      <span
        aria-hidden="true"
        className="grid size-5 shrink-0 place-items-center rounded-md border border-destructive/35 bg-destructive/10"
      >
        <CircleAlert className="size-3.5" />
      </span>
      <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
        {prefix ? `${prefix} ${errorMessage(error)}` : errorMessage(error)}
      </span>
    </div>
  );

  const failedCount = report ? report.files.filter((file) => file.status === 'failed').length : 0;
  const writtenCount = report ? report.files.filter((file) => file.status !== 'failed').length : 0;
  const reportCounts = report
    ? (['created', 'updated', 'unchanged', 'failed'] as PublishFileReport['status'][])
        .map((status) => ({ status, count: report.files.filter((file) => file.status === status).length }))
        .filter((item) => item.count > 0)
    : [];
  const progressPercent = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;

  return (
    <div className="flex flex-col gap-4" data-testid="publish-dialog">
      <StepIndicator step={step} />

      {step === 'connect' ? (
        <form className="flex flex-col gap-3.5" onSubmit={onVerify} noValidate>
          <section className={publishPanel} aria-labelledby="publish-connect-heading">
            <PublishPanelHeader
              id="publish-connect-heading"
              icon={ShieldCheck}
              title={t('publish.stepConnect')}
              hint={t('publish.connectHint')}
            />
            <div className="flex flex-col gap-1.5">
              <Input
                label={t('publish.repo')}
                value={repoInput}
                onChange={(value) => {
                  setRepoInput(value);
                  if (connectError) setConnectError(null);
                }}
                placeholder={t('publish.repoPlaceholder')}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                leftIcon={<FileText className="size-4" aria-hidden="true" />}
                disabled={verifying}
                data-testid="publish-repo"
                classNames={{ root: 'gap-1.5', label: fieldLabelClass, field: 'h-10 rounded-xl border-border/80 bg-card/50 pointer-coarse:h-12', input: 'text-sm' }}
              />
              <p className={sectionHint}>{t('publish.repoHint')}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Input
                label={t('publish.token')}
                value={token}
                onChange={(value) => {
                  setToken(value);
                  if (connectError) setConnectError(null);
                }}
                placeholder={t('publish.tokenPlaceholder')}
                type="password"
                autoComplete="off"
                spellCheck={false}
                leftIcon={<ShieldCheck className="size-4" aria-hidden="true" />}
                disabled={verifying}
                data-testid="publish-token"
                classNames={{ root: 'gap-1.5', label: fieldLabelClass, field: 'h-10 rounded-xl border-border/80 bg-card/50 pointer-coarse:h-12', input: 'n-mono text-xs' }}
              />
              <div className={infoNoteClass}>
                <span
                  aria-hidden="true"
                  className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border border-primary/30 bg-primary/10 text-[color:var(--nocturne-lilac)]"
                >
                  <ShieldCheck className="size-3" />
                </span>
                <p className="min-w-0 flex-1">{t('publish.tokenHint')}</p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-card/30 px-3 py-2">
              <span className="min-w-0 text-[11px] font-medium text-muted-foreground">{t('publish.tokenRemember')}</span>
              <Switch
                checked={remember}
                onCheckedChange={(checked) => {
                  setRemember(checked);
                  playSound(checked ? 'toggleOn' : 'toggleOff');
                }}
                ariaLabel={t('publish.tokenRemember')}
                controlClassName="pointer-coarse:h-11 pointer-coarse:w-[52px]"
              />
            </div>
            <a
              href="https://github.com/settings/personal-access-tokens/new"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 w-fit items-center gap-1.5 rounded-lg border border-border/70 bg-card/40 px-2.5 text-[11px] font-medium text-foreground outline-none transition-colors hover:border-primary/45 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
            >
              {t('publish.tokenLink')}
              <ArrowRight className="size-3 text-[color:var(--nocturne-lilac)]" aria-hidden="true" />
            </a>
          </section>

          {connectError ? renderError(connectError, 'publish-connect-error') : null}

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" variant="primary" size="sm" className="h-9 gap-1.5 rounded-lg px-3 text-xs pointer-coarse:h-11" disabled={verifying || oauthBusy} data-testid="publish-verify">
                {verifying ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <ShieldCheck className="size-4" aria-hidden="true" />}
                {verifying ? t('publish.verifying') : t('publish.verify')}
              </Button>
              {brokerUrl ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 rounded-lg border-border/80 bg-card/40 px-3 text-xs hover:border-primary/45 pointer-coarse:h-11"
                  disabled={verifying || oauthBusy}
                  onClick={() => {
                    void onOAuthConnect();
                  }}
                  data-testid="publish-oauth"
                >
                  {oauthBusy ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <User className="size-4" aria-hidden="true" />}
                  {oauthBusy ? t('publish.oauthWaiting') : t('publish.oauthConnect')}
                </Button>
              ) : null}
            </div>
            {brokerUrl ? (
              <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{t('publish.oauthHint')}</span>
              </p>
            ) : null}
          </div>
        </form>
      ) : null}

      {step === 'files' && verification ? (
        <div className="flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-primary/25 bg-primary/[0.045] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(221,221,245,0.05)]">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="grid size-8 shrink-0 place-items-center rounded-xl border border-primary/35 bg-primary/15 text-[color:var(--nocturne-lilac)] shadow-[inset_0_1px_0_rgba(221,221,245,0.08)]"
              >
                <User className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground" data-testid="publish-repo-summary">
                  {verification.repo.fullName}
                </p>
                <p className="text-[11px] text-muted-foreground">{t('publish.connectedAs', { user: verification.user.login })}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
              <span
                className={cn(
                  'inline-flex h-5 items-center gap-1 rounded-full border px-2 font-medium',
                  verification.repo.private
                    ? 'border-border/80 bg-background/60 text-muted-foreground'
                    : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                )}
              >
                <span aria-hidden="true" className="block size-1.5 rounded-full bg-current" />
                {verification.repo.private ? t('publish.privateBadge') : t('publish.publicBadge')}
              </span>
              <span className="n-mono inline-flex h-5 items-center gap-1 rounded-full border border-border/70 bg-background/60 px-2 text-muted-foreground">
                <GitBranch className="size-3" aria-hidden="true" />
                {t('publish.defaultBranch', { branch: verification.repo.defaultBranch })}
              </span>
            </div>
          </div>

          <section className={publishPanel} aria-labelledby="publish-target-heading">
            <PublishPanelHeader id="publish-target-heading" icon={GitPullRequest} title={t('publish.targetTitle')} />
            <div className="flex flex-col gap-1.5">
              <span className={fieldLabelClass}>{t('publish.mode')}</span>
              <Tabs value={mode} onValueChange={(value) => setMode(value === 'direct' ? 'direct' : 'pr')} variant="segment">
                <TabsList className="n-scroll h-9 max-w-full justify-start overflow-x-auto pointer-coarse:h-11">
                  <TabsTrigger value="pr" data-testid="publish-mode-pr" className="text-[11px] pointer-coarse:min-h-11">{t('publish.modePr')}</TabsTrigger>
                  <TabsTrigger value="direct" data-testid="publish-mode-direct" className="text-[11px] pointer-coarse:min-h-11">{t('publish.modeDirect')}</TabsTrigger>
                </TabsList>
              </Tabs>
              <p className={sectionHint}>{mode === 'pr' ? t('publish.modePrHint') : t('publish.modeDirectHint')}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <span className={fieldLabelClass}>{t('publish.baseBranch')}</span>
                <Select value={baseBranch} onValueChange={setBaseBranch}>
                  <SelectTrigger className="h-9 w-full rounded-lg border-border/80 bg-card/50 text-xs pointer-coarse:h-11">
                    <SelectValue placeholder={baseBranch} />
                  </SelectTrigger>
                  <SelectContent>
                    {verification.branches.map((branch) => (
                      <SelectItem key={branch} value={branch}>
                        {branch}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {mode === 'pr' ? (
                <Input
                  label={t('publish.branch')}
                  value={headBranch}
                  onChange={setHeadBranch}
                  placeholder={DEFAULT_PR_BRANCH}
                  spellCheck={false}
                  error={headInvalid ? t('export.invalidBranch') : undefined}
                  data-testid="publish-head-branch"
                  classNames={{ root: 'gap-1.5', label: fieldLabelClass, field: fieldClass, input: 'n-mono text-xs' }}
                />
              ) : null}
            </div>
            {mode === 'pr' ? (
              <p className={infoNoteClass}>
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span>{t('publish.branchHint')}</span>
              </p>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={t('publish.outputFolder')}
                value={outDir}
                onChange={setOutDir}
                placeholder={DEFAULT_OUT_DIR}
                spellCheck={false}
                error={outDirInvalid ? t('export.outputFolderInvalid') : undefined}
                data-testid="publish-out-dir"
                classNames={{ root: 'gap-1.5', label: fieldLabelClass, field: fieldClass, input: 'n-mono text-xs' }}
              />
              <Input
                label={t('publish.commitMessage')}
                value={commitMessage}
                onChange={setCommitMessage}
                placeholder="chore(cards): update profile cards"
                spellCheck={false}
                data-testid="publish-commit-message"
                classNames={{ root: 'gap-1.5', label: fieldLabelClass, field: fieldClass, input: 'n-mono text-[11px]' }}
              />
            </div>
            {mode === 'pr' ? (
              <Input
                label={t('publish.prTitle')}
                value={prTitle}
                onChange={setPrTitle}
                placeholder={PUBLISH_PR_TITLE_DEFAULT}
                spellCheck={false}
                data-testid="publish-pr-title"
                classNames={{ root: 'gap-1.5', label: fieldLabelClass, field: fieldClass, input: 'n-mono text-[11px]' }}
              />
            ) : null}
            <p className={infoNoteClass}>
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>{t('publish.pathHint')}</span>
            </p>
          </section>

          <section className={publishPanel} aria-labelledby="publish-files-heading">
            <PublishPanelHeader
              id="publish-files-heading"
              icon={Layers}
              title={t('publish.filesTitle')}
              hint={t('publish.filesHint')}
            />

            {projectFiles.length === 0 ? (
              <p role="alert" className="flex items-start gap-2.5 rounded-xl border border-destructive/50 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{outDirInvalid ? t('export.outputFolderInvalid') : t('export.invalidBranch')}</span>
              </p>
            ) : (
              <div className="n-scroll flex max-h-64 flex-col gap-3 overflow-y-auto rounded-xl border border-border/60 bg-background/30 p-2 pr-1.5">
                {cardSvgFiles.length > 0 ? (
                  <div className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
                      <span aria-hidden="true" className="size-1 rounded-full bg-primary/80" />
                      {t('publish.groupCards')}
                    </span>
                    {cardSvgFiles.map((file) => {
                      const key = keyForFile(file);
                      const status = liveReports[file.path]?.status;
                      return (
                        <div key={file.path} className="flex items-center justify-between gap-2 rounded-lg px-1.5 transition-colors hover:bg-muted/40" data-testid="publish-file-row">
                          <Checkbox
                            checked={!deselected.has(key)}
                            onCheckedChange={(checked) => toggleFile(key, checked)}
                            label={file.path}
                            disabled={publishing}
                            className="min-w-0 py-1 font-mono text-[11px] [&>button]:size-5 pointer-coarse:py-2 pointer-coarse:[&>button]:size-6"
                          />
                          {status ? <StatusBadge status={status} /> : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {otherFiles.length > 0 ? (
                  <div className="flex flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.09em] text-muted-foreground">
                      <span aria-hidden="true" className="size-1 rounded-full bg-primary/80" />
                      {t('publish.groupProject')}
                    </span>
                    {otherFiles.map((file) => {
                      const key = keyForFile(file);
                      const status = liveReports[file.path]?.status;
                      return (
                        <div key={file.path} className="flex items-center justify-between gap-2 rounded-lg px-1.5 transition-colors hover:bg-muted/40" data-testid="publish-file-row">
                          <Checkbox
                            checked={!deselected.has(key)}
                            onCheckedChange={(checked) => toggleFile(key, checked)}
                            label={file.path || WORKFLOW_PATH}
                            disabled={publishing}
                            className="min-w-0 py-1 font-mono text-[11px] [&>button]:size-5 pointer-coarse:py-2 pointer-coarse:[&>button]:size-6"
                          />
                          {status ? <StatusBadge status={status} /> : null}
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
              <span
                className="n-mono inline-flex h-6 items-center rounded-full border border-primary/25 bg-primary/10 px-2 text-[10px] font-medium text-[color:var(--nocturne-lilac)]"
                data-testid="publish-files-count"
              >
                {t('publish.filesCount', { selected: selectedFiles.length, total: projectFiles.length })}
              </span>
              <span
                className="n-mono inline-flex h-6 items-center rounded-md border border-border/70 bg-card/70 px-2 text-[10px] font-medium text-muted-foreground"
                data-testid="publish-total-size"
              >
                {t('export.fileCount', { count: selectedFiles.length, size: formatBytes(totalBytes) })}
              </span>
            </div>
          </section>

          {publishError ? renderError(publishError, 'publish-error') : null}

          {progress ? (
            <div className={cn(publishPanel, 'gap-2 p-3')} data-testid="publish-progress">
              <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-2 font-medium text-foreground">
                  <LoaderCircle className="size-3.5 animate-spin text-[color:var(--nocturne-lilac)]" aria-hidden="true" />
                  {t('publish.progress', { done: progress.done, total: progress.total })}
                </span>
                <span className="n-mono inline-flex h-5 items-center rounded-md border border-border/70 bg-card/70 px-1.5 text-[10px] font-medium text-foreground/90">
                  {progressPercent}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-background ring-1 ring-inset ring-border/70">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              className="h-9 gap-1.5 rounded-lg px-3 text-xs pointer-coarse:h-11"
              onClick={onPublish}
              disabled={publishing || projectFiles.length === 0}
              data-testid="publish-submit"
            >
              {publishing ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
              {publishing ? t('publish.publishing') : t('publish.publish', { count: selectedFiles.length })}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 rounded-lg border-border/80 bg-card/40 px-3 text-xs hover:border-primary/45 pointer-coarse:h-11"
              onClick={() => {
                setStep('connect');
                setPublishError(null);
              }}
              disabled={publishing}
              data-testid="publish-back"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              {t('publish.back')}
            </Button>
          </div>
        </div>
      ) : null}

      {step === 'result' && report ? (
        <div className="flex flex-col gap-3.5">
          <div
            className={cn(
              'flex items-start gap-3 rounded-2xl border px-3.5 py-3 text-xs shadow-[inset_0_1px_0_rgba(221,221,245,0.05)]',
              failedCount > 0 || report.error
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-200'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200',
            )}
            data-testid="publish-result-summary"
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid size-8 shrink-0 place-items-center rounded-xl border',
                failedCount > 0 || report.error
                  ? 'border-amber-500/40 bg-amber-500/10'
                  : 'border-emerald-500/40 bg-emerald-500/10',
              )}
            >
              {writtenCount === 0 ? (
                <TriangleAlert className="size-4" />
              ) : failedCount > 0 || report.error ? (
                <TriangleAlert className="size-4" />
              ) : (
                <CircleCheck className="size-4" />
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-sm font-semibold leading-5">
                {writtenCount === 0
                  ? t('publish.resultFailed')
                  : failedCount > 0
                    ? t('publish.resultPartial')
                    : t('publish.resultSuccess', { count: writtenCount, repo: `${report.owner}/${report.repo}` })}
              </span>
              {failedCount > 0 ? <span>{t('publish.partialWarning')}</span> : null}
              {report.error ? <span>{t('publish.prError', { message: errorMessage(report.error) })}</span> : null}
              {report.mode === 'pr' && report.pr ? (
                <span data-testid="publish-pr-summary">
                  {report.pr.created
                    ? t('publish.resultPrCreated', { number: report.pr.number })
                    : t('publish.resultPrExisting', { number: report.pr.number })}
                </span>
              ) : null}
              {report.mode === 'direct' ? (
                <span>{t('publish.resultDirect', { branch: report.baseBranch })}</span>
              ) : null}
            </div>
          </div>

          {report.pr ? (
            <a
              href={report.pr.url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="publish-pr-link"
              className="inline-flex h-9 w-fit items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/10 px-3 text-xs font-medium text-foreground outline-none transition-colors hover:border-primary/55 hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11"
            >
              {t('publish.resultPrLink')} #{report.pr.number}
              <ArrowRight className="size-3.5 text-[color:var(--nocturne-lilac)]" aria-hidden="true" />
            </a>
          ) : null}

          <section className={publishPanel} aria-labelledby="publish-report-heading">
            <PublishPanelHeader id="publish-report-heading" icon={FileText} title={t('publish.resultFiles')} />
            {reportCounts.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5" data-testid="publish-report-counts">
                {reportCounts.map((item) => (
                  <span key={item.status} className="inline-flex items-center gap-1">
                    <StatusBadge status={item.status} />
                    <span className="n-mono text-[10px] font-semibold text-foreground">×{item.count}</span>
                  </span>
                ))}
              </div>
            ) : null}
            <ul className="n-scroll flex max-h-72 flex-col gap-1.5 overflow-y-auto pr-1" data-testid="publish-file-report">
              {report.files.map((file, index) => (
                <li
                  key={`${file.path}-${index}`}
                  data-testid="publish-result-file"
                  data-status={file.status}
                  className="flex items-start justify-between gap-2.5 rounded-xl border border-border/70 bg-background/40 px-2.5 py-2"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-1 block size-1.5 shrink-0 rounded-full',
                        file.status === 'failed'
                          ? 'bg-destructive'
                          : file.status === 'unchanged'
                            ? 'bg-muted-foreground'
                            : 'bg-primary',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="n-mono break-all text-[11px] text-foreground">{file.path}</p>
                      {file.error ? <p className="mt-0.5 text-[10px] text-destructive">{file.error}</p> : null}
                    </div>
                  </div>
                  <StatusBadge status={file.status} />
                </li>
              ))}
            </ul>
          </section>

          <p className={infoNoteClass}>
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-[color:var(--nocturne-lilac)]" aria-hidden="true" />
            <span>{t('publish.revokeHint')}</span>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" size="sm" className="h-9 gap-1.5 rounded-lg px-3 text-xs pointer-coarse:h-11" onClick={closeModal} data-testid="publish-done">
              <Check className="size-4" aria-hidden="true" />
              {t('publish.resultDone')}
            </Button>
            <Button variant="outline" size="sm" className="h-9 gap-1.5 rounded-lg border-border/80 bg-card/40 px-3 text-xs hover:border-primary/45 pointer-coarse:h-11" onClick={onBackToFiles} data-testid="publish-again">
              <ArrowLeft className="size-4" aria-hidden="true" />
              {t('publish.resultBack')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
