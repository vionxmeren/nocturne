---
title: プロジェクトボード
description: Projects v2 のフィールド、ビュー、組み込みワークフロー、ラベル、トリアージフロー。
---

プロジェクトボードは、`{{PROJECT_TITLE}} Roadmap` という名前の公開 GitHub Projects v2 ボードです。プロジェクトの状態は git に保存されないため、セットアップスクリプトはプロジェクトとフィールドの作成を可能な範囲で行い、ビューとワークフローは GitHub の画面で設定します。

## プロジェクトのセットアップ

1. リポジトリの **Projects** タブを開き、公開プロジェクトを作成します。
2. プロジェクトをリポジトリにリンクし、`{{PROJECT_TITLE}} Roadmap` という名前にします。
3. 以下で説明するフィールドとビューを作成します。セットアップスクリプトがプロジェクト、基本フィールド、リポジトリのリンクを自動作成する場合があります。
4. プロジェクト設定で組み込みワークフローを構成します。
5. 必要に応じて、README やサイドバーからボードへのリンクを追加します。

現在の画面の詳細は、GitHub のドキュメント [プロジェクトで計画と追跡を行う](https://docs.github.com/issues/planning-and-tracking-with-projects) を読んでください。

## フィールド

| フィールド | 種類 | 値 |
| --- | --- | --- |
| Status | 組み込みの単一選択 | `Backlog`、`Ready`、`In Progress`、`In Review`、`Done` |
| Priority | カスタムの単一選択 | `P1 - High`、`P2 - Medium`、`P3 - Low` |
| Size | カスタムの単一選択 | `S`、`M`、`L` |
| Iteration | カスタムのイテレーション | 2 週間の周期、6 イテレーション |

## ビュー

| ビュー | レイアウトとフィルター | 目的 |
| --- | --- | --- |
| Board | Status でグループ化。カードのフィールドは Priority、Size、リンクされたプルリクエスト | 日々の作業の進行 |
| Triage | `is:issue is:open label:status/triage` で絞り込んだ表。列はラベル、Priority、Size、Created、Repository | 新しい Issue のトリアージ |
| Roadmap | Iteration または Milestone を使ったロードマップ表示。Priority で分類 | 今後のリリースの計画 |
| Table | すべての項目を Priority でグループ化。Type ラベル、Status、Priority、Size、Milestone、リンクされたプルリクエストの列 | バックログ全体の確認 |
| My items | `assignee:@me` で絞り込み | 個人の作業キュー |

## 組み込みワークフロー

- リポジトリから Issue とプルリクエストを自動追加する。
- 項目が閉じられたら Status を `Done` にする。
- プルリクエストがマージされたら Status を `Done` にする。
- 2 週間以上閉じている項目を自動アーカイブする。

設定するときは、現在の GitHub の画面で実際のワークフロー名を確認してください。

## ラベル、ステータス、マイルストーン

ボードの列は Project の Status が決めます。`status/triage`、`status/needs-info`、`status/blocked`、`status/stale` のラベルは、トリアージやブロックの状態を示す目印で、ボードの列ではありません。マイルストーンは `v0.x` や `v1.0.0` のような任意のリリース単位で、Roadmap と Table のビューで使います。release-please のタグとは同期しません。

## トリアージフロー

```text
new issue -> type/* + status/triage -> Backlog -> Ready -> In Progress -> In Review -> Done
```

1. 新しい Issue フォームが `type/*` ラベルと `status/triage` を付けます。
2. ボードのワークフローが Issue を `Backlog` としてプロジェクトに追加します。
3. メンテナーが Priority と Size を設定し、項目を `Ready` に移動して `status/triage` を外します。
4. 作業を予定するときはイテレーションを追加します。作業を止めるときは `status/needs-info` や `status/blocked` を使います。
5. 完了したら Issue を閉じます。クローズのワークフローが Status を `Done` にします。
