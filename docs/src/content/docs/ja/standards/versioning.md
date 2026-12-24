---
title: バージョニング
description: セマンティックバージョニング、コミットに基づくバージョン更新、タグ、変更履歴、1.0 より前のルール。
---

リリースは [セマンティックバージョニング](https://semver.org/) の `MAJOR.MINOR.PATCH` 形式に従い、タグは `vX.Y.Z` の形式にします。

## セマンティックバージョニング

- 破壊的変更があると `MAJOR` が上がります。
- 後方互換性のある機能追加では `MINOR` が上がります。
- 後方互換性のあるバグ修正では `PATCH` が上がります。

リリースマニフェストは `0.0.0` から始まり、最初のリリースプルリクエストで `0.1.0` に上がります。生成されたプロジェクトでは、マニフェスト、変更履歴、バージョンファイルをリセットし、リリース履歴をきれいに始めます。

## コミットによるバージョン更新

[release-please](https://github.com/googleapis/release-please) は Conventional Commits を読み取り、次のバージョンを決めます。

| コミット | バージョン更新 |
| --- | --- |
| `fix` | パッチ |
| `feat` | マイナー |
| `!` または `BREAKING CHANGE:` フッター | メジャー |
| `docs`、`chore`、`ci`、`build`、`refactor`、`style`、`test`、`revert`、`i18n`、`a11y` | 単独ではリリースしない |

## リリースフロー

```text
feature/* -> development -> release PR -> production
release-please PR on production -> tag vX.Y.Z + GitHub Release
hotfix/* -> production -> back-merge PR -> development
```

1. 機能のプルリクエストは `development` にマージします。
2. `development` の準備ができたら、メンテナーが `development` から `production` へのリリースプルリクエストを開き、スカッシュマージします。
3. リリースプルリクエストがマージされると、release-please が `production` にバージョン更新と変更履歴を含むリリースプルリクエストを開きます。
4. release-please のプルリクエストをマージすると、タグ `vX.Y.Z` と GitHub Release が作成されます。
5. ホットフィックスは `production` から分岐し、`production` にマージした後、`production` から `development` へのバックマージプルリクエストを開きます。

## タグと変更履歴

`CHANGELOG.md`、`version.txt`、タグ、GitHub Releases は release-please が管理します。変更履歴の項目とリリースノートは英語のままにします。ドキュメントの [リリースページ](../releases/) はビルド時にルートの `CHANGELOG.md` を表示します。

## 1.0 より前の注意点

プロジェクトが `0.y.z` の間は、破壊的変更があるとメジャーではなくマイナーバージョンが上がります。これは release-please の既定の動作で、早すぎる安定宣言を避けつつ初期リリースを使いやすく保ちます。Prelude は意味のある節目にタグを付けます。最初に使えるテンプレートが `v0.1.0`、安定したら `v1.0.0` です。リリースを起こすタイプは [コミット標準](commits/) を読んでください。
