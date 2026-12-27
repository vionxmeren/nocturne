#!/usr/bin/env node
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import readlinePromises from 'node:readline/promises';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const DEFAULT_TOPICS = [
  'github-template',
  'repository-template',
  'community-health',
  'issue-forms',
  'github-actions',
  'release-please',
  'astro-starlight',
  'documentation',
  'i18n',
  'conventional-commits',
  'prelude',
];

export const REQUIRED_CHECKS = [
  'scripts',
  'markdown',
  'yaml',
  'workflow-security',
  'spell',
  'links',
  'i18n',
  'pr-title',
  'dependency-review',
  'lighthouse',
  'build',
];

export const DEPENDABOT_APP_ID = 29110;

export const DEFAULT_TEMPLATE_DESCRIPTION =
  'Batteries-included trilingual template: community health, forms, CI, docs, and automation for every new repository.';

export const DESIRED_DISCUSSION_CATEGORIES = [
  {
    name: 'Announcements',
    slug: 'announcements',
    format: 'ANNOUNCEMENT',
    emoji: ':mega:',
    description: 'Release notes, template updates and important changes from maintainers.',
  },
  {
    name: 'General',
    slug: 'general',
    format: 'OPEN',
    emoji: ':speech_balloon:',
    description: 'General chat about the project.',
  },
  {
    name: 'Ideas',
    slug: 'ideas',
    format: 'OPEN',
    emoji: ':bulb:',
    description: 'Share ideas for the project before opening a feature request.',
  },
  {
    name: 'Q&A',
    slug: 'q-a',
    format: 'QUESTION',
    emoji: ':pray:',
    description: 'Ask for help with setup, CI or docs. Answers can be marked as the solution.',
  },
  {
    name: 'Show and tell',
    slug: 'show-and-tell',
    format: 'OPEN',
    emoji: ':raised_hands:',
    description: 'Share sites, tools and projects built from the template.',
  },
  {
    name: 'Polls',
    slug: 'polls',
    format: 'POLL',
    emoji: ':ballot_box:',
    description: 'Vote on template defaults, tooling and direction.',
  },
];

export const MANUAL_GAPS = [
  'Upload the social preview image from assets/brand/export/social-preview.png (Settings -> General -> Social preview).',
  'Configure repository extras in Settings -> General: turn off Allow comments on individual commits, keep Include Git LFS objects in archives off, keep Limit how many branches and tags can be updated in a single push off, and keep Auto-close issues with merged linked pull requests on.',
  'Configure GitHub Copilot in Settings -> Copilot: set Review effort level to Adaptive, Maximum review effort to Balanced, Allow Copilot to use MCP tools when reviewing pull requests ON, Search public repositories ON, Filter comments by severity to Show all comments and Use custom instructions ON; set Secret Protection AI Scan, License compliance and Dependency vulnerabilities ON, Allow Copilot to approve pull requests ON and Limit approvals to certain file paths blank; set Sandbox size to Small (S), Require approval for workflow runs ON, Allow automations ON, Allow shared automations OFF, Require write access to trigger automations ON, Only allow automations to update the resource that triggered them OFF, Require approval for workflows on automation pull requests ON, and CodeQL code scanning, Copilot code review, Secret scanning and Dependency vulnerability checks ON; set Dreaming ON on Copilot Pro, Pro+ or Max and OFF on Copilot Free or a budget plan.',
  'Configure Agent suggestions for issues in Settings -> Planning -> Agent suggestions for issues: set the automation level to Full automation.',
  'Configure private vulnerability reporting in Settings -> Security and quality -> Advanced Security -> Private vulnerability reporting: enable Require a CWE assignment ON and set Daily advisory limit to 10; keep Trusted reporters empty by default and add only researchers with a useful reporting track record and maintainer approval.',
  'Optional (off by default): connect the Cloudflare Pages Git integration (root /, build command npm run site:build, output web/dist, Node 24) for preview builds, or set the public build variable PUBLIC_CF_ANALYTICS_TOKEN only if cookie-less Cloudflare Web Analytics is wanted. Read the privacy impact and Content Security Policy notes in the GitHub settings guide before enabling either.',
  'Optional (off by default): deploy workers/oauth with npx wrangler@4 deploy --config workers/oauth/wrangler.toml, register a GitHub OAuth App, set GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET and ALLOWED_ORIGINS as Worker secrets, then set the repository variable PUBLIC_OAUTH_BROKER_URL to https://<worker-host> so the Publish dialog shows Connect with GitHub. The committed Wrangler config includes the Durable Object strict rate limiter and strict security headers; enable token expiration in the OAuth App before enabling it. See the Publish guide and workers/oauth/README.md.',
  'Configure pull request limit exemptions and the bypass list in Settings -> Moderation options -> Interaction limits -> Pull request limits: the creation cap (5 open pull requests per user, drafts counted) is applied by setup; leave Exempt users based on account age OFF, set Exempt users based on merged pull requests ON with minimum 10, and keep the bypass list empty by default.',
  'Create fine-grained PATs: RELEASE_PLEASE_TOKEN (contents and pull requests: write). Generated projects also need TEMPLATE_SYNC_TOKEN (contents and pull requests: write for the template and the generated repo). Set them with gh secret set.',
  'Finish Project views and built-in workflows in the GitHub UI; Project v2 views and workflows may be UI-only.',
  'Optional: add a custom domain and docs/public/CNAME.',
  'Optional later: enable CodeQL default setup once real code exists.',
  'Rerun npm run setup:github -- --yes after the first CI run if required status check names were not reported yet.',
];

const HELP_TEXT = `Usage: npm run setup:github -- [options]

Configure GitHub repository settings for a Prelude-generated project.

Options:
  --dry-run                  Print the planned gh API calls and payloads (default)
  --yes                      Apply the changes (without it, setup is a dry run)
  --repo <owner/name>        Repository to configure (default: .prelude.json or gh repo view)
  --title <Title>            Project title for PROJECT_TITLE and the project board
  --description <text>       Project description for PROJECT_DESCRIPTION
  --help                     Show this help

Secrets are never printed or written to disk. PAT prompts use hidden input.`;

export function parseSetupArgs(argv) {
  const options = {
    yes: false,
    dryRun: false,
    repo: undefined,
    title: undefined,
    description: undefined,
    help: false,
  };
  const valueFlags = new Map([
    ['--repo', 'repo'],
    ['--title', 'title'],
    ['--description', 'description'],
  ]);
  const booleanFlags = new Map([
    ['--yes', 'yes'],
    ['--dry-run', 'dryRun'],
    ['--help', 'help'],
    ['-h', 'help'],
  ]);

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    let flag = arg;
    let inlineValue;
    if (arg.startsWith('--') && arg.includes('=')) {
      const eq = arg.indexOf('=');
      flag = arg.slice(0, eq);
      inlineValue = arg.slice(eq + 1);
    } else if (arg === '-h') {
      flag = '--help';
    }
    if (!valueFlags.has(flag) && !booleanFlags.has(flag)) {
      throw new Error(`Unknown option: ${arg}`);
    }
    if (booleanFlags.has(flag)) {
      const key = booleanFlags.get(flag);
      if (inlineValue !== undefined) {
        if (inlineValue === 'true') options[key] = true;
        else if (inlineValue === 'false') options[key] = false;
        else throw new Error(`Option ${flag} expects true or false.`);
      } else {
        options[key] = true;
      }
      continue;
    }
    const key = valueFlags.get(flag);
    if (inlineValue !== undefined) {
      options[key] = inlineValue;
      continue;
    }
    if (index + 1 >= argv.length) throw new Error(`Option ${flag} requires a value.`);
    index += 1;
    options[key] = argv[index];
  }
  if (options.repo !== undefined && !/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/.test(options.repo)) {
    throw new Error('Repository must use the form owner/name.');
  }
  return options;
}

export function redactSecrets(input, secrets = []) {
  let text = String(input ?? '');
  for (const secret of secrets) {
    if (typeof secret === 'string' && secret.length > 0) {
      text = text.split(secret).join('[REDACTED]');
    }
  }
  text = text.replace(/github_pat_[A-Za-z0-9_]+/g, '[REDACTED]');
  text = text.replace(/\bgh[pousr]_[A-Za-z0-9_]+/g, '[REDACTED]');
  return text;
}

export function titleCase(name) {
  return String(name)
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function buildDefaultHomepage(owner, repo) {
  return `https://${owner}.github.io/${repo}/`;
}

export function buildRepoDesiredFields({ description, homepage, isTemplate }) {
  const desired = {
    homepage,
    has_issues: true,
    has_discussions: true,
    has_projects: true,
    has_wiki: false,
    pull_request_creation_policy: 'collaborators_only',
    is_template: Boolean(isTemplate),
    allow_squash_merge: true,
    allow_merge_commit: false,
    allow_rebase_merge: false,
    delete_branch_on_merge: true,
    allow_auto_merge: true,
    allow_update_branch: true,
    squash_merge_commit_title: 'PR_TITLE',
    squash_merge_commit_message: 'COMMIT_MESSAGES',
    web_commit_signoff_required: true,
  };
  if (description) desired.description = description;
  return desired;
}

export function diffRepoPatch(existing, desired) {
  const patch = {};
  for (const [key, value] of Object.entries(desired)) {
    if (JSON.stringify(existing?.[key]) !== JSON.stringify(value)) {
      patch[key] = value;
    }
  }
  return patch;
}

export function buildTopicsPayload() {
  return { names: [...DEFAULT_TOPICS] };
}

export function buildSecurityPayload() {
  return {
    security_and_analysis: {
      dependabot_alerts: { status: 'enabled' },
      dependabot_security_updates: { status: 'enabled' },
      secret_scanning: { status: 'enabled' },
      secret_scanning_push_protection: { status: 'enabled' },
    },
  };
}

export function buildActionsWorkflowPermissionsPayload() {
  return {
    default_workflow_permissions: 'read',
    can_approve_pull_request_reviews: true,
  };
}

export function buildForkApprovalPayload() {
  return { approval_policy: 'first_time_contributors' };
}

export function buildPullRequestCreationCapPayload() {
  return { enabled: true, max_open_pull_requests: 5, include_drafts: true };
}

export function buildActionsPermissionsPayload() {
  return { enabled: true, allowed_actions: 'selected', sha_pinning_required: true };
}

export const SELECTED_ACTION_PATTERNS = [
  'amannn/action-semantic-pull-request@*',
  'AndreasAugustin/actions-template-sync@*',
  'crate-ci/typos@*',
  'crazy-max/ghaction-github-labeler@*',
  'googleapis/release-please-action@*',
  'ibiqlik/action-yamllint@*',
  'lycheeverse/lychee-action@*',
  'ossf/scorecard-action@*',
  'pnpm/action-setup@*',
  'raven-actions/actionlint@*',
  'withastro/action@*',
  'zizmorcore/zizmor-action@*',
];

export function buildSelectedActionsPayload() {
  return {
    github_owned_allowed: true,
    verified_allowed: true,
    patterns_allowed: [...SELECTED_ACTION_PATTERNS],
  };
}

export function buildBranchRuleset({ name, branch, dependabotActorId = DEPENDABOT_APP_ID }) {
  return {
    name,
    target: 'branch',
    enforcement: 'active',
    conditions: {
      ref_name: {
        include: [`refs/heads/${branch}`],
        exclude: [],
      },
    },
    bypass_actors: [
      { actor_id: 5, actor_type: 'RepositoryRole', bypass_mode: 'always' },
      { actor_id: dependabotActorId, actor_type: 'Integration', bypass_mode: 'always' },
    ],
    rules: [
      { type: 'deletion' },
      { type: 'non_fast_forward' },
      { type: 'required_linear_history' },
      { type: 'required_signatures' },
      {
        type: 'pull_request',
        parameters: {
          required_approving_review_count: 0,
          dismiss_stale_reviews_on_push: true,
          require_code_owner_review: false,
          require_last_push_approval: false,
          required_review_thread_resolution: true,
        },
      },
      {
        type: 'required_status_checks',
        parameters: {
          strict_required_status_checks_policy: true,
          do_not_enforce_on_create: false,
          required_status_checks: REQUIRED_CHECKS.map((context) => ({ context })),
        },
      },
    ],
  };
}

export function buildTagRuleset() {
  return {
    name: 'protect-tags',
    target: 'tag',
    enforcement: 'active',
    conditions: {
      ref_name: {
        include: ['refs/tags/v*'],
        exclude: [],
      },
    },
    bypass_actors: [{ actor_id: 5, actor_type: 'RepositoryRole', bypass_mode: 'always' }],
    rules: [{ type: 'deletion' }, { type: 'non_fast_forward' }],
  };
}

export function buildRulesetPayloads(options = {}) {
  return [
    buildBranchRuleset({
      name: 'protect-production',
      branch: 'production',
      dependabotActorId: options.dependabotActorId ?? DEPENDABOT_APP_ID,
    }),
    buildBranchRuleset({
      name: 'protect-development',
      branch: 'development',
      dependabotActorId: options.dependabotActorId ?? DEPENDABOT_APP_ID,
    }),
    buildTagRuleset(),
  ];
}

function canonicalRules(rules) {
  return (rules ?? [])
    .map((rule) => ({
      type: rule.type,
      ...(rule.parameters ? { parameters: rule.parameters } : {}),
    }))
    .sort((a, b) => a.type.localeCompare(b.type));
}

function canonicalBypass(actors) {
  return (actors ?? [])
    .map((actor) => ({
      actor_id: actor.actor_id,
      actor_type: actor.actor_type,
      bypass_mode: actor.bypass_mode,
    }))
    .sort((a, b) => `${a.actor_type}:${a.actor_id}`.localeCompare(`${b.actor_type}:${b.actor_id}`));
}

export function rulesetsEqual(existing, desired) {
  if (!existing) return false;
  return (
    existing.name === desired.name &&
    existing.target === desired.target &&
    existing.enforcement === desired.enforcement &&
    JSON.stringify(existing.conditions ?? {}) === JSON.stringify(desired.conditions) &&
    JSON.stringify(canonicalRules(existing.rules)) === JSON.stringify(canonicalRules(desired.rules)) &&
    JSON.stringify(canonicalBypass(existing.bypass_actors)) ===
      JSON.stringify(canonicalBypass(desired.bypass_actors))
  );
}

export function parseLabelsYaml(text) {
  const labels = [];
  let current = null;
  const scalar = (raw) => {
    let value = String(raw ?? '').trim();
    if (value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
      value = value.slice(1, -1).replace(/''/g, "'");
    } else if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
      value = value.slice(1, -1).replace(/\\"/g, '"');
    } else {
      const comment = value.search(/\s#/);
      if (comment >= 0) value = value.slice(0, comment).trim();
    }
    return value;
  };
  for (const line of String(text).split(/\r?\n/)) {
    const nameMatch = /^\s*-\s+name\s*:\s*(.*)$/.exec(line);
    if (nameMatch) {
      if (current) labels.push(current);
      current = { name: scalar(nameMatch[1]), color: '', description: '' };
      continue;
    }
    if (!current) continue;
    const colorMatch = /^\s+color\s*:\s*(.*)$/.exec(line);
    if (colorMatch) {
      current.color = scalar(colorMatch[1]);
      continue;
    }
    const descMatch = /^\s+description\s*:\s*(.*)$/.exec(line);
    if (descMatch) {
      current.description = scalar(descMatch[1]);
    }
  }
  if (current) labels.push(current);
  return labels.filter((label) => label.name.length > 0);
}

export function normalizeLabelColor(color) {
  return String(color ?? '')
    .trim()
    .replace(/^#/, '')
    .toLowerCase();
}

export function buildDiscussionCategoriesCalls() {
  return DESIRED_DISCUSSION_CATEGORIES.map((category) => ({
    method: 'GRAPHQL',
    description: `Ensure discussion category ${category.name} (format ${category.format}, slug ${category.slug})`,
    payload: { mutation: 'createDiscussionCategory', input: category },
  }));
}

export function buildProjectBoardCalls(title) {
  const projectTitle = `${title || 'Project'} Roadmap`;
  return [
    {
      method: 'GRAPHQL',
      description: 'Query repository id, owner id, and existing projects',
      payload: { query: 'repository(owner, name) { id owner { id login __typename } projectsV2(first: 20) { nodes { id title url public } } }' },
    },
    {
      method: 'GRAPHQL',
      description: `Create public project "${projectTitle}" and link it to the repository if missing`,
      payload: { mutation: 'createProjectV2', input: { title: projectTitle, repositoryId: '<repository id>' } },
    },
    {
      method: 'GRAPHQL',
      description: 'Make the project public if needed',
      payload: { mutation: 'updateProjectV2', input: { public: true } },
    },
    {
      method: 'GRAPHQL',
      description: 'Create single-select fields Priority (P1 - High, P2 - Medium, P3 - Low) and Size (S, M, L) if missing',
      payload: { mutation: 'createProjectV2Field', input: { dataType: 'SINGLE_SELECT', names: ['Priority', 'Size'] } },
    },
    {
      method: 'GRAPHQL',
      description: 'Link the project to the repository if not linked',
      payload: { mutation: 'linkProjectV2ToRepository', input: { projectId: '<project id>', repositoryId: '<repository id>' } },
    },
  ];
}

function buildDryRunSteps(context) {
  const { owner, repo, fullRepo, title, description, isTemplate, isGenerated, templateRepo, labels } =
    context;
  const homepage = buildDefaultHomepage(owner, repo);
  const desiredRepo = buildRepoDesiredFields({ description, homepage, isTemplate });
  const variables = [
    { name: 'PROJECT_TITLE', value: title },
    { name: 'PROJECT_DESCRIPTION', value: description },
  ];
  if (isGenerated) {
    variables.push({ name: 'TEMPLATE_REPO', value: templateRepo || `${owner}/prelude` });
  }

  const labelCalls = labels && labels.length > 0
    ? labels.map((label) => ({
        method: 'POST/PATCH',
        endpoint: `/repos/${fullRepo}/labels`,
        payload: { name: label.name, color: normalizeLabelColor(label.color), description: label.description },
        description: `Create or update label ${label.name}`,
      }))
    : [
        {
          method: 'POST',
          endpoint: `/repos/${fullRepo}/actions/workflows/label-sync.yml/dispatches`,
          payload: { ref: 'production' },
          description: 'Trigger the label-sync workflow after the first push (.github/labels.yml was not found locally)',
        },
      ];

  return [
    {
      id: 'repo',
      title: '1. Repo, branches and merges',
      status: 'planned',
      calls: [
        {
          method: 'PATCH',
          endpoint: `/repos/${fullRepo}`,
          payload: desiredRepo,
          description: 'Update description, homepage, features, template flag, and merge settings',
        },
        {
          method: 'PUT',
          endpoint: `/repos/${fullRepo}/topics`,
          payload: buildTopicsPayload(),
          description: 'Set repository topics',
        },
        {
          method: 'GET',
          endpoint: `/repos/${fullRepo}`,
          description: 'Read current repository settings and default branch',
        },
        {
          method: 'PATCH',
          endpoint: `/repos/${fullRepo}`,
          payload: { default_branch: 'production' },
          description: 'Set default branch to production if it exists and is not already default (never create main)',
        },
        {
          method: 'POST',
          endpoint: `/repos/${fullRepo}/git/refs`,
          payload: { ref: 'refs/heads/development', sha: '<production branch sha>' },
          description: 'Create development from production if it is missing',
        },
      ],
      notes: [
        'Never creates main. If production does not exist, create it from the first commit and set it as default before rerunning.',
      ],
      manualFallback: [],
    },
    {
      id: 'security',
      title: '2. Security',
      status: 'planned',
      calls: [
        {
          method: 'PATCH',
          endpoint: `/repos/${fullRepo}`,
          payload: buildSecurityPayload(),
          description: 'Enable Dependabot alerts, security updates, secret scanning, and push protection',
        },
        {
          method: 'PUT',
          endpoint: `/repos/${fullRepo}/private-vulnerability-reporting`,
          description: 'Enable private vulnerability reporting',
        },
        {
          method: 'PUT',
          endpoint: `/repos/${fullRepo}/actions/permissions/workflow`,
          payload: buildActionsWorkflowPermissionsPayload(),
          description: 'Set default GITHUB_TOKEN permissions to read-only',
        },
        {
          method: 'PUT',
          endpoint: `/repos/${fullRepo}/actions/permissions/fork-pr-contributor-approval`,
          payload: buildForkApprovalPayload(),
          description: 'Require approval for fork pull requests from first-time contributors',
        },
        {
          method: 'PUT',
          endpoint: `/repos/${fullRepo}/immutable-releases`,
          description: 'Enable release immutability',
        },
        {
          method: 'PATCH',
          endpoint: `/repos/${fullRepo}/interaction-limits/pulls/creation-cap`,
          payload: buildPullRequestCreationCapPayload(),
          description: 'Set pull request creation cap to 5 open pull requests per user, counting drafts',
        },
        {
          method: 'PUT',
          endpoint: `/repos/${fullRepo}/actions/permissions`,
          payload: buildActionsPermissionsPayload(),
          description: 'Allow owner and selected actions with full-length SHA pinning',
        },
        {
          method: 'PUT',
          endpoint: `/repos/${fullRepo}/actions/permissions/selected-actions`,
          payload: buildSelectedActionsPayload(),
          description: 'Allow GitHub-authored, verified and pinned third-party actions used by the workflows',
        },
      ],
      notes: [
        'Dependency graph is enabled by default on public repositories; verify it in Settings -> Security if the API does not expose it.',
      ],
      manualFallback: [],
    },
    {
      id: 'pages',
      title: '3. Pages',
      status: 'planned',
      calls: [
        {
          method: 'POST/PUT',
          endpoint: `/repos/${fullRepo}/pages`,
          payload: { build_type: 'workflow' },
          description: 'Set GitHub Pages source to GitHub Actions (build_type: workflow)',
        },
        {
          method: 'GET/PUT',
          endpoint: `/repos/${fullRepo}/environments/github-pages`,
          payload: {},
          description: 'Ensure the github-pages environment exists; a first deployment may create it (409 or 404 is handled)',
        },
      ],
      notes: ['The first Pages deployment still needs a push to production.'],
      manualFallback: [],
    },
    {
      id: 'rulesets',
      title: '4. Rulesets',
      status: 'planned',
      calls: buildRulesetPayloads().map((payload) => ({
        method: 'POST/PUT',
        endpoint: `/repos/${fullRepo}/rulesets`,
        payload,
        description: `Create or update ruleset ${payload.name}`,
      })),
      notes: [
        'Required status checks may need a second run after the first CI run. Confirm the Dependabot bypass actor in the ruleset UI if its ID differs.',
      ],
      manualFallback: [],
    },
    {
      id: 'discussions',
      title: '5. Discussions',
      status: 'planned',
      calls: buildDiscussionCategoriesCalls(),
      notes: [
        'Categories are created in this order: Announcements, General, Ideas, Q&A (Question), Show and tell, Polls. Verify slugs match .github/DISCUSSION_TEMPLATE forms (q-a, ideas, general, show-and-tell).',
      ],
      manualFallback: [],
    },
    {
      id: 'labels',
      title: '6. Labels',
      status: 'planned',
      calls: labelCalls,
      notes: [
        labels && labels.length > 0
          ? `.github/labels.yml defines ${labels.length} labels; expected 23.`
          : '.github/labels.yml was not found locally; push first and trigger the label-sync workflow, or rerun this script after the push.',
      ],
      manualFallback: [],
    },
    {
      id: 'variables',
      title: '7. Variables and secrets',
      status: 'planned',
      calls: [
        ...variables.map((variable) => ({
          method: 'POST/PATCH',
          endpoint: `/repos/${fullRepo}/actions/variables`,
          payload: variable,
          description: `Set repository variable ${variable.name}`,
        })),
        ...(isGenerated
          ? [
              {
                argv: ['secret', 'set', 'RELEASE_PLEASE_TOKEN', '--repo', fullRepo],
                description:
                  'Prompt with hidden input and set RELEASE_PLEASE_TOKEN (no value is printed)',
              },
              {
                argv: ['secret', 'set', 'TEMPLATE_SYNC_TOKEN', '--repo', fullRepo],
                description:
                  'Prompt with hidden input and set TEMPLATE_SYNC_TOKEN (no value is printed)',
              },
            ]
          : []),
      ],
      notes: [
        isGenerated
          ? 'TEMPLATE_REPO is set for generated projects.'
          : 'TEMPLATE_REPO is skipped because this repository is the template itself.',
        'PUBLIC_CF_ANALYTICS_TOKEN is unset by default; set it only if cookie-less Cloudflare Web Analytics is wanted.',
        'PUBLIC_OAUTH_BROKER_URL is unset by default; set it only after deploying workers/oauth.',
      ],
      manualFallback: [],
    },
    {
      id: 'project',
      title: '8. Project v2',
      status: 'planned',
      calls: buildProjectBoardCalls(title),
      notes: [
        'Views and built-in workflows are usually UI-only and remain in the manual checklist. Project v2 needs the project scope; if missing run: gh auth refresh -s project',
      ],
      manualFallback: [],
    },
  ];
}

function isNotFound(result) {
  const text = `${result.stderr ?? ''}\n${result.stdout ?? ''}`;
  return /HTTP 404|\b404\b|Not Found/i.test(text);
}

function isMissingScope(result) {
  const text = `${result.stderr ?? ''}\n${result.stdout ?? ''}`;
  return /scope|Resource not accessible|403|project/i.test(text);
}

export function createGhRunner({ exec, binary = process.env.GH_BIN || 'gh' } = {}) {
  return {
    async run(args, options = {}) {
      if (typeof exec === 'function') {
        const result = await exec(args, options);
        return {
          status: result?.status ?? (result?.ok ? 0 : 1),
          stdout: result?.stdout ?? '',
          stderr: result?.stderr ?? '',
        };
      }
      const child = spawnSync(binary, args, {
        encoding: 'utf8',
        input: options.input,
        env: process.env,
        maxBuffer: 16 * 1024 * 1024,
        shell: false,
      });
      if (child.error) {
        return { status: 127, stdout: child.stdout ?? '', stderr: String(child.error.message) };
      }
      return {
        status: child.status ?? 1,
        stdout: child.stdout ?? '',
        stderr: child.stderr ?? '',
      };
    },
  };
}

async function readPreludeInfo(root) {
  try {
    const text = await fs.readFile(path.join(root, '.prelude.json'), 'utf8');
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object') return parsed;
    return null;
  } catch (error) {
    if (error && error.code === 'ENOENT') return null;
    return null;
  }
}

async function readLabelsFile(root) {
  try {
    const text = await fs.readFile(path.join(root, '.github', 'labels.yml'), 'utf8');
    return { text, labels: parseLabelsYaml(text) };
  } catch (error) {
    if (error && error.code === 'ENOENT') return { text: null, labels: [] };
    throw error;
  }
}

function formatPlannedCall(call) {
  if (call.argv) {
    return `$ gh ${call.argv.join(' ')}`;
  }
  const method = call.method === 'GET' ? 'GET' : call.method;
  const base =
    method === 'GRAPHQL'
      ? '$ gh api graphql --input -'
      : method === 'GET'
        ? `$ gh api ${call.endpoint}`
        : `$ gh api --method ${method} ${call.endpoint}${call.payload !== undefined ? ' --input -' : ''}`;
  const payload =
    call.payload !== undefined && method !== 'GRAPHQL'
      ? ` ${JSON.stringify(call.payload)}`
      : call.payload !== undefined
        ? ` # ${JSON.stringify(call.payload)}`
        : '';
  return `${base}${payload}`;
}

export function formatSetupResult(result) {
  const lines = [];
  if (result.error) {
    lines.push(`setup:github: ${result.error}`);
    return lines.join('\n');
  }
  if (result.dryRun) {
    lines.push('GitHub setup dry run. No repository settings were changed.');
  } else if (result.exitCode === 0) {
    lines.push('GitHub setup complete.');
  } else {
    lines.push('GitHub setup finished with failures. Review the manual fallbacks below.');
  }
  lines.push(`Repository: ${result.repo}`);

  for (const step of result.steps) {
    lines.push('');
    lines.push(`[${step.status}] ${step.title}`);
    for (const detail of step.details ?? []) lines.push(`  - ${detail}`);
    for (const call of step.calls ?? []) {
      lines.push(`  - ${call.description ? `${call.description}: ` : ''}${formatPlannedCall(call)}`);
    }
    for (const note of step.notes ?? []) lines.push(`  Note: ${note}`);
    if (step.error) lines.push(`  Error: ${step.error}`);
    if (step.manualFallback && step.manualFallback.length > 0) {
      lines.push('  Manual fallback:');
      for (const item of step.manualFallback) lines.push(`    - ${item}`);
    }
  }

  if (result.manualGaps && result.manualGaps.length > 0) {
    lines.push('');
    lines.push('Manual gaps (always manual):');
    for (const gap of result.manualGaps) lines.push(`  - ${gap}`);
  }
  if (result.dryRun) {
    lines.push('');
    lines.push('Dry run only. Re-run with --yes to apply.');
  }
  return lines.join('\n');
}

export async function runSetupGithub(options = {}) {
  const root = path.resolve(options.root ?? process.cwd());
  const dryRun = options.dryRun === true || !options.yes;
  const interactive =
    typeof options.promptText === 'function' ||
    typeof options.promptSecret === 'function' ||
    Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const knownSecrets = [];
  const redact = (text) => redactSecrets(text, knownSecrets);
  const runner = createGhRunner({ exec: options.exec, binary: options.ghBinary });
  const preludeInfo = await readPreludeInfo(root);

  // Resolve repository target.
  let fullRepo = options.repo;
  if (!fullRepo && preludeInfo && preludeInfo.owner && preludeInfo.name) {
    fullRepo = `${preludeInfo.owner}/${preludeInfo.name}`;
  }
  if (!fullRepo) {
    const view = await runner.run(['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner'], {});
    if ((view.status ?? 1) === 0 && view.stdout.trim()) {
      fullRepo = view.stdout.trim().split(/\r?\n/)[0];
    } else {
      const message = redact(
        `Could not determine the repository. Pass --repo owner/name or run inside a GitHub clone. ${view.stderr ?? ''}`.trim(),
      );
      return {
        exitCode: 1,
        error: message,
        dryRun,
        repo: '',
        steps: [],
        manualGaps: MANUAL_GAPS,
      };
    }
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9._-]+$/.test(fullRepo)) {
    return {
      exitCode: 1,
      error: 'Repository must use the form owner/name.',
      dryRun,
      repo: fullRepo,
      steps: [],
      manualGaps: MANUAL_GAPS,
    };
  }
  const [owner, repo] = fullRepo.split('/');
  const isGenerated = Boolean(preludeInfo && preludeInfo.initialized === true);
  const isTemplate =
    options.isTemplate !== undefined
      ? Boolean(options.isTemplate)
      : !isGenerated && repo === 'prelude';

  let labelsInfo = { text: null, labels: [] };
  try {
    labelsInfo = await readLabelsFile(root);
  } catch (error) {
    labelsInfo = { text: null, labels: [] };
  }

  const preflightFallback = ['Run: gh auth login', 'For Project v2: gh auth refresh -s project'];
  const authResult = await runner.run(['auth', 'status'], {});
  const authOk = (authResult.status ?? 1) === 0;
  const preflightStep = authOk
    ? { id: 'preflight', title: '0. GitHub CLI preflight', status: dryRun ? 'planned' : 'ok', details: ['gh auth status succeeded.'], notes: [], manualFallback: [] }
    : {
        id: 'preflight',
        title: '0. GitHub CLI preflight',
        status: 'failed',
        details: [],
        error: redact((authResult.stderr || authResult.stdout || 'gh auth status failed.').trim()),
        notes: [],
        manualFallback: [...preflightFallback],
      };

  const fallbackTitle =
    options.title ??
    preludeInfo?.title ??
    (repo === 'prelude' ? 'Prelude' : titleCase(repo));
  const fallbackDescription =
    options.description ??
    preludeInfo?.description ??
    (repo === 'prelude' ? DEFAULT_TEMPLATE_DESCRIPTION : '');
  const templateRepo = preludeInfo?.template ?? `${owner}/prelude`;

  if (dryRun) {
    const steps = [preflightStep, ...buildDryRunSteps({
      owner,
      repo,
      fullRepo,
      title: fallbackTitle,
      description: fallbackDescription,
      isTemplate,
      isGenerated,
      templateRepo,
      labels: labelsInfo.labels,
    })];
    const exitCode = steps.some((step) => step.status === 'failed') ? 1 : 0;
    return {
      exitCode,
      dryRun: true,
      repo: fullRepo,
      steps,
      manualGaps: MANUAL_GAPS,
    };
  }

  if (!authOk) {
    return {
      exitCode: 1,
      dryRun: false,
      repo: fullRepo,
      steps: [preflightStep],
      manualGaps: MANUAL_GAPS,
    };
  }

  const steps = [preflightStep];
  const state = {
    title: fallbackTitle,
    description: fallbackDescription,
    existingRepo: null,
  };

  const executeGhDirect = async (args, { input, secret = false } = {}) => {
    const result = await runner.run(args, input === undefined ? {} : { input });
    return {
      status: result.status ?? 1,
      stdout: redact(result.stdout ?? ''),
      stderr: redact(result.stderr ?? ''),
      secret,
    };
  };

  const apiRequest = async (method, endpoint, payload) => {
    const args = ['api'];
    if (method !== 'GET') args.push('--method', method);
    args.push(endpoint);
    let input;
    if (payload !== undefined) {
      args.push('--input', '-');
      input = JSON.stringify(payload);
    }
    const result = await executeGhDirect(args, { input });
    let json = null;
    if (result.stdout.trim()) {
      try {
        json = JSON.parse(result.stdout);
      } catch {
        json = null;
      }
    }
    return { ...result, ok: result.status === 0, json };
  };

  const graphql = async (query, variables = {}) => {
    const result = await executeGhDirect(['api', 'graphql', '--input', '-'], {
      input: JSON.stringify({ query, variables }),
    });
    let json = null;
    if (result.stdout.trim()) {
      try {
        json = JSON.parse(result.stdout);
      } catch {
        json = null;
      }
    }
    const errors = json && Array.isArray(json.errors) ? json.errors : [];
    return {
      ...result,
      ok: result.status === 0 && errors.length === 0,
      json,
      data: json?.data ?? null,
      errors,
    };
  };

  const askText = async (question, defaultValue = '') => {
    if (typeof options.promptText === 'function') {
      const answer = await options.promptText(question, defaultValue);
      return String(answer ?? '').trim() || defaultValue;
    }
    if (!interactive) return defaultValue;
    const rl = readlinePromises.createInterface({ input: process.stdin, output: process.stdout });
    try {
      const suffix = defaultValue ? ` [${defaultValue}]` : '';
      const answer = (await rl.question(`${question}${suffix}: `)).trim();
      return answer || defaultValue;
    } finally {
      rl.close();
    }
  };

  const promptHiddenSecret = async (question) => {
    if (typeof options.promptSecret === 'function') {
      return String((await options.promptSecret(question)) ?? '');
    }
    if (!interactive) return '';
    return new Promise((resolve) => {
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
        terminal: true,
      });
      const originalWrite = rl._writeToOutput.bind(rl);
      rl._writeToOutput = (str) => {
        if (str.includes(question)) originalWrite(str);
        else if (str === '\r\n' || str === '\n') originalWrite(str);
      };
      rl.question(question, (answer) => {
        rl.close();
        process.stdout.write('\n');
        resolve(answer);
      });
    });
  };

  const resolveContent = async (existingRepo) => {
    let title = options.title ?? preludeInfo?.title;
    if (!title) {
      const defaultTitle = repo === 'prelude' ? 'Prelude' : titleCase(repo);
      title = interactive ? await askText('Project title', defaultTitle) : defaultTitle;
    }
    let description = options.description ?? preludeInfo?.description;
    if (!description) description = existingRepo?.description || '';
    if (!description) {
      const defaultDescription =
        repo === 'prelude' ? DEFAULT_TEMPLATE_DESCRIPTION : `${title} repository`;
      description = interactive
        ? await askText('Project description', defaultDescription)
        : defaultDescription;
    }
    return { title, description };
  };

  const finishStep = (step) => {
    steps.push(step);
  };

  // Step 1: repo, branches and merges.
  try {
    const existingRes = await apiRequest('GET', `/repos/${fullRepo}`);
    if (!existingRes.ok) {
      throw new Error(existingRes.stderr || existingRes.stdout || 'GET repository failed');
    }
    const existing = existingRes.json ?? {};
    state.existingRepo = existing;
    const content = await resolveContent(existing);
    state.title = content.title;
    state.description = content.description;
    const details = [];
    const notes = [];
    const manualFallback = [];
    const failures = [];
    const desired = buildRepoDesiredFields({
      description: state.description,
      homepage: buildDefaultHomepage(owner, repo),
      isTemplate,
    });
    const patch = diffRepoPatch(existing, desired);
    if (Object.keys(patch).length > 0) {
      const res = await apiRequest('PATCH', `/repos/${fullRepo}`, patch);
      if (res.ok) details.push(`Updated repository settings: ${Object.keys(patch).join(', ')}.`);
      else {
        failures.push(`PATCH /repos/${fullRepo} failed.`);
        manualFallback.push('Set repository description, homepage, features, and merge settings manually in Settings -> General.');
      }
    } else {
      details.push('Repository settings already match.');
    }

    const existingTopics = Array.isArray(existing.topics) ? existing.topics : [];
    const topicsMatch =
      existingTopics.length === DEFAULT_TOPICS.length &&
      DEFAULT_TOPICS.every((topic) => existingTopics.includes(topic));
    if (!topicsMatch) {
      const res = await apiRequest('PUT', `/repos/${fullRepo}/topics`, buildTopicsPayload());
      if (res.ok) details.push('Updated repository topics.');
      else {
        failures.push(`PUT /repos/${fullRepo}/topics failed.`);
        manualFallback.push('Add topics manually in Settings -> General -> Topics.');
      }
    } else {
      details.push('Repository topics already match.');
    }

    const prodRes = await apiRequest('GET', `/repos/${fullRepo}/branches/production`);
    let productionSha = null;
    if (prodRes.ok) {
      productionSha = prodRes.json?.commit?.sha ?? null;
    } else {
      failures.push('The production branch was not found.');
      manualFallback.push(
        'Create production from your first commit (never main): git switch -c production && git push -u origin production, then set it as the default branch and rerun.',
      );
    }

    if (prodRes.ok) {
      if (existing.default_branch !== 'production') {
        const res = await apiRequest('PATCH', `/repos/${fullRepo}`, { default_branch: 'production' });
        if (res.ok) details.push('Set default branch to production.');
        else {
          failures.push('Could not set default branch to production.');
          manualFallback.push('Settings -> General -> Default branch -> production.');
        }
      } else {
        details.push('Default branch is already production.');
      }

      const devRes = await apiRequest('GET', `/repos/${fullRepo}/git/ref/heads/development`);
      if (devRes.ok) {
        details.push('development branch already exists.');
      } else if (productionSha) {
        const res = await apiRequest('POST', `/repos/${fullRepo}/git/refs`, {
          ref: 'refs/heads/development',
          sha: productionSha,
        });
        if (res.ok) details.push('Created development from production.');
        else {
          failures.push('Could not create the development branch.');
          manualFallback.push(
            'Create development from production manually: git switch production && git switch -c development && git push -u origin development.',
          );
        }
      } else {
        failures.push('Could not resolve the production branch SHA.');
        manualFallback.push(
          'Create development from production manually: git switch production && git switch -c development && git push -u origin development.',
        );
      }
    }

    notes.push('Never create a main branch. Both production and development are permanent branches.');
    finishStep({
      id: 'repo',
      title: '1. Repo, branches and merges',
      status: failures.length > 0 ? 'failed' : 'ok',
      details,
      notes,
      manualFallback,
    });
  } catch (error) {
    finishStep({
      id: 'repo',
      title: '1. Repo, branches and merges',
      status: 'failed',
      details: [],
      error: redact(error.message),
      notes: [],
      manualFallback: [
        'Configure repository settings, default branch production, and the development branch manually in Settings.',
      ],
    });
  }

  // Step 2: security.
  try {
    const details = [];
    const notes = [];
    const manualFallback = [];
    const failures = [];
    const repoRes = state.existingRepo
      ? { ok: true, json: state.existingRepo }
      : await apiRequest('GET', `/repos/${fullRepo}`);
    const security = repoRes.json?.security_and_analysis;
    const securityKeys = [
      'dependabot_alerts',
      'dependabot_security_updates',
      'secret_scanning',
      'secret_scanning_push_protection',
    ];
    const securityComplete =
      security && securityKeys.every((key) => security[key]?.status === 'enabled');
    if (!securityComplete) {
      const res = await apiRequest('PATCH', `/repos/${fullRepo}`, buildSecurityPayload());
      if (res.ok) details.push('Enabled Dependabot alerts, Dependabot security updates, secret scanning, and push protection.');
      else {
        failures.push('Could not enable one or more repository security features.');
        manualFallback.push(
          'Enable Dependabot alerts, Dependabot security updates, secret scanning, push protection, and private vulnerability reporting in Settings -> Security.',
        );
      }
    } else {
      details.push('Dependabot alerts, Dependabot security updates, secret scanning, and push protection are already enabled.');
    }

    const pvr = await apiRequest('GET', `/repos/${fullRepo}/private-vulnerability-reporting`);
    if (pvr.ok && pvr.json?.enabled === true) {
      details.push('Private vulnerability reporting is already enabled.');
    } else {
      const res = await apiRequest('PUT', `/repos/${fullRepo}/private-vulnerability-reporting`);
      if (res.ok) details.push('Enabled private vulnerability reporting.');
      else {
        failures.push('Could not enable private vulnerability reporting.');
        manualFallback.push(
          'Enable private vulnerability reporting in Settings -> Security -> Private vulnerability reporting.',
        );
      }
    }

    const desiredWorkflow = buildActionsWorkflowPermissionsPayload();
    const workflowRes = await apiRequest('GET', `/repos/${fullRepo}/actions/permissions/workflow`);
    if (
      workflowRes.ok &&
      workflowRes.json?.default_workflow_permissions === desiredWorkflow.default_workflow_permissions &&
      workflowRes.json?.can_approve_pull_request_reviews === desiredWorkflow.can_approve_pull_request_reviews
    ) {
      details.push('Actions default workflow permissions are already read-only.');
    } else {
      const res = await apiRequest(
        'PUT',
        `/repos/${fullRepo}/actions/permissions/workflow`,
        desiredWorkflow,
      );
      if (res.ok) details.push('Set Actions default GITHUB_TOKEN permissions to read-only.');
      else {
        failures.push('Could not set default workflow permissions.');
        manualFallback.push(
          'Settings -> Actions -> General -> Workflow permissions -> Read repository contents and packages permissions.',
        );
      }
    }

    const desiredFork = buildForkApprovalPayload();
    const forkRes = await apiRequest(
      'GET',
      `/repos/${fullRepo}/actions/permissions/fork-pr-contributor-approval`,
    );
    if (forkRes.ok && forkRes.json?.approval_policy === desiredFork.approval_policy) {
      details.push('Fork PR contributor approval is already set to first-time contributors.');
    } else {
      const res = await apiRequest(
        'PUT',
        `/repos/${fullRepo}/actions/permissions/fork-pr-contributor-approval`,
        desiredFork,
      );
      if (res.ok) details.push('Required approval for fork PR workflows from first-time contributors.');
      else {
        failures.push('Could not set fork PR contributor approval.');
        manualFallback.push(
          'Settings -> Actions -> General -> Approval for running fork pull request workflows from contributors -> Require approval for first-time contributors.',
        );
      }
    }

    const immutableRes = await apiRequest('GET', `/repos/${fullRepo}/immutable-releases`);
    if (immutableRes.ok && immutableRes.json?.enabled === true) {
      details.push('Release immutability is already enabled.');
    } else {
      const res = await apiRequest('PUT', `/repos/${fullRepo}/immutable-releases`);
      if (res.ok) details.push('Enabled release immutability.');
      else {
        failures.push('Could not enable release immutability.');
        manualFallback.push(
          'Enable release immutability in Settings -> General -> Releases.',
        );
      }
    }

    const desiredCap = buildPullRequestCreationCapPayload();
    const capRes = await apiRequest(
      'GET',
      `/repos/${fullRepo}/interaction-limits/pulls/creation-cap`,
    );
    if (
      capRes.ok &&
      capRes.json?.enabled === desiredCap.enabled &&
      capRes.json?.max_open_pull_requests === desiredCap.max_open_pull_requests &&
      capRes.json?.include_drafts === desiredCap.include_drafts
    ) {
      details.push(
        'Pull request creation cap is already set to 5 open pull requests per user, counting drafts.',
      );
    } else {
      const res = await apiRequest(
        'PATCH',
        `/repos/${fullRepo}/interaction-limits/pulls/creation-cap`,
        desiredCap,
      );
      if (res.ok) {
        details.push(
          'Set pull request creation cap to 5 open pull requests per user, counting drafts.',
        );
      } else {
        failures.push('Could not set pull request creation cap.');
        manualFallback.push(
          'Settings -> Moderation options -> Interaction limits -> Pull request limits: enable the limit, set 5, and count drafts.',
        );
      }
    }

    const desiredActions = buildActionsPermissionsPayload();
    const actionsRes = await apiRequest('GET', `/repos/${fullRepo}/actions/permissions`);
    if (
      actionsRes.ok &&
      actionsRes.json?.enabled === desiredActions.enabled &&
      actionsRes.json?.allowed_actions === desiredActions.allowed_actions &&
      actionsRes.json?.sha_pinning_required === desiredActions.sha_pinning_required
    ) {
      details.push('Actions permissions already allow owner and selected actions with SHA pinning.');
    } else {
      const res = await apiRequest(
        'PUT',
        `/repos/${fullRepo}/actions/permissions`,
        desiredActions,
      );
      if (res.ok) details.push('Set Actions permissions to owner and selected actions with SHA pinning.');
      else {
        failures.push('Could not set Actions permissions.');
        manualFallback.push(
          'Settings -> Actions -> General -> Actions permissions: allow owner and selected actions, and require full-length commit SHA pinning.',
        );
      }
    }

    const desiredSelected = buildSelectedActionsPayload();
    const selectedRes = await apiRequest(
      'GET',
      `/repos/${fullRepo}/actions/permissions/selected-actions`,
    );
    const samePatterns =
      selectedRes.ok &&
      Array.isArray(selectedRes.json?.patterns_allowed) &&
      [...selectedRes.json.patterns_allowed].sort().join('\n') ===
        [...desiredSelected.patterns_allowed].sort().join('\n');
    if (
      samePatterns &&
      selectedRes.json?.github_owned_allowed === desiredSelected.github_owned_allowed &&
      selectedRes.json?.verified_allowed === desiredSelected.verified_allowed
    ) {
      details.push(
        'Selected actions already allow GitHub-authored, verified and pinned third-party actions.',
      );
    } else {
      const res = await apiRequest(
        'PUT',
        `/repos/${fullRepo}/actions/permissions/selected-actions`,
        desiredSelected,
      );
      if (res.ok) {
        details.push(
          'Set selected actions to GitHub-authored, verified and pinned third-party actions.',
        );
      } else {
        failures.push('Could not set selected actions.');
        manualFallback.push(
          'Settings -> Actions -> General -> Actions permissions: allow GitHub-authored actions, verified creators and the pinned third-party actions used by the workflows.',
        );
      }
    }

    notes.push(
      'Pull request limit exemption rules (account age, merged pull requests) and the bypass list are UI-only; the creation cap is applied above.',
    );
    notes.push(
      'Dependency graph is enabled by default on public repositories; verify it in Settings -> Security if needed.',
    );
    finishStep({
      id: 'security',
      title: '2. Security',
      status: failures.length > 0 ? 'failed' : 'ok',
      details,
      notes,
      manualFallback,
    });
  } catch (error) {
    finishStep({
      id: 'security',
      title: '2. Security',
      status: 'failed',
      details: [],
      error: redact(error.message),
      notes: [],
      manualFallback: [
        'Enable the security features manually in Settings -> Security and Settings -> Actions.',
      ],
    });
  }

  // Step 3: Pages.
  try {
    const details = [];
    const notes = [];
    const manualFallback = [];
    const failures = [];
    const pagesRes = await apiRequest('GET', `/repos/${fullRepo}/pages`);
    if (pagesRes.ok) {
      if (pagesRes.json?.build_type === 'workflow') {
        details.push('GitHub Pages already uses GitHub Actions.');
      } else {
        const res = await apiRequest('PUT', `/repos/${fullRepo}/pages`, { build_type: 'workflow' });
        if (res.ok) details.push('Set Pages source to GitHub Actions.');
        else {
          failures.push('Could not update Pages source.');
          manualFallback.push('Settings -> Pages -> Build and deployment -> Source: GitHub Actions.');
        }
      }
    } else if (isNotFound(pagesRes)) {
      const res = await apiRequest('POST', `/repos/${fullRepo}/pages`, { build_type: 'workflow' });
      if (res.ok) details.push('Enabled GitHub Pages with GitHub Actions as the source.');
      else if (isNotFound(res) || /409|Conflict/i.test(`${res.stderr} ${res.stdout}`)) {
        notes.push('Pages endpoint returned 404/409 before the first push; enable Actions as the source after the first push.');
        manualFallback.push('Settings -> Pages -> Build and deployment -> Source: GitHub Actions.');
      } else {
        failures.push('Could not create the Pages site.');
        manualFallback.push('Settings -> Pages -> Build and deployment -> Source: GitHub Actions.');
      }
    } else {
      failures.push('Could not read Pages settings.');
      manualFallback.push('Settings -> Pages -> Build and deployment -> Source: GitHub Actions.');
    }

    const envRes = await apiRequest('GET', `/repos/${fullRepo}/environments/github-pages`);
    if (envRes.ok) {
      details.push('github-pages environment already exists.');
    } else {
      const createEnv = await apiRequest(
        'PUT',
        `/repos/${fullRepo}/environments/github-pages`,
        {},
      );
      if (createEnv.ok) {
        details.push('Created github-pages environment.');
      } else if (
        isNotFound(createEnv) ||
        /409|Conflict/i.test(`${createEnv.stderr} ${createEnv.stdout}`)
      ) {
        notes.push('The github-pages environment will be created by the first Pages deployment.');
      } else {
        notes.push('Could not create the github-pages environment yet; the first deployment creates it.');
        manualFallback.push('Confirm the github-pages environment exists after the first deployment (Settings -> Environments).');
      }
    }
    notes.push('The first Pages deployment needs a push to production.');
    finishStep({
      id: 'pages',
      title: '3. Pages',
      status: failures.length > 0 ? 'failed' : 'ok',
      details,
      notes,
      manualFallback,
    });
  } catch (error) {
    finishStep({
      id: 'pages',
      title: '3. Pages',
      status: 'failed',
      details: [],
      error: redact(error.message),
      notes: [],
      manualFallback: ['Settings -> Pages -> Build and deployment -> Source: GitHub Actions.'],
    });
  }

  // Step 4: rulesets.
  try {
    const details = [];
    const notes = [];
    const manualFallback = [];
    const failures = [];
    const listRes = await apiRequest('GET', `/repos/${fullRepo}/rulesets`);
    if (!listRes.ok) {
      failures.push('Could not list repository rulesets.');
      manualFallback.push(
        'Create rulesets protect-production, protect-development, and protect-tags manually in Settings -> Rules -> Rulesets.',
      );
    } else {
      const existingRulesets = Array.isArray(listRes.json) ? listRes.json : [];
      for (const payload of buildRulesetPayloads()) {
        const existing = existingRulesets.find((item) => item && item.name === payload.name);
        if (existing) {
          if (rulesetsEqual(existing, payload)) {
            details.push(`Ruleset ${payload.name} already matches.`);
          } else {
            const id = existing.id ?? existing.ruleset_id;
            if (id === undefined || id === null) {
              failures.push(`Ruleset ${payload.name} exists but has no id.`);
              manualFallback.push(`Update ruleset ${payload.name} manually in Settings -> Rules -> Rulesets.`);
            } else {
              const res = await apiRequest('PUT', `/repos/${fullRepo}/rulesets/${id}`, payload);
              if (res.ok) details.push(`Updated ruleset ${payload.name}.`);
              else {
                failures.push(`Could not update ruleset ${payload.name}.`);
                manualFallback.push(`Update ruleset ${payload.name} manually in Settings -> Rules -> Rulesets.`);
              }
            }
          }
        } else {
          const res = await apiRequest('POST', `/repos/${fullRepo}/rulesets`, payload);
          if (res.ok) details.push(`Created ruleset ${payload.name}.`);
          else {
            failures.push(`Could not create ruleset ${payload.name}.`);
            manualFallback.push(`Create ruleset ${payload.name} manually in Settings -> Rules -> Rulesets.`);
          }
        }
      }
    }
    notes.push(
      'Required status checks may need a second setup run after the first CI run. Confirm the Dependabot bypass actor in the ruleset UI if its ID differs.',
    );
    finishStep({
      id: 'rulesets',
      title: '4. Rulesets',
      status: failures.length > 0 ? 'failed' : 'ok',
      details,
      notes,
      manualFallback,
    });
  } catch (error) {
    finishStep({
      id: 'rulesets',
      title: '4. Rulesets',
      status: 'failed',
      details: [],
      error: redact(error.message),
      notes: [],
      manualFallback: [
        'Create rulesets protect-production, protect-development, and protect-tags manually in Settings -> Rules -> Rulesets.',
      ],
    });
  }

  // Step 5: Discussions.
  try {
    const details = [];
    const notes = [];
    const manualFallback = [];
    let failures = 0;
    const manualDiscussionSteps = [
      'Create the Discussion categories in Settings -> Discussions in this order: Announcements (Announcement), General (Open-ended), Ideas (Open-ended), Q&A (Question and answer), Show and tell (Open-ended), Polls (Poll).',
      'Verify slugs match .github/DISCUSSION_TEMPLATE forms: general, ideas, q-a, show-and-tell.',
    ];
    const query = `query($owner:String!,$name:String!){
      repository(owner:$owner,name:$name){
        id
        discussionCategories(first:25){ nodes { id name slug } }
      }
    }`;
    const res = await graphql(query, { owner, name: repo });
    if (!res.ok) {
      failures += 1;
      manualFallback.push(...manualDiscussionSteps);
      notes.push(`GraphQL category query failed: ${res.stderr || JSON.stringify(res.errors)}`);
    } else {
      const repository = res.data?.repository;
      const nodes = repository?.discussionCategories?.nodes ?? [];
      const existingNames = new Set(nodes.map((node) => node.name));
      const missing = DESIRED_DISCUSSION_CATEGORIES.filter((category) => !existingNames.has(category.name));
      if (missing.length === 0) {
        details.push('All six discussion categories already exist.');
      } else if (!repository?.id) {
        failures += 1;
        manualFallback.push(...manualDiscussionSteps);
        notes.push('Could not resolve the repository GraphQL id for category creation.');
      } else {
        const mutation = `mutation($repositoryId:ID!,$name:String!,$description:String!,$emoji:String!,$format:DiscussionCategoryFormat!){
          createDiscussionCategory(input:{repositoryId:$repositoryId,name:$name,description:$description,emoji:$emoji,format:$format}){
            discussionCategory { id name slug }
          }
        }`;
        let mutationUnavailable = false;
        for (const category of missing) {
          if (mutationUnavailable) break;
          const created = await graphql(mutation, {
            repositoryId: repository.id,
            name: category.name,
            description: category.description,
            emoji: category.emoji,
            format: category.format,
          });
          if (created.ok) {
            details.push(`Created discussion category ${category.name}.`);
          } else {
            mutationUnavailable = true;
            failures += 1;
            notes.push(
              `createDiscussionCategory failed: ${redact(created.stderr || JSON.stringify(created.errors))}`,
            );
            manualFallback.push(...manualDiscussionSteps);
          }
        }
      }
    }
    finishStep({
      id: 'discussions',
      title: '5. Discussions',
      status: failures > 0 ? 'failed' : 'ok',
      details,
      notes,
      manualFallback,
    });
  } catch (error) {
    finishStep({
      id: 'discussions',
      title: '5. Discussions',
      status: 'failed',
      details: [],
      error: redact(error.message),
      notes: [],
      manualFallback: [
        'Create the Discussion categories manually in Settings -> Discussions: Announcements, General, Ideas, Q&A (Question), Show and tell, Polls.',
      ],
    });
  }

  // Step 6: labels.
  try {
    const details = [];
    const notes = [];
    const manualFallback = [];
    let failures = 0;
    if (labelsInfo.labels.length > 0) {
      const listRes = await apiRequest('GET', `/repos/${fullRepo}/labels?per_page=100`);
      if (!listRes.ok) {
        failures += 1;
        manualFallback.push(
          'Push first, then run the label-sync workflow from the Actions tab or run: gh workflow run label-sync.yml.',
        );
      } else {
        const existingLabels = Array.isArray(listRes.json) ? listRes.json : [];
        const byName = new Map(
          existingLabels.map((label) => [String(label.name).toLowerCase(), label]),
        );
        let createdCount = 0;
        let updatedCount = 0;
        let skippedCount = 0;
        for (const label of labelsInfo.labels) {
          const color = normalizeLabelColor(label.color);
          const current = byName.get(label.name.toLowerCase());
          if (!current) {
            const res = await apiRequest('POST', `/repos/${fullRepo}/labels`, {
              name: label.name,
              color,
              description: label.description || '',
            });
            if (res.ok) createdCount += 1;
            else {
              failures += 1;
              manualFallback.push(`Create label "${label.name}" manually in Issues -> Labels.`);
            }
          } else if (
            normalizeLabelColor(current.color) !== color ||
            String(current.description ?? '') !== String(label.description ?? '')
          ) {
            const res = await apiRequest(
              'PATCH',
              `/repos/${fullRepo}/labels/${encodeURIComponent(label.name)}`,
              { color, description: label.description || '' },
            );
            if (res.ok) updatedCount += 1;
            else {
              failures += 1;
              manualFallback.push(`Update label "${label.name}" manually in Issues -> Labels.`);
            }
          } else {
            skippedCount += 1;
          }
        }
        details.push(
          `Labels: ${labelsInfo.labels.length} defined, ${createdCount} created, ${updatedCount} updated, ${skippedCount} already current.`,
        );
        if (labelsInfo.labels.length !== 23) {
          notes.push(
            `Expected 23 labels per plan; .github/labels.yml currently defines ${labelsInfo.labels.length}.`,
          );
        }
      }
    } else {
      const res = await apiRequest(
        'POST',
        `/repos/${fullRepo}/actions/workflows/label-sync.yml/dispatches`,
        { ref: 'production' },
      );
      if (res.ok) {
        details.push('Triggered the label-sync workflow on production.');
      } else {
        failures += 1;
        notes.push('Could not trigger label-sync workflow; .github/labels.yml was not found locally.');
        manualFallback.push(
          'Push the repository first, then trigger label-sync from the Actions tab (or run: gh workflow run label-sync.yml), and verify 23 labels.',
        );
      }
    }
    finishStep({
      id: 'labels',
      title: '6. Labels',
      status: failures > 0 ? 'failed' : 'ok',
      details,
      notes,
      manualFallback,
    });
  } catch (error) {
    finishStep({
      id: 'labels',
      title: '6. Labels',
      status: 'failed',
      details: [],
      error: redact(error.message),
      notes: [],
      manualFallback: [
        'Trigger the label-sync workflow after the first push and verify 23 labels from .github/labels.yml.',
      ],
    });
  }

  // Step 7: variables and secrets.
  try {
    const details = [];
    const notes = [];
    const manualFallback = [];
    let failures = 0;
    const content = await resolveContent(state.existingRepo);
    state.title = content.title;
    state.description = content.description;
    const desiredVariables = [
      { name: 'PROJECT_TITLE', value: state.title },
      { name: 'PROJECT_DESCRIPTION', value: state.description },
    ];
    if (isGenerated) {
      desiredVariables.push({
        name: 'TEMPLATE_REPO',
        value: preludeInfo?.template || `${owner}/prelude`,
      });
    }
    const varsRes = await apiRequest('GET', `/repos/${fullRepo}/actions/variables?per_page=100`);
    if (!varsRes.ok) {
      failures += 1;
      for (const variable of desiredVariables) {
        manualFallback.push(
          `Set repository variable ${variable.name} manually: gh variable set ${variable.name} --repo ${fullRepo} --body "${variable.value}"`,
        );
      }
    } else {
      const existingVariables = Array.isArray(varsRes.json?.variables)
        ? varsRes.json.variables
        : Array.isArray(varsRes.json)
          ? varsRes.json
          : [];
      const byName = new Map(existingVariables.map((variable) => [variable.name, variable]));
      for (const variable of desiredVariables) {
        const current = byName.get(variable.name);
        if (current && String(current.value) === String(variable.value)) {
          details.push(`Variable ${variable.name} is already current.`);
          continue;
        }
        const res = current
          ? await apiRequest(
              'PATCH',
              `/repos/${fullRepo}/actions/variables/${encodeURIComponent(variable.name)}`,
              { name: variable.name, value: variable.value },
            )
          : await apiRequest('POST', `/repos/${fullRepo}/actions/variables`, {
              name: variable.name,
              value: variable.value,
            });
        if (res.ok) details.push(`Set repository variable ${variable.name}.`);
        else {
          failures += 1;
          manualFallback.push(
            `Set repository variable ${variable.name} manually: gh variable set ${variable.name} --repo ${fullRepo} --body "${variable.value}"`,
          );
        }
      }
    }
    notes.push(
      isGenerated
        ? 'TEMPLATE_REPO is set for generated projects.'
        : 'TEMPLATE_REPO was skipped because this repository is the template itself.',
    );
    notes.push('PUBLIC_CF_ANALYTICS_TOKEN is unset by default; set it only if cookie-less Cloudflare Web Analytics is wanted.');
    notes.push('PUBLIC_OAUTH_BROKER_URL is unset by default; set it only after deploying workers/oauth.');

    const secretNames = isGenerated ? ['RELEASE_PLEASE_TOKEN', 'TEMPLATE_SYNC_TOKEN'] : [];
    for (const secretName of secretNames) {
      const answer = await promptHiddenSecret(
        `Enter fine-grained PAT for ${secretName} (leave empty to skip): `,
      );
      const secretValue = answer.trim();
      if (!secretValue) {
        notes.push(`Secret ${secretName} was not set.`);
        manualFallback.push(
          `Create a fine-grained PAT and set ${secretName}: gh secret set ${secretName} --repo ${fullRepo}`,
        );
        continue;
      }
      knownSecrets.push(secretValue);
      const res = await executeGhDirect(
        ['secret', 'set', secretName, '--repo', fullRepo],
        { input: secretValue, secret: true },
      );
      if (res.status === 0) {
        details.push(`Set secret ${secretName}.`);
      } else {
        failures += 1;
        notes.push(`gh secret set ${secretName} failed: ${res.stderr || res.stdout}`);
        manualFallback.push(
          `Set ${secretName} manually: gh secret set ${secretName} --repo ${fullRepo} (the value is read from standard input).`,
        );
      }
    }
    finishStep({
      id: 'variables',
      title: '7. Variables and secrets',
      status: failures > 0 ? 'failed' : 'ok',
      details,
      notes,
      manualFallback,
    });
  } catch (error) {
    finishStep({
      id: 'variables',
      title: '7. Variables and secrets',
      status: 'failed',
      details: [],
      error: redact(error.message),
      notes: [],
      manualFallback: [
        'Set repository variables and secrets manually with gh variable set and gh secret set. Never paste tokens into logs or files.',
      ],
    });
  }

  // Step 8: Project v2.
  try {
    const details = [];
    const notes = [];
    const manualFallback = [];
    let failures = 0;
    const projectTitle = `${state.title || 'Project'} Roadmap`;
    const projectQuery = `query($owner:String!,$name:String!){
      repository(owner:$owner,name:$name){
        id
        owner { id login __typename }
        projectsV2(first:20){ nodes { id title url public } }
      }
    }`;
    const res = await graphql(projectQuery, { owner, name: repo });
    if (!res.ok) {
      failures += 1;
      if (isMissingScope(res)) manualFallback.push('Run: gh auth refresh -s project');
      notes.push(`Project query failed: ${redact(res.stderr || JSON.stringify(res.errors))}`);
      manualFallback.push(
        `Create a public project "${projectTitle}" linked to the repository with Status, Priority, and Size fields (Settings -> Projects or the Projects tab).`,
      );
    } else {
      const repository = res.data?.repository;
      const existingProjects = repository?.projectsV2?.nodes ?? [];
      let project = existingProjects.find((item) => item && item.title === projectTitle);
      if (!project) {
        const createMutation = `mutation($ownerId:ID!,$title:String!,$repositoryId:ID!){
          createProjectV2(input:{ownerId:$ownerId,title:$title,repositoryId:$repositoryId}){
            projectV2 { id title url public }
          }
        }`;
        const created = await graphql(createMutation, {
          ownerId: repository?.owner?.id,
          title: projectTitle,
          repositoryId: repository?.id,
        });
        if (created.ok) {
          project = created.data?.createProjectV2?.projectV2;
          details.push(`Created project ${projectTitle}.`);
        } else {
          failures += 1;
          if (isMissingScope(created)) manualFallback.push('Run: gh auth refresh -s project');
          notes.push(
            `createProjectV2 failed: ${redact(created.stderr || JSON.stringify(created.errors))}`,
          );
          manualFallback.push(
            `Create a public project "${projectTitle}" linked to the repository and add Status, Priority, and Size fields.`,
          );
        }
      } else {
        details.push(`Project ${projectTitle} already exists.`);
      }

      if (project?.id) {
        if (project.public !== true) {
          const updatePublic = `mutation($projectId:ID!){
            updateProjectV2(input:{projectId:$projectId,public:true}){ projectV2 { id public } }
          }`;
          const updated = await graphql(updatePublic, { projectId: project.id });
          if (updated.ok) details.push('Made the project public.');
          else {
            notes.push('Could not make the project public through GraphQL; set visibility in the project settings.');
            manualFallback.push('Open the project -> Settings -> change visibility to Public.');
          }
        }

        const fieldsQuery = `query($projectId:ID!){
          node(id:$projectId){
            ... on ProjectV2 {
              fields(first:50){ nodes {
                ... on ProjectV2FieldCommon { id name dataType }
              } }
            }
          }
        }`;
        const fieldsRes = await graphql(fieldsQuery, { projectId: project.id });
        const existingFields = new Set(
          (fieldsRes.data?.node?.fields?.nodes ?? [])
            .map((field) => field?.name)
            .filter(Boolean),
        );
        const fieldMutations = [
          {
            name: 'Priority',
            options: [
              { name: 'P1 - High', color: 'RED', description: 'High priority' },
              { name: 'P2 - Medium', color: 'YELLOW', description: 'Medium priority' },
              { name: 'P3 - Low', color: 'GREEN', description: 'Low priority' },
            ],
          },
          {
            name: 'Size',
            options: [
              { name: 'S', color: 'GREEN', description: 'Small' },
              { name: 'M', color: 'YELLOW', description: 'Medium' },
              { name: 'L', color: 'RED', description: 'Large' },
            ],
          },
        ];
        for (const field of fieldMutations) {
          if (existingFields.has(field.name)) {
            details.push(`Project field ${field.name} already exists.`);
            continue;
          }
          const createField = `mutation($projectId:ID!,$name:String!,$options:[ProjectV2SingleSelectFieldOptionInput!]!){
            createProjectV2Field(input:{projectId:$projectId,name:$name,dataType:SINGLE_SELECT,singleSelectOptions:$options}){
              projectV2Field { ... on ProjectV2SingleSelectField { id name } }
            }
          }`;
          const createdField = await graphql(createField, {
            projectId: project.id,
            name: field.name,
            options: field.options,
          });
          if (createdField.ok) details.push(`Created project field ${field.name}.`);
          else {
            notes.push(`Could not create project field ${field.name}; add it in the project UI.`);
            manualFallback.push(
              `Add the single-select field ${field.name} to the project with its planned options.`,
            );
          }
        }

        if (repository?.id) {
          const linkMutation = `mutation($projectId:ID!,$repositoryId:ID!){
            linkProjectV2ToRepository(input:{projectId:$projectId,repositoryId:$repositoryId}){
              repository { id }
            }
          }`;
          const linked = await graphql(linkMutation, {
            projectId: project.id,
            repositoryId: repository.id,
          });
          if (linked.ok) details.push('Linked the project to the repository.');
          else {
            notes.push('Project link may already exist; confirm the project is linked to the repository.');
          }
        }
      }
    }
    notes.push(
      'Views and built-in workflows are usually UI-only and remain in the manual checklist. Project v2 requires the project scope: gh auth refresh -s project',
    );
    finishStep({
      id: 'project',
      title: '8. Project v2',
      status: failures > 0 ? 'failed' : 'ok',
      details,
      notes,
      manualFallback,
    });
  } catch (error) {
    finishStep({
      id: 'project',
      title: '8. Project v2',
      status: 'failed',
      details: [],
      error: redact(error.message),
      notes: [],
      manualFallback: [
        'Run: gh auth refresh -s project',
        'Create the project board, fields, views, and workflows manually in the GitHub UI.',
      ],
    });
  }

  const exitCode = steps.some((step) => step.status === 'failed') ? 1 : 0;
  return {
    exitCode,
    dryRun: false,
    repo: fullRepo,
    steps,
    manualGaps: MANUAL_GAPS,
  };
}

export async function main(argv = process.argv.slice(2)) {
  let parsed;
  try {
    parsed = parseSetupArgs(argv);
  } catch (error) {
    console.error(`setup:github: ${error.message}`);
    return 1;
  }
  if (parsed.help) {
    console.log(HELP_TEXT);
    return 0;
  }
  const result = await runSetupGithub({
    ...parsed,
    root: process.cwd(),
  });
  const output = formatSetupResult(result);
  if (result.exitCode === 0) console.log(output);
  else console.error(output);
  return result.exitCode ?? 1;
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().then((code) => {
    process.exitCode = code;
  });
}
