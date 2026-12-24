**English** · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

[![CI](https://github.com/vionxmeren/nocturne/actions/workflows/ci.yml/badge.svg?branch=production)](https://github.com/vionxmeren/nocturne/actions/workflows/ci.yml)
[![Docs](https://github.com/vionxmeren/nocturne/actions/workflows/deploy-site.yml/badge.svg?branch=production)](https://github.com/vionxmeren/nocturne/actions/workflows/deploy-site.yml)
[![Release](https://img.shields.io/github/v/release/vionxmeren/nocturne?style=flat-square&label=release&color=404040)](https://github.com/vionxmeren/nocturne/releases)
[![License](https://img.shields.io/github/license/vionxmeren/nocturne?style=flat-square&color=404040)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/vionxmeren/nocturne?style=flat-square&label=last%20commit&color=404040)](https://github.com/vionxmeren/nocturne/commits/production)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%7C%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.md#translations)
[![Conventional Commits](https://img.shields.io/badge/commits-Conventional-404040?style=flat-square&labelColor=0a0a0a)](https://www.conventionalcommits.org/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/src/banner-dark.svg">
  <img src="assets/brand/src/banner-light.svg" alt="Prelude: Start every repository on the right note." width="100%">
</picture>

# Nocturne

Procedural profile-card studio: design and export animated SVG GitHub cards.

## What you get

Nocturne is a repository template that ships the parts most new projects add by hand, already wired together:

- **Trilingual by default.** Community health files, guides and the documentation site ship in English, 日本語 and 简体中文, with a blocking parity check in CI.
- **GitHub collaboration layer.** YAML issue forms, pull request templates, Discussion forms, a 23-label taxonomy and a public Projects v2 board design.
- **Automation that stays maintainable.** CI linting, link checks, dependency review, OpenSSF Scorecard, Lighthouse budgets, release-please, Dependabot, stale and welcome bots, and template sync.
- **Documentation site included.** Astro Starlight with search, translations, sitemap, `llms.txt`, a generated releases page and Cloudflare Web Analytics support.
- **Original monochrome brand kit.** Hand-authored SVG mark, banners, favicon and social preview, with PNG exports committed.
- **Personalization built in.** `npm run init` replaces placeholders, strips template-only blocks and resets release state. `npm run setup:github` configures repository settings with the GitHub CLI.

## Quick start

### Use this template

1. Click **Use this template** and choose **Create a new repository**.
2. Clone your new repository.
3. Run `npm install`.
4. Run `npm run init` and answer the prompts. For scripted setup, pass flags such as `--name`, `--title`, `--owner`, `--description`, `--email` and `--year`.
5. Run `npm install` again so the lockfile picks up the new package names.
6. Run `npm run setup:github -- --dry-run` to review planned settings, then `npm run setup:github -- --yes` to apply them.
7. Work through [`TEMPLATE_CHECKLIST.md`](TEMPLATE_CHECKLIST.md). Keep it as a setup reference.

### Work on the docs site

```sh
npm run docs:dev      # local docs server
npm run docs:build    # static build into docs/dist
npm run docs:preview  # preview the built site
```

### Common scripts

| Script | What it does |
| --- | --- |
| `npm run docs:dev` | Start the Astro Starlight dev server |
| `npm run docs:build` | Build the documentation site into `docs/dist` |
| `npm run docs:preview` | Preview the built documentation site |
| `npm run lint:md` | Lint Markdown and MDX files |
| `npm run brand:export` | Render the brand PNG exports and refresh docs copies |
| `npm run init` | Personalize a generated project |
| `npm run setup:github` | Configure repository settings with `gh` (dry-run by default) |
| `npm run check` | Run the local checks used before a pull request |

## Documentation

- **Documentation site:** `https://vionxmeren.github.io/nocturne/`
- **Source:** [`docs/`](docs/)
- **Start here:** [Getting started](https://vionxmeren.github.io/nocturne/getting-started/) · [Contributing guide](https://vionxmeren.github.io/nocturne/contributing/) · [Translations](https://vionxmeren.github.io/nocturne/translations/)
- **Standards:** [Commits](https://vionxmeren.github.io/nocturne/standards/commits/) · [Markdown and files](https://vionxmeren.github.io/nocturne/standards/markdown-and-files/) · [Versioning](https://vionxmeren.github.io/nocturne/standards/versioning/) · [Accessibility](https://vionxmeren.github.io/nocturne/standards/accessibility/)
- **Template handbook:** [Overview](https://vionxmeren.github.io/nocturne/handbook/overview/) · [Customize](https://vionxmeren.github.io/nocturne/handbook/customize/) · [GitHub settings](https://vionxmeren.github.io/nocturne/handbook/github-settings/) · [Project board](https://vionxmeren.github.io/nocturne/handbook/project-board/) · [Template sync](https://vionxmeren.github.io/nocturne/handbook/template-sync/) · [FAQ](https://vionxmeren.github.io/nocturne/handbook/faq/)

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request. In short:

- Follow the four branch flow: feature branches target `development`, hotfixes target `production`, and releases move from `development` to `production`.
- Use Conventional Commits for commits and pull request titles.
- Update English, Japanese and Simplified Chinese together when you change prose.
- Keep pull requests small and focused.

By participating, you agree to follow the [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). For security reports, use [`SECURITY.md`](SECURITY.md) and never open a public issue. For questions and help, see [`SUPPORT.md`](SUPPORT.md).

## Translations

- **English:** [README](README.md) · [Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Support](SUPPORT.md) · [Accessibility](ACCESSIBILITY.md) · [Governance](GOVERNANCE.md)
- **日本語:** [README](README.ja.md) · [CONTRIBUTING](CONTRIBUTING.ja.md) · [行動規範](CODE_OF_CONDUCT.ja.md) · [セキュリティ](SECURITY.ja.md) · [サポート](SUPPORT.ja.md) · [アクセシビリティ](ACCESSIBILITY.ja.md) · [ガバナンス](GOVERNANCE.ja.md)
- **简体中文:** [README](README.zh-CN.md) · [贡献指南](CONTRIBUTING.zh-CN.md) · [行为准则](CODE_OF_CONDUCT.zh-CN.md) · [安全](SECURITY.zh-CN.md) · [支持](SUPPORT.zh-CN.md) · [无障碍](ACCESSIBILITY.zh-CN.md) · [治理](GOVERNANCE.zh-CN.md)

English is the source of truth. Translations follow the same structure and are checked by CI.

## Security

Do not report security vulnerabilities in public issues. Use GitHub private vulnerability reporting through the repository **Security** tab or read [`SECURITY.md`](SECURITY.md) for scope, timelines and safe harbor.

## License

MIT. See [`LICENSE`](LICENSE).

Generated with [Prelude](https://github.com/vionxmeren/prelude).
