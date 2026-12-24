---
title: Versioning
description: Semantic Versioning, commit-based version bumps, tags, changelog and pre-1.0 rules.
---

Releases follow [Semantic Versioning](https://semver.org/) in the form `MAJOR.MINOR.PATCH`, with tags formatted as `vX.Y.Z`.

## Semantic Versioning

- `MAJOR` changes when there is a breaking change.
- `MINOR` changes when a feature is added in a backward-compatible way.
- `PATCH` changes for backward-compatible bug fixes.

The release manifest starts at `0.0.0` and the first release pull request bumps it to `0.1.0`. Generated projects reset the manifest, changelog and version file so their release history starts clean.

## Version bumps from commits

[release-please](https://github.com/googleapis/release-please) reads Conventional Commits and decides the next version:

| Commit | Version bump |
| --- | --- |
| `fix` | Patch |
| `feat` | Minor |
| `!` or `BREAKING CHANGE:` footer | Major |
| `docs`, `chore`, `ci`, `build`, `refactor`, `style`, `test`, `revert`, `i18n`, `a11y` | No release on their own |

## Release flow

```text
feature/* -> development -> release PR -> production
release-please PR on production -> tag vX.Y.Z + GitHub Release
hotfix/* -> production -> back-merge PR -> development
```

1. Feature pull requests merge into `development`.
2. When `development` is ready, a maintainer opens and squash-merges a release pull request from `development` to `production`.
3. After the release pull request lands, release-please opens a release pull request on `production` with the version bump and changelog.
4. Merging the release-please pull request creates the tag `vX.Y.Z` and the GitHub Release.
5. Hotfixes branch from `production`, merge into `production` and follow with a back-merge pull request from `production` to `development`.

## Tags and changelog

release-please owns `CHANGELOG.md`, `version.txt`, tags and GitHub Releases. Changelog entries and release notes stay in English. The documentation [releases page](../releases/) renders the root `CHANGELOG.md` at build time.

## Pre-1.0 notes

While the project is at `0.y.z`, breaking changes bump the minor version instead of the major version. This is the release-please default and keeps early releases useful without claiming stability too soon. Prelude tags meaningful milestones: `v0.1.0` for the first usable template and `v1.0.0` once it is stable. Read the [commit standard](commits/) for the types that trigger releases.
