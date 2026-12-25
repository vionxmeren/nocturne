---
title: 技术栈与致谢
description: Nocturne 使用的库、内置组件、字体和许可协议。
---
Nocturne 使用开源工具构建。本页列出 Web 应用中包含的内容，并链接到完整许可文本。

## 核心

`packages/core` 中的渲染器是纯 TypeScript，不依赖 DOM 或 UI。它用 Zod 校验卡片文档，把关键帧编译为 CSS 与 SMIL，解析 Dusk 和 Paper 令牌，并嵌入子集字体。交互式编辑器、静态站点、CLI 和 GitHub Action 都调用同一个渲染器。CLI 和 Action 位于 `packages/cli` 和 `action/`，共享相同的 cards 配置和提交引擎。

## Web

静态站点和编辑器使用 Astro、React、遵循 shadcn 约定的 Tailwind CSS v4、Zustand、Motion、Keyline Icons、UI SFX、用于 zip 项目包的 fflate、用于分享链接的 lz-string，并把项目保存在浏览器中。落地页的滚动、文字、着色器和波浪动效来自内置的 beUI 免费组件。首屏着色器使用 Apache License 2.0 的 `@paper-design/shaders-react`。

## 字体

Fraunces、Inter 和 JetBrains Mono 按 SIL Open Font License 1.1 使用。拉丁字符子集由 `scripts/subset-fonts.mjs` 从 Google Fonts 官方源生成，并与许可文本一起提交到 `packages/core/fonts/`。

## 致谢

Nocturne 的标志是 Keyline Icons 的 Moon Haze 图形。自包含动画 SVG、嵌入字体、数据绑定区块等设计手法受到 README 卡片社区的启发，但引擎、设计系统和文案都是全新的。

## 许可

完整第三方声明见 [THIRD_PARTY_NOTICES.md](https://github.com/vionxmeren/nocturne/blob/development/THIRD_PARTY_NOTICES.md)。项目本身采用 MIT 许可。

## 相关指南

- [主题与字体](guide/themes/)
- [常见问题](guide/faq/)
