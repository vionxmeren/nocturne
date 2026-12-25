[English](TEMPLATE_CHECKLIST.md) · **日本語** · [简体中文](TEMPLATE_CHECKLIST.zh-CN.md)

# テンプレートチェックリスト

このチェックリストは、`npm run init` で Nocturne（`vionxmeren/nocturne`）を個人向けに設定した後に使います。`npm run setup:github` でも自動化できない手動確認をまとめています。`TEMPLATE_CHECKLIST*.md` はセットアップの参考として残し、`plan.md` は設定が完了したら削除してください。

## 1. init の実行とブランチ

- [ ] `production` がデフォルトブランチであることを確認します。`main` は絶対に作成しません。
- [ ] `development` が存在することを確認します。なければ `production` から作成します。
- [ ] `development` から `feature/initial-setup` を作成して作業します。`production` や `development` に直接コミットしません。
- [ ] `npm install`（init が保持したロックファイルのパッケージ名を書き換えます）、まだなら `npm run init`、もう一度 `npm install` を実行します。
- [ ] `npm run check` と `npm run site:build` を実行します。
- [ ] ローカルのコミットが署名済み（GPG または SSH）で、公開鍵が GitHub に登録されていることを確認します。保護する両方のブランチで署名済みコミットが必要です。

```sh
git switch production
git switch -c development
git push -u origin development
git switch development
git switch -c feature/initial-setup
npm install
npm run init
npm install
npm run check
npm run site:build
```

## 2. 自動セットアップ

- [ ] `npm run setup:github -- --dry-run` を実行し、予定されている API 呼び出しと手動対応の項目をすべて確認します。
- [ ] `npm run setup:github -- --yes` を実行し、シークレットの値が表示されないことを確認します。
- [ ] 認証やスコープが足りない場合は `gh auth login` または `gh auth refresh -s project` で修正し、再実行します。
- [ ] 初回 CI の後に必須ステータスチェック名がまだ報告されていない場合は、セットアップを再実行します。

```sh
npm run setup:github -- --dry-run
npm run setup:github -- --yes
```

## 3. リポジトリの基本設定（手動対応）

- [ ] 説明がプロジェクト固有の内容か、テンプレートの既定の説明になっています。
- [ ] Web サイト URL が GitHub Pages（`https://vionxmeren.github.io/nocturne/`）を指しています。
- [ ] トピックが設定されています: `github-template`、`repository-template`、`community-health`、`issue-forms`、`github-actions`、`release-please`、`astro-starlight`、`documentation`、`i18n`、`conventional-commits`、`prelude`。
- [ ] `assets/brand/export/social-preview.png` からソーシャルプレビューをアップロードしています（Settings、General、Social preview）。
- [ ] 機能は Issues がオン、Discussions がオン、Projects がオン、Wiki がオフです。
- [ ] プルリクエストの作成ポリシーはコラボレーターのみです（`pull_request_creation_policy: collaborators_only`）。アクセスがない人はコラボレーターアクセス申請フォームで申請します。必要な最低限の権限を付与します。
- [ ] リリースの変更不可がオンです（Settings、General、Releases）: 公開したリリースのタグとアセットは変更も削除もできません。アセットを添付する場合は先に下書きリリースを使います。
- [ ] Commits: Web ベースのコミットでコントリビューターにサインオフを必須にするがオン、個々のコミットへのコメントを許可するがオフです。
- [ ] Archives: アーカイブに Git LFS オブジェクトを含めるがオフです。
- [ ] Pushes: 1 回のプッシュで更新できるブランチとタグの数を制限するがオフです（パブリックプレビュー）。
- [ ] Issues: マージされたリンク済みプルリクエストで Issue を自動クローズするがオンです。
- [ ] 生成プロジェクトでは Template repository がオフです（Prelude 本体のみオン）。

## 4. マージ設定

- [ ] Squash merging を許可し、merge commits と rebase merging は許可しません。
- [ ] ヘッドブランチの自動削除がオンです（保護された `production` と `development` は削除されず、マージ済みの feature と hotfix ブランチは自動で削除されます）。
- [ ] 自動マージがオンです（メンテナーが個別のプルリクエストで自動マージを有効にできます。テンプレートには自動マージのワークフローがありません）。
- [ ] プルリクエストのブランチ更新を常に提案する設定がオンです。
- [ ] Squash コミットの既定のコミットメッセージが Pull request title and commit details になっています。

### プルリクエストの制限

- [ ] Settings、Moderation options、Interaction limits のプルリクエスト制限がオンで、ユーザーごとのオープンなプルリクエストの上限が 5、ドラフトのプルリクエストが上限に数えられています。
- [ ] 同じ Pull request limits セクションで、アカウントの経過日数による除外がオフ（最小 30 日）、マージ済みプルリクエストによる除外がオン（このリポジトリで 10 件以上のマージ済みプルリクエスト）です。
- [ ] 同じセクションで、除外リスト（バイパスリスト）は既定で空です。書き込み権限を付与する代わりに、信頼できるコントリビューターを除外リストへ追加します。

## 5. Discussions

- [ ] Discussions 機能がオンです。
- [ ] カテゴリが次の順序で存在します: Announcements（Announcement）、General（Open-ended）、Ideas（Open-ended）、Q&A（Question and answer）、Show and tell（Open-ended）、Polls（Poll）。
- [ ] セットアップスクリプトで作成できなかった場合は、不足しているカテゴリを手動で作成します。
- [ ] スラッグが `.github/DISCUSSION_TEMPLATE` のフォームと一致します: `general`、`ideas`、`q-a`、`show-and-tell`。

## 6. ラベル

- [ ] `.github/labels.yml` にある 23 個のラベルがすべてリポジトリに存在します。
- [ ] 初回プッシュ後に `label-sync` ワークフローが実行されたか、セットアップスクリプトでラベルが作成されました。
- [ ] 必要なら `gh workflow run label-sync.yml --repo vionxmeren/nocturne` で `label-sync` を手動実行します。

## 7. ルールセット

- [ ] `protect-production` は `production` を対象とします: 有効、単独メンテナンス中は承認 0 件、署名済みコミット、最新ブランチ必須、古い承認の破棄、会話の解決、線形履歴、削除禁止、強制プッシュ禁止、必須ステータスチェック、管理者と Dependabot のバイパス。
- [ ] `protect-development` は `development` を対象とします: 有効、単独メンテナンス中は承認 0 件、署名済みコミット、最新ブランチ必須、古い承認の破棄、会話の解決、線形履歴、削除禁止、強制プッシュ禁止、必須ステータスチェック、管理者と Dependabot のバイパス。
- [ ] `protect-tags` は `v*` タグを対象とします: 有効、削除の制限、強制プッシュのブロック、管理者のバイパス。
- [ ] デフォルトブランチは `production`、`development` が存在し、`main` ブランチは存在しません。
- [ ] 2 人目のメンテナーへ引き継ぐときに、必要な承認数を 1 に上げ、Code Owners レビューを有効にします。

## 8. セキュリティ

- [ ] Settings、Security and quality、Advanced Security、Private vulnerability reporting で、脆弱性の非公開報告がオン、CWE の割り当てを必須にするがオン、1 日のアドバイザリ上限が 10 です。
- [ ] 同じ Private vulnerability reporting セクションの Trusted reporters で、リストは既定で空です。有用なレポート実績がありメンテナーが承認した人だけを追加します。このリポジトリへのレポートは 1 日の上限にもグローバル上限にも数えられません。
- [ ] Settings、Planning、Agent suggestions for issues で、自動化レベルが Full automation です。
- [ ] Dependabot アラートがオンです。
- [ ] Dependabot セキュリティ更新がオンです。
- [ ] 依存関係グラフがオンです。
- [ ] シークレットスキャンがオンで、プッシュ保護もオンです。
- [ ] CodeQL は実際のコードができてから後で有効にします。

## 9. Actions と Pages

- [ ] 既定の `GITHUB_TOKEN` 権限は読み取り専用です。
- [ ] 初めて貢献する人のフォーク元プルリクエストワークフローには承認が必要です。
- [ ] GitHub Actions がプルリクエストを作成・承認できるようにするがオンです（`can_approve_pull_request_reviews`）。トークンベースのワークフローがプルリクエストを作成できるようになります。既定のトークン権限は読み取り専用のままです。
- [ ] Actions の権限で所有者と非所有者のアクションと再利用可能なワークフローを許可し、GitHub 作成のアクション、検証済み作成者、ワークフローが使う固定済みサードパーティアクションを許可します。アクションをフルレングスのコミット SHA に固定することを必須にするがオンです。
- [ ] Settings、Copilot のコードレビュー: レビューの労力レベル Adaptive、最大レビュー労力 Balanced、MCP ツール オン、公開リポジトリの検索 オン、すべてのコメントを表示、カスタム指示 オン。Secret Protection AI スキャン、ライセンスコンプライアンス、依存関係の脆弱性 オン。Copilot によるプルリクエスト承認 オン、承認を特定のファイルパスに制限するは空欄。
- [ ] Settings、Copilot のクラウドエージェント: サンドボックスのサイズ Small（S）、ワークフロー実行の承認を必須にする オン。自動化を許可する オン、共有自動化を許可する オフ、自動化をトリガーするには書き込み権限を必須にする オン、自動化が変更できるリソースをトリガー元だけに制限する オフ、自動化のプルリクエストのワークフローに承認を必須にする オン。CodeQL コードスキャン、Copilot コードレビュー、シークレットスキャン、依存関係の脆弱性チェック オン。
- [ ] Settings、Copilot の Dreaming は Copilot Pro、Pro+、Max プランではオン、Copilot Free や予算重視のプランではオフです。
- [ ] GitHub Pages のソースは GitHub Actions です。
- [ ] 初回デプロイ後に `github-pages` 環境が存在します。
- [ ] `production` からの初回ドキュメントデプロイが成功しています。

## 10. トークンと変数

- [ ] リポジトリ変数 `PROJECT_TITLE` と `PROJECT_DESCRIPTION` が設定されています。
- [ ] リポジトリ変数 `TEMPLATE_REPO` は生成プロジェクトだけに設定されています（Prelude 本体では省略します）。
- [ ] きめ細かい PAT が用意されています: `RELEASE_PLEASE_TOKEN`（contents と pull requests: write）と `TEMPLATE_SYNC_TOKEN`（テンプレートとこのリポジトリで contents と pull requests: write）。
- [ ] シークレットは非表示入力で設定され、値が表示されたりディスクに書き込まれたりしません。

```sh
gh variable set PROJECT_TITLE --repo vionxmeren/nocturne --body "Nocturne"
gh variable set PROJECT_DESCRIPTION --repo vionxmeren/nocturne --body "Procedural profile-card studio: design and export animated SVG GitHub cards."
gh variable set TEMPLATE_REPO --repo vionxmeren/nocturne --body "vionxmeren/prelude"
gh secret set RELEASE_PLEASE_TOKEN --repo vionxmeren/nocturne
gh secret set TEMPLATE_SYNC_TOKEN --repo vionxmeren/nocturne
```

## 11. ドキュメントの追加項目

- [ ] 任意で既定は無効: プレビュービルドが必要な場合だけ、Cloudflare Pages の Git 連携を接続しています（ルート `/`、ビルドコマンド `npm run site:build`、出力 `web/dist`、Node 24）。接続前に GitHub 設定ガイドのプライバシーに関する注意を確認します。
- [ ] `PUBLIC_CF_ANALYTICS_TOKEN` は既定では未設定で、Cookie を使わない Cloudflare Web Analytics が必要な場合だけ公開ビルド変数として設定します。有効にする前に GitHub 設定ガイドのプライバシーへの影響と CSP の注意を確認します。
- [ ] `PUBLIC_CF_ANALYTICS_TOKEN` が未設定の状態で `npm run site:build` が成功し、生成されたドキュメントページに Cloudflare のビーコンスクリプトが含まれていません。
- [ ] デプロイ後、`/sitemap-index.xml`、`/robots.txt`、`/llms.txt`、`/releases/` が解決できます。
- [ ] Lighthouse CI が厳しい予算で成功しています。

## 12. プロジェクトボード

- [ ] 公開プロジェクト `Nocturne Roadmap` が作成されてリポジトリにリンクされています。GraphQL が失敗した場合は手動で作成します。
- [ ] フィールドが存在します: Status、Priority（P1 - High、P2 - Medium、P3 - Low）、Size（S、M、L）、Iteration（2 週間の周期、6 イテレーション）。
- [ ] 残りのビューを追加します: Board、Triage、Roadmap、Table、My items。
- [ ] 組み込みワークフローを有効にします: アイテムの自動追加、クローズ時に Done、マージ時に Done、2 週間後の自動アーカイブ。

## 13. 完了

- [ ] `TEMPLATE_CHECKLIST*.md` はセットアップの参考として残します。`plan.md` が存在する場合は削除します。
- [ ] `npm run check` が成功します。
- [ ] Conventional Commits を使って `feature/initial-setup` にコミットします（例: `feat: initial project setup`）。
- [ ] `feature/initial-setup` から `development` へプルリクエストを作成します。マージするのはメンテナーで、エージェントはマージしません。
- [ ] メンテナーがリリース PR `development` から `production` を作成してマージします。その後 release-please が `production` に対してリリース PR を作成し、それをマージするとタグと GitHub Release が作成されます。
- [ ] ボットブランチ（`release-please--...` と `dependabot/...`）がマージ後に削除される短命の PR 専用例外であり、人の作業は `feature/*` または `hotfix/*` ブランチで行うことを確認します。ホットフィックスは `production` にマージした後、`development` へのバックマージ PR を作成します。
- [ ] Dependabot の更新プルリクエストを手動でレビューして `development` にマージすることと、Prelude の最初のリリースタグ後にテンプレート同期が動くことを確認します。

## 14. Prelude 本体

- [ ] テンプレートリポジトリだけは Template repository をオンにします。
- [ ] 実際のストアフロントのリンクとバッジは `prelude:template-only` ブロックの中に置きます。通常のテンプレートファイルにはプレースホルダーだけを残します。
- [ ] `AGENTS.md` は Prelude にだけ置きます。生成プロジェクトはこれを引き継がず、`.templatesyncignore` で除外されます。
- [ ] 必要なら Prelude 本体のリポジトリも同じルールセットとセキュリティ設定で保護します。
