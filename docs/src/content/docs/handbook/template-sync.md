---
title: Template sync
description: TEMPLATE_REPO variable, release-based syncing, fine-grained tokens, ignore rules and conflicts.
---

Template sync lets generated projects pull later improvements from Prelude without losing their own customizations. The template repository ships the workflow and ignore file, so every generated project inherits them.

## How sync works

The workflow uses [actions-template-sync](https://github.com/AndreasAugustin/actions-template-sync) and runs monthly plus on manual dispatch. It is guarded by `TEMPLATE_REPO`, so it is skipped in Prelude's own repository and in projects that leave the variable unset.

By default the workflow syncs from Prelude's latest release tag (`is_sync_to_latest_semver: true`), not from unreleased commits. Before Prelude's first release the workflow is a no-op; it starts working after a release tag exists.

## Configure the template source

Set the repository variable `TEMPLATE_REPO` to the template source in `owner/name` form. Use the GitHub interface under **Settings → Secrets and variables → Actions → Variables** or the GitHub CLI:

```sh
gh variable set TEMPLATE_REPO --body "vionxmeren/prelude"
```

`npm run setup:github` sets this variable for generated projects and skips it when the repository is the template itself. The value is stored in the project settings, not in source files.

## Sync pull requests and tokens

Sync pull requests target `development`, use the branch prefix `feature/template-sync`, and carry the `template-sync` label and a `chore(template): sync with Prelude` title. Review them like any other pull request.

Pull requests opened with the default `GITHUB_TOKEN` do not trigger other workflows, so required checks would never run on the sync pull request. Create a fine-grained personal access token with contents and pull request write access for the template repository and the generated repository, then store it as the `TEMPLATE_SYNC_TOKEN` secret. The setup script prompts for the token and never writes it to git. Without the token, sync pull requests stall on required checks; admin bypass is a troubleshooting fallback only.

## What syncs

Files copied from the template include:

- GitHub Actions workflows, scripts and lint configuration.
- Lefthook configuration, Dev Container files and EditorConfig.
- Issue and Discussion forms, `labels.yml` and the vulnerability report form.

Files excluded by `.templatesyncignore` include:

- `README*.md`, `LICENSE`, `CITATION.cff` and `.github/FUNDING.yml`.
- `CHANGELOG.md`, `version.txt`, `.release-please-manifest.json`, `release-please-config.json`, `package.json` and `package-lock.json`.
- `CONTRIBUTING*.md`, `CODE_OF_CONDUCT*.md`, `SECURITY*.md`, `SUPPORT*.md`, `ACCESSIBILITY*.md` and `GOVERNANCE*.md`.
- `docs/src/content/docs/**`, `docs/public/**`, `docs/src/styles/**`, `docs/astro.config.mjs` and `docs/package.json`.
- `TEMPLATE_CHECKLIST*`, `.prelude.json` and `.github/CODEOWNERS`.
- `assets/brand/**` and `AGENTS.md`, which is removed by init and never inherited.

## Conflicts and manual overrides

Generated projects have replaced placeholders and customized content, so a sync can conflict with local edits. Resolve conflicts in the sync pull request and merge when checks pass. Do not edit synced files only in the generated project when you want the change to survive future syncs.

Projects that want bleeding-edge template changes can set `is_sync_to_latest_semver` to false in the workflow, understanding that unreleased commits are less stable. `.prelude.json` records the template source, template version and initialization date for reference.

## First sync

1. Confirm the template repository has at least one release tag.
2. Set `TEMPLATE_REPO` and create the `TEMPLATE_SYNC_TOKEN` secret.
3. Run the template sync workflow manually from the Actions tab.
4. Review the pull request into `development`, resolve conflicts and merge after checks pass.

Read the [GitHub settings guide](github-settings/) and the [FAQ](faq/) for token and ruleset details.
