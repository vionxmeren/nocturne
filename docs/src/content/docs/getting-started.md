---
title: Getting started
description: Install the project, run the docs site and learn where everything lives.
---

This guide covers the repository layout, local setup and the first change you can send as a pull request.

## Repository tour

The template keeps each area in a predictable place:

| Path | What it contains |
| --- | --- |
| `.github/` | Issue and Discussion forms, pull request templates, labels, workflows, CODEOWNERS and security reporting config |
| `docs/` | The Astro Starlight documentation site: content in three locales, configuration, styles and generated endpoints |
| `scripts/` | Initialization, GitHub setup, translation parity checks and hook installation scripts |
| `assets/brand/` | Hand-authored monochrome SVG sources and committed PNG exports |
| Root health files | `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`, `ACCESSIBILITY.md` and `GOVERNANCE.md` |
| `TEMPLATE_CHECKLIST.md` | Post-generation checklist for manual GitHub and Cloudflare settings |
| `AGENTS.md` | Agent rules for the template repository itself; `npm run init` deletes it in generated projects |

## Prerequisites

- Node.js 24 or newer (see `.nvmrc`).
- Git with access to the repository.
- Optional: GitHub CLI (`gh`) for `npm run setup:github`.

The template ships no programming language runtime beyond Node.js for tooling and docs.

## Install and run

```sh
git clone https://github.com/{{OWNER}}/{{PROJECT_NAME}}.git
cd {{PROJECT_NAME}}
npm install
npm run docs:dev
```

The docs development server runs at `http://localhost:4321`. Run `npm run docs:build` to write the static site to `docs/dist`, then `npm run docs:preview` to serve that build locally.

## Common scripts

| Command | Purpose |
| --- | --- |
| `npm run docs:dev` | Start the Astro Starlight dev server |
| `npm run docs:build` | Build the static documentation site into `docs/dist` |
| `npm run docs:preview` | Preview the built documentation site |
| `npm run lint:md` | Lint Markdown and MDX files with markdownlint-cli2 |
| `npm run lint:i18n` | Check translation parity across English, Japanese and Simplified Chinese |
| `npm run brand:export` | Render brand PNG exports and refresh copies under `docs/public/` |
| `npm run init` | Personalize a generated project |
| `npm run setup:github` | Configure repository settings with the GitHub CLI |
| `npm run check` | Run the local checks expected before a pull request |

## Editing docs

Documentation content lives under `docs/src/content/docs/`. English is the source of truth at the root, and `ja/` and `zh-cn/` mirror the same relative paths and slugs.

```text
docs/src/content/docs/
  index.mdx
  getting-started.md
  contributing.md
  translations.md
  releases.md
  standards/
    commits.md
    markdown-and-files.md
    versioning.md
    accessibility.md
  handbook/
    overview.md
    customize.md
    github-settings.md
    project-board.md
    template-sync.md
    faq.md
  ja/
  zh-cn/
```

Every page starts with YAML frontmatter containing `title` and `description`. Sidebar groups and labels are defined in `docs/astro.config.mjs`. Internal links are relative so they keep working in every locale and under a repository base path. Add or change a page in all three locales in the same pull request.

## Your first pull request

1. Start from the latest `development` branch and create `feature/<short-slug>`.
2. Make one focused change and update English, Japanese and Simplified Chinese together.
3. Run `npm run check` and fix any failures.
4. Commit with a Conventional Commits message, push the branch and open a pull request into `development`.

```sh
git switch development
git switch -c feature/my-change
npm run check
git add .
git commit -m "docs(docs): clarify getting started"
git push -u origin feature/my-change
```

Never commit directly to `production` or `development`, and do not create a `main` branch.

## Where to go next

- [Contributing guide](contributing/)
- [Translation workflow](translations/)
- [Commit standard](standards/commits/)
- [Template handbook](handbook/overview/)
- [CONTRIBUTING.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CODE_OF_CONDUCT.md)
- [SECURITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SECURITY.md)
- [SUPPORT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SUPPORT.md)
- [ACCESSIBILITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/ACCESSIBILITY.md)
- [GOVERNANCE.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/GOVERNANCE.md)
- [TEMPLATE_CHECKLIST.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/TEMPLATE_CHECKLIST.md)
