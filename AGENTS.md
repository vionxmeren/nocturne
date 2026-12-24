# AGENTS.md: Nocturne

This file tells AI agents how to work in the `nocturne` repository (`https://github.com/vionxmeren/nocturne`). It is tailored to Nocturne. Prelude has its own copy with its own paths and commands.

These rules come from Vion, the repository owner. When something here is unclear or marked pending, ask Vion instead of guessing.

## 1. Current state

- The public repo `vionxmeren/nocturne` was generated from Prelude v0.1.2 on 2026-12-24 (the rebuild; the first Nocturne repo was deleted the same day). Permanent branches: `production` (default) and `development`. Work on `feature/*` branches from `development`; open PRs into `development`.
- B0 setup is in progress on `feature/initial-setup`: init done, `tokens.json` carries the sampled Dusk/Paper palette, `npm run setup:github` applies repository settings, then a PR into `development` and the first release.
- Product decisions were locked on 2026-12-24 after local analysis of all 14 reference SVGs in `Sayyedzaidi/Sayyedzaidi/cards` and 100 questions over 10 rounds: TypeScript core, Astro plus React island editor, 880px canvas with flexible height, full 14-card reference set, CSS keyframes plus SMIL motion, full keyframe timeline, toggleable embedded subset fonts, Dusk plus Paper themes, layered JSON documents, multi-card projects, gallery-first flow, three-pane studio, core-first B0 to B8 build, helpers at `@nocturne/core`. v0.1.0 ships the editor plus exports without in-browser Publish (Publish lands after export polish).
- Deviations from the first Nocturne plan: the logo is a Keyline icon (shortlist preview in the brand phase), ASCII conversion is the full image lab (brightness, crop, invert, dither), and site analytics use the optional Cloudflare Web Analytics pattern (beacon only when the token variable is set).
- Build phases: B0 setup, B1 core foundation, B2 blocks and data, B3 editor shell, B4 timeline and themes, B5 site and docs, B6 export polish and Publish, B7 Action and CLI, B8 polish and launch v0.1.0.
- `plan.md` and `references/` live in the planning workspace outside this repo and are never committed. Follow the current phase in the plan unless Vion says otherwise.
- Every GitHub write still needs Vion's explicit OK, except pull request merges under the standing authorization in section 2.
- Never create a `main` branch. When initializing any repo, verify the default branch is `production` before adding content.

## 2. Permission and safety

- Every GitHub write needs Vion's explicit OK first. This includes creating branches, pushing commits, opening or editing PRs, opening or editing issues, comments and replies, labels, repository settings, secrets, releases, and merges.
- Show Vion the exact actions you plan to take before asking. After the write, report the URL, number, or commit SHA.
- One approval covers one write, unless Vion explicitly approves a named batch.
- Vion authorized autonomous pull request merges on 2026-12-23 while the authorization stands. Never approve, close, or reopen a PR without explicit OK. Never enable auto-merge on a pull request. Dependabot update PRs are reviewed and merged manually; there is no auto-merge workflow. The repository Allow auto-merge setting is ON so maintainers can enable it per pull request.
- Always get explicit OK, even inside an approved task, before:
  - changing repository settings or secrets
  - force-pushing, amending or rebasing pushed commits, or rewriting history
  - deleting branches, tags, releases, or repositories
  - creating or editing tags and releases
  - changing collaborators, repository visibility, or ownership
- Other people's repositories, threads, and @mentions: ask Vion before any interaction, including comments, issues, PRs, reviews, reactions, follows, and mentions. Reading public pages for research is fine. No write or @mention without explicit OK.
- Never print, log, commit, or paste tokens or secrets. Redact auth output. Never put tokens in URLs or logs. `gh` uses the system keyring. Never ask Vion for a password or personal access token (PAT) in chat. Browser PATs for GitHub data and publishing live in memory or session storage only, are sent only to `api.github.com`, and are never persisted.

## 3. Branches and merges

Use only these four branch types. Never create `main`.

| Branch | Lifetime | Created from | Pull request target | Notes |
| --- | --- | --- | --- | --- |
| `production` | Permanent, default | Vion's first bootstrap commit | Receives release and hotfix PRs | Releases and docs deploy. Never delete. Never commit directly. |
| `development` | Permanent | Vion's bootstrap push | Receives `feature/*` PRs and hotfix back-merge PRs | Integration branch. Start work here with feature branches. |
| `feature/<short-kebab-slug>` | Short-lived | `development` | `development` | Features, docs, chores, dependency sync, cards updates. Delete after merge. |
| `hotfix/<short-kebab-slug>` | Short-lived | `production` | `production` | Urgent fixes. After merge, open a back-merge PR `production` to `development`. Delete after merge. |

- Branch names use `type/short-slug`, where `type` is `feature` or `hotfix`. Do not use `feat/`, `fix/`, `chore/`, `release/`, `docs/`, or other prefixes.
- Never commit directly to `production` or `development`.
- Never create `main`. Do not use `main` in URLs, badges, workflows, or docs. Use `production` or `development`.
- Normal flow for a feature: branch from `development`, commit, push with OK, open a PR into `development`.
- Release flow: open and merge a release PR `development` to `production` (squash merge). After it lands, release-please opens its release PR on `production`. Merging that release PR creates the tag and GitHub Release.
- Hotfix flow: branch from `production`, open a PR into `production`. After merge, open a back-merge PR `production` to `development`.
- Use squash merges only. Auto-delete head branches is ON; merged feature and hotfix branches are deleted automatically, and `development` is deleted when the release pull request merges, so recreate `development` from `production` after every release. The rulesets do not block automatic head-branch deletion. Never delete `production` or `development` manually.
- Template sync uses branches named `feature/template-sync...`. Cards pull requests use `feature/cards-update`.
- Bot branch exception (confirmed): release-please (`release-please--...`) and Dependabot (`dependabot/...`) branches are allowed as short-lived, pull-request-only bot branches and deleted after merge. The protected-branch checks and maintainer merge still apply. Never create these names yourself.

## 4. Commits

- Use strict Conventional Commits for every commit: `type(scope): summary`.
- Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`, `i18n`, `a11y`.
- Scope is optional. Use one of the repo scopes when it fits: `docs`, `i18n`, `ci`, `templates`, `labels`, `scripts`, `deps`, `brand`, `release`, `core`, `editor`, `web`, `action`, `data`, `theme`, `ui`.
- Write the summary in the imperative mood, lowercase after the colon, with no trailing period. Keep the whole header at 72 characters or fewer.
- Mark breaking changes with `!` after the type or scope (`feat(api)!: ...`), or add a `BREAKING CHANGE:` footer in the body.
- PR titles use the same strict format, because squash merge turns the PR title into the commit on the target branch.
- Never mention AI in a commit. Do not add a co-author trailer, a "generated by" line, or an AI note in the body.
- Never commit `plan.md`, `references/`, secrets, `.env` files, local captures, reference SVG analysis clones, or untracked build output.
- Never force-push, amend or rebase pushed commits, or rewrite history without explicit step-up OK. The default answer is no.

## 5. Pull requests

- Keep each PR to one coherent change. Split unrelated work into separate PRs.
- Start feature branches from the latest `development`. Start hotfix branches from `production`.
- Keep the work local until relevant checks pass. Then ask Vion for OK and open a normal, ready-for-review PR. Do not open draft PRs unless Vion asks.
- Base branches:
  - feature: into `development`
  - hotfix: into `production`
  - release: `development` into `production`
  - hotfix back-merge: `production` into `development`
- Use the repository PR template. Include:
  - what changed and why
  - how it was tested, with exact commands and real results
  - screenshots for UI changes (light and dark)
  - translations updated for English, Japanese, and Simplified Chinese, or a note that none were needed
  - `Closes #n` only when the fix is in this PR and Vion approved the link
- Do not mention AI in the PR title, body, or comments. The template keeps an AI disclosure item for other contributors. Leave it out of Vion's PRs.
- Run the relevant checks before asking for review and before saying tests pass. For Nocturne, that means `npm run check` and `npm run docs:build`, plus core typecheck and tests once `packages/core` exists. Report failures as failures.
- Never invent test results, links, screenshots, numbers, or SHAs. If something was not verified, say so.

## 6. Issues

- Only open or edit an issue when Vion asks, or after you flag a real bug or task to Vion and get OK.
- Use the issue forms in `.github/ISSUE_TEMPLATE/`. Write in English.
- Include clear steps to reproduce, expected behavior, and actual behavior for bugs.
- Use labels from `.github/labels.yml`. Do not add an assignee or milestone unless Vion asks.
- Do not open speculative issues, TODO issues, or issues for things already tracked in `plan.md`; report them to Vion instead.

## 7. Comments and replies

- Every comment or issue reply needs its own OK. Draft the exact text, show it to Vion, and wait. Post only the approved text.
- Reply on GitHub as Vion, in first person. Use Vion's voice and follow the writing rules in section 8.
- Answer review comments point by point. Resolve a conversation thread only after the fix is in place. Do not use spin or excuses.
- Keep comments short and useful. If a table or a short list makes the answer easier to read, use one.

## 8. Writing on GitHub (Vion voice)

These rules apply to all GitHub text: PR titles and descriptions, issues, comments, replies, review responses, release notes, and commit bodies. Commit subjects still follow strict Conventional Commits (section 4).

- Write in first person as Vion.
- Voice profile (confirmed 2026-12-21): direct and blunt, calm and measured, professional but human. Be direct without being rude. Use light contractions where they sound natural. Keep wording clear, not stiff.
- Tone to avoid: corporate or salesy, overly enthusiastic, robotic or bureaucratic, rude, too casual or slangy, verbose or academic. No filler, no hype, no fake enthusiasm, no "As an AI".
- Humour: none. Stay neutral. Do not use emojis or exclamation marks unless Vion asks.
- Length: short but complete, usually a few short paragraphs. Anything longer than a few lines uses headings and lists. Use tables when they make a comparison easier.
- Openers and closings: no greeting. If the reader needs background, open with one line of context, then the point. End longer items with the next step or question. Sign off as Vion.
- Technical terms: use exact names. Expand every acronym on first use. For example, write "pull request (PR)" the first time, then "PR". No catchphrases.
- Do not use em dashes anywhere you write. This applies to GitHub text, commits, chat replies, plans, and documentation. Use commas, colons, parentheses, or short sentences instead.
- Make the text easy to read for people with dyslexia, autism, or little domain knowledge:
  - Use Markdown with short headings, short paragraphs, lists, and tables where they help.
  - Explain domain terms in plain words.
  - Keep sentences short. Put one idea in each paragraph.
  - Avoid idioms, jargon walls, and giant paragraphs.
- Be truthful. Never invent facts, links, results, or screenshots. Cite the exact commands you ran and what they returned.
- Release notes and changelog entries stay in English, concise and user-facing, with the same voice rules.

## 9. Commit identity and signing

Use repo-local Git settings only. Never change global Git config. Never generate a new GPG key; use Vion's existing key.

| Setting | Value |
| --- | --- |
| `user.name` | `X-San` |
| `user.email` | `334258332+vionxmeren@users.noreply.github.com` |
| `user.signingkey` | `8131E473AF27DE8D` |
| `commit.gpgsign` | `true` |
| `gpg.format` | `openpgp` |

- GPG key (imported and verified 2026-12-21): primary key ID `8131E473AF27DE8D`, fingerprint `22B954639CA223FC2097F08F8131E473AF27DE8D`, created 2026-09-16, capabilities `[SC]` (ed25519, signs); subkey `6EE5FDAF30B24104` is `[E]` (cv25519, encryption only), created 2026-09-16. UIDs: `xeivia@proton.me <xeivia@proton.me>` and `X-San <334258332+vionxmeren@users.noreply.github.com>`. Commits must use the noreply UID email so GitHub verifies them without exposing the Proton address as the commit author. The updated public key with both UIDs was uploaded to GitHub on 2026-12-21. Sign with the primary key only. Do not append `!` or use the encryption subkey for signing.
- The secret key was imported into this Windows profile's GnuPG keyring on 2026-12-21 with Vion's explicit OK. Vault copies live outside this repo (never commit either file). Do not copy the private key into the repo, read it into output, or commit it. Never generate a replacement key. If direct gpg calls fail with the keyboxd error, run gpg through Git Bash to start keyboxd, then retry.
- Repo-local config is set in the `nocturne` clone. Do not change global Git config.
- Run these commands inside the repository after cloning:

```sh
git config --local user.name "X-San"
git config --local user.email "334258332+vionxmeren@users.noreply.github.com"
git config --local user.signingkey 8131E473AF27DE8D
git config --local commit.gpgsign true
git config --local gpg.format openpgp
```

- Verify signing with `git log --show-signature -1` and check that GitHub shows the commit as Verified.
- The public key is already on GitHub with both UIDs (`https://github.com/vionxmeren.gpg`).
- GitHub signed squash merges are used as well. Both protected branches require signed commits.

## 10. Nocturne-specific rules

- Engine boundary: `packages/core` (`@nocturne/core`) is pure TypeScript ESM with no DOM, React, Tailwind or Motion imports. `renderCard(doc, options)` is deterministic: same document, data snapshot, theme and seed produce byte-identical SVG. The editor canvas is the renderer's live SVG output (WYSIWYG equals export). The CLI and Action reuse core unchanged.
- Canvas: 880px design width with flexible per-card heights, 14px radius, 12px gutters and 4px baked column gutters, scaling cleanly at 100%, 50% and 33.333% README widths. Templates are starter JSON documents in core; no hand-edited SVG files.
- Tokens: `tokens.json` is the single source of truth (Dusk default, Paper light sibling, heat ramps). Blocks never hardcode colors. Theme overrides validate contrast for text tokens.
- Reference rule: the Sayyedzaidi cards in `Sayyedzaidi/Sayyedzaidi/cards` are technique references only (880px grid, card proportions, motion ideas). Never copy their code, palette, fonts, copy or art. Nocturne uses original SVG generation, the sampled Dusk/Paper palette, Fraunces/Inter/JetBrains Mono, and original copy and marks. Local analysis clones of the reference stay outside this repo and are never committed.
- Motion boundary: exported cards animate only with compiled CSS keyframes and SMIL (count-up frames, shine sweeps), passive on-load with optional timeline loop. Motion (motion.dev) animates app chrome and the landing page only and never enters an exported SVG or core. Every export carries a `prefers-reduced-motion` reset to the final state, and `static: true` renders a byte-stable final-state twin.
- Output invariants (tested): no scripts, no external hrefs, urls or imports, no `javascript:` URLs, single svg with role, title and desc, XML-valid, size budgets (embedded pair under 160KB, system-font mode typically under 40KB). All user text is XML-escaped and the schema rejects unknown keys and unsafe colors on import.
- Fonts: subset WOFF2 embedded as base64 by default with a system-font mode, Fraunces (roman and italic), Inter and JetBrains Mono under OFL with license files committed. Never embed the reference Geist or Instrument Serif fonts.
- Data: browser fetching uses public REST plus GraphQL contributions with an optional fine-grained PAT held in memory or session storage only, cached per username for 6 hours with bundled fixtures on failure. The Action and CLI fetch with the repository token. Streaks, monthly totals, active days and language percentages are computed in core. Auto-update uses `cards.config.json` plus a generated workflow (`<owner>/nocturne@v1`), daily at 06:17 UTC, in direct mode for plain profile repos and PR mode (`feature/cards-update`, no auto-merge) for ruleset repos.
- Icons and brand: editor and card icons use the Keyline Icons library (MIT, stroke rounded default, tree-shaken React package). The Nocturne logo is a Keyline icon chosen from a shortlist in the brand phase; decorative icons are aria-hidden and icon-only buttons always carry a name.
- Translations: English is the source of truth. Every prose change updates Japanese (`ja`) and Simplified Chinese (`zh-CN`) in the same PR. CI parity is strict. The editor UI catalog follows the same rule.
- English-only artifacts are never translated: issue and Discussion forms, labels, `CHANGELOG.md`, commit messages and branch names, `LICENSE` and legal text, code and config, `llms.txt`, `assets/brand/README.md`, and this `AGENTS.md`.
- Prelude relationship: this repo was generated from Prelude v0.1.2. Template sync pulls later Prelude improvements by release tag. Gaps found here get fixed back in Prelude first. This `AGENTS.md` is Nocturne's own tailored copy; `.templatesyncignore` excludes it from sync.
- Coding agents and AI assistance in PRs follow the template policy for contributors. That does not change the rule for Vion's own PRs: omit AI disclosure and never mention AI in commits or GitHub text.

## 11. Remaining open items: stop and ask Vion

1. B0 finish: setup script run, first PR into `development`, release v0.1.0, then recreate `development` from `production`.
2. B1 next: `packages/core` schema, Dusk/Paper tokens, text layout, seeded PRNG, timeline compiler, `renderCard` skeleton, first blocks (`text`, `identity`, `lines`, `divider`, `panel`), snapshot tests, demo page in both themes.
3. Manual gaps: social preview upload (brand phase, no API), Project v2 views and workflows in the UI, PAT secrets only if the GITHUB_TOKEN flow is replaced, Cloudflare Pages and Web Analytics token only if wanted.

Resolved on 2026-12-24: the first Nocturne repo (B0, `v0.1.0`, B1 core) was deleted at Vion's request; the rebuild was approved the same day after local analysis of all 14 reference SVGs and 100 decision questions over 10 rounds. Deviations from the first plan: Keyline icon logo, ASCII full image lab, Publish after export polish, optional Cloudflare analytics, Actions allowlist policy (owner plus selected actions with full-length SHA pinning; owner-only blocks every workflow).

## 12. When rules change

If Vion changes a rule, update this file first, then update the workspace `plan.md` sections 18 and 19 to match. Do not commit the change without explicit OK.
