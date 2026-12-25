---
title: Action and CLI
description: The cards config and generated refresh workflow, plus the planned GitHub Action and command line renderer.
---
The Export and Publish dialogs already generate `cards.config.json` and `.github/workflows/cards.yml`. The Action and CLI runtime arrive in the next phase and will read the same config.

## Generated config

```json
{
  "version": 1,
  "project": "cards.nocturne.json",
  "out": "cards",
  "mode": "pr",
  "base": "development",
  "branch": "feature/cards-update",
  "cards": [
    { "name": "Hero", "slug": "hero", "themes": ["dusk", "paper"], "fonts": "embedded" }
  ]
}
```

`mode` is `direct` or `pr`. In direct mode `branch` is `null` and the Action commits to `base`. In pull request mode it creates or reuses `branch` and opens a pull request into `base`. `cards.nocturne.json` holds the cards and the GitHub snapshot.

## Generated workflow

`.github/workflows/cards.yml` runs on a daily schedule at 06:17 UTC, on manual dispatch and when the config or project file changes. It checks out the repository with a pinned checkout action and calls `vionxmeren/nocturne@v1` with three inputs:

| Input | Purpose |
| --- | --- |
| `config` | Path to `cards.config.json` |
| `out` | Output folder for rendered SVG files |
| `token` | `GITHUB_TOKEN` in direct mode, or `CARDS_TOKEN` with `GITHUB_TOKEN` fallback in pull request mode |

Pull request mode requests contents and pull requests write permission. Direct mode requests contents write only.

## Planned Action overrides

| Input | Purpose |
| --- | --- |
| `mode` | Optional override for `direct` or `pr` |
| `branch` | Optional override for the target or head branch |
| `commit-message` | Optional commit message override |

## Planned commands

```sh
nocturne render --config cards.nocturne.json --out cards
nocturne fetch --user octocat --out snapshot.json
nocturne preview --config cards.nocturne.json
```

## Scheduled refresh

The Action reuses the config written by the editor. It fetches a fresh snapshot, renders every card in both themes, compares the output and commits only changed files. Unchanged runs exit without a commit.

## Related guides

- [Publish and share](publish/)
- [Data and GitHub](data/)
- [FAQ](faq/)
