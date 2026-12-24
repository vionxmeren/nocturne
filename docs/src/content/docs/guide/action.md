---
title: Action and CLI
description: The planned GitHub Action and command line renderer for keeping cards fresh.
---
The GitHub Action and CLI are planned for the automation phase after export and publish. This page records the agreed interface so docs and tests can grow together.

## Current state

The core renderer already accepts a card document, data override, theme override and font mode as pure TypeScript. The Action and CLI packages will wrap that renderer without React, Tailwind or browser APIs.

## Planned Action inputs

| Input | Purpose |
| --- | --- |
| `github-token` | Token used to fetch the profile and contributions |
| `config` | Path to the project or cards config |
| `mode` | `direct` to commit or `pr` to open a pull request |
| `branch` | Target branch for direct updates |
| `commit-message` | Override for the generated commit message |

## Planned commands

```sh
nocturne render --config cards.nocturne.json --out cards
nocturne fetch --user octocat --out snapshot.json
nocturne preview --config cards.nocturne.json
```

## Scheduled refresh

A scheduled workflow will fetch a fresh snapshot, render every card in both themes, compare the output and commit only changed files. Unchanged runs exit without a commit.

## Related guides

- [Data and GitHub](data/)
- [Publish and share](publish/)
- [FAQ](faq/)
