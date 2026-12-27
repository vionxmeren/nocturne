import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_TOPICS,
  DEPENDABOT_APP_ID,
  DESIRED_DISCUSSION_CATEGORIES,
  REQUIRED_CHECKS,
  SELECTED_ACTION_PATTERNS,
  buildActionsPermissionsPayload,
  buildActionsWorkflowPermissionsPayload,
  buildBranchRuleset,
  buildDefaultHomepage,
  buildForkApprovalPayload,
  buildPullRequestCreationCapPayload,
  buildRepoDesiredFields,
  buildRulesetPayloads,
  buildSecurityPayload,
  buildSelectedActionsPayload,
  buildTagRuleset,
  buildTopicsPayload,
  diffRepoPatch,
  formatSetupResult,
  normalizeLabelColor,
  parseLabelsYaml,
  parseSetupArgs,
  redactSecrets,
  rulesetsEqual,
  runSetupGithub,
  titleCase,
} from './setup-github.mjs';

const SCRIPT_PATH = fileURLToPath(new URL('./setup-github.mjs', import.meta.url));

function generatedPrelude(overrides = {}) {
  return {
    initialized: true,
    template: 'octocat/prelude',
    templateVersion: '0.1.0',
    initializedAt: '2026-12-21T12:00:00.000Z',
    name: 'acme-widget',
    owner: 'octocat',
    title: 'Acme Widget',
    description: 'A tiny widget toolkit.',
    ...overrides,
  };
}

async function makeRoot({ prelude = generatedPrelude(), labels = null } = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prelude-setup-'));
  if (prelude) {
    await fs.writeFile(path.join(root, '.prelude.json'), `${JSON.stringify(prelude, null, 2)}\n`);
  }
  if (labels !== null) {
    await fs.mkdir(path.join(root, '.github'), { recursive: true });
    await fs.writeFile(path.join(root, '.github', 'labels.yml'), labels);
  }
  return root;
}

function parseApiCall(args, options = {}) {
  if (args[0] !== 'api') return null;
  if (args[1] === 'graphql') {
    return { method: 'GRAPHQL', body: options.input ? JSON.parse(options.input) : null };
  }
  if (args[1] === '--method') {
    return {
      method: args[2],
      endpoint: args[3],
      payload: options.input ? JSON.parse(options.input) : undefined,
    };
  }
  return { method: 'GET', endpoint: args[1] };
}

function makeApplyMock(overrides = {}) {
  const calls = [];
  const state = {
    existingRepo: {
      default_branch: 'production',
      description: 'A tiny widget toolkit.',
      topics: [...DEFAULT_TOPICS],
      ...buildRepoDesiredFields({
        description: 'A tiny widget toolkit.',
        homepage: buildDefaultHomepage('octocat', 'acme-widget'),
        isTemplate: false,
      }),
      security_and_analysis: {
        dependabot_alerts: { status: 'enabled' },
        dependabot_security_updates: { status: 'enabled' },
        secret_scanning: { status: 'enabled' },
        secret_scanning_push_protection: { status: 'enabled' },
      },
    },
    ...overrides,
  };
  const exec = async (args, options = {}) => {
    calls.push({ args, input: options.input });
    if (args[0] === 'auth' && args[1] === 'status') {
      return { status: 0, stdout: 'Logged in\n' };
    }
    if (args[0] === 'secret') {
      if (state.secretFailure) {
        return { status: 1, stderr: `failed to set secret ${options.input}` };
      }
      return { status: 0, stdout: '' };
    }
    const call = parseApiCall(args, options);
    if (!call) return { status: 1, stderr: `unexpected command: ${args.join(' ')}` };
    if (typeof state.customHandler === 'function') {
      const custom = await state.customHandler(call, state);
      if (custom !== undefined) return custom;
    }
    if (call.method === 'GRAPHQL') {
      const query = call.body?.query ?? '';
      if (query.includes('discussionCategories')) {
        return {
          status: 0,
          stdout: JSON.stringify({
            data: {
              repository: {
                id: 'R_1',
                discussionCategories: { nodes: state.discussionCategories ?? [] },
              },
            },
          }),
        };
      }
      if (query.includes('createDiscussionCategory')) {
        return {
          status: 0,
          stdout: JSON.stringify({
            data: { createDiscussionCategory: { discussionCategory: { id: 'DC_1' } } },
          }),
        };
      }
      if (query.includes('projectsV2')) {
        return {
          status: 0,
          stdout: JSON.stringify({
            data: {
              repository: {
                id: 'R_1',
                owner: { id: 'O_1', login: 'octocat', __typename: 'User' },
                projectsV2: { nodes: state.projects ?? [] },
              },
            },
          }),
        };
      }
      if (query.includes('createProjectV2Field')) {
        return {
          status: 0,
          stdout: JSON.stringify({
            data: { createProjectV2Field: { projectV2Field: { id: 'F_1', name: 'Priority' } } },
          }),
        };
      }
      if (query.includes('createProjectV2')) {
        return {
          status: 0,
          stdout: JSON.stringify({
            data: {
              createProjectV2: {
                projectV2: { id: 'P_1', title: state.newProjectTitle ?? 'Acme Widget Roadmap', public: false },
              },
            },
          }),
        };
      }
      if (query.includes('updateProjectV2')) {
        return {
          status: 0,
          stdout: JSON.stringify({ data: { updateProjectV2: { projectV2: { id: 'P_1', public: true } } } }),
        };
      }
      if (query.includes('fields(first')) {
        return {
          status: 0,
          stdout: JSON.stringify({
            data: { node: { fields: { nodes: [{ name: 'Status' }, ...(state.existingFields ?? [])] } } },
          }),
        };
      }
      if (query.includes('linkProjectV2ToRepository')) {
        return {
          status: 0,
          stdout: JSON.stringify({ data: { linkProjectV2ToRepository: { repository: { id: 'R_1' } } } }),
        };
      }
      return { status: 0, stdout: JSON.stringify({ data: {} }) };
    }
    const method = call.method;
    const endpoint = call.endpoint;
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget') {
      return { status: 0, stdout: JSON.stringify(state.existingRepo) };
    }
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget/branches/production') {
      return state.productionMissing
        ? { status: 1, stderr: 'gh: Not Found (HTTP 404)' }
        : { status: 0, stdout: JSON.stringify({ commit: { sha: 'abc123' } }) };
    }
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget/git/ref/heads/development') {
      return state.developmentMissing
        ? { status: 1, stderr: 'gh: Not Found (HTTP 404)' }
        : { status: 0, stdout: JSON.stringify({ object: { sha: 'abc123' } }) };
    }
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget/private-vulnerability-reporting') {
      return { status: 0, stdout: JSON.stringify({ enabled: state.privateVulnerabilityEnabled ?? true }) };
    }
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget/actions/permissions/workflow') {
      return {
        status: 0,
        stdout: JSON.stringify(state.workflowPermissions ?? buildActionsWorkflowPermissionsPayload()),
      };
    }
    if (
      method === 'GET' &&
      endpoint === '/repos/octocat/acme-widget/actions/permissions/fork-pr-contributor-approval'
    ) {
      return { status: 0, stdout: JSON.stringify(state.forkApproval ?? buildForkApprovalPayload()) };
    }
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget/immutable-releases') {
      return { status: 0, stdout: JSON.stringify({ enabled: state.immutableReleasesEnabled ?? true }) };
    }
    if (
      method === 'GET' &&
      endpoint === '/repos/octocat/acme-widget/interaction-limits/pulls/creation-cap'
    ) {
      return {
        status: 0,
        stdout: JSON.stringify(state.creationCap ?? buildPullRequestCreationCapPayload()),
      };
    }
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget/actions/permissions') {
      return {
        status: 0,
        stdout: JSON.stringify(state.actionsPermissions ?? buildActionsPermissionsPayload()),
      };
    }
    if (
      method === 'GET' &&
      endpoint === '/repos/octocat/acme-widget/actions/permissions/selected-actions'
    ) {
      return {
        status: 0,
        stdout: JSON.stringify(state.selectedActions ?? buildSelectedActionsPayload()),
      };
    }
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget/pages') {
      return state.pagesMissing
        ? { status: 1, stderr: 'gh: Not Found (HTTP 404)' }
        : { status: 0, stdout: JSON.stringify({ build_type: state.pagesBuildType ?? 'workflow' }) };
    }
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget/environments/github-pages') {
      return state.environmentMissing
        ? { status: 1, stderr: 'gh: Not Found (HTTP 404)' }
        : { status: 0, stdout: JSON.stringify({ name: 'github-pages' }) };
    }
    if (method === 'GET' && endpoint === '/repos/octocat/acme-widget/rulesets') {
      return { status: 0, stdout: JSON.stringify(state.rulesets ?? []) };
    }
    if (method === 'GET' && endpoint.startsWith('/repos/octocat/acme-widget/labels')) {
      return { status: 0, stdout: JSON.stringify(state.labels ?? []) };
    }
    if (method === 'GET' && endpoint.startsWith('/repos/octocat/acme-widget/actions/variables')) {
      return { status: 0, stdout: JSON.stringify({ variables: state.variables ?? [] }) };
    }
    if (method === 'PUT' && endpoint === '/repos/octocat/acme-widget/environments/github-pages') {
      if (state.environmentConflict) {
        return { status: 1, stderr: 'gh: Conflict (HTTP 409)' };
      }
      return { status: 0, stdout: JSON.stringify({ name: 'github-pages' }) };
    }
    if (method === 'POST' && endpoint === '/repos/octocat/acme-widget/pages') {
      if (state.pagesConflict) {
        return { status: 1, stderr: 'gh: Conflict (HTTP 409)' };
      }
      return { status: 0, stdout: JSON.stringify({ build_type: 'workflow' }) };
    }
    if (state.failEndpoint && `${method} ${endpoint}` === state.failEndpoint) {
      return { status: 1, stderr: `gh: HTTP 403 Resource not accessible by integration (${method} ${endpoint})` };
    }
    if (state.throwEndpoint && `${method} ${endpoint}` === state.throwEndpoint) {
      throw new Error(`boom at ${method} ${endpoint}`);
    }
    // Default success for mutations.
    return { status: 0, stdout: JSON.stringify({ ok: true }) };
  };
  return { exec, calls, state };
}

function labelsFixture() {
  return `- name: 'type/bug'
  color: '#b42318'
  description: 'Something is broken.'
- name: 'type/feature'
  color: '1d4ed8'
  description: "New capability."
- name: 'good first issue'
  color: '0f766e'
  description: 'Good entry point.'
`;
}

test('parseSetupArgs parses flags and validates repo format', () => {
  const parsed = parseSetupArgs([
    '--yes',
    '--repo',
    'octocat/acme-widget',
    '--title',
    'Acme Widget',
    '--description=Widget toolkit',
  ]);
  assert.equal(parsed.yes, true);
  assert.equal(parsed.repo, 'octocat/acme-widget');
  assert.equal(parsed.title, 'Acme Widget');
  assert.equal(parsed.description, 'Widget toolkit');
  const dry = parseSetupArgs(['--dry-run']);
  assert.equal(dry.dryRun, true);
  assert.equal(dry.yes, false);
  assert.throws(() => parseSetupArgs(['--unknown']), /Unknown option/);
  assert.throws(() => parseSetupArgs(['--repo']), /requires a value/);
  assert.throws(() => parseSetupArgs(['--repo', 'bad']), /owner\/name/);
  assert.throws(() => parseSetupArgs(['--repo', 'a/b/c']), /owner\/name/);
});

test('repository payload builders are stable and produce minimal patches', () => {
  const desired = buildRepoDesiredFields({
    description: 'A tiny widget toolkit.',
    homepage: buildDefaultHomepage('octocat', 'acme-widget'),
    isTemplate: false,
  });
  assert.equal(desired.homepage, 'https://octocat.github.io/acme-widget/');
  assert.equal(desired.has_issues, true);
  assert.equal(desired.has_discussions, true);
  assert.equal(desired.has_projects, true);
  assert.equal(desired.has_wiki, false);
  assert.equal(desired.is_template, false);
  assert.equal(desired.allow_squash_merge, true);
  assert.equal(desired.allow_merge_commit, false);
  assert.equal(desired.allow_rebase_merge, false);
  assert.equal(desired.delete_branch_on_merge, true);
  assert.equal(desired.allow_auto_merge, true);
  assert.equal(desired.allow_update_branch, true);
  assert.equal(desired.squash_merge_commit_title, 'PR_TITLE');
  assert.equal(desired.squash_merge_commit_message, 'COMMIT_MESSAGES');
  assert.equal(desired.web_commit_signoff_required, true);
  assert.equal(desired.pull_request_creation_policy, 'collaborators_only');
  assert.deepEqual(diffRepoPatch(desired, desired), {});
  const patch = diffRepoPatch(
    { ...desired, has_wiki: true, allow_squash_merge: false, description: 'Old' },
    desired,
  );
  assert.deepEqual(patch, {
    has_wiki: false,
    allow_squash_merge: true,
    description: 'A tiny widget toolkit.',
  });
  const templateDesired = buildRepoDesiredFields({
    description: '',
    homepage: buildDefaultHomepage('vionxmeren', 'prelude'),
    isTemplate: true,
  });
  assert.equal(templateDesired.is_template, true);
  assert.equal('description' in templateDesired, false);
  assert.deepEqual(buildTopicsPayload(), { names: [...DEFAULT_TOPICS] });
  assert.equal(DEFAULT_TOPICS.length, 11);
});

test('security and actions payload builders match the plan', () => {
  const security = buildSecurityPayload();
  assert.deepEqual(security, {
    security_and_analysis: {
      dependabot_alerts: { status: 'enabled' },
      dependabot_security_updates: { status: 'enabled' },
      secret_scanning: { status: 'enabled' },
      secret_scanning_push_protection: { status: 'enabled' },
    },
  });
  assert.deepEqual(buildActionsWorkflowPermissionsPayload(), {
    default_workflow_permissions: 'read',
    can_approve_pull_request_reviews: true,
  });
  assert.deepEqual(buildForkApprovalPayload(), { approval_policy: 'first_time_contributors' });
  assert.deepEqual(buildPullRequestCreationCapPayload(), {
    enabled: true,
    max_open_pull_requests: 5,
    include_drafts: true,
  });
  assert.deepEqual(buildActionsPermissionsPayload(), {
    enabled: true,
    allowed_actions: 'selected',
    sha_pinning_required: true,
  });
  assert.deepEqual(buildSelectedActionsPayload(), {
    github_owned_allowed: true,
    verified_allowed: true,
    patterns_allowed: [...SELECTED_ACTION_PATTERNS],
  });
  assert.equal(SELECTED_ACTION_PATTERNS.length, 12);
  assert.equal(SELECTED_ACTION_PATTERNS.includes('pnpm/action-setup@*'), true);
});

test('ruleset payloads cover production, development, and tags', () => {
  const payloads = buildRulesetPayloads();
  assert.equal(payloads.length, 3);
  const production = payloads.find((item) => item.name === 'protect-production');
  const development = payloads.find((item) => item.name === 'protect-development');
  const tags = payloads.find((item) => item.name === 'protect-tags');
  assert.ok(production && development && tags);
  assert.equal(production.target, 'branch');
  assert.deepEqual(production.conditions.ref_name.include, ['refs/heads/production']);
  assert.deepEqual(development.conditions.ref_name.include, ['refs/heads/development']);
  assert.equal(production.enforcement, 'active');
  assert.equal(development.enforcement, 'active');
  for (const branch of [production, development]) {
    assert.equal(branch.bypass_actors.some((actor) => actor.actor_type === 'RepositoryRole'), true);
    assert.equal(
      branch.bypass_actors.some(
        (actor) => actor.actor_type === 'Integration' && actor.actor_id === DEPENDABOT_APP_ID,
      ),
      true,
    );
    const types = branch.rules.map((rule) => rule.type);
    for (const required of [
      'deletion',
      'non_fast_forward',
      'required_linear_history',
      'required_signatures',
      'pull_request',
      'required_status_checks',
    ]) {
      assert.ok(types.includes(required), `missing rule ${required}`);
    }
    const pullRequest = branch.rules.find((rule) => rule.type === 'pull_request');
    assert.equal(pullRequest.parameters.required_approving_review_count, 0);
    assert.equal(pullRequest.parameters.dismiss_stale_reviews_on_push, true);
    assert.equal(pullRequest.parameters.required_review_thread_resolution, true);
    const checks = branch.rules.find((rule) => rule.type === 'required_status_checks').parameters;
    assert.equal(checks.strict_required_status_checks_policy, true);
    assert.deepEqual(
      checks.required_status_checks.map((item) => item.context),
      REQUIRED_CHECKS,
    );
  }
  assert.equal(tags.target, 'tag');
  assert.deepEqual(tags.conditions.ref_name.include, ['refs/tags/v*']);
  assert.deepEqual(tags.rules.map((rule) => rule.type).sort(), ['deletion', 'non_fast_forward']);
  assert.equal(rulesetsEqual(production, buildBranchRuleset({ name: 'protect-production', branch: 'production' })), true);
  assert.equal(rulesetsEqual(production, development), false);
  assert.equal(rulesetsEqual(null, production), false);
  assert.equal(buildTagRuleset().name, 'protect-tags');
});

test('label YAML parsing handles quoted names, colors, descriptions, and comments', () => {
  const labels = parseLabelsYaml(labelsFixture());
  assert.deepEqual(labels, [
    { name: 'type/bug', color: '#b42318', description: 'Something is broken.' },
    { name: 'type/feature', color: '1d4ed8', description: 'New capability.' },
    { name: 'good first issue', color: '0f766e', description: 'Good entry point.' },
  ]);
  assert.equal(normalizeLabelColor('#B42318'), 'b42318');
  assert.equal(normalizeLabelColor('1d4ed8'), '1d4ed8');
  assert.equal(titleCase('acme-widget'), 'Acme Widget');
});

test('secret redaction masks known secret values and token patterns', () => {
  const text =
    'value=super-secret-value and ghp_abcdef123456 and github_pat_ABC_def987 and gho_xyz';
  const redacted = redactSecrets(text, ['super-secret-value']);
  assert.doesNotMatch(redacted, /super-secret-value/);
  assert.doesNotMatch(redacted, /ghp_abcdef123456/);
  assert.doesNotMatch(redacted, /github_pat_ABC_def987/);
  assert.doesNotMatch(redacted, /gho_xyz/);
  assert.match(redacted, /\[REDACTED\]/);
});

test('dry-run prints the full plan without mutating or prompting for secrets', async () => {
  const root = await makeRoot({ labels: labelsFixture() });
  const calls = [];
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      dryRun: true,
      exec: async (args, options) => {
        calls.push({ args, input: options.input });
        if (args[0] === 'auth' && args[1] === 'status') return { status: 0, stdout: 'Logged in\n' };
        throw new Error(`dry-run should not call: ${args.join(' ')}`);
      },
    });
    assert.equal(result.exitCode, 0, JSON.stringify(result.steps.filter((step) => step.error)));
    assert.equal(result.dryRun, true);
    assert.deepEqual(
      result.steps.map((step) => step.id),
      ['preflight', 'repo', 'security', 'pages', 'rulesets', 'discussions', 'labels', 'variables', 'project'],
    );
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].args, ['auth', 'status']);

    const repoStep = result.steps.find((step) => step.id === 'repo');
    const patchCall = repoStep.calls.find(
      (call) => call.method === 'PATCH' && call.endpoint === '/repos/octocat/acme-widget',
    );
    assert.equal(patchCall.payload.is_template, false);
    assert.equal(patchCall.payload.allow_squash_merge, true);
    assert.equal(patchCall.payload.description, 'A tiny widget toolkit.');

    const rulesetStep = result.steps.find((step) => step.id === 'rulesets');
    const names = rulesetStep.calls.map((call) => call.payload.name);
    assert.deepEqual(names, ['protect-production', 'protect-development', 'protect-tags']);

    const variableStep = result.steps.find((step) => step.id === 'variables');
    const varNames = variableStep.calls
      .filter((call) => call.endpoint && call.endpoint.endsWith('/actions/variables'))
      .map((call) => call.payload.name);
    assert.deepEqual(varNames, ['PROJECT_TITLE', 'PROJECT_DESCRIPTION', 'TEMPLATE_REPO']);
    const templateVar = variableStep.calls.find(
      (call) => call.payload && call.payload.name === 'TEMPLATE_REPO',
    );
    assert.equal(templateVar.payload.value, 'octocat/prelude');
    const secretCalls = variableStep.calls.filter((call) => call.argv);
    assert.equal(secretCalls.length, 2);
    assert.equal(secretCalls[0].argv.includes('RELEASE_PLEASE_TOKEN'), true);
    assert.equal(secretCalls[1].argv.includes('TEMPLATE_SYNC_TOKEN'), true);

    const discussionStep = result.steps.find((step) => step.id === 'discussions');
    assert.equal(discussionStep.calls.length, DESIRED_DISCUSSION_CATEGORIES.length);
    assert.deepEqual(
      discussionStep.calls.map((call) => call.payload.input.name),
      ['Announcements', 'General', 'Ideas', 'Q&A', 'Show and tell', 'Polls'],
    );

    const labelsStep = result.steps.find((step) => step.id === 'labels');
    assert.equal(labelsStep.calls.length, 3);
    assert.match(labelsStep.notes.join(' '), /expected 23/);

    const projectStep = result.steps.find((step) => step.id === 'project');
    assert.ok(projectStep.calls.some((call) => call.payload?.input?.title === 'Acme Widget Roadmap'));

    const output = formatSetupResult(result);
    assert.match(output, /dry run/i);
    assert.match(output, /PATCH \/repos\/octocat\/acme-widget/);
    assert.match(output, /protect-development/);
    assert.match(output, /Manual gaps/);
    assert.match(output, /Cloudflare Pages/);
    assert.match(output, /social preview/);
    assert.match(output, /PUBLIC_CF_ANALYTICS_TOKEN/);
    assert.match(output, /PUBLIC_OAUTH_BROKER_URL/);
    assert.match(output, /workers\/oauth/);
    assert.match(output, /Connect with GitHub/);
    assert.match(output, /Durable Object strict rate limiter/);
    assert.match(output, /strict security headers/);
    assert.match(output, /Settings -> Copilot/);
    assert.match(output, /Settings -> Planning -> Agent suggestions for issues: set the automation level to Full automation/);
    assert.match(output, /Settings -> Security and quality -> Advanced Security -> Private vulnerability reporting/);
    assert.match(output, /Trusted reporters empty by default/);
    assert.match(
      output,
      /Settings -> Moderation options -> Interaction limits -> Pull request limits/,
    );
    assert.match(output, /Exempt users based on merged pull requests ON with minimum 10/);
    assert.match(output, /bypass list empty by default/);
    assert.match(output, /privacy impact and Content Security Policy/);
    assert.doesNotMatch(output, /super-secret/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('site workflows pass the optional OAuth broker URL from repository variables', async () => {
  const root = path.resolve(path.dirname(SCRIPT_PATH), '..');
  for (const rel of ['.github/workflows/deploy-site.yml', '.github/workflows/docs-pr.yml']) {
    const content = await fs.readFile(path.join(root, rel), 'utf8');
    assert.ok(
      content.includes('PUBLIC_OAUTH_BROKER_URL: ${{ vars.PUBLIC_OAUTH_BROKER_URL }}'),
      `${rel} does not pass PUBLIC_OAUTH_BROKER_URL from repository variables`,
    );
  }
});

test('OAuth Worker Wrangler config defines the Durable Object limiter and observability', async () => {
  const root = path.resolve(path.dirname(SCRIPT_PATH), '..');
  const content = await fs.readFile(path.join(root, 'workers/oauth/wrangler.toml'), 'utf8');
  assert.match(content, /^name = "nocturne-oauth"$/m);
  assert.match(content, /^main = "src\/index\.ts"$/m);
  assert.match(content, /\[observability\]\nenabled = true/);
  assert.match(content, /\[\[durable_objects\.bindings\]\]\nname = "OAUTH_RATE_LIMITER"\nclass_name = "OAuthRateLimiter"/);
  assert.match(content, /\[\[migrations\]\]\ntag = "v1"\nnew_sqlite_classes = \["OAuthRateLimiter"\]/);
});

test('dry-run for the template itself skips TEMPLATE_REPO and sets the template flag', async () => {
  const root = await makeRoot({ prelude: null });
  try {
    const result = await runSetupGithub({
      root,
      repo: 'vionxmeren/prelude',
      dryRun: true,
      exec: async (args) => {
        if (args[0] === 'auth') return { status: 0, stdout: 'Logged in\n' };
        throw new Error(`unexpected ${args.join(' ')}`);
      },
    });
    assert.equal(result.exitCode, 0);
    const repoStep = result.steps.find((step) => step.id === 'repo');
    const patchCall = repoStep.calls.find(
      (call) => call.method === 'PATCH' && call.endpoint === '/repos/vionxmeren/prelude',
    );
    assert.equal(patchCall.payload.is_template, true);
    const variableStep = result.steps.find((step) => step.id === 'variables');
    const varNames = variableStep.calls
      .filter((call) => call.endpoint && call.endpoint.endsWith('/actions/variables'))
      .map((call) => call.payload.name);
    assert.deepEqual(varNames, ['PROJECT_TITLE', 'PROJECT_DESCRIPTION']);
    const secretCalls = variableStep.calls.filter((call) => call.argv);
    assert.equal(secretCalls.length, 0);
    assert.match(variableStep.notes.join(' '), /TEMPLATE_REPO is skipped/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('dry-run reports missing auth as a failed preflight with the exact fix command', async () => {
  const root = await makeRoot();
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      dryRun: true,
      exec: async () => ({ status: 1, stderr: 'You are not logged into any GitHub hosts.' }),
    });
    assert.equal(result.exitCode, 1);
    const preflight = result.steps.find((step) => step.id === 'preflight');
    assert.equal(preflight.status, 'failed');
    assert.ok(preflight.manualFallback.includes('Run: gh auth login'));
    assert.ok(preflight.manualFallback.includes('For Project v2: gh auth refresh -s project'));
    assert.equal(result.steps.some((step) => step.id === 'rulesets'), true);
    const output = formatSetupResult(result);
    assert.match(output, /gh auth login/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('apply mode configures everything, never prints secrets, and reports success', async () => {
  const root = await makeRoot({ labels: labelsFixture() });
  const mock = makeApplyMock({ developmentMissing: true });
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      yes: true,
      exec: mock.exec,
      promptSecret: async () => 'super-secret-pat-value-123',
    });
    assert.equal(result.exitCode, 0, JSON.stringify(result.steps.map((step) => [step.id, step.status, step.error, step.notes, step.manualFallback])));
    assert.equal(result.dryRun, false);
    const ids = result.steps.map((step) => step.id);
    assert.deepEqual(ids, ['preflight', 'repo', 'security', 'pages', 'rulesets', 'discussions', 'labels', 'variables', 'project']);

    const apiCalls = mock.calls
      .map((item) => parseApiCall(item.args, item))
      .filter(Boolean);
    assert.ok(apiCalls.some((call) => call.method === 'POST' && call.endpoint === '/repos/octocat/acme-widget/git/refs'));
    const refCall = apiCalls.find((call) => call.method === 'POST' && call.endpoint.endsWith('/git/refs'));
    assert.deepEqual(refCall.payload, { ref: 'refs/heads/development', sha: 'abc123' });
    const rulesetPosts = apiCalls.filter((call) => call.method === 'POST' && call.endpoint.endsWith('/rulesets'));
    assert.equal(rulesetPosts.length, 3);
    const labelPosts = apiCalls.filter((call) => call.method === 'POST' && call.endpoint.endsWith('/labels'));
    assert.equal(labelPosts.length, 3);
    const variableCalls = apiCalls.filter(
      (call) => call.method !== 'GET' && call.endpoint && call.endpoint.includes('/actions/variables'),
    );
    assert.equal(variableCalls.length, 3);

    const secretCalls = mock.calls.filter((item) => item.args[0] === 'secret');
    assert.equal(secretCalls.length, 2);
    assert.deepEqual(secretCalls[0].args, [
      'secret',
      'set',
      'RELEASE_PLEASE_TOKEN',
      '--repo',
      'octocat/acme-widget',
    ]);
    assert.equal(secretCalls[0].input, 'super-secret-pat-value-123');
    assert.equal(secretCalls[1].input, 'super-secret-pat-value-123');

    const output = formatSetupResult(result);
    const dumped = JSON.stringify(result);
    assert.doesNotMatch(output, /super-secret-pat-value-123/);
    assert.doesNotMatch(dumped, /super-secret-pat-value-123/);
    assert.match(output, /Set secret RELEASE_PLEASE_TOKEN/);
    assert.match(output, /Manual gaps/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('apply mode is idempotent when settings already match', async () => {
  const root = await makeRoot({ labels: labelsFixture() });
  const payloads = buildRulesetPayloads();
  const mock = makeApplyMock({
    rulesets: payloads.map((payload, index) => ({ ...payload, id: index + 1 })),
    labels: [
      { name: 'type/bug', color: 'b42318', description: 'Something is broken.' },
      { name: 'type/feature', color: '1d4ed8', description: 'New capability.' },
      { name: 'good first issue', color: '0f766e', description: 'Good entry point.' },
    ],
    variables: [
      { name: 'PROJECT_TITLE', value: 'Acme Widget' },
      { name: 'PROJECT_DESCRIPTION', value: 'A tiny widget toolkit.' },
      { name: 'TEMPLATE_REPO', value: 'octocat/prelude' },
    ],
    projects: [
      {
        id: 'P_1',
        title: 'Acme Widget Roadmap',
        url: 'https://github.com/users/octocat/projects/1',
        public: true,
      },
    ],
    existingFields: [{ name: 'Priority' }, { name: 'Size' }],
  });
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      yes: true,
      exec: mock.exec,
      promptSecret: async () => '',
    });
    assert.equal(result.exitCode, 0);
    const apiCalls = mock.calls
      .map((item) => parseApiCall(item.args, item))
      .filter(Boolean);
    assert.equal(apiCalls.some((call) => call.method === 'PATCH' && call.endpoint === '/repos/octocat/acme-widget'), false);
    assert.equal(apiCalls.some((call) => call.method === 'PUT' && call.endpoint.endsWith('/topics')), false);
    assert.equal(apiCalls.some((call) => call.method === 'POST' && call.endpoint.endsWith('/rulesets')), false);
    assert.equal(apiCalls.some((call) => call.method === 'PUT' && call.endpoint.includes('/rulesets/')), false);
    assert.equal(apiCalls.some((call) => call.endpoint && call.endpoint.endsWith('/labels') && call.method !== 'GET'), false);
    assert.equal(apiCalls.some((call) => call.endpoint && call.endpoint.includes('/actions/variables') && call.method !== 'GET'), false);
    assert.equal(apiCalls.some((call) => call.method === 'POST' && call.endpoint.endsWith('/private-vulnerability-reporting')), false);
    const repoStep = result.steps.find((step) => step.id === 'repo');
    assert.match(repoStep.details.join(' '), /already match/);
    const rulesetStep = result.steps.find((step) => step.id === 'rulesets');
    assert.match(rulesetStep.details.join(' '), /already matches/);
    const variableStep = result.steps.find((step) => step.id === 'variables');
    assert.ok(variableStep.manualFallback.some((item) => item.includes('RELEASE_PLEASE_TOKEN')));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('mocked failures fail soft and print manual fallbacks while continuing other steps', async () => {
  const root = await makeRoot({ labels: labelsFixture() });
  const mock = makeApplyMock({
    failEndpoint: 'PATCH /repos/octocat/acme-widget',
    developmentMissing: true,
  });
  mock.state.existingRepo.has_wiki = true;
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      yes: true,
      exec: mock.exec,
      promptSecret: async () => 'super-secret-pat-value-123',
    });
    assert.equal(result.exitCode, 1);
    const repoStep = result.steps.find((step) => step.id === 'repo');
    assert.equal(repoStep.status, 'failed');
    assert.match(repoStep.manualFallback.join(' '), /Settings -> General/);
    const rulesetStep = result.steps.find((step) => step.id === 'rulesets');
    assert.equal(rulesetStep.status, 'ok');
    const apiCalls = mock.calls.map((item) => parseApiCall(item.args, item)).filter(Boolean);
    assert.ok(apiCalls.some((call) => call.method === 'POST' && call.endpoint.endsWith('/rulesets')));
    const output = formatSetupResult(result);
    assert.match(output, /finished with failures/);
    assert.match(output, /Manual fallback/);
    assert.doesNotMatch(output, /super-secret-pat-value-123/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('secret failures are redacted and never leak into the result', async () => {
  const root = await makeRoot({ labels: labelsFixture() });
  const mock = makeApplyMock({ secretFailure: true });
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      yes: true,
      exec: mock.exec,
      promptSecret: async () => 'super-secret-pat-value-123',
    });
    assert.equal(result.exitCode, 1);
    const variableStep = result.steps.find((step) => step.id === 'variables');
    assert.match(variableStep.notes.join(' '), /\[REDACTED\]/);
    assert.doesNotMatch(JSON.stringify(result), /super-secret-pat-value-123/);
    assert.doesNotMatch(formatSetupResult(result), /super-secret-pat-value-123/);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('Pages and environment 404/409 responses are handled gracefully', async () => {
  const root = await makeRoot({ labels: labelsFixture() });
  const mock = makeApplyMock({
    pagesMissing: true,
    environmentMissing: true,
    environmentConflict: true,
  });
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      yes: true,
      exec: mock.exec,
      promptSecret: async () => '',
    });
    assert.equal(result.exitCode, 0);
    const pagesStep = result.steps.find((step) => step.id === 'pages');
    assert.equal(pagesStep.status, 'ok');
    assert.match(pagesStep.details.join(' '), /Enabled GitHub Pages/);
    assert.match(pagesStep.notes.join(' '), /first Pages deployment/);
    const apiCalls = mock.calls.map((item) => parseApiCall(item.args, item)).filter(Boolean);
    assert.ok(apiCalls.some((call) => call.method === 'POST' && call.endpoint.endsWith('/pages')));
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('missing production branch produces a manual fallback without creating main', async () => {
  const root = await makeRoot({ labels: labelsFixture() });
  const mock = makeApplyMock({ productionMissing: true });
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      yes: true,
      exec: mock.exec,
      promptSecret: async () => '',
    });
    assert.equal(result.exitCode, 1);
    const repoStep = result.steps.find((step) => step.id === 'repo');
    assert.equal(repoStep.status, 'failed');
    assert.match(repoStep.manualFallback.join(' '), /production/);
    const apiCalls = mock.calls.map((item) => parseApiCall(item.args, item)).filter(Boolean);
    assert.equal(apiCalls.some((call) => JSON.stringify(call).includes('refs/heads/main')), false);
    assert.equal(apiCalls.some((call) => call.endpoint && call.endpoint.includes('/git/refs')), false);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('Project v2 GraphQL failures report the project scope command and manual fallback', async () => {
  const root = await makeRoot({ labels: labelsFixture() });
  const mock = makeApplyMock({
    customHandler: (call) => {
      if (call.method === 'GRAPHQL') {
        return { status: 1, stderr: 'gh: This API operation needs the project scope.' };
      }
      return undefined;
    },
  });
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      yes: true,
      exec: mock.exec,
      promptSecret: async () => '',
    });
    const projectStep = result.steps.find((step) => step.id === 'project');
    assert.equal(projectStep.status, 'failed');
    assert.ok(projectStep.manualFallback.some((item) => item.includes('gh auth refresh -s project')));
    const discussionStep = result.steps.find((step) => step.id === 'discussions');
    assert.equal(discussionStep.status, 'failed');
    assert.match(discussionStep.manualFallback.join(' '), /Announcements/);
    assert.equal(result.exitCode, 1);
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('missing labels.yml falls back to triggering label-sync after first push', async () => {
  const root = await makeRoot({ labels: null });
  const mock = makeApplyMock();
  try {
    const result = await runSetupGithub({
      root,
      repo: 'octocat/acme-widget',
      yes: true,
      exec: mock.exec,
      promptSecret: async () => '',
    });
    const labelsStep = result.steps.find((step) => step.id === 'labels');
    assert.equal(labelsStep.status, 'ok');
    const apiCalls = mock.calls.map((item) => parseApiCall(item.args, item)).filter(Boolean);
    assert.ok(
      apiCalls.some(
        (call) =>
          call.method === 'POST' && call.endpoint.endsWith('/actions/workflows/label-sync.yml/dispatches'),
      ),
    );
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

test('CLI help works without touching GitHub', () => {
  const result = spawnSync(process.execPath, [SCRIPT_PATH, '--help'], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /Usage: npm run setup:github/);
  assert.match(result.stdout, /--dry-run/);
  assert.match(result.stdout, /--yes/);
});
