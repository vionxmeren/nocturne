---
title: コントリビュート
description: 開発環境、ブランチフロー、プルリクエストのルール、リリースの概要。
---

誤字の修正、翻訳の改善、自動化の追加など、どんなコントリビュートも歓迎します。このページではワークフローをまとめ、詳しいコミュニティ文書へのリンクを示します。

## 開発環境

Node.js 24 以降、Git、必要に応じて GitHub CLI（`gh`）をインストールします。次に依存関係をインストールし、ドキュメントサーバーを起動します。

```sh
npm install
npm run docs:dev
```

コンテナを使う場合は `.devcontainer/` の Dev Container が同じツールを提供します。レビューを依頼する前に `npm run check` を実行してください。

## ブランチフロー

リポジトリは 4 種類のブランチを使い、`main` は使いません。

| ブランチ | 目的 | プルリクエストの宛先 |
| --- | --- | --- |
| `production` | デフォルトブランチ。リリースとドキュメントのデプロイを担います。直接コミットしないでください。 | リリースとホットフィックスのプルリクエスト |
| `development` | 統合ブランチ。機能作業はここから始めます。直接コミットしないでください。 | 機能のプルリクエスト |
| `feature/<short-slug>` | 機能、ドキュメント、雑務、修正のための短期ブランチ | `development` |
| `hotfix/<short-slug>` | 本番の緊急修正のための短期ブランチ | `production` |

```text
feature/* -> development -> release PR -> production
release-please PR on production -> tag vX.Y.Z + GitHub Release
hotfix/* -> production -> back-merge PR -> development
```

マージ済みの短期ブランチは自動で削除されます。長期間残る `release/*` や `chore/*` ブランチは作成しないでください。

## コミットとプルリクエスト

コミットとプルリクエストのタイトルは、[Conventional Commits](https://www.conventionalcommits.org/) の `type(scope): summary` 形式を使います。スカッシュマージではプルリクエストのタイトルがコミットの件名になるため、CI はプルリクエストのタイトルを Lint します。

プルリクエストを作成できるのはコラボレーターだけです。アクセスがない場合は、先にコラボレーターアクセス申請 Issue を開いてください。メンテナーは必要な最低限の権限を付与します。

```text
feat(docs): add project board handbook page
fix(ci): pin lychee action commit
docs(i18n): sync Japanese getting started page
```

- プルリクエストは 1 つのまとまった変更に絞ります。
- プルリクエストテンプレートを記入し、変更のテスト方法を書きます。
- 見た目の変更には、ライトテーマとダークテーマのスクリーンショットまたは録画を添えます。
- 同じプルリクエストで英語・日本語・簡体字中国語を更新します。
- ドラフトのプルリクエストは作業中のときだけ使います。

## レビューの流れ

1. ローカルのチェックが通ったら、レビュー可能なプルリクエストを開きます。
2. メンテナーが変更をレビューし、コメントを残します。
3. レビューコメントには 1 つずつ答え、修正が入ってからスレッドを解決します。
4. 必要なチェックが通ったら、メンテナーがプルリクエストをスカッシュマージします。コントリビューターは自分のプルリクエストをマージしません。

メンテナーが 1 人の間は必須承認数を 0 にして、メンテナーがレビュー済みの変更をマージできるようにします。2 人目のメンテナーが加わったら、必須承認数を 1 に上げ、Code Owners レビューを有効にします。役割と意思決定については [ガバナンス文書](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/GOVERNANCE.md) を読んでください。

## AI 支援によるコントリビュート

コード、ドキュメント、翻訳では、次のルールに従う場合に AI 支援によるコントリビュートを認めています。

- プルリクエストで、使用したツールと支援内容を含めて AI 支援を開示します。
- マージ前に、人が正確さ、ライセンス、トーンを確認したことを明記します。
- コントリビュートの責任は投稿者にあります。機械翻訳の生の出力をそのまま提出しないでください。
- 翻訳は自然に読める必要があり、人が書いた文章と同じ厳格なパリティチェックを通ります。
- シークレットや個人データをプロンプトや生成結果に含めないでください。

## テストとチェック

レビューを依頼する前にローカルのチェックを実行します。

```sh
npm run check
npm run docs:build
npm run lint:i18n
```

CI では、YAML とワークフローの検証、スペルチェック、リンクチェック、プルリクエストタイトルの Lint、依存関係レビュー、Lighthouse の予算、ドキュメントのビルドも実行します。チェックを回避せず、失敗を修正してください。セキュリティの問題は公開の Issue ではなく、非公開の脆弱性報告で連絡します。

## リリースの概要

リリースは [セマンティックバージョニング](https://semver.org/) に従います。`development` の準備ができたら、メンテナーが `production` へのリリースプルリクエストを開きます。マージされると、release-please が `production` にバージョン更新と変更履歴を含むリリースプルリクエストを開きます。そのプルリクエストをマージすると、タグと GitHub Release が作成されます。リリースノートは英語のみです。スクワッシュマージ後に release-please が取り込めるよう、リリースプルリクエストには `feat:` や `fix:` などのユーザー向け Conventional Commits タイトルを付けてください。詳しくは [バージョニング標準](standards/versioning/) と [リリースページ](releases/) を読んでください。

## コミュニティ文書

- [CONTRIBUTING.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CODE_OF_CONDUCT.md)
- [SECURITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SECURITY.md)
- [SUPPORT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SUPPORT.md)
- [ACCESSIBILITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/ACCESSIBILITY.md)
- [GOVERNANCE.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/GOVERNANCE.md)
- [LICENSE](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/LICENSE)
- [翻訳](translations/) と [Markdown とファイル](standards/markdown-and-files/)
