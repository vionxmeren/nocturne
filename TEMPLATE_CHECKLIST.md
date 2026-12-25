**English** · [日本語](TEMPLATE_CHECKLIST.ja.md) · [简体中文](TEMPLATE_CHECKLIST.zh-CN.md)

# Template checklist

Use this checklist after `npm run init` personalizes Nocturne (`vionxmeren/nocturne`). It covers the manual checks that remain after `npm run setup:github`. Keep `TEMPLATE_CHECKLIST*.md` as a setup reference; delete `plan.md` when setup is complete.

## 1. Run init and branches

- [ ] Confirm `production` is the default branch. Never create `main`.
- [ ] Confirm `development` exists. If it is missing, create it from `production`.
- [ ] Work on `feature/initial-setup` from `development`. Never commit directly to `production` or `development`.
- [ ] Run `npm install` (init rewrites package names in the kept lockfile), `npm run init` if it has not run yet, and `npm install` again.
- [ ] Run `npm run check` and `npm run site:build`.
- [ ] Confirm local commits are signed (GPG or SSH) and the public key is uploaded to GitHub. Both protected branches require signed commits.

```sh
git switch production
git switch -c development
git push -u origin development
git switch development
git switch -c feature/initial-setup
npm install
npm run init
npm install
npm run check
npm run site:build
```

## 2. Automated setup

- [ ] Run `npm run setup:github -- --dry-run` and read every planned API call and manual gap.
- [ ] Run `npm run setup:github -- --yes` and confirm secret values are never printed.
- [ ] Fix missing auth or scopes with `gh auth login` or `gh auth refresh -s project`, then rerun.
- [ ] Rerun setup after the first CI run if required status check names were not reported yet.

```sh
npm run setup:github -- --dry-run
npm run setup:github -- --yes
```

## 3. Repo basics (manual gaps)

- [ ] Description is project-specific or the default template description.
- [ ] Website URL points to GitHub Pages (`https://vionxmeren.github.io/nocturne/`).
- [ ] Topics are set: `github-template`, `repository-template`, `community-health`, `issue-forms`, `github-actions`, `release-please`, `astro-starlight`, `documentation`, `i18n`, `conventional-commits`, `prelude`.
- [ ] Social preview is uploaded from `assets/brand/export/social-preview.png` (Settings, General, Social preview).
- [ ] Features: Issues ON, Discussions ON, Projects ON, Wiki OFF.
- [ ] Pull request creation policy is collaborators only (`pull_request_creation_policy: collaborators_only`). People without access request it with the collaborator access issue form; grant the lowest permission needed.
- [ ] Release immutability is ON (Settings, General, Releases): published release tags and assets cannot be modified or deleted; use draft releases first when attaching assets.
- [ ] Commits: require contributors to sign off on web-based commits ON; allow comments on individual commits OFF.
- [ ] Archives: include Git LFS objects in archives OFF.
- [ ] Pushes: limit how many branches and tags can be updated in a single push OFF (public preview).
- [ ] Issues: auto-close issues with merged linked pull requests ON.
- [ ] Template repository is OFF for generated projects (ON only for Prelude itself).

## 4. Merge settings

- [ ] Allow squash merging ON; allow merge commits OFF; allow rebase merging OFF.
- [ ] Automatically delete head branches ON (the protected `production` and `development` branches are not deleted; merged feature and hotfix branches are removed automatically).
- [ ] Allow auto-merge ON (maintainers can enable auto-merge on individual pull requests; the template has no auto-merge workflow).
- [ ] Always suggest updating pull request branches ON.
- [ ] Default squash commit message is set to Pull request title and commit details.

### Pull request limits

- [ ] Under Settings, Moderation options, Interaction limits, Pull request limits is ON with maximum 5 open pull requests per user and draft pull requests counted toward the limit.
- [ ] In the same Pull request limits section, Exempt users based on account age is OFF (minimum 30 days) and Exempt users based on merged pull requests is ON (minimum 10 merged pull requests in this repository).
- [ ] In the same section, the exemption list (bypass list) is empty by default. Add trusted contributors there instead of granting write access.

## 5. Discussions

- [ ] Discussions feature is ON.
- [ ] Categories exist in this order: Announcements (Announcement), General (Open-ended), Ideas (Open-ended), Q&A (Question and answer), Show and tell (Open-ended), Polls (Poll).
- [ ] Create missing categories manually if the setup script could not create them.
- [ ] Slugs match the forms in `.github/DISCUSSION_TEMPLATE`: `general`, `ideas`, `q-a`, `show-and-tell`.

## 6. Labels

- [ ] All 23 labels from `.github/labels.yml` exist in the repository.
- [ ] The `label-sync` workflow ran after the first push, or labels were created by the setup script.
- [ ] Trigger `label-sync` manually if needed with `gh workflow run label-sync.yml --repo vionxmeren/nocturne`.

## 7. Rulesets

- [ ] `protect-production` targets `production`: active, 0 required approvals while solo, signed commits, up-to-date branches, dismiss stale approvals, conversation resolution, linear history, no deletion, no force-push, required status checks, admin and Dependabot bypass.
- [ ] `protect-development` targets `development`: active, 0 required approvals while solo, signed commits, up-to-date branches, dismiss stale approvals, conversation resolution, linear history, no deletion, no force-push, required status checks, admin and Dependabot bypass.
- [ ] `protect-tags` targets `v*` tags: active, restrict deletions, block force-pushes, admin bypass.
- [ ] Default branch is `production`, `development` exists, and no `main` branch exists.
- [ ] At handoff to a second maintainer, raise required approvals to 1 and enable Code Owners review.

## 8. Security

- [ ] Under Settings, Security and quality, Advanced Security, Private vulnerability reporting, private vulnerability reporting is ON, Require a CWE assignment is ON, and the Daily advisory limit is 10.
- [ ] Under Trusted reporters in the same Private vulnerability reporting section, the list is empty by default. Add only people with a useful reporting track record and maintainer approval. Their reports to this repository do not count toward the daily limit or their global limit.
- [ ] Under Settings, Planning, Agent suggestions for issues, the automation level is Full automation.
- [ ] Dependabot alerts are ON.
- [ ] Dependabot security updates are ON.
- [ ] Dependency graph is ON.
- [ ] Secret scanning is ON and push protection is ON.
- [ ] CodeQL is planned for later, once real code exists.

## 9. Actions and Pages

- [ ] Default `GITHUB_TOKEN` permissions are read-only.
- [ ] Approval is required for fork pull request workflows from first-time contributors.
- [ ] Allow GitHub Actions to create and approve pull requests is ON (`can_approve_pull_request_reviews`), so token-based workflows can open pull requests. Default token permissions stay read-only.
- [ ] Actions permissions use Allow owner, and select non-owner actions and reusable workflows: allow GitHub-authored actions, verified creators and the pinned third-party actions used by the workflows. Require actions to be pinned to a full-length commit SHA is ON.
- [ ] Under Settings, Copilot, code review: Adaptive review effort, Balanced maximum review effort, MCP tools ON, public repository search ON, Show all comments, custom instructions ON; Secret Protection AI Scan, License compliance and Dependency vulnerabilities ON; Allow Copilot to approve pull requests ON with the Limit approvals to certain file paths field blank.
- [ ] Under Settings, Copilot, cloud agent: Sandbox size Small (S), Require approval for workflow runs ON; Allow automations ON, Allow shared automations OFF, Require write access to trigger automations ON, Only allow automations to update the resource that triggered them OFF, Require approval for workflows on automation pull requests ON; CodeQL code scanning, Copilot code review, Secret scanning and Dependency vulnerability checks ON.
- [ ] Under Settings, Copilot, Dreaming is ON on Copilot Pro, Pro+ or Max plans and OFF on Copilot Free or a budget plan.
- [ ] GitHub Pages source is GitHub Actions.
- [ ] The `github-pages` environment exists after the first deployment.
- [ ] The first docs deploy from `production` is green.

## 10. Tokens and variables

- [ ] Repository variables `PROJECT_TITLE` and `PROJECT_DESCRIPTION` are set.
- [ ] Repository variable `TEMPLATE_REPO` is set for generated projects only (skip it for Prelude itself).
- [ ] Fine-grained PATs exist: `RELEASE_PLEASE_TOKEN` (contents and pull requests: write) and `TEMPLATE_SYNC_TOKEN` (contents and pull requests: write for the template and this repository).
- [ ] Secrets are set with hidden input and values are never printed or written to disk.

```sh
gh variable set PROJECT_TITLE --repo vionxmeren/nocturne --body "Nocturne"
gh variable set PROJECT_DESCRIPTION --repo vionxmeren/nocturne --body "Procedural profile-card studio: design and export animated SVG GitHub cards."
gh variable set TEMPLATE_REPO --repo vionxmeren/nocturne --body "vionxmeren/prelude"
gh secret set RELEASE_PLEASE_TOKEN --repo vionxmeren/nocturne
gh secret set TEMPLATE_SYNC_TOKEN --repo vionxmeren/nocturne
```

## 11. Docs extras

- [ ] Optional, off by default: Cloudflare Pages Git integration is connected only if preview builds are wanted (root `/`, build command `npm run site:build`, output `web/dist`, Node 24). Review the privacy note in the GitHub settings guide first.
- [ ] `PUBLIC_CF_ANALYTICS_TOKEN` is unset by default and is set as a public build variable only if cookie-less Cloudflare Web Analytics is wanted. Review the privacy impact and CSP notes in the GitHub settings guide before enabling it.
- [ ] `npm run site:build` passes with `PUBLIC_CF_ANALYTICS_TOKEN` unset, and no Cloudflare beacon script appears in the generated docs pages.
- [ ] After deploy, `/sitemap-index.xml`, `/robots.txt`, `/llms.txt`, and `/releases/` resolve.
- [ ] Lighthouse CI passes with the strict budgets.

## 12. Project board

- [ ] Public project `Nocturne Roadmap` is created and linked to the repository, or created manually if GraphQL failed.
- [ ] Fields exist: Status, Priority (P1 - High, P2 - Medium, P3 - Low), Size (S, M, L), Iteration (two-week cadence, 6 iterations).
- [ ] Remaining views are added: Board, Triage, Roadmap, Table, My items.
- [ ] Built-in workflows are enabled: auto-add items, closed to Done, merged to Done, auto-archive after two weeks.

## 13. Finish

- [ ] Keep `TEMPLATE_CHECKLIST*.md` as a setup reference. Delete `plan.md` if present.
- [ ] `npm run check` passes.
- [ ] Commit on `feature/initial-setup` using Conventional Commits (for example `feat: initial project setup`).
- [ ] Open a pull request from `feature/initial-setup` into `development`. The maintainer merges it; never merge directly.
- [ ] The maintainer opens and merges the release PR `development` to `production`. Release-please then opens its release PR on `production`; merging it creates the tag and GitHub Release.
- [ ] Confirm bot branches (`release-please--...` and `dependabot/...`) are short-lived, PR-only exceptions deleted after merge, and human work stays on `feature/*` or `hotfix/*` branches. Hotfixes merge to `production` followed by a back-merge PR to `development`.
- [ ] Confirm Dependabot update pull requests are reviewed and merged manually into `development`, and template sync works after Prelude's first release tag.

## 14. Prelude itself

- [ ] For the template repository only: enable Template repository.
- [ ] Keep real storefront links and badges inside `prelude:template-only` blocks. Normal template files stay placeholder-only.
- [ ] Keep `AGENTS.md` in Prelude only. Generated projects do not inherit it, and `.templatesyncignore` excludes it.
- [ ] Optionally protect Prelude's own repository with the same rulesets and security settings.
