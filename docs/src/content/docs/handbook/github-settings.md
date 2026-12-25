---
title: GitHub settings
description: Repository settings, rulesets, Pages deployment, Cloudflare previews, analytics and security features.
---

This guide walks through the GitHub repository settings that `npm run setup:github` tries to apply and the manual dashboard steps that remain.

## Repository basics

- Set the description and the website URL to `https://vionxmeren.github.io/nocturne/`.
- Add topics such as `github-template`, `repository-template`, `community-health`, `issue-forms`, `github-actions`, `release-please`, `astro-starlight`, `documentation`, `i18n`, `conventional-commits` and `prelude`.
- Turn on Issues, Discussions and Projects. Turn off the Wiki.
- Turn on **Template repository** only for Prelude itself. Generated projects leave it off.
- Set the pull request creation policy to **collaborators only** (`pull_request_creation_policy: collaborators_only`). Only collaborators can open pull requests. People without access use the [collaborator access issue form](https://github.com/vionxmeren/nocturne/issues/new?template=collaborator_access.yml) to request access; maintainers grant the lowest permission needed.
- Upload `assets/brand/export/social-preview.png` (1280 by 640, under 1 MB) as the social preview.

## Merging and branches

- Make `production` the default branch and keep `development` as the permanent integration branch. Never create `main`.
- Allow squash merging only, turn off merge commits and rebase merging, turn on automatically delete head branches (the `protect-production` and `protect-development` rulesets restrict deletions), turn on auto-merge (maintainers can enable it on individual pull requests; the template ships no auto-merge workflow) and enable branch update suggestions.
- Set the default squash commit message to **Pull request title and commit details** (`squash_merge_commit_title: PR_TITLE` and `squash_merge_commit_message: COMMIT_MESSAGES`).
- Protect both permanent branches so changes arrive only through pull requests. Read the [contributing guide](../contributing/) for the branch flow.

## Pull request limits

Open public repositories can attract repeated low-quality pull requests. Only collaborators can create pull requests, so the limit applies to collaborators who can create pull requests without write access. Under **Settings → Moderation options → Interaction limits → Pull request limits**, set:

| Setting | Value |
| --- | --- |
| Limit open pull requests from users without write access | On |
| Maximum open pull requests per user | 5 |
| Count draft pull requests toward the limit | On |
| Exempt users based on account age | Off (minimum 30 days) |
| Exempt users based on merged pull requests | On, minimum 10 merged pull requests in this repository |

The limit applies only to users without write access. Maintainers and collaborators are not affected. Keep the exemption list empty by default and add trusted external contributors there instead of granting write access; the list supports up to 100 users. For organization-owned repositories, repository-level pull request limit settings override the organization's settings.

This is separate from temporary interaction limits, which restrict comments, issues and pull requests for a limited time.

`npm run setup:github` applies the creation cap through the REST API (`GET` and `PATCH /repos/{owner}/{repo}/interaction-limits/pulls/creation-cap`). The account-age and merged pull request exemption rules and the bypass list are UI-only.

## Releases

Under **Settings → General → Releases**, turn on **Enable release immutability**.

Once a release is published, its Git tag and release assets cannot be modified or deleted. Release titles, release notes, pre-release status and the latest release flag can still be changed. Deleting an immutable release lets you delete its tag, but the tag name cannot be reused.

Immutable releases also generate a release attestation that records the tag, commit SHA and assets. Create a release as a draft first when you need to attach assets, then publish it.

Release immutability can also be enabled with `PUT /repos/{owner}/{repo}/immutable-releases`, and `npm run setup:github` enables it.

## Commits, archives, pushes and issues

Under **Settings → General**, set these options in the Commits, Archives, Pushes and Issues sections:

| Setting | Value |
| --- | --- |
| Require contributors to sign off on web-based commits | On |
| Allow comments on individual commits | Off |
| Include Git LFS objects in archives | Off |
| Limit how many branches and tags can be updated in a single push | Off (public preview) |
| Auto-close issues with merged linked pull requests | On |

Web-based commit sign-off requires contributors to affirm the Developer Certificate of Origin (DCO) for commits made through the GitHub web interface; local commits still need their own sign-off. Turning off commit comments hides the comment form on commits without removing existing comments. Leave Git LFS objects out of generated archives unless the project uses Git LFS, because archive downloads count toward bandwidth. Leave the single-push branch and tag limit off by default: it is in public preview, blocks `git push --mirror`, and rejects pushes that update more branches or tags than the configured maximum. Auto-close keeps linked issues closing when their pull request merges.

`npm run setup:github` sets `web_commit_signoff_required` through the REST API. The other options in this table are set in the repository settings UI.

## Actions permissions

Under **Settings → Actions → General → Actions permissions**, choose which actions and reusable workflows can run:

| Setting | Value |
| --- | --- |
| Actions permissions | Allow `vionxmeren`, and select non-`vionxmeren`, actions and reusable workflows |
| Require actions to be pinned to a full-length commit SHA | On |

Enable **Allow actions created by GitHub**, optionally allow verified creators, and list the pinned third-party actions used by the workflows: `amannn/action-semantic-pull-request@*`, `AndreasAugustin/actions-template-sync@*`, `crate-ci/typos@*`, `crazy-max/ghaction-github-labeler@*`, `googleapis/release-please-action@*`, `ibiqlik/action-yamllint@*`, `lycheeverse/lychee-action@*`, `ossf/scorecard-action@*`, `pnpm/action-setup@*`, `raven-actions/actionlint@*`, `withastro/action@*` and `zizmorcore/zizmor-action@*`. `pnpm/action-setup` is used internally by `withastro/action`.

The owner-only option blocks all actions from other owners, including GitHub-authored actions such as `actions/checkout`. Prelude's workflows call pinned external actions, so adding them to the selected allowlist is required for checks to run.

Full-length SHA pinning applies to every action, including owner and GitHub-authored actions. Reusable workflows can still be referenced by tag.

`npm run setup:github` applies these settings through `PUT /repos/{owner}/{repo}/actions/permissions` and `PUT /repos/{owner}/{repo}/actions/permissions/selected-actions`.

## GitHub Copilot

Under **Settings → Copilot**, configure Copilot code review, cloud agent, security checks and Dreaming.

### Code review

| Setting | Value |
| --- | --- |
| Review effort level | Adaptive |
| Maximum review effort | Balanced |
| Allow Copilot to use MCP tools when reviewing pull requests | On |
| Search public repositories (Preview) | On |
| Filter comments by severity | Show all comments |
| Use custom instructions | On |

### Security and approvals

| Setting | Value |
| --- | --- |
| Secret Protection AI Scan | On |
| License compliance | On |
| Dependency vulnerabilities | On |
| Allow Copilot to approve pull requests | On |
| Limit approvals to certain file paths | Blank (any file) |

Leave the approval path list blank to let Copilot approve pull requests that modify any file, or enter up to 15 file globs, one per line, to limit approvals to matching paths. Secret Protection AI Scan and license compliance scans consume AI credits.

### Sandbox, policies, automations and validation

| Setting | Value |
| --- | --- |
| Sandbox size | Small (S) |
| Require approval for workflow runs | On |
| Allow automations | On |
| Allow shared automations | Off |
| Require write access to trigger automations | On |
| Only allow automations to update the resource that triggered them | Off |
| Require approval for workflows on automation pull requests | On |
| CodeQL code scanning | On |
| Copilot code review | On |
| Secret scanning | On |
| Dependency vulnerability checks | On |

### Dreaming

Dreaming is recommended ON unless the repository is on a budget plan. It requires a Copilot Pro, Pro+ or Max plan, so on Copilot Free or a budget plan leave it Off.

Dreaming works in the background to improve the memories and guidance Copilot uses in future coding sessions and code reviews. Memories are fully managed: Dreaming applies memory changes automatically without a pull request or manual approval. Repository skills and custom instructions are managed through pull requests, where Dreaming proposes file changes for review. Dreaming runs only where repository Memory and other required policies and features are enabled; session-based Dreams also require session upload.

## Rulesets

| Ruleset | Target | Main rules |
| --- | --- | --- |
| `protect-production` | `production` | Restrict deletions, block force pushes, require linear history, signed commits, up-to-date branches, a pull request with conversation resolution, and required status checks |
| `protect-development` | `development` | Same rules as `protect-production`, targeting `development` |
| `protect-tags` | Tags matching `v*` | Restrict deletions and block force pushes |

Both branch rulesets start with **0 required approvals** while there is one maintainer. When a second maintainer joins, raise required approvals to 1, enable Code Owners review, and confirm the Dependabot approval bypass. Keep dismissal of stale approvals enabled. Admin bypass is an emergency escape hatch only.

Required check names may need a second setup run after the first CI run creates the checks.

## Agent suggestions for issues

Under **Settings → Planning → Agent suggestions for issues**, an agent analyzes incoming issues and recommends labels, priority, assignees and other metadata. The automation level sets how much control the agent has to apply changes:

| Automation level | Value |
| --- | --- |
| Full automation | On |

Full automation applies every change automatically and holds a change back only if it is flagged as uncertain. Full control holds every suggestion for review, Cautious applies only high-confidence changes automatically (the default), and Balanced applies routine clear-cut changes automatically while holding anything ambiguous for review.

Held suggestions wait in the approvals panel on the issue, where they can be accepted or declined, one at a time or all at once. Search with `has:suggestions` to find issues with pending suggestions.

This setting is not part of `npm run setup:github` yet.

## Security features

- Turn on private vulnerability reporting, Dependabot alerts, Dependabot security updates, the dependency graph, secret scanning and push protection.
- Set the default Actions token permissions to read-only and require approval for first-time contributors.
- Allow GitHub Actions to create and approve pull requests (`can_approve_pull_request_reviews`) is on, so token-based workflows such as release-please and template sync can open pull requests. Default token permissions stay read-only, and workflows declare explicit permissions per job.
- Dependency review blocks high and critical vulnerabilities on pull requests. Moderate and low findings are reported without failing.
- OpenSSF Scorecard runs weekly and uploads results to code scanning. CodeQL stays in `.github/workflows-optional/` until the project adds real code.
- Run zizmor in CI to audit workflows, and fix or document every finding.

### Private vulnerability reporting

Under **Settings → Security and quality → Advanced Security → Private vulnerability reporting**, enable private vulnerability reporting and set submission requirements:

| Setting | Value |
| --- | --- |
| Require a CWE assignment | On |
| Daily advisory limit | 10 |

Requiring a CWE assignment means reporters must associate at least one Common Weakness Enumeration (CWE) with each new report. It applies to reports submitted in the web interface and with the REST API, but not to maintainers creating advisories or to edits of existing reports.

The daily advisory limit caps how many private vulnerability reports the repository accepts per day. The default is 10 reports per 24 hours. To protect maintainers from spam and abuse, GitHub also limits each reporter to 25 reports per 24 hours across repositories where they are not a trusted reporter, and 5 reports to a single repository per 24 hours.

### Trusted reporters

Add trusted reporters to exempt their reports to this repository from the reporting limits. Reports from trusted reporters do not count toward the repository limit or their global report limit; reports they submit to other repositories remain subject to those repositories' limits.

To add a trusted reporter:

1. Go to **Settings → Security and quality → Advanced Security → Private vulnerability reporting**.
2. Under **Trusted reporters**, search for the researcher by username in **Find a trusted reporter**.
3. Select the result and click **Add trusted reporter**.

Only add people you trust and who have a track record of useful reports, and get maintainer approval first. Keep the list empty by default for this repository. Trusted reporter status is per repository and does not grant write access or any other repository permission.

`npm run setup:github` enables private vulnerability reporting, but it does not set the CWE requirement, the daily advisory limit or trusted reporters. Set those in the repository settings UI.

## Pages and docs deploy

GitHub Pages builds from the `deploy-site` workflow and publishes `web/dist` through the `github-pages` environment. Set **Pages → Source** to **GitHub Actions**. The site is served at:

- `https://vionxmeren.github.io/nocturne/` and `https://vionxmeren.github.io/nocturne/docs/` for English.
- `https://vionxmeren.github.io/nocturne/ja/` and `https://vionxmeren.github.io/nocturne/docs/ja/` for Japanese.
- `https://vionxmeren.github.io/nocturne/zh-cn/` and `https://vionxmeren.github.io/nocturne/docs/zh-cn/` for Simplified Chinese.

The site and base paths come from `GITHUB_REPOSITORY` in Actions or from placeholders in local, uninitialized builds. A custom domain is optional: add `docs/public/CNAME`, set `site` to the domain and drop `base` in `web/astro.config.mjs` and `docs/astro.config.mjs`.

## Cloudflare Pages previews

Cloudflare Pages is optional and off by default. Connect the repository through its Git integration only if you want a preview build on every pull request. Use root `/`, build command `npm run site:build`, output directory `web/dist` and Node 24. Both Astro configs detect `CF_PAGES_URL` and serve the landing page and docs from the root path. GitHub Pages stays canonical, and removing the integration has no effect on the repository files. Preview deployments are public URLs under Cloudflare's domain, and Cloudflare processes their request logs under its own privacy policy.

## Cloudflare Web Analytics

Cloudflare Web Analytics is optional, off by default and cookie-less. Create a Web Analytics site and set the public site token as the build variable `PUBLIC_CF_ANALYTICS_TOKEN` only when you want analytics. The token is a public site token, not a secret. This repository leaves it unset.

When the variable is set, the docs build appends the beacon to Starlight's `head` using this exact script URL and shape:

```html
<script
  type="module"
  src="https://static.cloudflareinsights.com/beacon.min.js"
  data-cf-beacon='{"token": "YOUR_SITE_TOKEN"}'
></script>
```

When the variable is unset, no beacon script is emitted, so local development, forks and pull request builds without the variable send nothing. Set the same variable in GitHub Actions variables or Cloudflare Pages environment variables when you want analytics on those builds.

Privacy impact: when enabled, docs pages load a third-party script from `https://static.cloudflareinsights.com/beacon.min.js` and send page-view telemetry to Cloudflare. Cloudflare receives request metadata such as the page URL, referrer, browser and device information and coarse location derived from the request, and Web Analytics does not use cookies or local storage. Nocturne does not send card data, editor content, tokens or form input. Remove the variable and rebuild to stop sending the beacon.

Content Security Policy: the GitHub Pages site does not send a site-wide Content Security Policy, and the OAuth broker's policy applies only to its own result page. If you add a policy at a proxy or host, allow `script-src https://static.cloudflareinsights.com` and `connect-src https://cloudflareinsights.com` when the analytics variable is set. `npm run site:build` succeeds both with the variable unset (the default) and with it set; the token is rendered only into the generated beacon tag.

## Automated setup

`npm run setup:github` attempts the repository description, features, merge settings, security features, pull request creation cap, Actions permissions, release immutability, Pages source, rulesets, Discussions categories, labels, variables, secrets prompts and a best-effort Projects v2 board. Review its dry-run output and printed manual gaps. Read the [customize guide](customize/) and the [FAQ](faq/) for common follow-up questions.
