---
title: よくある質問
description: リリース PR のチェック、承認数、Dependabot、署名付きコミット、バッジ、Pages のパス、Cloudflare に関するよくある問題。
---

このページでは、セットアップでよくある質問に答えます。ここに載っていない問題は [SUPPORT.md](https://github.com/vionxmeren/nocturne/blob/production/SUPPORT.md) を読み、Discussion か Issue を開いてください。

## リリース PR のチェックが実行されない

既定の `GITHUB_TOKEN` で開いたプルリクエストは他のワークフローを起動しません。そのためリリースプルリクエストでは必須チェックが報告されず、プルリクエストは待ち続けます。リポジトリに限定した contents と pull requests の書き込み権限を持つきめ細かい個人アクセストークンを作成し、`RELEASE_PLEASE_TOKEN` シークレットとして保存して release-please のワークフローに渡します。テンプレート同期のプルリクエストも同じ問題があるため、こちらでは `TEMPLATE_SYNC_TOKEN` を使います。トークンの設定は [テンプレート同期ガイド](template-sync/) を読んでください。

## 必須承認数はいつ変更すべきですか

両方のブランチルールセットは、メンテナーが 1 人でプロジェクトを運営している間は必須承認数 0 で始まります。これによりメンテナーは、チェックが通った自分のレビュー済みプルリクエストをマージできます。2 人目のメンテナーが加わったら、`protect-production` と `protect-development` の必須承認数を 1 に上げ、Code Owners レビューを有効にし、`.github/CODEOWNERS` の記載を確認し、古い承認の無効化が有効であることを確認します。管理者によるバイパスは緊急時だけ使います。

## Dependabot は自動マージされますか

いいえ。Dependabot は `development` への更新プルリクエストを作成し、メンテナーが必須チェックの通過後に手動でレビューしてマージします。テンプレートには自動マージのワークフローがないため、`pull_request_target` トリガーを使うワークフローもありません。メジャー更新も手動のままです。リポジトリ設定の **Allow auto-merge** は有効ですが、メンテナーが望む個別のプルリクエストで自動マージを有効にできるだけで、自動的に有効になるものはありません。ルールセットの一覧は [GitHub 設定ガイド](github-settings/) を読んでください。

## 署名付きコミットはどう設定しますか

保護されたブランチでは署名付きコミットが必要です。GitHub 上の編集とスカッシュマージは GitHub が自動的に署名します。ローカルのコミットでは、GitHub アカウントにアップロードした鍵を使って SSH または GPG 署名を設定し、リポジトリまたはグローバルの Git 設定で署名を有効にします。秘密鍵やパスフレーズはコミットしないでください。ローカルでコミットを確認し、GitHub に Verified バッジが表示されることを確かめます。

```sh
git config --local commit.gpgsign true
git config --local user.signingkey <KEY_ID>
git log --show-signature -1
```

## プレースホルダーのバッジが表示されないのはなぜですか

Prelude 自身の README は、プレースホルダーのバッジ行を `prelude:generated-only` の HTML コメントで囲み、訪問者に壊れたプレースホルダー画像を見せないようにしています。通常のテンプレートファイルには `vionxmeren` や `nocturne` のような純粋なプレースホルダーが残ります。生成したプロジェクトで `npm run init` を実行すると、コメントが外れてプレースホルダーが置き換わり、バッジがあなたのリポジトリを指すようになります。それでもバッジにプレースホルダーが表示される場合は、もう一度 `npm run init` を実行し、残ったプレースホルダーの報告を確認してください。実際の Prelude のバッジは、init が取り除く `prelude:template-only` ブロックの中にあります。

## リポジトリのパスでドキュメントのリンクが壊れるのはなぜですか

GitHub Pages のプロジェクトサイトは `/<repo>/` から提供され、ドキュメントサイトは Actions では `GITHUB_REPOSITORY` から、ローカルの未初期化ビルドではプレースホルダーから `site` と `base` を決めます。ドキュメントページにはルート絶対パスではなく相対リンクを使い、ベースパス内のアセットは Starlight に任せます。**Pages → Source** が **GitHub Actions** であり、デプロイワークフローが `npm run site:build` を実行して `web/dist` を公開していることを確認してください。後でカスタムドメインを使う場合は、`docs/public/CNAME` を追加し、`site` をドメインに設定し、`base` を外します。

## Cloudflare のプレビューと GitHub Pages のどちらを使いますか

GitHub Pages は `https://vionxmeren.github.io/nocturne/` にある正規の本番サイトです。Cloudflare Pages は任意で既定では無効です。Git 連携で接続すると、ルート `/`、コマンド `npm run site:build`、出力 `web/dist`、Node 24 でプルリクエストごとにプレビューをビルドします。`CF_PAGES_URL` が設定されるため、プレビューはルートから提供されます。プレビューは見た目の確認用で、プルリクエストにコメントすることがあります。Cloudflare のビルド上限でプレビューが止まっても、GitHub Pages と Lighthouse CI は動き続けます。連携を外してもリポジトリのファイルには影響しません。接続する前に [GitHub 設定ガイド](github-settings/) のプライバシーに関する注意を読んでください。

## Releases ページが空なのはなぜですか

[リリースページ](../releases/) はビルド時に `Changelog.astro` でルートの `CHANGELOG.md` を表示します。最初の release-please のリリースより前は、変更履歴が存在しないか空のため、ページに短い「No releases yet」のメッセージが表示されます。リリースプルリクエストが `production` にマージされると変更履歴が更新され、次のドキュメントのデプロイで項目が表示されます。項目は英語のままです。リリースフローは [バージョニング標準](../standards/versioning/) を読んでください。

## どこで助けを求められますか

まず [SUPPORT.md](https://github.com/vionxmeren/nocturne/blob/production/SUPPORT.md) を読み、質問は [GitHub Discussions の Q&A](https://github.com/vionxmeren/nocturne/discussions/new?category=q-a) へ、バグ、機能要望、ドキュメントの問題は [Issue フォーム](https://github.com/vionxmeren/nocturne/issues/new/choose) へ投稿してください。セキュリティの脆弱性は [SECURITY.md](https://github.com/vionxmeren/nocturne/blob/production/SECURITY.md) から非公開で報告し、公開の Issue には書かないでください。アクセシビリティのバリアはドキュメントの Issue フォームで受け付けています。詳細は [ACCESSIBILITY.md](https://github.com/vionxmeren/nocturne/blob/production/ACCESSIBILITY.md) を読んでください。
