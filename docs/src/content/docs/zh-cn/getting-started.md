---
title: 快速开始
description: 安装项目、运行文档站点，并了解各个文件的位置。
---

本指南介绍仓库布局、本地环境设置，以及如何提交第一个拉取请求。

## 仓库导览

模板把每个区域放在固定且可预期的地方：

| 路径 | 内容 |
| --- | --- |
| `.github/` | Issue 与 Discussion 表单、拉取请求模板、标签、工作流、CODEOWNERS 和安全报告配置 |
| `docs/` | Astro Starlight 文档站点：三种语言的内容、配置、样式和生成端点 |
| `scripts/` | 初始化、GitHub 设置、翻译一致性检查和钩子安装脚本 |
| `assets/brand/` | 手写的单色 SVG 源文件和已提交的 PNG 导出 |
| 根目录健康文件 | `README.md`、`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、`SECURITY.md`、`SUPPORT.md`、`ACCESSIBILITY.md` 和 `GOVERNANCE.md` |
| `TEMPLATE_CHECKLIST.md` | 生成后用于手动设置 GitHub 和 Cloudflare 的检查清单 |
| `AGENTS.md` | 模板仓库自身的代理规则；`npm run init` 会在生成的仓库中删除它 |

## 前提条件

- Node.js 24 或更高版本（参见 `.nvmrc`）。
- 能够访问仓库的 Git。
- 可选：用于 `npm run setup:github` 的 GitHub CLI（`gh`）。

除用于工具和文档的 Node.js 外，模板不附带其他编程语言运行时。

## 安装与运行

```sh
git clone https://github.com/{{OWNER}}/{{PROJECT_NAME}}.git
cd {{PROJECT_NAME}}
npm install
npm run docs:dev
```

文档开发服务器运行在 `http://localhost:4321`。运行 `npm run docs:build` 会把静态站点写入 `docs/dist`，然后运行 `npm run docs:preview` 可在本地预览该构建。

## 常用脚本

| 命令 | 用途 |
| --- | --- |
| `npm run docs:dev` | 启动 Astro Starlight 开发服务器 |
| `npm run docs:build` | 把静态文档站点构建到 `docs/dist` |
| `npm run docs:preview` | 预览已构建的文档站点 |
| `npm run lint:md` | 使用 markdownlint-cli2 检查 Markdown 和 MDX 文件 |
| `npm run lint:i18n` | 检查英语、日语和简体中文之间的翻译一致性 |
| `npm run brand:export` | 渲染品牌 PNG 导出并刷新 `docs/public/` 下的副本 |
| `npm run init` | 把生成的仓库个性化 |
| `npm run setup:github` | 使用 GitHub CLI 配置仓库设置 |
| `npm run check` | 运行提交拉取请求前所需的本地检查 |

## 编辑文档

文档内容位于 `docs/src/content/docs/`。英语是根目录中的可信来源，`ja/` 和 `zh-cn/` 使用相同的相对路径和 slug。

```text
docs/src/content/docs/
  index.mdx
  getting-started.md
  contributing.md
  translations.md
  releases.md
  standards/
    commits.md
    markdown-and-files.md
    versioning.md
    accessibility.md
  handbook/
    overview.md
    customize.md
    github-settings.md
    project-board.md
    template-sync.md
    faq.md
  ja/
  zh-cn/
```

每个页面都以包含 `title` 和 `description` 的 YAML 前置元数据开头。侧边栏分组和标签在 `docs/astro.config.mjs` 中定义。内部链接使用相对路径，以便在每个语言和仓库基础路径下都能正常工作。请在同一拉取请求中同时添加或修改三种语言的页面。

## 第一个拉取请求

1. 从最新的 `development` 分支创建 `feature/<short-slug>`。
2. 做一处聚焦的修改，并同时更新英语、日语和简体中文。
3. 运行 `npm run check` 并修复所有失败。
4. 使用 Conventional Commits 信息提交，推送分支并向 `development` 打开拉取请求。

```sh
git switch development
git switch -c feature/my-change
npm run check
git add .
git commit -m "docs(docs): clarify getting started"
git push -u origin feature/my-change
```

不要直接提交到 `production` 或 `development`，也不要创建 `main` 分支。

## 下一步

- [贡献指南](contributing/)
- [翻译工作流](translations/)
- [提交规范](standards/commits/)
- [模板手册](handbook/overview/)
- [CONTRIBUTING.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CODE_OF_CONDUCT.md)
- [SECURITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SECURITY.md)
- [SUPPORT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SUPPORT.md)
- [ACCESSIBILITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/ACCESSIBILITY.md)
- [GOVERNANCE.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/GOVERNANCE.md)
- [TEMPLATE_CHECKLIST.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/TEMPLATE_CHECKLIST.md)
