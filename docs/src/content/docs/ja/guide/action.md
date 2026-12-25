---
title: Action と CLI
description: Nocturne GitHub Action とコマンドライン レンダラーで、ライブの GitHub データからカードを更新し、変更されたファイルだけをコミットします。
---
Nocturne Action と CLI は、エディターが書き出すカードと設定を同じようにレンダリングします。Action はスケジュールで実行され、新しい GitHub データを取得し、設定されたすべてのカードをレンダリングして、変更された SVG ファイルだけを 1 つのアトミックなコミットでコミットします。

## 生成される設定

```json
{
  "version": 1,
  "project": "cards.nocturne.json",
  "out": "cards",
  "mode": "pr",
  "base": "development",
  "branch": "feature/cards-update",
  "cards": [
    { "name": "Hero", "slug": "hero", "themes": ["dusk", "paper"], "fonts": "embedded" }
  ]
}
```

`mode` は `direct` または `pr` です。直接コミットモードでは `branch` は `null` で、Action は `base` にコミットします。プルリクエストモードでは `branch` を作成または再利用し、`base` へのプルリクエストを開きます。`cards.nocturne.json` にカードと GitHub スナップショットが入ります。

## Action の入力

| 入力 | 用途 |
| --- | --- |
| `config` | `cards.config.json` へのパス (既定は `cards.config.json`) |
| `out` | 出力フォルダーの任意の上書き。既定は設定の `out` の値 |
| `token` | プロフィール データの取得とファイルのコミットに使うトークン。必須 |
| `mode` | `direct` または `pr` の任意の上書き |
| `base` | ベースまたは対象ブランチの任意の上書き |
| `branch` | プルリクエスト ブランチの任意の上書き |
| `commit-message` | コミットメッセージの任意の上書き。既定は `chore(cards): refresh cards [skip ci]` |
| `repository` | `owner/name` の任意の上書き。既定は `GITHUB_REPOSITORY` |

出力は `changed`、`files` (カンマ区切りの変更パス)、`commit-sha`、`pr-url`、`pr-number`、`branch` です。変更のない実行はコミットを作成せず、`changed` を `false` にします。

## 生成されるワークフロー

`.github/workflows/cards.yml` は毎日 06:17 UTC、手動実行、設定ファイルまたはプロジェクトファイルの変更時に実行されます。

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
- uses: vionxmeren/nocturne@v1
  with:
    config: cards.config.json
    out: cards
    token: ${{ secrets.CARDS_TOKEN || secrets.GITHUB_TOKEN }}
```

プルリクエストモードは contents と pull requests の書き込み権限を要求します。直接コミットモードは contents の書き込みのみ要求します。保護されたリポジトリでは、プルリクエストでチェックが実行されるように `CARDS_TOKEN` ファイングレイン パーソナル アクセス トークンを追加してください。Nocturne が自動マージを有効にすることはありません。メンテナーがプルリクエストをマージします。完全なコミット SHA の固定を必須とするリポジトリでは、チェックアウトから `./action` を実行するか、Action をコミット SHA に固定できます。

## コミット モード

直接コミットモードは、変更されたすべてのファイルを含む 1 つのコミットを作成し、対象ブランチを fast-forward で更新します。プルリクエストモードは、新しいコミットでブランチを作成するか既存のブランチを更新し、開いているプルリクエストを作成または再利用します。対象ブランチと既に一致するファイルは変更されず、変更のない実行はコミット、ブランチ、プルリクエストのいずれも作成しません。

## CLI

ワークスペースの CLI を `npm run cli:build` で一度ビルドしてから、ワークスペースの bin または `node packages/cli/dist/bin.js` で `nocturne` を実行します。

```sh
nocturne render --config cards.config.json
nocturne render --offline --check
nocturne fetch --user octocat --out snapshot.json
nocturne preview --config cards.config.json --port 4173
```

`render` は既定で新しい GitHub データを取得し、変更されたファイルだけを書き込みます。コントリビューション カレンダーには `--token` または `GITHUB_TOKEN` を渡します。`--offline` はプロジェクトのスナップショットからレンダリングし、`--data snapshot.json` は保存したスナップショットを読み込み、`--out` は出力フォルダーを上書きし、`--check` はファイルが不足または古い場合にステータス 1 で終了し、`--json` は機械可読な要約を出力します。`fetch` はスナップショットを保存し、`--out` を省略すると標準出力に表示します。`preview` はレンダリングしたカードを Dusk と Paper でローカル ページに表示し、同じ取得フラグを受け付けます。

## 定期的な更新

Action はエディターが書き出した設定を再利用します。新しいスナップショットを取得し、すべてのカードを選択したテーマと設定されたフォント モードでレンダリングし、対象ブランチと blob ハッシュを比較して変更されたファイルだけを書き込みます。変更のない実行はコミットせずに終了します。

## 関連ガイド

- [公開と共有](publish/)
- [データと GitHub](data/)
- [FAQ](faq/)
