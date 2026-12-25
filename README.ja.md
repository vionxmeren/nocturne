[English](README.md) · **日本語** · [简体中文](README.zh-CN.md)

[![CI](https://github.com/vionxmeren/nocturne/actions/workflows/ci.yml/badge.svg?branch=production)](https://github.com/vionxmeren/nocturne/actions/workflows/ci.yml)
[![Docs](https://github.com/vionxmeren/nocturne/actions/workflows/deploy-site.yml/badge.svg?branch=production)](https://github.com/vionxmeren/nocturne/actions/workflows/deploy-site.yml)
[![Release](https://img.shields.io/github/v/release/vionxmeren/nocturne?style=flat-square&label=release&color=404040)](https://github.com/vionxmeren/nocturne/releases)
[![License](https://img.shields.io/github/license/vionxmeren/nocturne?style=flat-square&color=404040)](LICENSE)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%7C%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.ja.md)
[![Conventional Commits](https://img.shields.io/badge/commits-Conventional-404040?style=flat-square&labelColor=0a0a0a)](https://www.conventionalcommits.org/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.ja.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/src/banner-dark.svg">
  <img src="assets/brand/src/banner-light.svg" alt="Nocturne: 自らを紡ぐカード。" width="100%">
</picture>

# Nocturne

プロシージャルなプロフィールカード スタジオ。ライブの GitHub データから、自己完結型の SVG GitHub README カードをデザイン、アニメーション、書き出しできます。バックエンドもアカウントも不要で、プロフィールを見る人にビルド手順は要りません。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/hero-dusk.svg">
  <source media="(prefers-color-scheme: light)" srcset="cards/hero-paper.svg">
  <img src="cards/hero-paper.svg" alt="Moon Haze マークと GitHub プロフィールを表示した Nocturne ヒーロー カード" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/stats-panel-dusk.svg">
  <source media="(prefers-color-scheme: light)" srcset="cards/stats-panel-paper.svg">
  <img src="cards/stats-panel-paper.svg" alt="Nocturne コントリビューション概要カード" width="49.5%">
</picture><picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/heatmap-dusk.svg">
  <source media="(prefers-color-scheme: light)" srcset="cards/heatmap-paper.svg">
  <img src="cards/heatmap-paper.svg" alt="Nocturne コントリビューション ヒートマップ カード" width="49.5%">
</picture>

上のカードは、このリポジトリの Action がライブ データから生成しています。

## Nocturne とは

Nocturne はブラウザーで動くカード スタジオと、カードを新鮮に保つ自動化のセットです。

- **3 ペイン エディター。** レイヤーのドラッグ、リサイズ、回転、スナップ、インライン テキスト編集、レイヤー順序の変更、選択範囲の整列、最大 150 ステップの元に戻すとやり直しができます。
- **本格的なキーフレーム タイムライン。** 不透明度、位置、スケール、回転、塗り、カウントアップを、イージング、プリセット、スクラブ、ループ、速度調整、静止画ツインでアニメーションできます。
- **Dusk と Paper のテーマ。** テーマ トークンを編集してコントラストをライブ確認し、両テーマをペアで書き出せます。フォント埋め込みサブセットで SVG をどこでも同じ見た目に保ち、システム フォント モードでサイズを抑えられます。
- **ライブ GitHub データ。** REST と GraphQL で公開プロフィールを読み込み、6 時間キャッシュするか、同梱のサンプル データを使えます。名前、自己紹介、リポジトリ、スター、コントリビューションの連続記録などにレイヤーをバインドできます。
- **書き出しと共有。** アニメーションまたは静止画の SVG、2 倍 PNG、幅 100% または 33.333% 行向けの README スニペット、プロジェクト zip、圧縮した共有リンクをダウンロードできます。
- **GitHub に公開。** ファイングレイン トークンを確認し、カード、設定、ワークフローを直接またはプルリクエスト経由で書き込み、ファイルごとのレポートを確認できます。トークンはメモリまたはセッション ストレージだけに保持されます。
- **Action と CLI。** スケジュールでカードを更新し、変更された SVG だけを 1 つのアトミックなコミットでコミットし、自動マージなしでプルリクエストを開き、`nocturne` でローカルにレンダリングやプレビューができます。
- **3 言語とプライバシー。** 英語、日本語、簡体字中国語が一緒に提供されます。プロジェクトはブラウザー内に残ります。

## クイック スタート

### ホスト版のアプリを開く

- **ランディングとギャラリー:** <https://vionxmeren.github.io/nocturne/>
- **エディター:** <https://vionxmeren.github.io/nocturne/editor/>
- **ドキュメント:** <https://vionxmeren.github.io/nocturne/docs/>

ランディング ページで GitHub ユーザー名を入力すると、スターター フローが入力済みで開きます。エディターに直接移動することもできます。

### ローカルで実行

```sh
npm install
npm run web:dev
npm run cli:build
nocturne render --config cards.config.json
```

- `npm run site:build` はランディング ページ、エディター、ドキュメントを `web/dist` にビルドします。
- `npm run check` は Markdown と翻訳のチェック、トークンとフォントのチェック、型チェック、単体テスト、サイト ビルド、バンドル サイズ予算を実行します。
- `nocturne render`、`nocturne fetch`、`nocturne preview` は `packages/cli` にあります。

### カードを更新する

エディターで **書き出し** または **公開** を開きます。プロジェクト タブと公開ダイアログは `cards.config.json`、`cards.nocturne.json`、`.github/workflows/cards.yml` を生成します。Action `vionxmeren/nocturne@v1` は新しいデータを取得し、設定されたすべてのカードをレンダリングして、変更されたファイルだけを 1 つのコミットでコミットします。変更のない実行はコミットを作成しません。プルリクエスト モードは保護されたブランチで動作し、自動マージを有効にしません。

## スクリーンショット

### スタジオ

![レイヤー パネル、ライブ カード ステージ、インスペクター、タイムラインを表示した Nocturne エディター](assets/readme/editor-desktop.png)

### ランディングとギャラリー

![ライブ ヒーロー カードと GitHub ユーザー名フォームを表示した Nocturne ランディング ページ](assets/readme/landing-desktop.png)

![カテゴリ タブとライブ カード プレビューを表示した Nocturne テンプレート ギャラリー](assets/readme/gallery-desktop.png)

### 書き出しダイアログ

![SVG、PNG、README スニペットのオプションを表示した Nocturne 書き出しダイアログ](assets/readme/export-dialog.png)

### 電話レイアウト

<img src="assets/readme/editor-phone.png" alt="ツール レール、ライブ キャンバス、下部ドックを表示した電話の Nocturne エディター" width="260">

## ドキュメント

- [製品ガイド](https://vionxmeren.github.io/nocturne/docs/ja/)：エディター、ブロック、テーマ、データ、公開、Action、CLI。
- [エディター ガイド](https://vionxmeren.github.io/nocturne/docs/ja/guide/editor/)
- [ブロック リファレンス](https://vionxmeren.github.io/nocturne/docs/ja/guide/blocks/)
- [テーマとタイポグラフィ](https://vionxmeren.github.io/nocturne/docs/ja/guide/themes/)
- [公開と共有](https://vionxmeren.github.io/nocturne/docs/ja/guide/publish/)
- [Action と CLI](https://vionxmeren.github.io/nocturne/docs/ja/guide/action/)
- [スタックとクレジット](https://vionxmeren.github.io/nocturne/docs/ja/stack/)

## コントリビューション

コントリビューションを歓迎します。[`CONTRIBUTING.ja.md`](CONTRIBUTING.ja.md) を読み、4 ブランチ運用（`production`、`development`、`feature/*`、`hotfix/*`）に従い、Conventional Commits を使い、英語、日本語、簡体字中国語を一緒に更新してください。参加すると [`CODE_OF_CONDUCT.ja.md`](CODE_OF_CONDUCT.ja.md) に同意したことになります。質問とサポートは [`SUPPORT.ja.md`](SUPPORT.ja.md) を参照してください。

## セキュリティ

セキュリティの脆弱性を公開 Issue で報告しないでください。リポジトリの **Security** タブから GitHub のプライベート脆弱性報告を使うか、範囲、期間、セーフ ハーバーについて [`SECURITY.ja.md`](SECURITY.ja.md) を読んでください。

## ライセンス

MIT。[`LICENSE`](LICENSE) を参照してください。[Prelude](https://github.com/vionxmeren/prelude) から始まりました。
