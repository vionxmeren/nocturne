---
title: Contributing
description: Development setup, branch flow, pull request rules and the release overview.
---

Contributions are welcome, whether they fix a typo, improve a translation or add automation. This page summarizes the workflow and links to the detailed community documents.

## Development environment

Install Node.js 24 or newer, Git and, optionally, the GitHub CLI (`gh`). Then install dependencies and start the docs server:

```sh
npm install
npm run docs:dev
```

The Dev Container in `.devcontainer/` provides the same tooling if you prefer a container. Use `npm run check` before you request review.

## Branch flow

The repository uses four branch types and never uses `main`:

| Branch | Purpose | Pull request target |
| --- | --- | --- |
| `production` | Default branch, releases and docs deployment. Never commit directly. | Release and hotfix pull requests |
| `development` | Integration branch. Start feature work here. Never commit directly. | Feature pull requests |
| `feature/<short-slug>` | Short-lived branch for features, docs, chores and fixes | `development` |
| `hotfix/<short-slug>` | Short-lived branch for urgent production fixes | `production` |

```text
feature/* -> development -> release PR -> production
release-please PR on production -> tag vX.Y.Z + GitHub Release
hotfix/* -> production -> back-merge PR -> development
```

Merged short-lived branches are deleted automatically. Never create long-lived `release/*` or `chore/*` branches.

## Commits and pull requests

Commits and pull request titles use [Conventional Commits](https://www.conventionalcommits.org/) in the form `type(scope): summary`. Squash merge makes the pull request title the commit subject, so CI lints the pull request title.

Only collaborators can open pull requests. Without access, open a collaborator access request issue first; maintainers grant the lowest permission needed for the work.

```text
feat(docs): add project board handbook page
fix(ci): pin lychee action commit
docs(i18n): sync Japanese getting started page
```

- Keep each pull request focused on one coherent change.
- Fill in the pull request template and describe how you tested the change.
- Include screenshots or recordings for visual changes in light and dark themes.
- Update English, Japanese and Simplified Chinese in the same pull request.
- Use draft pull requests only while work is still in progress.

## Review flow

1. Open a ready-for-review pull request once local checks pass.
2. A maintainer reviews the change and leaves comments.
3. Answer review comments point by point and resolve a thread only after the fix is in place.
4. A maintainer squash-merges the pull request after required checks pass. Contributors do not merge their own pull requests.

While the project has one maintainer, required approvals are zero so the maintainer can merge reviewed work. Raise approvals to one and enable Code Owners review when a second maintainer joins. Read the [governance document](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/GOVERNANCE.md) for roles and decision making.

## AI-assisted contributions

AI-assisted contributions are allowed for code, documentation and translations when they follow these rules:

- Disclose AI assistance in the pull request, including the tool and what it helped with.
- Confirm that a human reviewed accuracy, licensing and tone before merge.
- You remain responsible for the contribution. Do not submit raw machine output.
- Translations must read naturally and pass the same strict parity check as human-written text.
- Never put secrets or private data into prompts or generated output.

## Testing and checks

Run the local checks before you ask for review:

```sh
npm run check
npm run docs:build
npm run lint:i18n
```

CI also runs YAML and workflow validation, spelling checks, link checking, pull request title lint, dependency review, Lighthouse budgets and a docs build. Fix failures instead of bypassing checks. Security problems go through private vulnerability reporting, never a public issue.

## Release overview

Releases follow [Semantic Versioning](https://semver.org/). When `development` is ready, a maintainer opens a release pull request into `production`. After it lands, release-please opens a release pull request on `production` with the version bump and changelog. Merging that pull request creates the tag and GitHub Release. Release notes are English only. Give the release pull request a user-facing Conventional Commit title such as `feat:` or `fix:` so release-please includes it after the squash merge. Read the [versioning standard](standards/versioning/) and the [releases page](releases/) for details.

## Community documents

- [CONTRIBUTING.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CODE_OF_CONDUCT.md)
- [SECURITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SECURITY.md)
- [SUPPORT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SUPPORT.md)
- [ACCESSIBILITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/ACCESSIBILITY.md)
- [GOVERNANCE.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/GOVERNANCE.md)
- [LICENSE](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/LICENSE)
- [Translations](translations/) and [Markdown and files](standards/markdown-and-files/)
