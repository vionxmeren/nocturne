---
title: Customize
description: Placeholders, npm run init flags and prompts, reset release state, setup:github and the template checklist.
---

`npm run init` personalizes a repository generated from Prelude. It replaces placeholders, strips template-only blocks, resets release state and prepares the project for its first push.

## Placeholders

| Placeholder | Meaning | Example |
| --- | --- | --- |
| `nocturne` | Kebab-case repository and package name | `acme-widget` |
| `Nocturne` | Human-readable project title | `Acme Widget` |
| `vionxmeren` | GitHub user or organization | `octocat` |
| `Procedural profile-card studio: design and export animated SVG GitHub cards.` | One-line project description | `A tiny widget toolkit.` |
| `xeivia@proton.me` | Contact email for policy and security files | `maintainer@example.com` |
| `2026` | Copyright year | `2026` |
| `vionxmeren/prelude` | Template source in `owner/name` form | `octocat/prelude` |

Placeholders are never renamed. The script replaces them in text files and stops with an error if any `{{UPPER_SNAKE}}` token remains.

## Run init

Run `npm run init` for interactive prompts. For scripted setup, pass flags:

```sh
npm run init
npm run init -- --name acme-widget --title "Acme Widget" --owner octocat --description "A tiny widget toolkit." --email maintainer@example.com --year 2026
```

- `--name`, `--title`, `--owner`, `--description`, `--email`, `--year` and `--template-repo` supply values without prompts.
- `--dry-run` prints the planned changes without writing files.
- `--yes` skips the confirmation prompt and requires the needed values as flags.
- `--strip-handbook` removes the handbook pages in all three locales and the sidebar group.
- `--setup-github` runs the GitHub setup step after initialization.
- `--force` allows a rerun on an already initialized project.

The script refuses to overwrite an initialized project without `--force`.

## What init changes

- Replaces the placeholder tokens in source, docs, configuration and workflow files.
- Removes `prelude:template-only` blocks and unwraps `prelude:generated-only` comment blocks.
- Resets `CHANGELOG.md`, `.release-please-manifest.json` and `version.txt` to a clean `0.0.0` state.
- Rewrites the root package name to the project name and the docs package name to `<name>-docs`.
- Deletes `AGENTS.md` and, when requested, the handbook. It keeps `package-lock.json` and rewrites the root and docs package names in it, so optional platform bindings survive on every operating system.
- Writes `.prelude.json` with the template source, template version, initialization date and project values.
- Scans for leftover placeholders and exits with an error if it finds any.

Run `npm install` after init to refresh the kept lockfile for the new package names.

## GitHub setup

`npm run setup:github` configures repository settings with the GitHub CLI. It prints a plan by default and only changes settings when `--yes` is passed. It is idempotent and prints manual fallbacks for steps it cannot automate, such as the social preview upload, Cloudflare setup and fine-grained tokens.

```sh
npm run setup:github -- --dry-run
npm run setup:github -- --yes
```

## Template checklist

[TEMPLATE_CHECKLIST.md](https://github.com/vionxmeren/nocturne/blob/production/TEMPLATE_CHECKLIST.md) lists the remaining manual steps: branches, repository basics, Discussions, labels, rulesets, security, Actions and Pages, tokens, docs extras, the project board and cleanup. Read the [GitHub settings guide](github-settings/) and the [template sync guide](template-sync/) alongside it. Keep the checklist as a setup reference. Delete `plan.md` when setup is done.
