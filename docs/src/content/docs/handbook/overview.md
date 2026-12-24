---
title: Overview
description: What Prelude ships, how Use this template works and where each area lives.
---

Prelude is a GitHub repository template that ships community health files, forms, automation, a monochrome brand kit and a trilingual documentation site already connected.

## What Prelude ships

| Area | What you get |
| --- | --- |
| `.github/` | Issue forms, Discussion forms, pull request templates, labels, workflows, CODEOWNERS, FUNDING and the private vulnerability report form |
| `docs/` | Astro Starlight site with English, Japanese and Simplified Chinese content, monochrome theme, `llms.txt`, `robots.txt`, sitemap and the changelog page |
| `scripts/` | `init`, GitHub setup automation, translation parity checker, hook installer and their tests |
| `assets/brand/` | Hand-authored monochrome SVG sources, font license and committed PNG exports |
| Root health files | README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, SUPPORT, ACCESSIBILITY and GOVERNANCE |
| `TEMPLATE_CHECKLIST.md` | Manual post-generation checklist for branches, settings, tokens and docs |
| Tooling config | npm workspaces, lefthook, Dev Container, EditorConfig, lint configs, release-please, Dependabot and `.templatesyncignore` |

Prelude keeps the handbook in generated projects by default. `npm run init --strip-handbook` removes the handbook pages in all three locales and from the sidebar.

## Using the template

1. Click **Use this template** and choose **Create a new repository**.
2. Clone the new repository and confirm the default branch is `production`.
3. Run `npm install` and then `npm run init` to replace placeholders and reset release state.
4. Run `npm install` again so the lockfile picks up the new package names.
5. Review `npm run setup:github -- --dry-run`, then apply with `npm run setup:github -- --yes`.
6. Work through `TEMPLATE_CHECKLIST.md` and keep it as a setup reference.

```sh
npm install
npm run init
npm install
npm run setup:github -- --dry-run
```

Read the [customize guide](customize/) for every placeholder and init option, and the [GitHub settings guide](github-settings/) for the manual dashboard steps.

## Credit

The README ends with an optional "Generated with Prelude" credit line. Keep it as a courtesy or remove it in generated projects. The template source lives at `https://github.com/vionxmeren/prelude`.

## Where to go next

- [Getting started](../getting-started/)
- [Customize](customize/)
- [GitHub settings](github-settings/)
- [Project board](project-board/)
- [Template sync](template-sync/)
- [FAQ](faq/)
