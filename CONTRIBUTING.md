**English** · [日本語](CONTRIBUTING.ja.md) · [简体中文](CONTRIBUTING.zh-CN.md)

# Contributing to {{PROJECT_TITLE}}

Thanks for taking the time to contribute. This guide covers the development setup, branch flow, commit rules, pull request process and translation workflow.

By participating in this project, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md). For security reports, read [SECURITY.md](SECURITY.md) and do not open a public issue.

## Ways to contribute

- Report bugs with the bug report issue form.
- Request features with the feature request form.
- Improve documentation and translations with the documentation issue form.
- Request collaborator access with the collaborator access issue form if you cannot open pull requests yet.
- Triage issues, review pull requests or help answer questions in Discussions.
- Pick an issue labelled `good first issue` if you are new to the project.

## Development setup

You need Node.js 24 or newer and Git. GitHub CLI (`gh`) is optional and is only needed for `npm run setup:github`.

```sh
git clone https://github.com/{{OWNER}}/{{PROJECT_NAME}}.git
cd {{PROJECT_NAME}}
npm install
npm run docs:dev
```

The documentation site runs at `http://localhost:4321` by default. The project has no programming language runtime beyond Node.js for tooling and docs.

### Common scripts

| Command | Purpose |
| --- | --- |
| `npm run docs:dev` | Start the Astro Starlight development server |
| `npm run docs:build` | Build the documentation site into `docs/dist` |
| `npm run docs:preview` | Preview the built documentation site |
| `npm run lint:md` | Lint Markdown and MDX files with markdownlint-cli2 |
| `npm run lint:yaml` | Validate YAML files and workflows |
| `npm run lint:actions` | Audit GitHub Actions workflows with zizmor |
| `npm run lint:spell` | Check spelling with typos |
| `npm run lint:links` | Check links with lychee |
| `npm run lint:i18n` | Check translation parity across English, Japanese and Simplified Chinese |
| `npm run lighthouse` | Run Lighthouse CI against the built docs |
| `npm run brand:export` | Render brand PNG exports and refresh docs copies |
| `npm run test` | Run the Node test suite for scripts |
| `npm run check` | Run the local checks required before a pull request |

Some lint commands need extra binaries that ship in the Dev Container and CI. If a binary is missing locally, the command prints an install hint, or you can run the check in the Dev Container.

## Branches and releases

This repository uses four branch types and never uses `main`:

| Branch | Purpose | Pull request target |
| --- | --- | --- |
| `production` | Default branch and releases. Docs deploy from here. Never commit directly. | Receives release and hotfix pull requests |
| `development` | Integration branch. Start feature work here. Never commit directly. | Receives feature pull requests |
| `feature/<short-slug>` | Short-lived branch for features, docs, chores and fixes | `development` |
| `hotfix/<short-slug>` | Short-lived branch for urgent production fixes | `production` |

- Create a feature branch from the latest `development` or a hotfix branch from `production`.
- Use `type/short-kebab-summary` branch names where `type` is `feature` or `hotfix`. For example: `feature/link-checker`.
- Merged branches are deleted automatically. Do not create long-lived branches.
- When `development` is ready for release, a maintainer opens a release pull request from `development` to `production`.
- After a hotfix merges into `production`, a maintainer opens a back-merge pull request from `production` to `development`.
- Only maintainers merge pull requests. Use squash merge.

## Commits and pull request titles

Commits use [Conventional Commits](https://www.conventionalcommits.org/):

`type(scope): summary`

- Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`, `i18n`, `a11y`.
- Scope is optional. Common scopes: `docs`, `i18n`, `ci`, `templates`, `labels`, `scripts`, `deps`, `brand`, `release`.
- Write the summary in the imperative mood, lowercase after the colon, with no trailing period. Keep the header at 72 characters or fewer.
- Mark breaking changes with `!` after the type or scope, or add a `BREAKING CHANGE:` footer.
- Pull request titles use the same Conventional Commits format because squash merge makes the title the commit subject.

Examples:

- `feat(docs): add project board guide`
- `fix(ci): pin lychee action commit`
- `docs(i18n): sync Japanese getting started page`
- `chore(deps): bump actions/checkout`

## Pull requests

Only collaborators can open pull requests in this repository. If you do not have collaborator access yet, open a collaborator access request issue first and say what you plan to contribute. A maintainer grants the lowest permission needed for the work.

1. Keep each pull request focused on one coherent change.
2. Use the pull request template and fill in every relevant section.
3. Run `npm run check` (and `npm run docs:build` for docs changes) before asking for review.
4. Include screenshots or short recordings for visual changes, in light and dark themes when relevant.
5. Update translations in the same pull request. English is the source of truth, and Japanese and Simplified Chinese must match its structure.
6. Keep the pull request ready for review when checks pass. Use draft pull requests only while work is in progress.
7. Do not merge your own pull request. A maintainer merges it after review.

### What reviewers look for

- The change solves the stated problem and stays in scope.
- Tests, checks and docs are updated.
- Translations are complete and read naturally.
- Accessibility is considered for docs or interface changes.
- No secrets, tokens or private data are included.

## AI-assisted contributions

AI-assisted contributions are allowed for code, documentation and translations when they follow these rules:

- **Disclose AI assistance in the pull request** (the template asks for the tool and what was AI-assisted) and confirm that a human reviewed accuracy, licensing and tone before merge.
- **You remain responsible** for the contribution, including accuracy, licensing and natural tone. Do not submit raw machine output.
- **Translations must read naturally** and pass the same strict parity check as human-written text.
- **Never include secrets or private data** in prompts or generated output.

## Translations

English is the source of truth. Every prose change must update Japanese and Simplified Chinese in the same pull request. See the [translations guide](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/translations/) for file naming, the glossary and tone rules.

- Root health files use `NAME.md`, `NAME.ja.md` and `NAME.zh-CN.md`.
- Docs pages live under `docs/src/content/docs/` with matching `ja/` and `zh-cn/` folders.
- CI runs a blocking parity check. Pull requests with stale or missing translations do not merge.

## Documentation

The docs site lives in `docs/` and uses Astro Starlight.

- `npm run docs:dev` starts the local server.
- `npm run docs:build` builds the static site into `docs/dist`.
- `npm run brand:export` refreshes docs brand assets from `assets/brand/src`.
- Content rules are described in the [Markdown and files standard](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/markdown-and-files/).

## Release process

- Releases follow Semantic Versioning.
- When `development` is ready, a maintainer opens a release pull request to `production`. Give it a user-facing Conventional Commit title such as `feat:` or `fix:` so release-please includes it after the squash merge.
- After the release pull request lands, release-please opens a release pull request on `production` with the version bump and changelog.
- Merging the release-please pull request creates the version tag and GitHub Release.
- Generated projects appear in the changelog and release notes in English. See the [versioning standard](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/versioning/).

## Reporting security issues

Do not open a public issue for security problems. Use GitHub private vulnerability reporting through the repository Security tab, or read [SECURITY.md](SECURITY.md) for scope and response timelines.

## Style rules

- Use UTF-8 and LF line endings.
- Write in plain, direct language. Short sentences and short paragraphs are easier to translate and read.
- Use ATX headings, one H1 per root document and a language on every fenced code block.
- Do not add colors, gradients or stock art to the brand. The brand kit is monochrome and hand-authored SVG.
- Do not add programming language scaffolds to this template. It stays language-agnostic.

## License

By contributing, you agree that your contributions are licensed under the MIT License in [LICENSE](LICENSE).
