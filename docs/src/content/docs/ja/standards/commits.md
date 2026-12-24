---
title: コミット
description: Conventional Commits の形式、許可されたタイプとスコープ、プルリクエストのタイトル、リリースへの対応。
---

すべてのコミットとプルリクエストのタイトルは [Conventional Commits](https://www.conventionalcommits.org/) に従います。形式は `type(scope): summary` です。

## 形式

- `type` は必須で、下の許可リストから選びます。
- `scope` は任意で、変更した領域を表します。
- `summary` は必須で、命令形を使い、コロンの後は小文字にし、末尾にピリオドを付けません。
- ヘッダー全体は 72 文字以内にします。
- 破壊的変更には、タイプまたはスコープの後に `!` を付けるか、`BREAKING CHANGE:` フッターを追加します。

```text
feat(docs): add project board handbook page
fix(ci): pin lychee action commit
feat(api)!: rename the public endpoint
```

## タイプ

| タイプ | 目的 |
| --- | --- |
| `feat` | ユーザー向けの新機能 |
| `fix` | バグ修正 |
| `docs` | ドキュメントの変更 |
| `style` | 動作を変えない書式や空白の変更 |
| `refactor` | 機能追加や修正を伴わないコードの整理 |
| `perf` | パフォーマンスの改善 |
| `test` | テストとテスト用データ |
| `build` | ビルドシステムや依存関係のパッケージ変更 |
| `ci` | CI の設定とワークフロー |
| `chore` | 他のタイプに当てはまらない保守作業 |
| `revert` | 以前のコミットの取り消し |
| `i18n` | 翻訳と国際化の変更 |
| `a11y` | アクセシビリティの改善 |

## スコープ

スコープは文書化されていますが、強制はしていません。合う場合は次のいずれかを使います。

- `docs`
- `i18n`
- `ci`
- `templates`
- `labels`
- `scripts`
- `deps`
- `brand`
- `release`

変更が複数の領域にまたがる場合や、適切なスコープがない場合は省略します。

## プルリクエストのタイトル

スカッシュマージではタイトルが `production` と `development` のコミット件名になるため、プルリクエストのタイトルも同じ形式を使います。CI は [`amannn/action-semantic-pull-request`](https://github.com/amannn/action-semantic-pull-request) でプルリクエストのタイトルだけを Lint します。ブランチ上のコミットは人のコントリビューターには自由形式ですが、Conventional Commits を守ると履歴が読みやすくなります。

## 破壊的変更

短く示す場合はタイプまたはスコープの後に `!` を付け、詳しく説明する場合は `BREAKING CHANGE:` フッターを追加します。

```text
feat(docs)!: restructure the handbook sidebar

BREAKING CHANGE: handbook page paths moved under /handbook/.
```

## リリースへの対応

[release-please](https://github.com/googleapis/release-please) は Conventional Commits を読み取り、バージョン更新に対応付けます。

- `fix` はパッチリリースになります。
- `feat` はマイナーリリースになります。
- `!` または `BREAKING CHANGE:` フッターはメジャーリリースになります。
- その他のタイプだけではリリースを起こしません。

1.0.0 より前では、破壊的変更はマイナーバージョンを上げます。これは release-please の既定の動作です。リリースフローの全体は [バージョニング標準](versioning/) を読んでください。
