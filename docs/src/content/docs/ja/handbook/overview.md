---
title: 概要
description: Prelude に含まれるもの、テンプレートの使い方、各領域の場所。
---

Prelude は、コミュニティヘルスファイル、フォーム、自動化、モノクロのブランドキット、3 言語のドキュメントサイトを最初からつなげた状態で提供する GitHub リポジトリテンプレートです。

## Prelude に含まれるもの

| 領域 | 内容 |
| --- | --- |
| `.github/` | Issue フォーム、Discussion フォーム、プルリクエストテンプレート、ラベル、ワークフロー、CODEOWNERS、FUNDING、非公開の脆弱性報告フォーム |
| `docs/` | 英語・日本語・簡体字中国語のコンテンツ、モノクロテーマ、`llms.txt`、`robots.txt`、サイトマップ、変更履歴ページを備えた Astro Starlight サイト |
| `scripts/` | `init`、GitHub 設定の自動化、翻訳パリティチェッカー、フック導入スクリプトとそのテスト |
| `assets/brand/` | 手書きのモノクロ SVG ソース、フォントのライセンス、コミット済みの PNG 書き出し |
| ルートのヘルスファイル | README、CONTRIBUTING、CODE_OF_CONDUCT、SECURITY、SUPPORT、ACCESSIBILITY、GOVERNANCE |
| `TEMPLATE_CHECKLIST.md` | ブランチ、設定、トークン、ドキュメントのための生成後の手動チェックリスト |
| ツールの設定 | npm workspaces、lefthook、Dev Container、EditorConfig、Lint 設定、release-please、Dependabot、`.templatesyncignore` |

Prelude は生成されたプロジェクトにも既定でハンドブックを残します。`npm run init --strip-handbook` を実行すると、3 言語すべてのハンドブックページとサイドバーのグループを削除します。

## テンプレートの使い方

1. **Use this template** をクリックし、**Create a new repository** を選びます。
2. 新しいリポジトリをクローンし、デフォルトブランチが `production` であることを確認します。
3. `npm install` を実行し、次に `npm run init` を実行してプレースホルダーを置き換え、リリース状態をリセットします。
4. ロックファイルに新しいパッケージ名を反映するため、もう一度 `npm install` を実行します。
5. `npm run setup:github -- --dry-run` の内容を確認し、`npm run setup:github -- --yes` で適用します。
6. `TEMPLATE_CHECKLIST.md` を進め、セットアップの参考として残します。

```sh
npm install
npm run init
npm install
npm run setup:github -- --dry-run
```

すべてのプレースホルダーと init のオプションは [カスタマイズガイド](customize/) を、ダッシュボードでの手動設定は [GitHub 設定ガイド](github-settings/) を読んでください。

## クレジット

README の末尾には任意の「Generated with Prelude」クレジット行があります。礼儀として残しても、生成したプロジェクトで削除してもかまいません。テンプレートの同期元は `https://github.com/vionxmeren/prelude` にあります。

## 次のステップ

- [はじめかた](../getting-started/)
- [カスタマイズ](customize/)
- [GitHub 設定](github-settings/)
- [プロジェクトボード](project-board/)
- [テンプレート同期](template-sync/)
- [よくある質問](faq/)
