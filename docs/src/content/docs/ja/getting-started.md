---
title: はじめかた
description: プロジェクトをインストールし、ドキュメントサイトを実行し、各ファイルの場所を確認します。
---

このガイドでは、リポジトリの構成、ローカル環境のセットアップ、最初の変更をプルリクエストとして送る手順を説明します。

## リポジトリの構成

テンプレートは各領域をわかりやすい場所に置いています。

| パス | 内容 |
| --- | --- |
| `.github/` | Issue と Discussion のフォーム、プルリクエストテンプレート、ラベル、ワークフロー、CODEOWNERS、セキュリティ報告の設定 |
| `docs/` | Astro Starlight のドキュメントサイト。3 言語のコンテンツ、設定、スタイル、生成エンドポイント |
| `scripts/` | 初期化、GitHub 設定、翻訳パリティチェック、フック導入のスクリプト |
| `assets/brand/` | 手書きのモノクロ SVG ソースとコミット済みの PNG 書き出し |
| ルートのヘルスファイル | `README.md`、`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、`SECURITY.md`、`SUPPORT.md`、`ACCESSIBILITY.md`、`GOVERNANCE.md` |
| `TEMPLATE_CHECKLIST.md` | GitHub と Cloudflare の手動設定のための生成後チェックリスト |
| `AGENTS.md` | テンプレートリポジトリ自体のエージェント向けルール。`npm run init` が生成プロジェクトから削除します |

## 前提条件

- Node.js 24 以降（`.nvmrc` を参照）。
- リポジトリにアクセスできる Git。
- 任意: `npm run setup:github` を使う場合の GitHub CLI（`gh`）。

テンプレートには、ツールとドキュメント用の Node.js 以外のプログラミング言語ランタイムはありません。

## インストールと実行

```sh
git clone https://github.com/{{OWNER}}/{{PROJECT_NAME}}.git
cd {{PROJECT_NAME}}
npm install
npm run docs:dev
```

ドキュメントの開発サーバーは `http://localhost:4321` で動きます。`npm run docs:build` を実行すると静的サイトが `docs/dist` に書き出され、`npm run docs:preview` でそのビルドをローカルで確認できます。

## よく使うスクリプト

| コマンド | 目的 |
| --- | --- |
| `npm run docs:dev` | Astro Starlight の開発サーバーを起動する |
| `npm run docs:build` | 静的ドキュメントサイトを `docs/dist` にビルドする |
| `npm run docs:preview` | ビルドしたドキュメントサイトをプレビューする |
| `npm run lint:md` | markdownlint-cli2 で Markdown と MDX を Lint する |
| `npm run lint:i18n` | 英語・日本語・簡体字中国語の翻訳パリティを確認する |
| `npm run brand:export` | ブランドの PNG 書き出しを生成し、`docs/public/` のコピーを更新する |
| `npm run init` | 生成プロジェクトを個人用に設定する |
| `npm run setup:github` | GitHub CLI でリポジトリ設定を構成する |
| `npm run check` | プルリクエスト前に必要なローカルチェックを実行する |

## ドキュメントの編集

ドキュメントのコンテンツは `docs/src/content/docs/` にあります。英語がルートの信頼できる情報源で、`ja/` と `zh-cn/` が同じ相対パスとスラッグを複製します。

```text
docs/src/content/docs/
  index.mdx
  getting-started.md
  contributing.md
  translations.md
  releases.md
  standards/
    commits.md
    markdown-and-files.md
    versioning.md
    accessibility.md
  handbook/
    overview.md
    customize.md
    github-settings.md
    project-board.md
    template-sync.md
    faq.md
  ja/
  zh-cn/
```

各ページは `title` と `description` を含む YAML フロントマターで始まります。サイドバーのグループとラベルは `docs/astro.config.mjs` で定義します。内部リンクは相対パスにして、どのロケールでも、リポジトリのベースパスの下でも動くようにします。ページの追加や変更は、同じプルリクエストで 3 言語すべてに行います。

## 最初のプルリクエスト

1. 最新の `development` ブランチから `feature/<short-slug>` を作成します。
2. 1 つの目的に絞った変更を行い、英語・日本語・簡体字中国語を同時に更新します。
3. `npm run check` を実行し、失敗があれば修正します。
4. Conventional Commits のメッセージでコミットし、ブランチをプッシュして `development` へのプルリクエストを開きます。

```sh
git switch development
git switch -c feature/my-change
npm run check
git add .
git commit -m "docs(docs): clarify getting started"
git push -u origin feature/my-change
```

`production` や `development` に直接コミットせず、`main` ブランチも作成しないでください。

## 次のステップ

- [コントリビュートガイド](contributing/)
- [翻訳ワークフロー](translations/)
- [コミット標準](standards/commits/)
- [テンプレートハンドブック](handbook/overview/)
- [CONTRIBUTING.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CODE_OF_CONDUCT.md)
- [SECURITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SECURITY.md)
- [SUPPORT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SUPPORT.md)
- [ACCESSIBILITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/ACCESSIBILITY.md)
- [GOVERNANCE.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/GOVERNANCE.md)
- [TEMPLATE_CHECKLIST.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/TEMPLATE_CHECKLIST.md)
