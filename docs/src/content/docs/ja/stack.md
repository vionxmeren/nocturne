---
title: スタックとクレジット
description: Nocturne を支えるライブラリ、同梱コンポーネント、フォント、ライセンスの一覧です。
---
Nocturne はオープンソースのツールで作られています。このページでは Web アプリに含まれるものを一覧し、ライセンス全文へのリンクを示します。

## コア

`packages/core` のレンダラーは DOM や UI に依存しない純粋な TypeScript です。Zod でカードドキュメントを検証し、キーフレームを CSS と SMIL にコンパイルし、Dusk と Paper のトークンを解決し、サブセットフォントを埋め込みます。インタラクティブエディター、静的サイト、CLI、GitHub Action はすべて同じレンダラーを呼び出します。CLI と Action は `packages/cli` と `action/` にあり、同じ cards 設定とコミット エンジンを共有します。

## Web

静的サイトとエディターは Astro、React、shadcn 規約の Tailwind CSS v4、Zustand、Motion、Keyline Icons、UI SFX、zip バンドル用の fflate、共有リンク用の lz-string を使い、プロジェクトをブラウザーに保存します。ランディングページのスクロール、テキスト、シェーダー、ウェーブの動きは同梱した beUI の無料コンポーネント由来です。ヒーローのシェーダーは Apache License 2.0 の `@paper-design/shaders-react` を使います。

## フォント

Fraunces、Inter、JetBrains Mono は SIL Open Font License 1.1 で使用しています。ラテン文字のサブセットは `scripts/subset-fonts.mjs` が Google Fonts の公式ソースから生成し、ライセンス文とともに `packages/core/fonts/` にコミットしています。

## クレジット

Nocturne のロゴは Keyline Icons の Moon Haze グリフです。自己完結したアニメーション SVG、埋め込みフォント、データバインドされたブロックといった設計手法は README カードコミュニティの広い流れに着想を得ていますが、エンジン、デザインシステム、文章はすべて新規です。

## ライセンス

完全なサードパーティ通知は [THIRD_PARTY_NOTICES.md](https://github.com/vionxmeren/nocturne/blob/development/THIRD_PARTY_NOTICES.md) を読んでください。プロジェクト自体は MIT ライセンスです。

## 関連ガイド

- [テーマとタイポグラフィ](guide/themes/)
- [よくある質問](guide/faq/)
