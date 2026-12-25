---
title: FAQ
description: Common issues with release PR checks, approvals, Dependabot, signed commits, badges, Pages paths and Cloudflare.
---

This page answers common setup questions. If your problem is not covered here, read [SUPPORT.md](https://github.com/vionxmeren/nocturne/blob/production/SUPPORT.md) and open a Discussion or issue.

## Release PR checks do not run

Pull requests opened with the default `GITHUB_TOKEN` do not trigger other workflows. Required checks therefore never report on release pull requests, and the pull request waits forever. Create a fine-grained personal access token with contents and pull request write access limited to the repository, then store it as the `RELEASE_PLEASE_TOKEN` secret and pass it to the release-please workflow. The same issue affects template sync pull requests; use `TEMPLATE_SYNC_TOKEN` there. Read the [template sync guide](template-sync/) for the token setup.

## When should required approvals change?

Both branch rulesets ship with 0 required approvals while one maintainer runs the project, so the maintainer can merge their own reviewed pull requests after checks pass. When a second maintainer joins, raise required approvals to 1 on `protect-production` and `protect-development`, enable Code Owners review, verify the entries in `.github/CODEOWNERS`, and confirm that stale approval dismissal is on. Admin bypass is for emergencies only.

## Does Dependabot auto-merge?

No. Dependabot opens update pull requests against `development`, and a maintainer reviews and merges them manually after required checks pass. The template ships no auto-merge workflow, so no workflow needs the `pull_request_target` trigger. Major updates stay manual as well. The repository setting **Allow auto-merge** is on so maintainers can enable auto-merge on individual pull requests when they want, but nothing enables it automatically. Read the [GitHub settings guide](github-settings/) for the full ruleset list.

## How do I set up signed commits?

Protected branches require signed commits. GitHub web edits and squash merges are signed by GitHub automatically. For local commits, configure SSH or GPG signing with a key uploaded to your GitHub account, then enable signing in the repository or your global Git configuration. Never commit a private key or passphrase. Verify a commit locally and check that GitHub shows the Verified badge:

```sh
git config --local commit.gpgsign true
git config --local user.signingkey <KEY_ID>
git log --show-signature -1
```

## Why do placeholder badges not show?

Prelude's own README wraps the placeholder badge row in a `prelude:generated-only` HTML comment so visitors do not see broken placeholder images. Normal template files keep pure placeholders such as `vionxmeren` and `nocturne`. Running `npm run init` in a generated project unwraps that comment and replaces the placeholders, so the badges point at your repository. If badges still show placeholders, rerun `npm run init` and check the leftover placeholder report. The real Prelude badges live inside a `prelude:template-only` block that init strips.

## Why do docs links break under a repository path?

GitHub Pages project sites serve from `/<repo>/`, and the docs site derives `site` and `base` from `GITHUB_REPOSITORY` in Actions or from placeholders in local uninitialized builds. Use relative links for docs pages instead of root-absolute paths, and let Starlight handle assets inside the base path. Confirm that **Pages → Source** is **GitHub Actions** and that the deploy workflow runs `npm run site:build` and publishes `web/dist`. For a custom domain later, add `docs/public/CNAME`, set `site` to the domain and drop `base`.

## Cloudflare preview or GitHub Pages?

GitHub Pages is the canonical production site at `https://vionxmeren.github.io/nocturne/`. Cloudflare Pages is optional and off by default. When connected through its Git integration, it builds a preview for every pull request with root `/`, command `npm run site:build`, output `web/dist` and Node 24. Previews serve from the root because `CF_PAGES_URL` is set. Previews are for visual review and may comment on pull requests. If Cloudflare build limits pause previews, GitHub Pages and Lighthouse CI still work. Removing the integration has no effect on repository files. Read the privacy note in the [GitHub settings guide](github-settings/) before connecting it.

## Why is the Releases page empty?

The [releases page](../releases/) renders the root `CHANGELOG.md` at build time with `Changelog.astro`. Before the first release-please release, the changelog may be missing or empty, so the page shows a short "No releases yet" message. After a release pull request merges on `production`, the changelog updates and the next docs deploy shows the entries. Entries stay in English. Read the [versioning standard](../standards/versioning/) for the release flow.

## Where do I ask for help?

Read [SUPPORT.md](https://github.com/vionxmeren/nocturne/blob/production/SUPPORT.md) first, then use [GitHub Discussions Q&A](https://github.com/vionxmeren/nocturne/discussions/new?category=q-a) for questions or the [issue forms](https://github.com/vionxmeren/nocturne/issues/new/choose) for bugs, features and documentation problems. Report security vulnerabilities privately through [SECURITY.md](https://github.com/vionxmeren/nocturne/blob/production/SECURITY.md), never in a public issue. Accessibility barriers are welcome through the documentation issue form; read [ACCESSIBILITY.md](https://github.com/vionxmeren/nocturne/blob/production/ACCESSIBILITY.md) for details.
