---
title: カスタマイズ
description: プレースホルダー、npm run init のフラグとプロンプト、リリース状態のリセット、setup:github、テンプレートチェックリスト。
---

`npm run init` は Prelude から生成したリポジトリを個人用に設定します。プレースホルダーを置き換え、template-only ブロックを取り除き、リリース状態をリセットし、最初のプッシュに備えます。

## プレースホルダー

| プレースホルダー | 意味 | 例 |
| --- | --- | --- |
| `nocturne` | ケバブケースのリポジトリ名とパッケージ名 | `acme-widget` |
| `Nocturne` | 人が読むためのプロジェクトタイトル | `Acme Widget` |
| `vionxmeren` | GitHub のユーザーまたは組織 | `octocat` |
| `Procedural profile-card studio: design and export animated SVG GitHub cards.` | 1 行のプロジェクト説明 | `A tiny widget toolkit.` |
| `xeivia@proton.me` | ポリシーとセキュリティファイル用の連絡先メールアドレス | `maintainer@example.com` |
| `2026` | 著作権の年 | `2026` |
| `vionxmeren/prelude` | `owner/name` 形式のテンプレートの同期元 | `octocat/prelude` |

プレースホルダーの名前は変更しません。スクリプトはテキストファイル内で置き換えを行い、`{{UPPER_SNAKE}}` トークンが残っていればエラーで停止します。

## init の実行

対話形式のプロンプトには `npm run init` を使います。スクリプトで設定する場合はフラグを渡します。

```sh
npm run init
npm run init -- --name acme-widget --title "Acme Widget" --owner octocat --description "A tiny widget toolkit." --email maintainer@example.com --year 2026
```

- `--name`、`--title`、`--owner`、`--description`、`--email`、`--year`、`--template-repo` はプロンプトなしで値を指定します。
- `--dry-run` はファイルを書き換えずに予定された変更を表示します。
- `--yes` は確認プロンプトを省略し、必要な値をフラグで渡す必要があります。
- `--strip-handbook` は 3 言語すべてのハンドブックページとサイドバーのグループを削除します。
- `--setup-github` は初期化の後に GitHub 設定の手順を実行します。
- `--force` は初期化済みのプロジェクトで再実行を許可します。

スクリプトは `--force` がない限り、初期化済みのプロジェクトを上書きしません。

## init が変更する内容

- ソース、ドキュメント、設定、ワークフローのファイルでプレースホルダートークンを置き換えます。
- `prelude:template-only` ブロックを削除し、`prelude:generated-only` コメントブロックのコメントを外します。
- `CHANGELOG.md`、`.release-please-manifest.json`、`version.txt` をきれいな `0.0.0` の状態にリセットします。
- ルートのパッケージ名をプロジェクト名に、ドキュメントのパッケージ名を `<name>-docs` に書き換えます。
- `AGENTS.md` を削除し、指定した場合はハンドブックも削除します。`package-lock.json` は保持し、ルートとドキュメントのパッケージ名を書き換えます。そのため、任意のプラットフォーム依存関係がすべての OS で残ります。
- `.prelude.json` にテンプレートの同期元、テンプレートのバージョン、初期化日、プロジェクトの値を書き込みます。
- 残ったプレースホルダーを走査し、見つかればエラーで終了します。

init の後は、保持したロックファイルを新しいパッケージ名に合わせて更新するため `npm install` を実行してください。

## GitHub の設定

`npm run setup:github` は GitHub CLI でリポジトリ設定を構成します。既定では計画を表示するだけで、設定を変更するのは `--yes` を渡したときだけです。何度実行しても同じ結果になり、ソーシャルプレビューのアップロード、Cloudflare の設定、きめ細かいトークンなど自動化できない手順は手動の代替案を表示します。

```sh
npm run setup:github -- --dry-run
npm run setup:github -- --yes
```

## テンプレートチェックリスト

[TEMPLATE_CHECKLIST.md](https://github.com/vionxmeren/nocturne/blob/production/TEMPLATE_CHECKLIST.md) には、残りの手動手順が並んでいます。ブランチ、リポジトリの基本設定、Discussions、ラベル、ルールセット、セキュリティ、Actions と Pages、トークン、ドキュメントの追加設定、プロジェクトボード、後片付けです。あわせて [GitHub 設定ガイド](github-settings/) と [テンプレート同期ガイド](template-sync/) を読み、チェックリストはセットアップの参考として残してください。設定が完了したら `plan.md` を削除してください。
