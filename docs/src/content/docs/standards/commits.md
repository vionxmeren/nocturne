---
title: Commits
description: Conventional Commits format, allowed types and scopes, pull request titles and release mapping.
---

Every commit and pull request title follows [Conventional Commits](https://www.conventionalcommits.org/). The format is `type(scope): summary`.

## Format

- `type` is required and comes from the allowed list below.
- `scope` is optional and names the area that changed.
- `summary` is required, written in the imperative mood, lowercase after the colon and with no trailing period.
- Keep the whole header at 72 characters or fewer.
- Mark breaking changes with `!` after the type or scope, or add a `BREAKING CHANGE:` footer.

```text
feat(docs): add project board handbook page
fix(ci): pin lychee action commit
feat(api)!: rename the public endpoint
```

## Types

| Type | Purpose |
| --- | --- |
| `feat` | New user-facing feature |
| `fix` | Bug fix |
| `docs` | Documentation changes |
| `style` | Formatting or whitespace changes with no behavior change |
| `refactor` | Code restructuring without a feature or fix |
| `perf` | Performance improvement |
| `test` | Tests and test fixtures |
| `build` | Build system or dependency packaging changes |
| `ci` | CI configuration and workflows |
| `chore` | Maintenance work that does not fit another type |
| `revert` | Revert of an earlier commit |
| `i18n` | Translation and internationalization changes |
| `a11y` | Accessibility improvements |

## Scopes

Scopes are documented but not enforced. Use one of these when it fits:

- `docs`
- `i18n`
- `ci`
- `templates`
- `labels`
- `scripts`
- `deps`
- `brand`
- `release`

Omit the scope when the change spans several areas or no scope is a good fit.

## Pull request titles

Pull request titles use the same format because squash merge turns the title into the commit subject on `production` and `development`. CI lints the pull request title only with [`amannn/action-semantic-pull-request`](https://github.com/amannn/action-semantic-pull-request). Branch commits are free-form for human contributors, but clean Conventional Commits keep history readable.

## Breaking changes

Use `!` after the type or scope for a short declaration, or add a `BREAKING CHANGE:` footer with a longer explanation:

```text
feat(docs)!: restructure the handbook sidebar

BREAKING CHANGE: handbook page paths moved under /handbook/.
```

## Release mapping

[release-please](https://github.com/googleapis/release-please) reads Conventional Commits and maps them to version bumps:

- `fix` produces a patch release.
- `feat` produces a minor release.
- `!` or a `BREAKING CHANGE:` footer produces a major release.
- Other types do not trigger a release on their own.

Before 1.0.0, breaking changes bump the minor version, which is the release-please default. Read the [versioning standard](versioning/) for the full release flow.
