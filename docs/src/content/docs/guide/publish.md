---
title: Publish and share
description: Export cards and project bundles, share links, and publish to GitHub with direct or pull request modes.
---
The Export and Publish dialogs in the top bar cover files, share links and GitHub publishing. No server or OAuth app sits in the middle: files are generated in this browser and sent only to api.github.com with the token you enter.

## Export dialog

Open **Export** from the top bar or project menu. It has three tabs:

| Tab | What it does |
| --- | --- |
| Cards | Downloads animated or static SVGs, 2x PNG files and copy-ready README snippets for the current or all cards. Theme choice can be Dusk, Paper or a pair. |
| Project | Builds the project bundle with `cards.nocturne.json`, `cards.config.json`, `.github/workflows/cards.yml` and Dusk and Paper SVG pairs for every card. |
| Share | Creates a link with the compressed project in the URL hash. |

### README snippets

A theme pair snippet uses `<picture>` with a dark source for Dusk and a light source for Paper, so GitHub picks the file that matches the reader's theme. Choose **100% width** for stacked cards or **33.333% row** for three-column rows. The markup is emitted without whitespace between tags so the columns line up.

### Project bundle

The bundle keeps the project backup, Action config, workflow and animated card files together. In the Project tab you can choose direct commit or pull request mode and the base branch before downloading. Card exports use embedded font mode by default; switch a card to system fonts in the inspector when file size matters.

### Share links and backups

Share links encode the whole project with lz-string in `#doc=`. Opening one adds the project as a new local project and clears the hash. Embedded image data is removed from the URL, and the Share tab warns how many images were left out. Use the project bundle or a `.nocturne.json` backup when a project contains images. Very long links get a warning because some chat apps shorten them.

## Publish to GitHub

Open **Publish** from the top bar or project menu.

1. **Connect.** Enter a repository as `owner/repo` or a GitHub URL and a fine-grained token. Nocturne checks the token with `GET /user`, reads the repository and its branches, and confirms that the token has push permission. Pull request mode is suggested for repositories that use `production` and `development` branches.
2. **Files.** Choose direct commit or pull request mode, a base branch, an output folder and the files to write. SVGs, `cards.config.json`, `cards.nocturne.json` and `.github/workflows/cards.yml` are selected by default.
3. **Report.** Each file shows created, updated, unchanged or failed. Unchanged files are skipped. Pull request mode links to the new or updated pull request.

### Direct mode

Direct mode writes with the GitHub Contents API to the selected base branch. Use it for repositories without branch protection. Each file is committed separately with the same commit message.

### Pull request mode

Pull request mode creates `feature/cards-update` from the base branch, or reuses it if it already exists. Files are committed to that branch and an open pull request is created or reused. Nocturne never enables auto-merge. For protected repositories, use a token that can open pull requests and let a maintainer merge.

### Tokens and safety

Create a fine-grained token for one repository with **Contents: read and write** and, for pull request mode, **Pull requests: read and write**. The token stays in memory and is written to sessionStorage only when **Remember for this tab** is on. It is never written to localStorage, project files, exports, share links or logs. Revoke the token in GitHub settings when you are done. Start at [GitHub token settings](https://github.com/settings/personal-access-tokens/new).

If GitHub returns a conflict while writing a file, Nocturne refreshes the file sha and retries once. Errors such as an expired token, missing permission, rate limit or a branch name conflict are shown in the dialog.

### OAuth broker (optional)

The static site uses fine-grained tokens by default and ships no backend. If you deploy the optional `@nocturne/oauth-broker` worker, set the repository variable `PUBLIC_OAUTH_BROKER_URL` to the Worker origin (for example `https://nocturne-oauth.example.workers.dev`) to show **Connect with GitHub** in the Publish dialog. The deploy and pull request build workflows pass it from repository variables, and local builds can set it as an environment variable. Leave it unset to keep the token-only flow.

Register a GitHub OAuth App with the callback `https://<broker>/callback` and scope `public_repo`. Configure the worker with `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` and `ALLOWED_ORIGINS` as secrets or environment bindings, never in the repository. The worker signs a short-lived random state bound to the allowlisted origin (no cookie is required, so popup sign-in works even when browser cookies are restricted), exchanges the code server-side and posts the token only to an allowlisted opener origin. The token never appears in a URL or log, stays in memory or this tab in the dialog, and the broker stores no tokens. The committed `workers/oauth/wrangler.toml` binds a Durable Object that enforces a strict 20 units per 60 seconds per client IP across all Cloudflare locations, with `/callback` weighted at 2 units and `/health` exempt, alongside the built-in per-isolate limiter. Responses send HSTS, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy` and a nonce-based CSP on the result page. Enable token expiration in the OAuth App settings, add a zone WAF rate limit rule only if you later use a custom domain, and review the threat model in `workers/oauth/README.md` before deploying.

## Related guides

- [Action and CLI](action/)
- [Themes and typography](themes/)
- [FAQ](faq/)
