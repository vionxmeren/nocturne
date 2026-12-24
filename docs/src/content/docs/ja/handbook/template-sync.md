---
title: テンプレート同期
description: TEMPLATE_REPO 変数、リリース基準の同期、きめ細かいトークン、除外ルール、競合。
---

テンプレート同期を使うと、生成したプロジェクトは独自のカスタマイズを保ちながら、Prelude の今後の改善を取り込めます。テンプレートリポジトリがワークフローと除外ファイルを配布するため、生成したすべてのプロジェクトがそれを引き継ぎます。

## 同期の仕組み

ワークフローは [actions-template-sync](https://github.com/AndreasAugustin/actions-template-sync) を使い、毎月と手動実行で動きます。`TEMPLATE_REPO` で保護されているため、Prelude 自身のリポジトリや変数を未設定のままにしているプロジェクトではスキップされます。

既定では、ワークフローは未リリースのコミットではなく Prelude の最新リリースタグから同期します（`is_sync_to_latest_semver: true`）。Prelude の最初のリリースより前は何もしません。リリースタグができてから動き始めます。

## テンプレートの同期元を設定する

リポジトリ変数 `TEMPLATE_REPO` に、`owner/name` 形式でテンプレートの同期元を設定します。GitHub の **Settings → Secrets and variables → Actions → Variables** か GitHub CLI を使います。

```sh
gh variable set TEMPLATE_REPO --body "vionxmeren/prelude"
```

`npm run setup:github` は生成したプロジェクトにこの変数を設定し、リポジトリがテンプレート自身の場合はスキップします。値はソースファイルではなくプロジェクト設定に保存されます。

## 同期プルリクエストとトークン

同期のプルリクエストは `development` を宛先にし、ブランチの接頭辞 `feature/template-sync`、ラベル `template-sync`、タイトル `chore(template): sync with Prelude` を使います。他のプルリクエストと同じようにレビューします。

既定の `GITHUB_TOKEN` で開いたプルリクエストは他のワークフローを起動しないため、同期のプルリクエストでは必須チェックが実行されません。テンプレートリポジトリと生成したリポジトリに対する contents と pull requests の書き込み権限を持つきめ細かい個人アクセストークンを作成し、`TEMPLATE_SYNC_TOKEN` シークレットとして保存します。セットアップスクリプトはトークンを入力させますが、git には書き込みません。トークンがないと同期のプルリクエストは必須チェックで止まります。管理者によるバイパスはトラブルシューティング用の代替手段としてだけ使います。

## 同期されるもの

テンプレートからコピーされるファイルには次があります。

- GitHub Actions のワークフロー、スクリプト、Lint 設定。
- Lefthook の設定、Dev Container のファイル、EditorConfig。
- Issue と Discussion のフォーム、`labels.yml`、脆弱性報告フォーム。

`.templatesyncignore` で除外されるファイルには次があります。

- `README*.md`、`LICENSE`、`CITATION.cff`、`.github/FUNDING.yml`。
- `CHANGELOG.md`、`version.txt`、`.release-please-manifest.json`、`release-please-config.json`、`package.json`、`package-lock.json`。
- `CONTRIBUTING*.md`、`CODE_OF_CONDUCT*.md`、`SECURITY*.md`、`SUPPORT*.md`、`ACCESSIBILITY*.md`、`GOVERNANCE*.md`。
- `docs/src/content/docs/**`、`docs/public/**`、`docs/src/styles/**`、`docs/astro.config.mjs`、`docs/package.json`。
- `TEMPLATE_CHECKLIST*`、`.prelude.json`、`.github/CODEOWNERS`。
- `assets/brand/**` と、init が削除して引き継がない `AGENTS.md`。

## 競合と手動での上書き

生成したプロジェクトはプレースホルダーを置き換え、内容をカスタマイズしているため、同期がローカルの編集と競合する場合があります。同期のプルリクエストで競合を解決し、チェックが通ったらマージします。今後の同期でも変更を残したい場合は、同期対象のファイルを生成したプロジェクトだけで編集しないでください。

最先端のテンプレート変更を取り込みたいプロジェクトは、ワークフローで `is_sync_to_latest_semver` を false にできます。ただし未リリースのコミットは安定性が低いことを理解してください。`.prelude.json` にはテンプレートの同期元、テンプレートのバージョン、初期化日が記録されます。

## 初回同期

1. テンプレートリポジトリにリリースタグが少なくとも 1 つあることを確認します。
2. `TEMPLATE_REPO` を設定し、`TEMPLATE_SYNC_TOKEN` シークレットを作成します。
3. Actions タブからテンプレート同期ワークフローを手動で実行します。
4. `development` へのプルリクエストを確認し、競合を解決してチェックが通ったらマージします。

トークンとルールセットの詳細は [GitHub 設定ガイド](github-settings/) と [FAQ](faq/) を読んでください。
