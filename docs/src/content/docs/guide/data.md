---
title: Data and GitHub
description: How Nocturne loads GitHub snapshots, caches them and keeps tokens private.
---
Cards render from a GitHub snapshot: a plain JSON object with the user, repositories, totals, language mix and contribution calendar. Templates bind fields to that snapshot and fall back to literal values when a field is missing.

## Snapshot shape

```json
{
  "user": { "login": "octocat", "name": "Mona Lisa", "bio": "Builder" },
  "repos": [{ "name": "hello-world", "language": "TypeScript", "stars": 42 }],
  "totals": { "stars": 42, "forks": 3, "followers": 12, "publicRepos": 1 },
  "languages": [{ "name": "TypeScript", "pct": 100 }],
  "contributions": { "total": 120, "activeDays": 60, "days": [] }
}
```

## Starter flow

Open **From starter profile** from the project menu or visit the editor from the landing page. Enter a handle, optionally add a token, and review the loaded profile. Then choose a template, theme, card set, density and seed before creating the project. Generated cards split your display name so the last word keeps the italic accent, and the editorial template uses your bio as the pull quote.

Without a token, public profile data and repositories load from the GitHub REST API and contribution activity uses sample data. The dialog tells you when sample contributions are shown.

## Tokens and privacy

A personal access token is optional. It is used for the GraphQL contribution calendar and raises the API rate limit. The token stays in memory and is written to sessionStorage only when you turn on **Keep token for this tab**. It is never written to localStorage, the project file or the network cache.

## Caching and fallback

Snapshots are cached in localStorage for six hours under `nocturne.github.cache.v1`. A fresh cache entry is used without a network call. If GitHub is unreachable and a stale entry exists, the cached profile is shown with a notice. If nothing is cached, the dialog offers sample data so the editor still works.

## Data bindings

Bindings use dotted paths such as `github.user.location`, `github.repos.0.stars` or `github.contributions.currentStreak`. Edit the literal value and binding path in the inspector. Changing the snapshot in a new project updates every bound layer on every card.

## Related guides

- [Blocks](blocks/)
- [Editor](editor/)
- [FAQ](faq/)
