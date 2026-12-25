---
title: Action and CLI
description: Use the Nocturne GitHub Action and command line renderer to refresh cards from live GitHub data and commit only changed files.
---
The Nocturne Action and CLI render the same cards and config that the editor exports. The Action runs on a schedule, fetches fresh GitHub data, renders every configured card and commits only changed SVG files in one atomic commit.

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

## Action inputs

| Input | Purpose |
| --- | --- |
| `config` | Path to `cards.config.json` (default `cards.config.json`) |
| `out` | Optional output folder override; defaults to the `out` value in the config |
| `token` | Token used to fetch profile data and commit files. Required. |
| `mode` | Optional `direct` or `pr` override |
| `base` | Optional base or target branch override |
| `branch` | Optional pull request branch override |
| `commit-message` | Optional commit message override; default `chore(cards): refresh cards [skip ci]` |
| `repository` | Optional `owner/name` override; defaults to `GITHUB_REPOSITORY` |

Outputs are `changed`, `files` (comma-separated changed paths), `commit-sha`, `pr-url`, `pr-number` and `branch`. Unchanged runs create no commit and set `changed` to `false`.

## Generated workflow

`.github/workflows/cards.yml` runs daily at 06:17 UTC, on manual dispatch and when the config or project file changes.

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
- uses: vionxmeren/nocturne@v1
  with:
    config: cards.config.json
    out: cards
    token: ${{ secrets.CARDS_TOKEN || secrets.GITHUB_TOKEN }}
```

Pull request mode requests contents and pull requests write permission. Direct mode requests contents write only. For protected repositories, add a `CARDS_TOKEN` fine-grained personal access token so checks run on the pull request. Nocturne never enables auto-merge; a maintainer merges the pull request. Repositories that require full-length commit SHA pinning can run `./action` from a checkout or pin the Action to a commit SHA.

## Commit modes

Direct mode creates one commit with all changed files and updates the target branch with a fast-forward update. Pull request mode creates the branch at the new commit or updates the existing branch, then opens or reuses an open pull request. Files that already match the target branch are left untouched, and a run with no changes creates no commit, branch or pull request.

## CLI

Build the workspace CLI once with `npm run cli:build`, then run `nocturne` from the workspace bin or `node packages/cli/dist/bin.js`.

```sh
nocturne render --config cards.config.json
nocturne render --offline --check
nocturne fetch --user octocat --out snapshot.json
nocturne preview --config cards.config.json --port 4173
```

`render` fetches fresh GitHub data by default and writes only changed files. Pass `--token` or set `GITHUB_TOKEN` for the contribution calendar. `--offline` renders from the project snapshot, `--data snapshot.json` reads a saved snapshot, `--out` overrides the output folder, `--check` exits with status 1 when files are missing or stale, and `--json` prints a machine-readable summary. `fetch` saves a snapshot and prints it when `--out` is omitted. `preview` serves the rendered cards in Dusk and Paper on a local page and accepts the same fetch flags.

## Scheduled refresh

The Action reuses the config written by the editor. It fetches a fresh snapshot, renders every card in the selected themes with the configured font mode, compares blob hashes with the target branch and writes only changed files. Unchanged runs exit without a commit.

## Related guides

- [Publish and share](publish/)
- [Data and GitHub](data/)
- [FAQ](faq/)
