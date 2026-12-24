**English** · [日本語](GOVERNANCE.ja.md) · [简体中文](GOVERNANCE.zh-CN.md)

# Governance

{{PROJECT_TITLE}} is a small volunteer project. This document explains who does what and how decisions are made.

## Roles

| Role | What they do |
| --- | --- |
| Maintainer | Reviews and merges pull requests, manages releases, configures repository settings and handles security reports. |
| Contributor | Reports bugs, proposes changes, writes code or docs, improves translations and helps other users. |
| Translator | Keeps Japanese, Simplified Chinese and other locales accurate and in sync with English. |

The repository owner `@{{OWNER}}` is the founding maintainer. Additional maintainers may be added over time.

## Decisions

- **Routine changes:** discussed in issues or pull requests and accepted by lazy consensus. If nobody objects with a reason within a reasonable review window, the change can proceed.
- **Larger changes:** start with an issue or discussion so people can react before code is written.
- **Objections:** the maintainer weighs technical impact, accessibility, translations and long-term maintenance, then explains the decision in the issue or pull request.
- **Security reports:** handled privately under [SECURITY.md](SECURITY.md).
- **Code of Conduct reports:** handled by maintainers under [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Reviews and merging

- Every change reaches `production` or `development` through a pull request.
- Maintainers merge pull requests using squash merge.
- While the project has one maintainer, required approvals are set to zero so the maintainer can merge their own reviewed pull requests after checks pass. When a second maintainer joins, required approvals increase to one and Code Owners review is enabled.
- Required checks, signed commits and up-to-date branches apply from the start. Admin bypass is kept for emergencies only.

## Becoming a maintainer

Contributors who show good judgment, consistent helpful reviews, quality contributions and respectful communication may be invited to become maintainers. The current maintainer explains the responsibilities and access changes before making them.

## Releases

- Maintainers control tags and GitHub Releases.
- Releases follow Semantic Versioning and the release flow described in [CONTRIBUTING.md](CONTRIBUTING.md).
- Release notes are generated from Conventional Commits.

## Changes to this document

Governance changes are proposed in a pull request and reviewed like any other change. If a change is significant, give the community time to respond before merging.
