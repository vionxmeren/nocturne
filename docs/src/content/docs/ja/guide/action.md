---
title: Action と CLI
description: カードを最新に保つための GitHub Action とコマンドライン実行ツールの計画です。
---
GitHub Action と CLI は、書き出しと公開の後の自動化フェーズで予定されています。このページは、ドキュメントとテストを一緒に育てるための合意済みインターフェースを記録します。

## 現在の状態

コアレンダラーはすでにカードドキュメント、データ上書き、テーマ上書き、フォントモードを純粋な TypeScript として受け取ります。Action と CLI パッケージは React、Tailwind、ブラウザ API を使わずにそのレンダラーを包みます。

## 予定している Action 入力

| 入力 | 目的 |
| --- | --- |
| `github-token` | プロフィールとコントリビューション取得に使うトークン |
| `config` | プロジェクトまたはカード設定へのパス |
| `mode` | コミットする `direct`、プルリクエストを開く `pr` |
| `branch` | 直接更新の対象ブランチ |
| `commit-message` | 生成コミットメッセージの上書き |

## 予定しているコマンド

```sh
nocturne render --config cards.nocturne.json --out cards
nocturne fetch --user octocat --out snapshot.json
nocturne preview --config cards.nocturne.json
```

## 定期更新

スケジュールされたワークフローは新しいスナップショットを取得し、すべてのカードを両テーマで描画し、出力を比較して変更されたファイルだけをコミットします。変更がない実行はコミットせず終了します。

## 関連ガイド

- [データと GitHub](data/)
- [公開と共有](publish/)
- [よくある質問](faq/)
