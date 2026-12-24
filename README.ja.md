[English](README.md) · **日本語** · [简体中文](README.zh-CN.md)

<!-- prelude:template-only:start -->
# Prelude

**すべてのリポジトリを正しい音色で始めましょう。**

[![CI](https://github.com/vionxmeren/prelude/actions/workflows/ci.yml/badge.svg?branch=production)](https://github.com/vionxmeren/prelude/actions/workflows/ci.yml)
[![Docs](https://github.com/vionxmeren/prelude/actions/workflows/deploy-docs.yml/badge.svg?branch=production)](https://github.com/vionxmeren/prelude/actions/workflows/deploy-docs.yml)
[![Release](https://img.shields.io/github/v/release/vionxmeren/prelude?style=flat-square&label=release&color=404040)](https://github.com/vionxmeren/prelude/releases)
[![License](https://img.shields.io/github/license/vionxmeren/prelude?style=flat-square&color=404040)](LICENSE)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%7C%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-404040?style=flat-square&labelColor=0a0a0a)](https://vionxmeren.github.io/prelude/translations/)
[![Conventional Commits](https://img.shields.io/badge/commits-Conventional-404040?style=flat-square&labelColor=0a0a0a)](https://www.conventionalcommits.org/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.ja.md)

> **これは Prelude テンプレートです。** **Use this template** をクリックして **Create a new repository** を選択し、`npm install && npm run init` を実行してください。[テンプレートハンドブック](https://vionxmeren.github.io/prelude/handbook/overview/) と [`TEMPLATE_CHECKLIST.ja.md`](TEMPLATE_CHECKLIST.ja.md) を参照してください。
<!-- prelude:template-only:end -->

<!-- prelude:generated-only:start
[![CI](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/ci.yml/badge.svg?branch=production)](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/ci.yml)
[![Docs](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/deploy-docs.yml/badge.svg?branch=production)](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/deploy-docs.yml)
[![Release](https://img.shields.io/github/v/release/{{OWNER}}/{{PROJECT_NAME}}?style=flat-square&label=release&color=404040)](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/releases)
[![License](https://img.shields.io/github/license/{{OWNER}}/{{PROJECT_NAME}}?style=flat-square&color=404040)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/{{OWNER}}/{{PROJECT_NAME}}?style=flat-square&label=last%20commit&color=404040)](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/commits/production)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%7C%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.ja.md#translations)
[![Conventional Commits](https://img.shields.io/badge/commits-Conventional-404040?style=flat-square&labelColor=0a0a0a)](https://www.conventionalcommits.org/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.ja.md)
prelude:generated-only:end -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/src/banner-dark.svg">
  <img src="assets/brand/src/banner-light.svg" alt="Prelude: すべてのリポジトリを正しい音色で始めましょう。" width="100%">
</picture>

# {{PROJECT_TITLE}}

{{DESCRIPTION}}

## 得られるもの

{{PROJECT_TITLE}} は、多くの新しいプロジェクトが手動で追加する要素をあらかじめ組み込んだリポジトリテンプレートです。

- **デフォルトで三言語対応。** コミュニティヘルスファイル、ガイド、ドキュメントサイトは英語、日本語、简体中文で提供され、CI でブロッキングの整合性チェックが実行されます。
- **GitHub コラボレーション層。** YAML の Issue フォーム、プルリクエストテンプレート、Discussion フォーム、23 個のラベル体系、公開 Projects v2 ボードの設計が含まれます。
- **保守しやすい自動化。** CI リンティング、リンクチェック、依存関係レビュー、OpenSSF Scorecard、Lighthouse の予算、release-please、Dependabot、stale ボットと welcome ボット、テンプレート同期が含まれます。
- **ドキュメントサイト付き。** 検索、翻訳、サイトマップ、`llms.txt`、自動生成されるリリースページ、Cloudflare Web Analytics に対応した Astro Starlight を備えています。
- **オリジナルのモノクロブランドキット。** 手書きの SVG マーク、バナー、ファビコン、ソーシャルプレビューを収録し、PNG 書き出しもコミットされています。
- **パーソナライズ機能を内蔵。** `npm run init` がプレースホルダーを置換し、テンプレート専用ブロックを削除し、リリース状態をリセットします。`npm run setup:github` が GitHub CLI でリポジトリ設定を行います。

## クイックスタート

### このテンプレートを使う

1. **Use this template** をクリックし、**Create a new repository** を選択します。
2. 新しいリポジトリをクローンします。
3. `npm install` を実行します。
4. `npm run init` を実行してプロンプトに答えます。スクリプトで設定する場合は、`--name`、`--title`、`--owner`、`--description`、`--email`、`--year` などのフラグを渡します。
5. ロックファイルに新しいパッケージ名が反映されるよう、もう一度 `npm install` を実行します。
6. `npm run setup:github -- --dry-run` で予定されている設定を確認し、`npm run setup:github -- --yes` で適用します。
7. [`TEMPLATE_CHECKLIST.ja.md`](TEMPLATE_CHECKLIST.ja.md) の手順を進めます。チェックリストはセットアップの参考として残してください。

### ドキュメントサイトを編集する

```sh
npm run docs:dev      # local docs server
npm run docs:build    # static build into docs/dist
npm run docs:preview  # preview the built site
```

### よく使うスクリプト

| スクリプト | 内容 |
| --- | --- |
| `npm run docs:dev` | Astro Starlight の開発サーバーを起動する |
| `npm run docs:build` | ドキュメントサイトを `docs/dist` にビルドする |
| `npm run docs:preview` | ビルド済みのドキュメントサイトをプレビューする |
| `npm run lint:md` | Markdown と MDX ファイルをリントする |
| `npm run brand:export` | ブランドの PNG 書き出しを生成し、ドキュメント側のコピーを更新する |
| `npm run init` | 生成したプロジェクトをパーソナライズする |
| `npm run setup:github` | `gh` でリポジトリ設定を行う（デフォルトはドライラン） |
| `npm run check` | プルリクエスト前に実行するローカルチェックを実行する |

## ドキュメント

- **ドキュメントサイト:** `https://{{OWNER}}.github.io/{{PROJECT_NAME}}/`
- **ソース:** [`docs/`](docs/)
- **はじめに:** [はじめる](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/getting-started/) · [コントリビューションガイド](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/contributing/) · [翻訳](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/translations/)
- **標準:** [コミット](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/commits/) · [Markdown とファイル](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/markdown-and-files/) · [バージョニング](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/versioning/) · [アクセシビリティ](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/accessibility/)
- **テンプレートハンドブック:** [概要](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/overview/) · [カスタマイズ](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/customize/) · [GitHub 設定](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/github-settings/) · [プロジェクトボード](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/project-board/) · [テンプレート同期](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/template-sync/) · [FAQ](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/faq/)

## コントリビューション

コントリビューションを歓迎します。プルリクエストを作成する前に [`CONTRIBUTING.ja.md`](CONTRIBUTING.ja.md) をお読みください。要点は次のとおりです。

- 4 種類のブランチ運用に従ってください。フィーチャーブランチは `development` を対象とし、ホットフィックスは `production` を対象とし、リリースは `development` から `production` へ進みます。
- コミットとプルリクエストのタイトルには Conventional Commits を使用してください。
- 文章を変更するときは、英語、日本語、简体中文を同時に更新してください。
- プルリクエストは小さく、一つの目的に絞ってください。

参加することで、[`CODE_OF_CONDUCT.ja.md`](CODE_OF_CONDUCT.ja.md) に従うことに同意したものとみなされます。セキュリティ報告には [`SECURITY.ja.md`](SECURITY.ja.md) を使用し、公開 Issue は作成しないでください。質問やサポートについては [`SUPPORT.ja.md`](SUPPORT.ja.md) を参照してください。

## 翻訳

- **English:** [README](README.md) · [Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Support](SUPPORT.md) · [Accessibility](ACCESSIBILITY.md) · [Governance](GOVERNANCE.md)
- **日本語:** [README](README.ja.md) · [CONTRIBUTING](CONTRIBUTING.ja.md) · [行動規範](CODE_OF_CONDUCT.ja.md) · [セキュリティ](SECURITY.ja.md) · [サポート](SUPPORT.ja.md) · [アクセシビリティ](ACCESSIBILITY.ja.md) · [ガバナンス](GOVERNANCE.ja.md)
- **简体中文:** [README](README.zh-CN.md) · [贡献指南](CONTRIBUTING.zh-CN.md) · [行为准则](CODE_OF_CONDUCT.zh-CN.md) · [安全](SECURITY.zh-CN.md) · [支持](SUPPORT.zh-CN.md) · [无障碍](ACCESSIBILITY.zh-CN.md) · [治理](GOVERNANCE.zh-CN.md)

英語が正となる情報源です。翻訳は同じ構造に従い、CI でチェックされます。

## セキュリティ

セキュリティ脆弱性を公開 Issue で報告しないでください。リポジトリの **Security** タブから GitHub の非公開脆弱性報告を使用するか、[`SECURITY.ja.md`](SECURITY.ja.md) を読んで対象範囲、対応期間、セーフハーバーを確認してください。

## ライセンス

MIT ライセンスです。[`LICENSE`](LICENSE) を参照してください。

[Prelude](https://github.com/vionxmeren/prelude) で生成。
