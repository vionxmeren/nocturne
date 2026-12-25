**English** · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

[![CI](https://github.com/vionxmeren/nocturne/actions/workflows/ci.yml/badge.svg?branch=production)](https://github.com/vionxmeren/nocturne/actions/workflows/ci.yml)
[![Docs](https://github.com/vionxmeren/nocturne/actions/workflows/deploy-site.yml/badge.svg?branch=production)](https://github.com/vionxmeren/nocturne/actions/workflows/deploy-site.yml)
[![Release](https://img.shields.io/github/v/release/vionxmeren/nocturne?style=flat-square&label=release&color=404040)](https://github.com/vionxmeren/nocturne/releases)
[![License](https://img.shields.io/github/license/vionxmeren/nocturne?style=flat-square&color=404040)](LICENSE)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%7C%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.md#translations)
[![Conventional Commits](https://img.shields.io/badge/commits-Conventional-404040?style=flat-square&labelColor=0a0a0a)](https://www.conventionalcommits.org/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/src/banner-dark.svg">
  <img src="assets/brand/src/banner-light.svg" alt="Nocturne: Cards that compose themselves." width="100%">
</picture>

# Nocturne

Procedural profile-card studio: design, animate and export self-contained SVG GitHub README cards from live GitHub data. No backend, no account, no build step for the people who view your profile.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/hero-dusk.svg">
  <source media="(prefers-color-scheme: light)" srcset="cards/hero-paper.svg">
  <img src="cards/hero-paper.svg" alt="Nocturne hero card with the Moon Haze mark and a GitHub profile" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/stats-panel-dusk.svg">
  <source media="(prefers-color-scheme: light)" srcset="cards/stats-panel-paper.svg">
  <img src="cards/stats-panel-paper.svg" alt="Nocturne contribution summary card" width="49.5%">
</picture><picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/heatmap-dusk.svg">
  <source media="(prefers-color-scheme: light)" srcset="cards/heatmap-paper.svg">
  <img src="cards/heatmap-paper.svg" alt="Nocturne contribution heatmap card" width="49.5%">
</picture>

The cards above are generated from live data by the Action in this repository.

## What is Nocturne?

Nocturne is a browser-based card studio plus the automation that keeps the cards fresh.

- **Three-pane editor.** Drag, resize, rotate and snap layers, edit text inline, reorder layers, arrange selections and undo or redo up to 150 steps.
- **Full keyframe timeline.** Animate opacity, position, scale, rotation, fill and count-up values with easing, presets, scrubbing, looping, speed control and static twins.
- **Dusk and Paper themes.** Edit theme tokens with live contrast checks and export both themes as a pair. Embedded font subsets keep SVGs identical everywhere; system font mode keeps them small.
- **Live GitHub data.** Load a public profile with REST and GraphQL, cache it for six hours, or use the included sample data. Bind card layers to fields such as name, bio, repositories, stars and contribution streaks.
- **Export and share.** Download animated or static SVGs, 2x PNG files, README snippets for 100% or 33.333% rows, a project zip and compressed share links.
- **Publish to GitHub.** Verify a fine-grained token, write cards, config and workflow directly or through a pull request, and read a per-file report. Tokens stay in memory or session storage only.
- **Action and CLI.** Refresh cards on a schedule, commit only changed SVGs in one atomic commit, open pull requests without auto-merge, and render or preview locally with `nocturne`.
- **Trilingual and private.** English, Japanese and Simplified Chinese ship together. Projects stay in your browser.

## Quick start

### Open the hosted app

- **Landing and gallery:** <https://vionxmeren.github.io/nocturne/>
- **Editor:** <https://vionxmeren.github.io/nocturne/editor/>
- **Docs:** <https://vionxmeren.github.io/nocturne/docs/>

Enter a GitHub username on the landing page to open the starter flow prefilled, or jump straight into the editor.

### Run locally

```sh
npm install
npm run web:dev
npm run cli:build
nocturne render --config cards.config.json
```

- `npm run site:build` builds the landing page, editor and docs into `web/dist`.
- `npm run check` runs Markdown and translation checks, token and font checks, typecheck, unit tests, the site build and bundle budgets.
- `nocturne render`, `nocturne fetch` and `nocturne preview` live in `packages/cli`.

### Refresh your cards

Open **Export** or **Publish** in the editor. The Project tab and Publish dialog generate `cards.config.json`, `cards.nocturne.json` and `.github/workflows/cards.yml`. The Action `vionxmeren/nocturne@v1` fetches fresh data, renders every configured card and commits only changed files in one commit. Unchanged runs create no commit. Pull request mode works with protected branches and never enables auto-merge.

## Screenshots

### Studio

![Nocturne editor with the layer panel, live card stage, inspector and timeline](assets/readme/editor-desktop.png)

### Landing and gallery

![Nocturne landing page with the live hero card and GitHub username form](assets/readme/landing-desktop.png)

![Nocturne template gallery with category tabs and live card previews](assets/readme/gallery-desktop.png)

### Export dialog

![Nocturne export dialog with SVG, PNG and README snippet options](assets/readme/export-dialog.png)

### Phone layout

<img src="assets/readme/editor-phone.png" alt="Nocturne editor on a phone with the tool rail, live canvas and bottom dock" width="260">

## Documentation

- [Product guide](https://vionxmeren.github.io/nocturne/docs/): editor, blocks, themes, data, publish, Action and CLI.
- [Editor guide](https://vionxmeren.github.io/nocturne/docs/guide/editor/)
- [Blocks reference](https://vionxmeren.github.io/nocturne/docs/guide/blocks/)
- [Themes and typography](https://vionxmeren.github.io/nocturne/docs/guide/themes/)
- [Publish and share](https://vionxmeren.github.io/nocturne/docs/guide/publish/)
- [Action and CLI](https://vionxmeren.github.io/nocturne/docs/guide/action/)
- [Stack and credits](https://vionxmeren.github.io/nocturne/docs/stack/)

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md), follow the four-branch flow (`production`, `development`, `feature/*`, `hotfix/*`), use Conventional Commits and update English, Japanese and Simplified Chinese together. By participating you agree to follow [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md). For questions and support, see [`SUPPORT.md`](SUPPORT.md).

## Security

Do not report security vulnerabilities in public issues. Use GitHub private vulnerability reporting through the repository **Security** tab or read [`SECURITY.md`](SECURITY.md) for scope, timelines and safe harbor.

## License

MIT. See [`LICENSE`](LICENSE). Started from [Prelude](https://github.com/vionxmeren/prelude).
