---
title: 贡献指南
description: 开发环境、分支流程、拉取请求规则和发布概览。
---

欢迎贡献，无论是修正错别字、改进翻译还是添加自动化。本页面概述工作流程，并链接到详细的社区文档。

## 开发环境

安装 Node.js 24 或更高版本、Git，以及可选的 GitHub CLI（`gh`）。然后安装依赖并启动文档服务器：

```sh
npm install
npm run docs:dev
```

如果更喜欢容器，`.devcontainer/` 中的 Dev Container 提供相同的工具。在请求评审前运行 `npm run check`。

## 分支流程

仓库使用四种分支类型，从不使用 `main`：

| 分支 | 用途 | 拉取请求目标 |
| --- | --- | --- |
| `production` | 默认分支、发布和文档部署。不要直接提交。 | 发布和热修复拉取请求 |
| `development` | 集成分支。从这里开始功能工作。不要直接提交。 | 功能拉取请求 |
| `feature/<short-slug>` | 用于功能、文档、杂项和修复的短期分支 | `development` |
| `hotfix/<short-slug>` | 用于紧急生产修复的短期分支 | `production` |

```text
feature/* -> development -> release PR -> production
release-please PR on production -> tag vX.Y.Z + GitHub Release
hotfix/* -> production -> back-merge PR -> development
```

已合并的短期分支会自动删除。不要创建长期存在的 `release/*` 或 `chore/*` 分支。

## 提交与拉取请求

提交和拉取请求标题使用 [Conventional Commits](https://www.conventionalcommits.org/) 的 `type(scope): summary` 格式。压缩合并会让拉取请求标题成为提交主题，因此 CI 会检查拉取请求标题。

只有协作者可以创建拉取请求。没有访问权限时，请先提交协作者访问申请 Issue。维护者会授予工作所需的最低权限。

```text
feat(docs): add project board handbook page
fix(ci): pin lychee action commit
docs(i18n): sync Japanese getting started page
```

- 每个拉取请求聚焦于一项连贯的修改。
- 填写拉取请求模板，并说明如何测试该修改。
- 为视觉修改附上浅色和深色主题的截图或录屏。
- 在同一拉取请求中更新英语、日语和简体中文。
- 仅在仍在进行中的工作时使用草稿拉取请求。

## 评审流程

1. 本地检查通过后，打开可评审的拉取请求。
2. 维护者评审修改并留下评论。
3. 逐条回复评审评论，并且只在修复完成后才解决讨论串。
4. 必需检查通过后，由维护者压缩合并拉取请求。贡献者不要合并自己的拉取请求。

在项目只有一位维护者时，必需批准数为零，方便维护者合并已评审的工作。第二位维护者加入后，把必需批准数提高到一，并启用 Code Owners 评审。有关角色和决策方式，请阅读[治理文档](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/GOVERNANCE.md)。

## AI 辅助贡献

在遵守以下规则时，允许对代码、文档和翻译使用 AI 辅助贡献：

- 在拉取请求中披露 AI 辅助情况，包括所用工具和辅助内容。
- 确认在合并前有人审阅了准确性、许可和语气。
- 你对贡献负责。不要提交原始机器输出。
- 翻译必须读起来自然，并通过与人写文本相同的严格一致性检查。
- 不要把密钥或私人数据放进提示词或生成结果中。

## 测试与检查

在请求评审前运行本地检查：

```sh
npm run check
npm run docs:build
npm run lint:i18n
```

CI 还会运行 YAML 和工作流校验、拼写检查、链接检查、拉取请求标题 Lint、依赖审查、Lighthouse 预算和文档构建。请修复失败，不要绕过检查。安全问题通过非公开漏洞报告处理，不要提公开议题。

## 发布概览

发布遵循[语义化版本](https://semver.org/)。当 `development` 准备就绪时，维护者向 `production` 打开发布拉取请求。合并后，release-please 在 `production` 上打开包含版本更新和更新日志的发布拉取请求。合并该拉取请求会创建标签和 GitHub Release。发布说明仅使用英语。请为发布拉取请求使用 `feat:` 或 `fix:` 等面向用户的 Conventional Commits 标题，以便压缩合并后 release-please 能将其纳入发布。详情请阅读[版本管理标准](standards/versioning/)和[发布记录页面](releases/)。

## 社区文档

- [CONTRIBUTING.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CODE_OF_CONDUCT.md)
- [SECURITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SECURITY.md)
- [SUPPORT.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/SUPPORT.md)
- [ACCESSIBILITY.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/ACCESSIBILITY.md)
- [GOVERNANCE.md](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/GOVERNANCE.md)
- [LICENSE](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/LICENSE)
- [翻译](translations/)和 [Markdown 与文件](standards/markdown-and-files/)
