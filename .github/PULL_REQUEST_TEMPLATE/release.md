<!--
Use this template for manual release and hotfix pull requests. Append ?template=release.md to the pull request URL.
-->

> Automated release-please pull requests carry a generated changelog body, not this template. Use this template only for manual release and hotfix pull requests.

## Branch flow

- [ ] Release pull request: `development` targets `production`
- [ ] Hotfix pull request: `hotfix/<slug>` targets `production`, followed by a back-merge pull request from `production` to `development`

## Target version and release type

Target version:

- [ ] Patch
- [ ] Minor
- [ ] Major
- [ ] Hotfix

## Changelog preview

<!-- Summarize the changes included in this release. -->

## Pre-release checklist

- [ ] CI is green.
- [ ] Translation parity check (i18n) is green.
- [ ] Migrations and breaking changes are documented.
- [ ] Security review is done.
- [ ] Docs deploy is verified.

## Post-release checklist

- [ ] release-please tag and GitHub Release exist.
- [ ] Announcements posted in Discussions.
- [ ] Milestone closed.

## Notes for reviewers

<!-- Optional: anything reviewers should check before merging. -->
