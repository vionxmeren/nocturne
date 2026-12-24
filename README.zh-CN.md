[English](README.md) · [日本語](README.ja.md) · **简体中文**

<!-- prelude:template-only:start -->
# Prelude

**让每个仓库都从正确的音符开始。**

[![CI](https://github.com/vionxmeren/prelude/actions/workflows/ci.yml/badge.svg?branch=production)](https://github.com/vionxmeren/prelude/actions/workflows/ci.yml)
[![Docs](https://github.com/vionxmeren/prelude/actions/workflows/deploy-docs.yml/badge.svg?branch=production)](https://github.com/vionxmeren/prelude/actions/workflows/deploy-docs.yml)
[![Release](https://img.shields.io/github/v/release/vionxmeren/prelude?style=flat-square&label=release&color=404040)](https://github.com/vionxmeren/prelude/releases)
[![License](https://img.shields.io/github/license/vionxmeren/prelude?style=flat-square&color=404040)](LICENSE)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%7C%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-404040?style=flat-square&labelColor=0a0a0a)](https://vionxmeren.github.io/prelude/translations/)
[![Conventional Commits](https://img.shields.io/badge/commits-Conventional-404040?style=flat-square&labelColor=0a0a0a)](https://www.conventionalcommits.org/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.zh-CN.md)

> **这是 Prelude 模板。** 点击 **Use this template** 并选择 **Create a new repository**，然后运行 `npm install && npm run init`。请参阅[模板手册](https://vionxmeren.github.io/prelude/handbook/overview/)和 [`TEMPLATE_CHECKLIST.zh-CN.md`](TEMPLATE_CHECKLIST.zh-CN.md)。
<!-- prelude:template-only:end -->

<!-- prelude:generated-only:start
[![CI](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/ci.yml/badge.svg?branch=production)](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/ci.yml)
[![Docs](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/deploy-docs.yml/badge.svg?branch=production)](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/deploy-docs.yml)
[![Release](https://img.shields.io/github/v/release/{{OWNER}}/{{PROJECT_NAME}}?style=flat-square&label=release&color=404040)](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/releases)
[![License](https://img.shields.io/github/license/{{OWNER}}/{{PROJECT_NAME}}?style=flat-square&color=404040)](LICENSE)
[![Last commit](https://img.shields.io/github/last-commit/{{OWNER}}/{{PROJECT_NAME}}?style=flat-square&label=last%20commit&color=404040)](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/commits/production)
[![i18n](https://img.shields.io/badge/i18n-EN%20%7C%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%7C%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.zh-CN.md#translations)
[![Conventional Commits](https://img.shields.io/badge/commits-Conventional-404040?style=flat-square&labelColor=0a0a0a)](https://www.conventionalcommits.org/)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-404040?style=flat-square&labelColor=0a0a0a)](CONTRIBUTING.zh-CN.md)
prelude:generated-only:end -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/src/banner-dark.svg">
  <img src="assets/brand/src/banner-light.svg" alt="Prelude: 让每个仓库都从正确的音符开始。" width="100%">
</picture>

# {{PROJECT_TITLE}}

{{DESCRIPTION}}

## 包含内容

{{PROJECT_TITLE}} 是一个仓库模板，已预先整合好大多数新项目通常需要手动添加的部分：

- **默认支持三种语言。** 社区健康文件、指南和文档站点均提供英语、日语和简体中文版本，并在 CI 中设有阻断式一致性检查。
- **GitHub 协作层。** 包含 YAML Issue 表单、拉取请求模板、Discussion 表单、23 个标签的分类体系，以及公开 Projects v2 看板设计。
- **易于维护的自动化。** CI 代码检查、链接检查、依赖项审查、OpenSSF Scorecard、Lighthouse 预算、release-please、Dependabot、stale 与 welcome 机器人，以及模板同步。
- **内置文档站点。** 使用 Astro Starlight，支持搜索、翻译、站点地图、`llms.txt`、自动生成的发布页面和 Cloudflare Web Analytics。
- **原创单色品牌套件。** 包含手工编写的 SVG 标志、横幅、网站图标和社交预览图，并提交了 PNG 导出文件。
- **内置个性化设置。** `npm run init` 会替换占位符、移除仅模板专用区块并重置发布状态。`npm run setup:github` 使用 GitHub CLI 配置仓库设置。

## 快速开始

### 使用此模板

1. 点击 **Use this template** 并选择 **Create a new repository**。
2. 克隆你的新仓库。
3. 运行 `npm install`。
4. 运行 `npm run init` 并回答提示。如需脚本化设置，请传入 `--name`、`--title`、`--owner`、`--description`、`--email` 和 `--year` 等参数。
5. 再次运行 `npm install`，让锁文件获取新的包名。
6. 运行 `npm run setup:github -- --dry-run` 查看计划设置，然后运行 `npm run setup:github -- --yes` 应用设置。
7. 按 [`TEMPLATE_CHECKLIST.zh-CN.md`](TEMPLATE_CHECKLIST.zh-CN.md) 的步骤操作。请将检查清单保留作为设置参考。

### 开发文档站点

```sh
npm run docs:dev      # local docs server
npm run docs:build    # static build into docs/dist
npm run docs:preview  # preview the built site
```

### 常用脚本

| 脚本 | 说明 |
| --- | --- |
| `npm run docs:dev` | 启动 Astro Starlight 开发服务器 |
| `npm run docs:build` | 将文档站点构建到 `docs/dist` |
| `npm run docs:preview` | 预览已构建的文档站点 |
| `npm run lint:md` | 检查 Markdown 和 MDX 文件 |
| `npm run brand:export` | 渲染品牌 PNG 导出文件并刷新文档中的副本 |
| `npm run init` | 个性化生成的仓库项目 |
| `npm run setup:github` | 使用 `gh` 配置仓库设置（默认试运行） |
| `npm run check` | 运行提交拉取请求前使用的本地检查 |

## 文档

- **文档站点：** `https://{{OWNER}}.github.io/{{PROJECT_NAME}}/`
- **源码：** [`docs/`](docs/)
- **从这里开始：** [入门](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/getting-started/) · [贡献指南](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/contributing/) · [翻译](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/translations/)
- **标准：** [提交](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/commits/) · [Markdown 与文件](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/markdown-and-files/) · [版本管理](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/versioning/) · [无障碍](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/accessibility/)
- **模板手册：** [概览](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/overview/) · [自定义](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/customize/) · [GitHub 设置](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/github-settings/) · [项目看板](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/project-board/) · [模板同步](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/template-sync/) · [常见问题](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/faq/)

## 贡献

欢迎贡献。在提交拉取请求之前，请阅读 [`CONTRIBUTING.zh-CN.md`](CONTRIBUTING.zh-CN.md)。简要说明如下：

- 遵循四类分支流程：功能分支面向 `development`，热修复面向 `production`，发布从 `development` 进入 `production`。
- 提交和拉取请求标题使用 Conventional Commits。
- 修改正文时，同时更新英语、日语和简体中文版本。
- 保持拉取请求小巧且聚焦。

参与本项目即表示你同意遵守 [`CODE_OF_CONDUCT.zh-CN.md`](CODE_OF_CONDUCT.zh-CN.md)。如需报告安全问题，请使用 [`SECURITY.zh-CN.md`](SECURITY.zh-CN.md)，切勿创建公开 Issue。如有疑问或需要帮助，请参阅 [`SUPPORT.zh-CN.md`](SUPPORT.zh-CN.md)。

## 翻译

- **English:** [README](README.md) · [Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Support](SUPPORT.md) · [Accessibility](ACCESSIBILITY.md) · [Governance](GOVERNANCE.md)
- **日本語:** [README](README.ja.md) · [CONTRIBUTING](CONTRIBUTING.ja.md) · [行動規範](CODE_OF_CONDUCT.ja.md) · [セキュリティ](SECURITY.ja.md) · [サポート](SUPPORT.ja.md) · [アクセシビリティ](ACCESSIBILITY.ja.md) · [ガバナンス](GOVERNANCE.ja.md)
- **简体中文:** [README](README.zh-CN.md) · [贡献指南](CONTRIBUTING.zh-CN.md) · [行为准则](CODE_OF_CONDUCT.zh-CN.md) · [安全](SECURITY.zh-CN.md) · [支持](SUPPORT.zh-CN.md) · [无障碍](ACCESSIBILITY.zh-CN.md) · [治理](GOVERNANCE.zh-CN.md)

英语是唯一事实来源。翻译遵循相同的结构，并由 CI 进行检查。

## 安全

请勿在公开 Issue 中报告安全漏洞。请通过仓库的 **Security** 标签页使用 GitHub 非公开漏洞报告，或阅读 [`SECURITY.zh-CN.md`](SECURITY.zh-CN.md) 了解范围、响应时限和安全港政策。

## 许可证

MIT 许可证。请参阅 [`LICENSE`](LICENSE)。

使用 [Prelude](https://github.com/vionxmeren/prelude) 生成。
