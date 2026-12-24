---
title: 概览
description: Prelude 包含的内容、模板的使用方式以及各个区域的位置。
---

Prelude 是一个 GitHub 仓库模板，已经连接好社区健康文件、表单、自动化、单色品牌套件和三语文档站点。

## Prelude 包含的内容

| 区域 | 内容 |
| --- | --- |
| `.github/` | Issue 表单、Discussion 表单、拉取请求模板、标签、工作流、CODEOWNERS、FUNDING 和非公开漏洞报告表单 |
| `docs/` | 包含英语、日语和简体中文内容、单色主题、`llms.txt`、`robots.txt`、站点地图和更新日志页面的 Astro Starlight 站点 |
| `scripts/` | `init`、GitHub 设置自动化、翻译一致性检查器、钩子安装脚本及其测试 |
| `assets/brand/` | 手写的单色 SVG 源文件、字体许可和已提交的 PNG 导出 |
| 根目录健康文件 | README、CONTRIBUTING、CODE_OF_CONDUCT、SECURITY、SUPPORT、ACCESSIBILITY 和 GOVERNANCE |
| `TEMPLATE_CHECKLIST.md` | 生成后的手动检查清单，覆盖分支、设置、令牌和文档 |
| 工具配置 | npm workspaces、lefthook、Dev Container、EditorConfig、Lint 配置、release-please、Dependabot 和 `.templatesyncignore` |

Prelude 默认会在生成的仓库中保留手册。运行 `npm run init --strip-handbook` 会删除三种语言的手册页面以及侧边栏分组。

## 使用模板

1. 点击 **Use this template**，然后选择 **Create a new repository**。
2. 克隆新仓库，并确认默认分支是 `production`。
3. 运行 `npm install`，再运行 `npm run init` 替换占位符并重置发布状态。
4. 再次运行 `npm install`，让锁文件使用新的包名。
5. 查看 `npm run setup:github -- --dry-run`，然后用 `npm run setup:github -- --yes` 应用设置。
6. 按 `TEMPLATE_CHECKLIST.md` 完成设置，并将其保留作为设置参考。

```sh
npm install
npm run init
npm install
npm run setup:github -- --dry-run
```

所有占位符和 init 选项请阅读[自定义指南](customize/)，仪表板中的手动步骤请阅读 [GitHub 设置指南](github-settings/)。

## 致谢

README 末尾有一行可选的“Generated with Prelude”致谢。你可以把它当作礼貌保留，也可以在生成的仓库中删除。模板来源位于 `https://github.com/vionxmeren/prelude`。

## 下一步

- [快速开始](../getting-started/)
- [自定义](customize/)
- [GitHub 设置](github-settings/)
- [项目看板](project-board/)
- [模板同步](template-sync/)
- [常见问题](faq/)
