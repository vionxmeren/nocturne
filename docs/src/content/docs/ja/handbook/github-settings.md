---
title: GitHub 設定
description: リポジトリ設定、ルールセット、Pages のデプロイ、Cloudflare のプレビュー、分析、セキュリティ機能。
---

このガイドでは、`npm run setup:github` が適用を試みる GitHub リポジトリ設定と、ダッシュボードで手動対応が残る手順を説明します。

## リポジトリの基本設定

- 説明とウェブサイト URL を `https://vionxmeren.github.io/nocturne/` に設定します。
- `github-template`、`repository-template`、`community-health`、`issue-forms`、`github-actions`、`release-please`、`astro-starlight`、`documentation`、`i18n`、`conventional-commits`、`prelude` などのトピックを追加します。
- Issues、Discussions、Projects を有効にします。Wiki は無効にします。
- **Template repository** は Prelude 自体でのみ有効にします。生成したプロジェクトでは無効のままにします。
- プルリクエストの作成ポリシーを **collaborators only** に設定します（`pull_request_creation_policy: collaborators_only`）。プルリクエストを作成できるのはコラボレーターだけです。アクセスがない人は[コラボレーターアクセス申請フォーム](https://github.com/vionxmeren/nocturne/issues/new?template=collaborator_access.yml)でアクセスを申請してください。メンテナーは必要な最低限の権限を付与します。
- `assets/brand/export/social-preview.png`（1280 x 640、1 MB 未満）をソーシャルプレビューとしてアップロードします。

## マージとブランチ

- デフォルトブランチを `production` にし、`development` を常設の統合ブランチとして保ちます。`main` は作成しません。
- スカッシュマージだけを許可し、マージコミットとリベースマージを無効にし、ヘッドブランチの自動削除を有効にし（`protect-production` と `protect-development` ルールセットが削除を制限します）、自動マージを有効にし（メンテナーが個別のプルリクエストで有効にできます。テンプレートには自動マージのワークフローはありません）、ブランチ更新の提案を有効にします。
- スカッシュコミットの既定のコミットメッセージを **Pull request title and commit details** に設定します（`squash_merge_commit_title: PR_TITLE` と `squash_merge_commit_message: COMMIT_MESSAGES`）。
- 変更がプルリクエスト経由でのみ届くよう、両方の常設ブランチを保護します。ブランチフローは [コントリビュートガイド](../contributing/) を読んでください。

## プルリクエストの制限

公開リポジトリでは、質の低いプルリクエストが繰り返し作成されることがあります。プルリクエストを作成できるのはコラボレーターだけのため、この上限は書き込み権限がなくてもプルリクエストを作成できるコラボレーターに適用されます。**Settings → Moderation options → Interaction limits → Pull request limits** で次のように設定します。

| 設定 | 値 |
| --- | --- |
| 書き込み権限のないユーザーによるオープンなプルリクエストを制限する | オン |
| ユーザーごとのオープンなプルリクエストの上限 | 5 |
| ドラフトのプルリクエストを上限に数える | オン |
| アカウントの経過日数による除外 | オフ（最小 30 日） |
| マージ済みプルリクエストによる除外 | オン、このリポジトリで 10 件以上のマージ済みプルリクエスト |

この上限は書き込み権限のないユーザーにだけ適用されます。メンテナーとコラボレーターは対象外です。既定では除外リストを空のままにし、書き込み権限を付与する代わりに信頼できる外部コントリビューターを除外リストへ追加します。リストには最大 100 人まで登録できます。組織が所有するリポジトリでは、リポジトリ単位のプルリクエスト上限設定が組織の設定より優先されます。

これは、コメント、Issue、プルリクエストを一時的に制限する一時的なインタラクション制限とは別の機能です。

`npm run setup:github` は作成上限を REST API（`GET` と `PATCH /repos/{owner}/{repo}/interaction-limits/pulls/creation-cap`）で適用します。アカウント経過日数とマージ済みプルリクエストによる除外ルールとバイパスリストは画面でのみ設定できます。

## リリース

**Settings → General → Releases** で **Enable release immutability** を有効にします。

リリースを公開すると、その Git タグとリリースアセットは変更も削除もできなくなります。リリースのタイトル、ノート、プレリリース状態、最新リリースのフラグは引き続き変更できます。変更不可のリリースを削除するとタグも削除できますが、同じタグ名は再利用できません。

変更不可のリリースは、タグ、コミット SHA、アセットを記録するリリース証明も生成します。アセットを添付する必要がある場合は、先に下書きとしてリリースを作成してから公開します。

リリースの変更不可は `PUT /repos/{owner}/{repo}/immutable-releases` でも有効にでき、`npm run setup:github` が有効にします。

## コミット、アーカイブ、プッシュ、Issue

**Settings → General** の Commits、Archives、Pushes、Issues セクションで次のように設定します。

| 設定 | 値 |
| --- | --- |
| Web ベースのコミットでコントリビューターにサインオフを必須にする | オン |
| 個々のコミットへのコメントを許可する | オフ |
| アーカイブに Git LFS オブジェクトを含める | オフ |
| 1 回のプッシュで更新できるブランチとタグの数を制限する | オフ（パブリックプレビュー） |
| マージされたリンク済みプルリクエストで Issue を自動クローズする | オン |

Web ベースのコミットのサインオフでは、GitHub の Web インターフェースから行うコミットについて、コントリビューターが Developer Certificate of Origin（DCO）に同意する必要があります。ローカルのコミットには別途サインオフが必要です。コミットへのコメントをオフにすると、コミットのコメントフォームが非表示になりますが、既存のコメントは削除されません。Git LFS を使わないプロジェクトでは、アーカイブのダウンロードが帯域幅の使用量に数えられるため、アーカイブに Git LFS オブジェクトを含めないままにします。1 回のプッシュで更新できるブランチとタグの制限は、パブリックプレビュー中で `git push --mirror` をブロックし、設定した上限を超えるブランチやタグの更新を拒否するため、既定ではオフのままにします。自動クローズをオンにすると、リンク済みの Issue はプルリクエストのマージ時にクローズされます。

`npm run setup:github` は `web_commit_signoff_required` を REST API で設定します。この表のその他のオプションはリポジトリ設定の画面で設定します。

## Actions の権限

**Settings → Actions → General → Actions permissions** で、実行できるアクションと再利用可能なワークフローを選びます。

| 設定 | 値 |
| --- | --- |
| Actions の権限 | `vionxmeren` と非 `vionxmeren` のアクションと再利用可能なワークフローを許可する |
| アクションをフルレングスのコミット SHA に固定することを必須にする | オン |

**Allow actions created by GitHub** を有効にし、必要に応じて検証済み作成者を許可し、ワークフローが使う固定済みサードパーティアクションを一覧に追加します: `amannn/action-semantic-pull-request@*`、`AndreasAugustin/actions-template-sync@*`、`crate-ci/typos@*`、`crazy-max/ghaction-github-labeler@*`、`googleapis/release-please-action@*`、`ibiqlik/action-yamllint@*`、`lycheeverse/lychee-action@*`、`ossf/scorecard-action@*`、`pnpm/action-setup@*`、`raven-actions/actionlint@*`、`withastro/action@*`、`zizmorcore/zizmor-action@*`。`pnpm/action-setup` は `withastro/action` が内部で使います。

所有者だけのオプションは、`actions/checkout` など GitHub が作成したアクションを含め、他の所有者のアクションをすべてブロックします。Prelude のワークフローは固定済みの外部アクションを呼び出すため、チェックを実行するにはそれらを選択許可リストに追加する必要があります。

フルレングスの SHA への固定は、所有者と GitHub が作成したアクションを含むすべてのアクションに適用されます。再利用可能なワークフローはタグで参照できます。

`npm run setup:github` はこれらの設定を `PUT /repos/{owner}/{repo}/actions/permissions` と `PUT /repos/{owner}/{repo}/actions/permissions/selected-actions` で適用します。

## GitHub Copilot

**Settings → Copilot** で、Copilot のコードレビュー、クラウドエージェント、セキュリティチェック、Dreaming を設定します。

### コードレビュー

| 設定 | 値 |
| --- | --- |
| レビューの労力レベル | Adaptive |
| 最大レビュー労力 | Balanced |
| プルリクエストのレビューで Copilot が MCP ツールを使うことを許可する | オン |
| 公開リポジトリを検索する（プレビュー） | オン |
| 重大度でコメントを絞り込む | すべてのコメントを表示 |
| カスタム指示を使用する | オン |

### セキュリティと承認

| 設定 | 値 |
| --- | --- |
| Secret Protection AI スキャン | オン |
| ライセンスコンプライアンス | オン |
| 依存関係の脆弱性 | オン |
| Copilot がプルリクエストを承認することを許可する | オン |
| 承認を特定のファイルパスに制限する | 空欄（すべてのファイル） |

承認のパス一覧を空欄にすると、Copilot は任意のファイルを変更するプルリクエストを承認できます。承認を一致するパスに制限するには、1 行に 1 つ、最大 15 個のファイル glob を入力します。Secret Protection AI スキャンとライセンスコンプライアンスのスキャンは AI クレジットを消費します。

### サンドボックス、ポリシー、自動化、検証

| 設定 | 値 |
| --- | --- |
| サンドボックスのサイズ | Small（S） |
| ワークフロー実行の承認を必須にする | オン |
| 自動化を許可する | オン |
| 共有自動化を許可する | オフ |
| 自動化をトリガーするには書き込み権限を必須にする | オン |
| 自動化が変更できるリソースをトリガー元だけに制限する | オフ |
| 自動化のプルリクエストのワークフローに承認を必須にする | オン |
| CodeQL コードスキャン | オン |
| Copilot コードレビュー | オン |
| シークレットスキャン | オン |
| 依存関係の脆弱性チェック | オン |

### Dreaming

Dreaming は、予算重視のプランでない限りオンにすることを推奨します。Copilot Pro、Pro+、または Max プランが必要なため、Copilot Free や予算重視のプランではオフのままにします。

Dreaming はバックグラウンドで動作し、今後のコーディングセッションとコードレビューで Copilot が使うメモリとガイダンスを改善します。メモリは完全に管理され、Dreaming はプルリクエストや手動承認なしでメモリ変更を自動的に適用します。リポジトリのスキルとカスタム指示はプルリクエスト経由で管理され、Dreaming が確認用にファイル変更を提案します。Dreaming は、リポジトリの Memory とその他の必要なポリシーや機能が有効な場合にだけ動作します。セッションベースの Dreams にはセッションのアップロードも必要です。

## ルールセット

| ルールセット | 対象 | 主なルール |
| --- | --- | --- |
| `protect-production` | `production` | 削除の制限、強制プッシュの禁止、線形履歴の必須化、署名付きコミット、最新のブランチ、会話の解決を伴うプルリクエスト、必須ステータスチェック |
| `protect-development` | `development` | `protect-production` と同じルールを `development` に適用 |
| `protect-tags` | `v*` に一致するタグ | 削除の制限と強制プッシュの禁止 |

両方のブランチルールセットは、メンテナーが 1 人の間は **必須承認数 0** で始まります。2 人目のメンテナーが加わったら、必須承認数を 1 に上げ、Code Owners レビューを有効にし、Dependabot の承認バイパスを確認します。古い承認の無効化は有効のままにします。管理者によるバイパスは緊急時の回避手段としてだけ使います。

最初の CI がチェックを作成した後、必須チェック名の設定にもう一度セットアップを実行する必要がある場合があります。

## Issue へのエージェント提案

**Settings → Planning → Agent suggestions for issues** では、エージェントが受信 Issue を分析し、ラベル、優先度、担当者、その他のメタデータを推奨します。自動化レベルは、エージェントが変更を適用する際の権限の強さを決めます。

| 自動化レベル | 値 |
| --- | --- |
| Full automation | オン |

Full automation はすべての変更を自動的に適用し、不確実と判定された変更だけを保留します。Full control はすべての提案をレビュー用に保留し、Cautious は信頼度の高い変更だけを自動適用します（既定）。Balanced は日常的な明確な変更を自動適用し、あいまいな変更をレビュー用に保留します。

保留された提案は Issue の承認パネルに表示され、1 件ずつ、またはまとめて承諾・却下できます。保留中の提案がある Issue を検索するには `has:suggestions` を使います。

この設定はまだ `npm run setup:github` では適用されません。

## セキュリティ機能

- 非公開の脆弱性報告、Dependabot アラート、Dependabot のセキュリティ更新、依存関係グラフ、シークレットスキャン、プッシュ保護を有効にします。
- Actions の既定のトークン権限を読み取り専用にし、初めてコントリビュートする人の承認を必須にします。
- GitHub Actions がプルリクエストを作成・承認できるようにする（`can_approve_pull_request_reviews`）をオンにします。release-please やテンプレート同期のようなトークンベースのワークフローがプルリクエストを作成できるようになります。既定のトークン権限は読み取り専用のまま、ワークフロー側でジョブごとに明示的な権限を宣言します。
- 依存関係レビューは、プルリクエストで高深刻度と重大の脆弱性をブロックします。中程度と低深刻度の検出結果は失敗にせず報告します。
- OpenSSF Scorecard は毎週実行され、結果をコードスキャンにアップロードします。CodeQL はプロジェクトに実際のコードが加わるまで `.github/workflows-optional/` に置きます。
- CI で zizmor を実行してワークフローを監査し、すべての検出結果を修正するか理由を文書化します。

### 非公開の脆弱性報告

**Settings → Security and quality → Advanced Security → Private vulnerability reporting** で脆弱性の非公開報告を有効にし、送信要件を設定します。

| 設定 | 値 |
| --- | --- |
| CWE の割り当てを必須にする | オン |
| 1 日のアドバイザリ上限 | 10 |

CWE の割り当てを必須にすると、報告者は新しいレポートごとに少なくとも 1 つの Common Weakness Enumeration（CWE）を関連付ける必要があります。これは Web インターフェースと REST API から送信されたレポートに適用されますが、アドバイザリを作成するメンテナーや既存レポートの編集には適用されません。

1 日のアドバイザリ上限は、リポジトリが 1 日に受け付ける非公開脆弱性レポートの件数を制限します。既定は 24 時間あたり 10 件です。スパムや悪用からメンテナーを守るため、GitHub は信頼済みレポート者ではないリポジトリ全体で 24 時間あたり 25 件、単一リポジトリで 24 時間あたり 5 件という報告者側の上限も設定しています。

### 信頼済みレポート者

信頼済みレポート者を追加すると、そのレポート者からこのリポジトリへのレポートが報告上限の対象外になります。信頼済みレポート者からのレポートは、リポジトリの上限にも報告者のグローバル上限にも数えられません。他のリポジトリへのレポートは、それぞれのリポジトリの上限の対象として数えられます。

信頼済みレポート者を追加するには:

1. **Settings → Security and quality → Advanced Security → Private vulnerability reporting** を開きます。
2. **Trusted reporters** の **Find a trusted reporter** でユーザー名で調査者を検索します。
3. 結果を選択し、**Add trusted reporter** をクリックします。

信頼でき、有用なレポートの実績がある人だけを追加し、先にメンテナーの承認を得てください。このリポジトリでは既定でリストを空のままにします。信頼済みレポート者のステータスはリポジトリごとに有効で、書き込み権限やその他のリポジトリ権限は付与しません。

`npm run setup:github` は脆弱性の非公開報告を有効にしますが、CWE の必須化、1 日のアドバイザリ上限、信頼済みレポート者は設定しません。これらはリポジトリ設定の画面で設定します。

## Pages とドキュメントのデプロイ

GitHub Pages は `deploy-site` ワークフローからビルドし、`github-pages` 環境を通じて `web/dist` を公開します。**Pages → Source** を **GitHub Actions** に設定します。サイトは次の URL で提供されます。

- 英語: `https://vionxmeren.github.io/nocturne/` と `https://vionxmeren.github.io/nocturne/docs/`
- 日本語: `https://vionxmeren.github.io/nocturne/ja/` と `https://vionxmeren.github.io/nocturne/docs/ja/`
- 簡体字中国語: `https://vionxmeren.github.io/nocturne/zh-cn/` と `https://vionxmeren.github.io/nocturne/docs/zh-cn/`

サイトとベースパスは、Actions では `GITHUB_REPOSITORY` から、ローカルの未初期化ビルドではプレースホルダーから決まります。カスタムドメインは任意です。`docs/public/CNAME` を追加し、`web/astro.config.mjs` と `docs/astro.config.mjs` で `site` をドメインに設定し、`base` を外します。

## Cloudflare Pages のプレビュー

Cloudflare Pages は任意で、既定では無効です。プルリクエストごとのプレビューが必要な場合だけ、Git 連携でリポジトリを接続します。ルート `/`、ビルドコマンド `npm run site:build`、出力ディレクトリ `web/dist`、Node 24 を使います。両方の Astro 設定は `CF_PAGES_URL` を検出し、ランディングページとドキュメントをルートパスから提供します。GitHub Pages が正規のサイトのままで、連携を外してもリポジトリのファイルには影響しません。プレビューのデプロイは Cloudflare のドメイン配下の公開 URL で、Cloudflare は独自のプライバシーポリシーに従ってそのリクエストログを処理します。

## Cloudflare Web Analytics

Cloudflare Web Analytics は任意で、既定では無効で、Cookie を使いません。分析が必要な場合だけ Web Analytics のサイトを作成し、公開サイトトークンをビルド変数 `PUBLIC_CF_ANALYTICS_TOKEN` に設定します。トークンは公開サイトトークンであり、シークレットではありません。このリポジトリでは未設定のままにしています。

変数が設定されている場合、ドキュメントのビルドは次のスクリプト URL と形で Starlight の `head` にビーコンを追加します。

```html
<script
  type="module"
  src="https://static.cloudflareinsights.com/beacon.min.js"
  data-cf-beacon='{"token": "YOUR_SITE_TOKEN"}'
></script>
```

変数が設定されていない場合、ビーコンスクリプトは出力されないため、ローカル開発、フォーク、変数のないプルリクエストのビルドは何も送信しません。それらのビルドでも分析を有効にしたい場合は、GitHub Actions の変数または Cloudflare Pages の環境変数に同じ変数を設定してください。

プライバシーへの影響: 有効にすると、ドキュメントページは `https://static.cloudflareinsights.com/beacon.min.js` からサードパーティ製スクリプトを読み込み、ページビューのテレメトリを Cloudflare に送信します。Cloudflare はページ URL、リファラー、ブラウザーとデバイスの情報、リクエストから得られるおおまかな地域といったリクエストメタデータを受け取り、Web Analytics では Cookie やローカルストレージを使いません。Nocturne がカードデータ、エディターの内容、トークン、フォーム入力を送信することはありません。変数を外して再ビルドするとビーコンは送信されなくなります。

Content Security Policy: GitHub Pages のサイトはサイト全体の Content Security Policy を送信せず、OAuth ブローカーのポリシーはその結果ページにだけ適用されます。プロキシやホスティングで追加する場合は、分析変数を設定するときに `script-src https://static.cloudflareinsights.com` と `connect-src https://cloudflareinsights.com` を許可します。`npm run site:build` は変数未設定（既定）でも設定時でも成功し、トークンは生成されたビーコンタグにだけ出力されます。

## 自動セットアップ

`npm run setup:github` は、リポジトリの説明、機能、マージ設定、セキュリティ機能、プルリクエスト作成上限、Actions の権限、リリースの変更不可、Pages のソース、ルールセット、Discussions のカテゴリ、ラベル、変数、シークレットの入力、Projects v2 ボードの作成を可能な範囲で試みます。ドライランの出力と表示される手動の不足分を確認してください。よくある質問は [カスタマイズガイド](customize/) と [FAQ](faq/) を読んでください。
