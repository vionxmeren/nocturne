[English](README.md) · [日本語](README.ja.md) · **简体中文**

[![CI](https://github.com/vionxmeren/nocturne/actions/workflows/ci.yml/badge.svg?branch=production)](https://github.com/vionxmeren/nocturne/actions/workflows/ci.yml)
[![Docs](https://github.com/vionxmeren/nocturne/actions/workflows/deploy-site.yml/badge.svg?branch=production)](https://github.com/vionxmeren/nocturne/actions/workflows/deploy-site.yml)
[![Release](https://img.shields.io/github/v/release/vionxmeren/nocturne?style=flat-square&label=release&color=404040)](https://github.com/vionxmeren/nocturne/releases)
[![License](https://img.shields.io/github/license/vionxmeren/nocturne?style=flat-square&color=404040)](LICENSE)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%7C%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.zh-CN.md)
[![Conventional Commits](https://img.shields.io/badge/commits-Conventional-404040?style=flat-square&labelColor=0a0a0a)](https://www.conventionalcommits.org/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.zh-CN.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/src/banner-dark.svg">
  <img src="assets/brand/src/banner-light.svg" alt="Nocturne：自行编织的卡片。" width="100%">
</picture>

# Nocturne

程序化个人资料卡片工作室：从实时 GitHub 数据设计、制作动画并导出自包含的 SVG GitHub README 卡片。无需后端、无需账户，查看你个人资料的人也不需要任何构建步骤。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/hero-dusk.svg">
  <source media="(prefers-color-scheme: light)" srcset="cards/hero-paper.svg">
  <img src="cards/hero-paper.svg" alt="带有 Moon Haze 标记和 GitHub 个人资料的 Nocturne 主视觉卡片" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/stats-panel-dusk.svg">
  <source media="(prefers-color-scheme: light)" srcset="cards/stats-panel-paper.svg">
  <img src="cards/stats-panel-paper.svg" alt="Nocturne 贡献摘要卡片" width="49.5%">
</picture><picture>
  <source media="(prefers-color-scheme: dark)" srcset="cards/heatmap-dusk.svg">
  <source media="(prefers-color-scheme: light)" srcset="cards/heatmap-paper.svg">
  <img src="cards/heatmap-paper.svg" alt="Nocturne 贡献热力图卡片" width="49.5%">
</picture>

上面的卡片由本仓库中的 Action 根据实时数据生成。

## 什么是 Nocturne？

Nocturne 是运行在浏览器中的卡片工作室，以及让卡片保持更新的自动化工具。

- **三栏编辑器。** 拖动、缩放、旋转并对齐图层，行内编辑文本，调整图层顺序，排列所选内容，并可撤销和重做最多 150 步。
- **完整的关键帧时间线。** 使用缓动、预设、拖动播放头、循环、速度控制和静态孪生，为不透明度、位置、缩放、旋转、填充和数字滚动制作动画。
- **Dusk 和 Paper 主题。** 编辑主题令牌并实时检查对比度，成对导出两个主题。嵌入字体子集让 SVG 在任何地方保持相同外观；系统字体模式让文件更小。
- **实时 GitHub 数据。** 通过 REST 和 GraphQL 加载公开个人资料，缓存六小时，或使用内置示例数据。把卡片图层绑定到姓名、简介、仓库、星标和贡献连续天数等字段。
- **导出与分享。** 下载动画或静态 SVG、2 倍 PNG、适用于 100% 或 33.333% 行的 README 片段、项目 zip 和压缩分享链接。
- **发布到 GitHub。** 验证细粒度令牌，直接或通过拉取请求写入卡片、配置和工作流，并查看逐文件报告。令牌只保留在内存或会话存储中。
- **Action 和 CLI。** 按计划刷新卡片，只用一个原子提交写入发生变化的 SVG，在不启用自动合并的情况下打开拉取请求，并使用 `nocturne` 在本地渲染或预览。
- **三语言与隐私。** 英语、日语和简体中文一起发布。项目保留在你的浏览器中。

## 快速开始

### 打开在线应用

- **落地页和模板库：** <https://vionxmeren.github.io/nocturne/>
- **编辑器：** <https://vionxmeren.github.io/nocturne/editor/>
- **文档：** <https://vionxmeren.github.io/nocturne/docs/>

在落地页输入 GitHub 用户名即可打开预填好的入门流程，也可以直接进入编辑器。

### 本地运行

```sh
npm install
npm run web:dev
npm run cli:build
nocturne render --config cards.config.json
```

- `npm run site:build` 把落地页、编辑器和文档构建到 `web/dist`。
- `npm run check` 运行 Markdown 和翻译检查、令牌和字体检查、类型检查、单元测试、站点构建和打包体积预算。
- `nocturne render`、`nocturne fetch` 和 `nocturne preview` 位于 `packages/cli`。

### 刷新卡片

在编辑器中打开 **导出** 或 **发布**。项目标签页和发布对话框会生成 `cards.config.json`、`cards.nocturne.json` 和 `.github/workflows/cards.yml`。Action `vionxmeren/nocturne@v1` 获取最新数据，渲染每个已配置的卡片，并只用一个提交写入发生变化的文件。没有变化的运行不会创建提交。拉取请求模式适用于受保护分支，且绝不启用自动合并。

## 截图

### 工作室

![带有图层面板、实时卡片舞台、检查器和时间线的 Nocturne 编辑器](assets/readme/editor-desktop.png)

### 落地页和模板库

![带有实时主视觉卡片和 GitHub 用户名表单的 Nocturne 落地页](assets/readme/landing-desktop.png)

![带有分类标签和实时卡片预览的 Nocturne 模板库](assets/readme/gallery-desktop.png)

### 导出对话框

![带有 SVG、PNG 和 README 片段选项的 Nocturne 导出对话框](assets/readme/export-dialog.png)

### 手机布局

<img src="assets/readme/editor-phone.png" alt="带有工具栏、实时画布和底部停靠栏的手机版 Nocturne 编辑器" width="260">

## 文档

- [产品指南](https://vionxmeren.github.io/nocturne/docs/zh-cn/)：编辑器、区块、主题、数据、发布、Action 和 CLI。
- [编辑器指南](https://vionxmeren.github.io/nocturne/docs/zh-cn/guide/editor/)
- [区块参考](https://vionxmeren.github.io/nocturne/docs/zh-cn/guide/blocks/)
- [主题与排版](https://vionxmeren.github.io/nocturne/docs/zh-cn/guide/themes/)
- [发布与分享](https://vionxmeren.github.io/nocturne/docs/zh-cn/guide/publish/)
- [Action 和 CLI](https://vionxmeren.github.io/nocturne/docs/zh-cn/guide/action/)
- [技术栈与致谢](https://vionxmeren.github.io/nocturne/docs/zh-cn/stack/)

## 贡献

欢迎贡献。请阅读 [`CONTRIBUTING.zh-CN.md`](CONTRIBUTING.zh-CN.md)，遵循四分支流程（`production`、`development`、`feature/*`、`hotfix/*`），使用 Conventional Commits，并同时更新英语、日语和简体中文。参与即表示你同意遵守 [`CODE_OF_CONDUCT.zh-CN.md`](CODE_OF_CONDUCT.zh-CN.md)。问题和帮助见 [`SUPPORT.zh-CN.md`](SUPPORT.zh-CN.md)。

## 安全

不要在公开 Issue 中报告安全漏洞。请通过仓库的 **Security** 标签页使用 GitHub 私有漏洞报告，或阅读 [`SECURITY.zh-CN.md`](SECURITY.zh-CN.md) 了解范围、时间线和安全港。

## 许可证

MIT。见 [`LICENSE`](LICENSE)。从 [Prelude](https://github.com/vionxmeren/prelude) 起步。
