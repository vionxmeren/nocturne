---
title: Translations
description: Translation workflow, file naming, parity rules, tone and glossary.
---

English is the source of truth. Every prose change must update Japanese (`ja`) and Simplified Chinese (`zh-cn`) in the same pull request. A blocking parity check in CI rejects stale or missing translations.

## Source of truth

Write or update the English page first, then translate it into Japanese and Simplified Chinese. The translations must match the English structure, links, code fences and placeholders. If a pull request changes English prose without updating both translations, it does not merge.

AI-assisted translations are allowed when they are disclosed in the pull request and reviewed by a human before merge. The contributor remains responsible for accuracy, licensing and natural tone. Raw machine translation is not acceptable.

## File naming

Root health files use three sibling names with a language switcher line at the top:

- `NAME.md` for English.
- `NAME.ja.md` for Japanese.
- `NAME.zh-CN.md` for Simplified Chinese.

Documentation site pages live under `docs/src/content/docs/` with identical relative paths in each locale folder:

```text
docs/src/content/docs/standards/commits.md
docs/src/content/docs/ja/standards/commits.md
docs/src/content/docs/zh-cn/standards/commits.md
```

## What gets translated

| Translated | Never translated |
| --- | --- |
| Headings, prose and callout text | Code fences, inline code, commands and URLs |
| Link text and image alt text | File paths and placeholder tokens such as `{{OWNER}}` and `{{PROJECT_NAME}}` |
| Frontmatter `title` and `description` | Frontmatter keys, label names and issue form field IDs |
| Navigation labels and sidebar translations | `CHANGELOG.md`, release notes, `LICENSE` and legal text |
| Issue, pull request and Discussion responses | Code, configuration, scripts and `llms.txt` |

## Parity rules

The parity checker verifies that every English file has Japanese and Simplified Chinese counterparts, with no orphan files. It also checks:

- Required frontmatter keys are present and optional keys such as `sidebar.order` match across locales.
- Heading depth sequences match from H2 to H4, ignoring headings inside code fences.
- Internal links resolve to existing files in the same locale and do not point at another locale.
- The multiset of placeholder tokens and fenced code block languages matches the English source.

Run the check locally before opening a pull request:

```sh
npm run lint:i18n
```

## Tone and style

- **Japanese:** write concise technical prose in です・ます調. Keep technical terms clear, and include the English term in parentheses on first use when it helps readers.
- **Simplified Chinese:** write concise 简体中文 and avoid regional vocabulary where possible. Keep terms consistent across pages.
- **Both languages:** translate headings freely but keep the same depth and order. Keep links pointed at the same targets, and leave code, commands, paths and placeholders untouched.
- **Accessibility:** use short sentences, one idea per paragraph and descriptive link text.

## Glossary

| English | 日本語 | 简体中文 |
| --- | --- | --- |
| template | テンプレート | 模板 |
| repository | リポジトリ | 仓库 |
| issue | Issue | 议题 |
| issue form | Issue フォーム | Issue 表单 |
| pull request | プルリクエスト | 拉取请求 |
| release | リリース | 发布 |
| changelog | 変更履歴 | 更新日志 |
| label | ラベル | 标签 |
| milestone | マイルストーン | 里程碑 |
| project board | プロジェクトボード | 项目看板 |
| workflow | ワークフロー | 工作流 |
| branch | ブランチ | 分支 |
| translation | 翻訳 | 翻译 |
| parity check | パリティチェック | 一致性检查 |
| placeholder | プレースホルダー | 占位符 |

## Adding a locale

1. Add the locale to `docs/astro.config.mjs`, including sidebar `translations` entries for every group and item.
2. Create the matching folder under `docs/src/content/docs/` and translate every page.
3. Add the suffix mapping in `scripts/i18n.config.json` and extend the parity checker tests.
4. Add language switcher links to all root health files and update the issue form language dropdown.
5. Add custom UI strings only if Starlight does not ship built-in strings for the new locale.
