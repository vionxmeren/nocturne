# AGENTS.md: Prelude

This file tells AI agents how to work in the `prelude` repository (`https://github.com/vionxmeren/prelude`). It is tailored to Prelude. Nocturne has its own copy with its own paths and commands.

These rules come from Vion, the repository owner. When something here is unclear or marked pending, ask Vion instead of guessing.

## 1. Current state

- The public repo `vionxmeren/prelude` exists. Permanent branches: `production` (default) and `development`. Work on `feature/*` branches from `development`; open PRs into `development`.
- Phase 0 is done. Phases 1 to 8 merged. PR #9, #10, #12, #13 and release PR #11 merged (PR #12 `3da2496`, PR #13 `e05f778` on `development`; `production` head `6ab412f`). Phase 9 settings applied: repo settings/topics/template flag, security, Pages source GitHub Actions, rulesets, 23 clean labels (extras deleted), variables. Auto-delete head branches and auto-merge are OFF. `development` was recreated at `6ab412f` after GitHub auto-deleted it on release PR #11 merge. Discussions categories exist and pass. `gh` has the `project` scope and Project v2 exists at <https://github.com/users/vionxmeren/projects/1>: public `Prelude Roadmap`, fields Status (Backlog, Ready, In Progress, In Review, Done), Priority, Size, Iteration (2-week, 6 iterations), views Board, Triage, Roadmap, Table, My items, and 6 default workflows enabled. Project v2 UI settings done on 2026-12-23 via browser automation: Roadmap grouped by Iteration and sliced by Priority, Table grouped by Priority, Auto-add to project and Auto-archive items enabled (8 workflows on) on both Prelude and Nocturne boards. Social preview upload is still manual. Cloudflare blank; PAT not required for Prelude (release-please falls back to GITHUB_TOKEN; generated projects get PAT docs). PR #13 (`e05f778`), #14 (`88d3be8`), #15 (`400e068`), #16 (`f6ba853`) and #17 (`7c5028d`) merged. `v0.1.0` released on 2026-12-23: tag `v0.1.0` and GitHub Release at <https://github.com/vionxmeren/prelude/releases/tag/v0.1.0>, `production` head `f6ba853`, production CI, Deploy docs (`build`, `deploy`, `post-deploy`), Release and Scorecard all succeeded, Dependabot alerts 0. `development` was recreated at `88d3be8` after PR #14 merge and is behind production; back-merge PR #18 (`production` -> `development`) is open, green and mergeable at <https://github.com/vionxmeren/prelude/pull/18>. Repository Actions setting `can_approve_pull_request_reviews` is true; `delete_branch_on_merge` and `allow_auto_merge` are false. Release PRs with `GITHUB_TOKEN` need close/reopen to trigger checks; Vion chose to keep `GITHUB_TOKEN` with no PAT secret. PR #18 merged as `d55fe10`. Phase 10 is in progress on throwaway repo `vionxmeren/prelude-smoke-test` (public, generated from template, default `production`, `development` created, owner-only artifacts removed on feature branch). Local init/setup passed (46 docs pages, 23 labels current, 6 Discussion categories, Project v2 `Prelude Smoke Test Roadmap`; PAT secrets skipped). Phase 10 found template bugs: Windows-generated lockfile lost Linux rolldown bindings, hardcoded Prelude Pages exclusion caused generated links 404 before first deploy, deleted checklist broke README/docs links, and initial `main`/development? no. Fixes: Prelude PR #19 merged as `e9c9612` (commits `b405d5f`, `21ac1fb`): init keeps package-lock and rewrites names, init inserts generated Pages URL exclusion into `.lychee.toml`, ci.yml drops hardcoded Prelude URL, README/docs/checklists in EN/JA/ZH keep `TEMPLATE_CHECKLIST*.md`. Throwaway PR #2 merged as `270d413`. Throwaway repo `can_approve_pull_request_reviews` is now true. Smoke release PR #3 merged as `f7a7629`; release-please opened and merged PR #4 as `eefe6f2`, creating tag `v0.1.0` and GitHub Release for the throwaway repo. Production push CI, Docs deploy (`build`, `deploy`, `post-deploy`), Release and Scorecard all succeeded; live smoke docs, `sitemap-index.xml`, `robots.txt`, `llms.txt` and `/releases/` return 200; 25 labels exist (23 taxonomy plus 2 autorelease labels); 4 old failed runs deleted. Template sync was not run because PAT secrets were skipped. Prelude PR #20 merged as `818eac8`; Release run created PR #21 (`chore(production): release 0.1.1`). Its action_required runs were approved via API; all checks passed except `links`, which failed on the unreleased `CHANGELOG.md` compare URL `v0.1.0...v0.1.1` (404). Hotfix PR #22 merged as `6e52b4d` (`hotfix/release-compare-links`): excludes GitHub compare URLs in `.lychee.toml`. Release-please updated PR #21; its action_required runs were approved via API and all checks now pass. PR #21 merged as `989981e`; tag `v0.1.1` and GitHub Release published at <https://github.com/vionxmeren/prelude/releases/tag/v0.1.1>; production CI, Deploy docs, Release and Scorecard all succeeded; live site 200. `development` recreated at `989981e`; old failed runs deleted. Throwaway repo `vionxmeren/prelude-smoke-test` was deleted on 2026-12-23 after adding the `delete_repo` scope to `gh`. Nocturne repo `vionxmeren/nocturne` created from Prelude `v0.1.1`; default `production`, `development` created; B0 init/setup done (Project `Nocturne Roadmap`, 23 labels, 6 Discussion categories, variables), tailored `AGENTS.md`, `tokens.json` sampled with `scripts/sample-palette.mjs`, Dusk/Paper brand kit SVGs and PNG exports, docs Dusk `custom.css`. Nocturne PR #1 `feature/initial-setup` was open, green and mergeable. Manual gaps: Cloudflare Pages, PAT secrets, social preview, Project views/workflows. Nocturne PR #1 merged as `6c98c1f`; release PR #2 merged as `fe395cd`; release-please PR #3 merged; Nocturne `v0.1.0` was released; production CI, Docs deploy (`build`, `deploy`, `post-deploy`), Release and Scorecard succeeded; the live site returned 200 at release time. Prelude and Nocturne have no open PRs. Remaining manual/API gaps: social preview uploads (no GitHub API), Cloudflare Pages and PAT secrets. The throwaway repo is deleted and both Project v2 boards are fully configured. Next: Nocturne B1.
- Prelude Discussions polished on 2026-12-24: PR #23 merged as `53e039e` (`feat(templates): add language field to discussion forms`) adding the preferred response language dropdown to `ideas.yml` and `show-and-tell.yml`; all six category descriptions were rewritten through the GitHub UI; discussion #24 `Start here: what goes where` was posted in Announcements and pinned. Wiki was skipped; Starlight docs remain the only documentation system.
- Pull request limits documentation merged on 2026-12-24 as `ad31e21` (PR #25, `docs: document pull request limits`): handbook `github-settings.md` and `TEMPLATE_CHECKLIST` updated in English, Japanese and Simplified Chinese with the configured values (limit users without write access ON, max 5 open pull requests per user, drafts counted ON, account-age exemption OFF with 30 days, merged pull request exemption ON with minimum 10, exemption list empty by default). `scripts/setup-github.mjs` prints Pull request limits as a manual gap; `setup:github` does not apply the creation cap yet. Live Prelude creation cap confirmed via REST API: enabled true, max 5, include_drafts true, bypass list empty.
- Release immutability and pull request merge settings documentation merged on 2026-12-24 as `4c72e43` (PR #26, `docs: document release immutability and merge settings`): handbook, FAQ, releases page and `TEMPLATE_CHECKLIST` updated in English, Japanese and Simplified Chinese with release immutability ON, automatic head branch deletion ON, auto-merge ON (repository setting only; no auto-merge workflow), and default squash commit message Pull request title and commit details. `scripts/setup-github.mjs` desired fields aligned to `delete_branch_on_merge: true`, `allow_auto_merge: true`, `squash_merge_commit_message: COMMIT_MESSAGES`; release immutability added to printed manual gaps. Live Prelude API confirmed immutable-releases enabled true and merge fields match.
- Repository extras documentation merged on 2026-12-24 as `fb25042` (PR #27, `docs: document commit, archive and issue settings`): handbook and `TEMPLATE_CHECKLIST` updated in English, Japanese and Simplified Chinese with web-based commit sign-off ON, individual commit comments OFF, Git LFS objects in archives OFF, single-push branch and tag limit OFF (public preview), and auto-close issues with merged linked pull requests ON. `scripts/setup-github.mjs` desired fields add `web_commit_signoff_required: true`; the UI-only extras were added to printed manual gaps. Release immutability was already documented in PR #26.
- Actions permissions and Copilot settings documentation merged on 2026-12-24 as `f00a319` (PR #28, `docs: document Actions and Copilot settings`): handbook and `TEMPLATE_CHECKLIST` updated in English, Japanese and Simplified Chinese with Actions permissions, full-length commit SHA pinning, Copilot code review, security, approvals, sandbox, policies, automations, validation tools and Dreaming (recommended ON unless on a budget plan; requires Copilot Pro, Pro+ or Max). The initial owner-only Actions policy (`allowed_actions: local_only`) blocked every Prelude workflow with `startup_failure`; with Vion's OK it was switched to `allowed_actions: selected` with `sha_pinning_required: true`, `github_owned_allowed: true`, `verified_allowed: true` and patterns for the pinned third-party actions plus `pnpm/action-setup@*` used internally by `withastro/action`. PR #28 checks passed after the policy fix and it was merged.
- Agent suggestions for issues and private vulnerability reporting documentation merged on 2026-12-24 as `1172a73` (PR #29, `docs: document issue agent and vulnerability reporting`): handbook and `TEMPLATE_CHECKLIST` updated in English, Japanese and Simplified Chinese with Agent suggestions for issues Full automation, approvals panel and `has:suggestions` search; Private vulnerability reporting with Require a CWE assignment ON, Daily advisory limit 10, rate limit background (25 per 24h global, 5 per repo) and Trusted reporters add steps with per-repository exemption behavior. `scripts/setup-github.mjs` prints both as manual gaps; setup does not apply them yet.
- Alignment sweep merged on 2026-12-24 as `d2a9c94` (PR #30, `docs: align docs and setup with live settings`): committed AGENTS.md synced with workspace state, customize and checklist lockfile wording fixed to init keeping and rewriting package-lock.json, template-sync excluded list completed to match .templatesyncignore, Iteration project field documented, CONTRIBUTING guides reworded for automatic branch deletion. Setup script aligned to live: can_approve_pull_request_reviews true, pull_request_creation_policy collaborators_only (live Prelude already matched, no live change needed), polished Discussion category descriptions and Polls emoji :ballot_box:. New collaborator access request issue form added; handbook, contributing guides and checklist document collaborators-only pull request creation with access by issue request. Dead Nocturne URLs unlinked in AGENTS.md and hex identifiers ignored in `_typos.toml` after links and spell CI failures. All checks passed.
- Setup automation gaps closed on 2026-12-24 as `1002217` (PR #31, `feat(scripts): apply creation cap, Actions permissions and immutability`): `setup:github` now applies the pull request creation cap (5, drafts counted), Actions permissions (owner plus selected actions, GitHub-authored and verified allowed, 12 pinned third-party patterns including pnpm/action-setup, full-length SHA pinning) and release immutability through the REST API with GET-compare-then-PUT and manual fallbacks. Manual gaps trimmed to UI-only remainders (PR limit exemptions and bypass list, Copilot, Agent suggestions, PVR submission requirements). Handbook automation notes updated in all locales. Lighthouse flaked once and passed on rerun.
- v0.1.2 released on 2026-12-24 (`cc4ae64`, PRs #33 and #34): production CI, Deploy docs (build, deploy, post-deploy), Release and Scorecard all succeeded and the live site serves the new handbook. The release merge auto-deleted `development` (rulesets do not block automatic head-branch deletion); `development` was recreated at the production head `cc4ae64` the same day. Handbook, checklist and contributing guides corrected to document the recreate-after-release step, merged as `1405203` (PR #35).
- Nocturne rebuild decided on 2026-12-24 after local analysis of all 14 Sayyedzaidi reference SVGs (880px grid, shared 13-keyframe CSS, embedded subset WOFF, SMIL count-up and shine, ASCII hero). 100 questions over 10 rounds locked: TS core, Astro plus React island, 880px flexible height, full 14-card set, CSS plus SMIL motion, full keyframe timeline, toggleable embedded fonts, Dusk plus Paper, layered JSON docs, multi-card projects, gallery-first flow, three-pane studio, core-first B0 to B8 build, v0.1.0 without in-browser Publish.
- Nocturne B0 done on 2026-12-24: repo generated from Prelude v0.1.2, init and setup applied (rulesets, immutability, creation cap, selected Actions, variables, Nocturne Roadmap project created), PR #1 (`801d85c`) and release PR #2 merged, release-please PR #3 (`0f4eccc`) published v0.1.0 with production CI, Deploy docs, Release and Scorecard green and live site at 200. `development` auto-deleted by the release merge and recreated at `0f4eccc`. Manual gaps remain documented: social preview and brand kit (brand phase), Project views/workflows and Iteration field (UI), Copilot settings, PVR submission requirements, trusted reporters (empty); Cloudflare Pages and PAT secrets are no longer tracked. Discussion categories came from the template with default descriptions.
- Nocturne B1 merged on 2026-12-24 as `54c12c0` (PR #4, `feat(core): add Nocturne renderer foundation`): `packages/core` has the strict zod `CardDoc` schema, Dusk and Paper tokens with contrast checks, seeded PRNG, CJK-aware text layout, timeline compiler to CSS and SMIL, `renderCard` with byte-identical determinism, id salting, bindings and static twins, blocks `text`, `identity` (live dot, gradient name, sheen), `lines`, `divider`, `panel`, 36 vitest tests with snapshots, and a generated Dusk/Paper demo page. PR checks green, no open PRs. Next: B2.
- Nocturne B2 merged on 2026-12-24 as `3065c7b` (PR #6, `feat(core): add full block catalog and data layer`): full 15-block catalog (added avatar photo+ASCII, stat with SMIL count-up frames, tile, bar-chart, heatmap with per-cell tooltips, repo-card, language-bar, stats-panel, section-title, badge), strict schema and types, data layer (snapshot types, contribution streaks/monthly/languages calc, deterministic fixtures, GitHub REST+GraphQL fetcher with optional token), ASCII pixel converter with crop/brightness/contrast/gamma/invert/dither, 19 JSON templates plus starter-profile project, 62 core tests, templates verified from fixtures and live public fetch verified against vionxmeren. All PR checks green. Next: B3 editor shell.
- Nocturne B3 merged on 2026-12-24 as `3b09527` (PR #8, `feat(web): add editor shell and responsive UI kit`): `web/` Astro workspace with a client-only React editor island and placeholder landing page, Tailwind CSS v4 with generated Dusk to shadcn tokens (`scripts/build-tokens.mjs`, `tokens:check`), Zustand store with 150-step patch undo/redo, gestures, multi-card projects, template creation/append, import/export and localStorage persistence with quota handling, canvas drag/resize/rotate/snap guides/marquee/keyboard/inline text edit, beUI `file-tree` layers with drag reorder and Motion `Reorder` card chips/filmstrip, inspector sections and data binding, read-only timeline dock with replay/Static/Loop, responsive three-pane desktop, tablet drawers and phone bottom sheets with 44 px dock targets, vendored B3 beUI slice (89 files, `MANIFEST.md`), Keyline icons, Motion chrome, off-by-default uisfx Studio sound, en/ja/zh-CN UI catalog with parity tests, core layer `rotate` support, 66 web tests, Vitest 5.1.2 across the workspace (0 audit vulnerabilities), CI tokens/typecheck/web build steps, `THIRD_PARTY_NOTICES.md`. PR checks green after one Lighthouse flake rerun (score 0.85 then pass). Editor island chunk is about 731 KB minified (Vite >500 KB warning) for B8 bundling work. No open PRs.
- Nocturne B4 merged on 2026-12-24 as `8654bf3` (PR #10, `feat(web): add timeline editor, theme studio and GitHub starter`): core motion presets, `contrastChecksForTheme`, deterministic `remixThemeVariant` and `generateStarterProject` (3 templates, 3 card sets, 2 densities); editable timeline dock with transport, ruler scrub, playhead-driven CSS and count-up playback, seven property tracks, add/select/Shift multi-select/drag/delete keys, easing presets, snapping to 0.05s, playhead and keys, presets, zoom, resizable height, Static/Loop/Speed/Duration and reduced-motion handling; theme studio with per-theme Dusk/Paper token overrides, vendored beUI color picker, live contrast checks, reset, previews and SVG pair download; seeded remix action; three-step GitHub starter flow with REST and GraphQL fetch, six hour cache, sample contribution fallback, avatar embedding for the portrait template and session-only token storage; vendored beUI `color-picker` and `lib/color`; trilingual catalog additions; 72 core tests, 91 web tests and 15 Playwright tests across desktop, tablet and phone with a separate CI `e2e` job. All PR checks green after scoping a phone color picker locator. No open PRs. Next: B5.
- Logos chosen by Vion on 2026-12-24: Nocturne uses Keyline Icons Moon Haze (`https://keylineicons.com/icons/moon-haze`) in the editor mark, landing header, favicon, `assets/brand/src/logo*.svg` and `favicon.svg`, PNG exports and docs copies (banner, wordmark, OG and social preview sources still hold legacy template artwork, flagged for the brand phase). Prelude uses Keyline Icons Notebook Pen (`https://keylineicons.com/icons/notebook-pen`); Prelude PR #36 merged as `6227b2b` (`feat(brand): use Keyline Notebook Pen as Prelude logo`) updating all brand SVG sources, PNG exports, docs copies and `assets/brand/README.md` with the MIT license text. Prelude `development` head is `6227b2b`; `production` remains `cc4ae64` v0.1.2 until the next release carries it over. Prelude PR checks green.
- On 2026-12-24 Vion deleted the first Nocturne repo and then approved rebuilding Nocturne from Prelude v0.1.2. The rebuilt repo, local clone at `C:\Users\xeivi\AppData\Local\Temp\opencode\nocturne` and `Nocturne Roadmap` Project v2 are in use for B0 to B4. Prelude `vionxmeren/prelude` and `Prelude Roadmap` are untouched.
- `plan.md` and `references/` live in the planning workspace outside this repo and are never committed. Follow the current phase in the plan unless Vion says otherwise.
- Every GitHub write still needs Vion's explicit OK. Since 2026-12-23 Vion has authorized autonomous pull request merges needed to finish the projects; that authorization stands while it stands. All other writes still need explicit OK per write.
- Never create a `main` branch. When initializing any repo, verify the default branch is `production` before adding content. The account default branch setting did not apply to `gh repo create --add-readme`: that repo started with `main`, which was renamed to `production`, set as default, and removed on 2026-12-21.

## 2. Permission and safety

- Every GitHub write needs Vion's explicit OK first. This includes creating branches, pushing commits, opening or editing PRs, opening or editing issues, comments and replies, labels, repository settings, secrets, releases, and merges.
- Show Vion the exact actions you plan to take before asking. After the write, report the URL, number, or commit SHA.
- One approval covers one write, unless Vion explicitly approves a named batch.
- Vion authorized autonomous pull request merges on 2026-12-23 while the authorization stands. Never approve, close, or reopen a PR without explicit OK. Never enable auto-merge on a pull request. Dependabot update PRs are reviewed and merged manually; there is no auto-merge workflow. The repository Allow auto-merge setting is ON so maintainers can enable it per pull request (confirmed 2026-12-22, setting updated 2026-12-24).
- Always get explicit OK, even inside an approved task, before:
  - changing repository settings or secrets
  - force-pushing, amending or rebasing pushed commits, or rewriting history
  - deleting branches, tags, releases, or repositories
  - creating or editing tags and releases
  - changing collaborators, repository visibility, or ownership
- Other people's repositories, threads, and @mentions: ask Vion before any interaction, including comments, issues, PRs, reviews, reactions, follows, and mentions. Reading public pages for research is fine (confirmed). No write or @mention without explicit OK.
- Never print, log, commit, or paste tokens or secrets. Redact auth output. Never put tokens in URLs or logs. `gh` uses the system keyring. Never ask Vion for a password or personal access token (PAT) in chat.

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
- Bot branch exception (confirmed): release-please (`release-please--...`) and Dependabot (`dependabot/...`) branches are allowed as short-lived, pull-request-only bot branches and deleted after merge. The protected-branch checks and Vion's merge still apply. Never create these names yourself.
- Bootstrap (done for `prelude` on 2026-12-21): the public repository exists with `production` as default and `development` created from it. GitHub generated the initial signed README commit; no agent commit was made on `production`. Start work from `development` with `feature/*` branches. Never commit directly to `production` or `development`, and never create `main`.

## 4. Commits

- Use strict Conventional Commits for every commit: `type(scope): summary`.
- Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`, `i18n`, `a11y`.
- Scope is optional. Use one of the repo scopes when it fits: `docs`, `i18n`, `ci`, `templates`, `labels`, `scripts`, `deps`, `brand`, `release`.
- Write the summary in the imperative mood, lowercase after the colon, with no trailing period. Keep the whole header at 72 characters or fewer.
- Mark breaking changes with `!` after the type or scope (`feat(api)!: ...`), or add a `BREAKING CHANGE:` footer in the body.
- PR titles use the same strict format, because squash merge turns the PR title into the commit on the target branch.
- Never mention AI in a commit. Do not add a co-author trailer, a "generated by" line, or an AI note in the body.
- Never commit `plan.md`, `references/`, secrets, `.env` files, local captures, or untracked build output.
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
- Do not mention AI in the PR title, body, or comments. Prelude's template keeps an AI disclosure item for other contributors. Leave it out of Vion's PRs.
- Run the relevant checks before asking for review and before saying tests pass. For Prelude, that usually means `npm run check` and `npm run docs:build`. Report failures as failures.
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
- Openers and closings: no greeting. If the reader needs background, open with one line of context, then the point. End longer items with the next step or question. Sign off as Vion. This combines "straight to the point" and "sign off as Vion"; the sign-off wins over the no-sign-off part of the first choice.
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

- GPG key (imported and verified 2026-12-21): primary key ID `8131E473AF27DE8D`, fingerprint `22B954639CA223FC2097F08F8131E473AF27DE8D`, created 2026-09-16, capabilities `[SC]` (ed25519, signs); subkey `6EE5FDAF30B24104` is `[E]` (cv25519, encryption only), created 2026-09-16. UIDs: `xeivia@proton.me <xeivia@proton.me>` and `X-San <334258332+vionxmeren@users.noreply.github.com>`. Commits must use the noreply UID email so GitHub verifies them without exposing the Proton address as the commit author. The updated public key with both UIDs was uploaded to GitHub on 2026-12-21; commit `90cc273` is Verified. Sign with the primary key only. Do not append `!` or use the encryption subkey for signing.
- The secret key was imported into this Windows profile's GnuPG keyring on 2026-12-21 with Vion's explicit OK. Vault copies live at `C:\Users\xeivi\Vault\Secure\gpg\privatekey.asc` and `C:\Users\xeivi\Vault\Secure\gpg\publickey.asc` (both UIDs; never commit either file). Do not copy the private key into the repo, read it into output, or commit it. Never generate a replacement key. If direct gpg calls fail with the keyboxd error, run gpg through Git Bash (`C:\Users\xeivi\AppData\Local\Programs\Git\bin\bash.exe -lc 'gpg ...'`) to start keyboxd, then retry.
- Repo-local config is set in the `prelude` clone. Do not change global Git config.
- Run these commands inside the repository after cloning:

```sh
git config --local user.name "X-San"
git config --local user.email "334258332+vionxmeren@users.noreply.github.com"
git config --local user.signingkey 8131E473AF27DE8D
git config --local commit.gpgsign true
git config --local gpg.format openpgp
```

- Verify signing with `git log --show-signature -1` and check that GitHub shows the commit as Verified.
- The public key is already on GitHub with both UIDs (`https://github.com/vionxmeren.gpg`). If it ever needs updating, upload `gpg\publickey.asc` in GitHub Settings with Vion's explicit OK; checking keys via `gh` needs the `read:gpg_key` scope or a look in GitHub Settings.
- GitHub signed squash merges are used as well. Both protected branches require signed commits.

## 10. Prelude-specific rules

- Normal template files use pure placeholders: `{{OWNER}}`, `{{PROJECT_NAME}}`, `{{PROJECT_TITLE}}`, `{{DESCRIPTION}}`, `{{EMAIL}}`, `{{YEAR}}`, `{{TEMPLATE_REPO}}`.
- `vionxmeren` appears only inside `prelude:template-only` blocks or real repository links in Prelude's own README and badges. Do not put the personal handle into normal template files.
- `prelude:generated-only` HTML comment blocks wrap the placeholder badge row in Prelude's README. `npm run init` strips template-only blocks and unwraps generated-only blocks. Keep both marker pairs valid and covered by tests.
- Translations: English is the source of truth. Every prose change must update Japanese (`ja`) and Simplified Chinese (`zh-CN`) in the same PR. CI parity is strict.
- English-only artifacts are never translated: issue and Discussion forms, labels, `CHANGELOG.md`, commit messages and branch names, `LICENSE` and legal text, code and config, `llms.txt`, `assets/brand/README.md`, and `AGENTS.md`.
- In generated projects, `npm run init` deletes this `AGENTS.md` and `.templatesyncignore` excludes it. Generated projects must not inherit Vion's personal handle, GPG details, or voice rules.
- Prelude's template AI policy stays as-is for contributors. That does not change the rule for Vion's own PRs: omit AI disclosure and never mention AI in commits or GitHub text.
- Do not add programming language scaffolds to Prelude. Everything stays language-agnostic.
- Do not reuse palette, fonts, copy, or code from the Sayyedzaidi reference cards. They are technique references for Nocturne only.
- Keep the brand monochrome and original. Prelude has no external brand reference image.

## 11. Remaining open items: stop and ask Vion

1. Open PR review and merge: no open PRs on Prelude or Nocturne. Vion authorized autonomous merges on 2026-12-23; use the same authorization for later PRs while it stands.
2. Manual/API gaps: GitHub social preview uploads only; Vion will upload them later. Cloudflare Pages and PAT secrets are no longer tracked for either project. Both Project v2 boards are fully configured and the throwaway repo `vionxmeren/prelude-smoke-test` is deleted.
3. Nocturne rebuild approved by Vion on 2026-12-24 (reference cards analyzed locally; 10 rounds of 10 questions decided scope). B0 to B4 done: v0.1.0 released (`0f4eccc`), B1 core merged as `54c12c0` (PR #4), B2 blocks and data merged as `3065c7b` (PR #6; full 15-block catalog, data calc/fixtures/fetcher, ASCII pipeline, 19 templates and starter project, 62 core tests), B3 editor shell merged as `3b09527` (PR #8; Astro web workspace, responsive studio, store and history, UI kit, trilingual catalog, 66 web tests) and B4 merged as `8654bf3` (PR #10; timeline editing and playback, theme studio, remix, GitHub starter flow, E2E tests; 72 core tests, 91 web tests, 15 Playwright tests). Next: B5. Deviations from the deleted plan: Keyline icon logos chosen (Moon Haze for Nocturne, Notebook Pen for Prelude; Nocturne banner/OG/social preview artwork redraw deferred to brand phase), ASCII full image lab, Publish after export polish. Social preview upload stays deferred until this rebuild reaches its brand phase.

Resolved on 2026-12-21: the `prelude` repo exists with `production` as default and `development` created; release-please and Dependabot branches are allowed as short-lived bot exceptions; the GPG secret key was imported and verified (primary key signs, subkey encrypts only); the noreply UID was added to the key and the updated public key uploaded to GitHub; commit `90cc273` is Verified; repo-local Git identity and signing config are set in the clone; the Vault `Secure` folder was reorganised; reading public pages is fine; em dashes were swept from `plan.md`; and the Vion voice profile was confirmed (section 8).

Resolved on 2026-12-22: auto-delete head branches is off so release pull requests cannot delete `development`; Dependabot update PRs are merged manually and there is no auto-merge workflow; `pull_request_target` is not used because GitHub blocks it by default in public repositories; npm overrides update `css-what` and `katex` in the lockfile. Project v2 was created on 2026-12-23 after the `project` scope was added to `gh`. On 2026-12-23 `development` was recreated after PR #14 merged, Actions `can_approve_pull_request_reviews` was enabled so `GITHUB_TOKEN` release-please can open PRs, a hotfix landed for release-please `initial-version: 0.1.0` and the `domutils` override, and `v0.1.0` was released. Release PRs opened with `GITHUB_TOKEN` need close/reopen or workflow run approval via `POST /actions/runs/{id}/approve` to start checks; Vion chose to keep `GITHUB_TOKEN` with no PAT secret. Phase 10 also found release PR CHANGELOG compare links fail link checks before the new tag exists, fixed by excluding GitHub compare URLs in `.lychee.toml`. On 2026-12-23 Prelude `v0.1.1` was released, Nocturne was created from the template, Nocturne B0 was merged and `v0.1.0` released, and Vion authorized autonomous PR merges for finishing the projects. The throwaway repo was deleted after adding the `delete_repo` gh scope. On 2026-12-24 an alignment sweep synced the committed AGENTS.md, handbook, checklist and setup script with live settings: automatic head branch deletion and the Allow auto-merge repository setting are ON, pull request creation is collaborators-only with access by issue request, can_approve_pull_request_reviews is true in setup, and release immutability is ON.

## 12. When rules change

If Vion changes a rule, update this file first, then update `plan.md` section 19 to match. Do not commit the change without explicit OK.
