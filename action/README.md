# Nocturne Action

GitHub Action that renders the cards in `cards.config.json` with fresh GitHub data and commits only changed SVG files in one atomic commit. Direct mode updates the target branch. Pull request mode creates or reuses the pull request branch and opens or reuses a pull request. Unchanged runs create no commit.

```yaml
- uses: vionxmeren/nocturne@v1
  with:
    config: cards.config.json
    out: cards
    token: ${{ secrets.GITHUB_TOKEN }}
```

For pull request mode on protected repositories, pass a `CARDS_TOKEN` fine-grained personal access token so checks run on the pull request:

```yaml
token: ${{ secrets.CARDS_TOKEN || secrets.GITHUB_TOKEN }}
```

Inputs: `config`, `out`, `token`, `mode`, `base`, `branch`, `commit-message`, `repository`. Outputs: `changed`, `files`, `commit-sha`, `pr-url`, `pr-number`, `branch`.

The Action never enables auto-merge. `dist/index.mjs` is bundled from `action/src/index.ts` with esbuild; rebuild with `npm run action:build` and verify with `npm run action:check`.
