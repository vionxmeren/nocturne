---
title: Markdown とファイル
description: Markdown のルール、命名、フロントマター、リンク、画像、プレースホルダー、template-only ブロック。
---

これらのルールは、リポジトリ全体で文章、設定、翻訳の整合性を保ちます。

## ファイルとエンコーディング

- UTF-8、LF 改行、末尾の改行を使います。`.editorconfig` がこれらの設定を強制します。
- ドキュメント、スクリプト、アセット、画像には小文字のケバブケースを使います。画像には内容がわかる名前を付けます。
- ルートのヘルスファイルは GitHub が期待する UPPER_SNAKE 形式を使います。例: `CONTRIBUTING.md`。
- ルートの翻訳ファイルには `.ja.md` または `.zh-CN.md` の接尾辞を付けます。
- シークレット、トークン、私用メールアドレス、個人データをコミットしないでください。代わりに文書化されたプレースホルダーを使います。

## Markdown のルール

- `##` の ATX 見出しを使います。各ルート文書の H1 は 1 つにし、見出しのレベルを飛ばさないでください。
- すべてのコードフェンスに言語を指定します。
- 表のパイプと桁揃えを一貫させます。
- Markdown の強制改行を除き、行末の空白を残さないでください。
- `<picture>` と `<details>` は使えます。それ以外の生の HTML は避けます。
- プルリクエストを開く前に Markdown と MDX を Lint します。

```sh
npm run lint:md
```

## フロントマター

すべてのドキュメントページは `title` と `description` を含む YAML フロントマターで始まります。`sidebar.order` や `sidebar.label` などの任意のキーは、すべてのロケールで一致させる必要があります。フロントマターのキーは翻訳しません。

```yaml
---
title: Getting started
description: Install the project and run the docs site locally.
sidebar:
  order: 2
---
```

## リンクと画像

- ドキュメントサイト内のページには相対リンクを使い、訪問者のロケールとリポジトリのベースパスを保ちます。
- ルートのリポジトリファイルにはプレースホルダー URL でリンクします。例: `https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CONTRIBUTING.md`。
- 相対リンクやプレースホルダーで足りる場合は、リポジトリのオーナーや名前をハードコードしないでください。
- 「ここをクリック」のような表現ではなく、内容がわかるリンクテキストを書きます。
- 情報を伝えるすべての画像に、3 言語すべてで翻訳した代替テキストを付けます。装飾用の画像は空の代替テキストにします。

## プレースホルダーと template-only ブロック

プレースホルダーは `{{UPPER_SNAKE}}` トークンを使い、名前を変えません。

- `{{PROJECT_NAME}}` はケバブケースのリポジトリ名とパッケージ名。
- `{{PROJECT_TITLE}}` は人が読むためのタイトル。
- `{{OWNER}}` は GitHub のユーザーまたは組織。
- `{{DESCRIPTION}}` は 1 行の説明。
- `{{EMAIL}}` は連絡用メールアドレス。
- `{{YEAR}}` は著作権の年。
- `{{TEMPLATE_REPO}}` は `owner/prelude` 形式のテンプレートの同期元。

すべての翻訳で同じプレースホルダートークンを保ちます。template-only ブロックは対になったマーカーで囲み、`npm run init` が取り除きます。

```text
<!-- prelude:template-only:start -->
Content shown only in the Prelude template.
<!-- prelude:template-only:end -->
```

逆方向の generated-only コメントブロックは、`npm run init` がコメントを外すまで Prelude 自身の README でプレースホルダーのバッジを隠します。置換ルールの全体は [翻訳ワークフロー](../translations/) と [カスタマイズガイド](../handbook/customize/) を読んでください。
