---
title: Action と CLI
description: cards 設定と生成される更新ワークフロー、および予定されている GitHub Action とコマンドライン レンダラーについて説明します。
---
書き出しと公開ダイアログは既に `cards.config.json` と `.github/workflows/cards.yml` を生成します。Action と CLI の実行部分は次のフェーズで追加され、同じ設定を読み込みます。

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

## 生成されるワークフロー

`.github/workflows/cards.yml` は毎日 06:17 UTC のスケジュール、手動実行、設定ファイルまたはプロジェクトファイルの変更時に実行されます。固定した checkout アクションでリポジトリをチェックアウトし、`vionxmeren/nocturne@v1` を 3 つの入力で呼び出します。

| 入力 | 用途 |
| --- | --- |
| `config` | `cards.config.json` へのパス |
| `out` | レンダリングした SVG ファイルの出力フォルダー |
| `token` | 直接コミットモードでは `GITHUB_TOKEN`、プルリクエストモードでは `CARDS_TOKEN` と `GITHUB_TOKEN` のフォールバック |

プルリクエストモードは contents と pull requests の書き込み権限を要求します。直接コミットモードは contents の書き込みのみ要求します。

## 予定されている Action の上書き入力

| 入力 | 用途 |
| --- | --- |
| `mode` | `direct` または `pr` の任意の上書き |
| `branch` | 対象またはヘッドブランチの任意の上書き |
| `commit-message` | コミットメッセージの任意の上書き |

## 予定されているコマンド

```sh
nocturne render --config cards.nocturne.json --out cards
nocturne fetch --user octocat --out snapshot.json
nocturne preview --config cards.nocturne.json
```

## 定期的な更新

Action はエディターが書き出した設定を再利用します。新しいスナップショットを取得し、すべてのカードを両方のテーマでレンダリングし、出力を比較して変更されたファイルだけをコミットします。変更のない実行はコミットせずに終了します。

## 関連ガイド

- [公開と共有](publish/)
- [データと GitHub](data/)
- [FAQ](faq/)
