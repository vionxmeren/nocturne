---
title: 模板同步
description: TEMPLATE_REPO 变量、基于发布的同步、细粒度令牌、忽略规则和冲突处理。
---

模板同步让生成的仓库在不丢失自定义内容的情况下获取 Prelude 的后续改进。模板仓库附带工作流和忽略文件，因此每个生成的仓库都会继承它们。

## 同步的工作方式

工作流使用 [actions-template-sync](https://github.com/AndreasAugustin/actions-template-sync)，每月以及手动触发时运行。它由 `TEMPLATE_REPO` 保护，因此在 Prelude 自己的仓库以及没有设置该变量的项目中会被跳过。

默认情况下，工作流从 Prelude 的最新发布标签同步（`is_sync_to_latest_semver: true`），而不是未发布的提交。在 Prelude 第一次发布之前，工作流不会执行任何操作；存在发布标签后才会开始工作。

## 配置模板来源

把仓库变量 `TEMPLATE_REPO` 设置为 `owner/name` 形式的模板来源。可以使用 GitHub 界面的 **Settings → Secrets and variables → Actions → Variables** 或 GitHub CLI：

```sh
gh variable set TEMPLATE_REPO --body "vionxmeren/prelude"
```

`npm run setup:github` 会为生成的仓库设置该变量，并在仓库就是模板本身时跳过。该值保存在项目设置中，而不是源文件里。

## 同步拉取请求与令牌

同步拉取请求以 `development` 为目标，使用分支前缀 `feature/template-sync`、标签 `template-sync` 和标题 `chore(template): sync with Prelude`。像其他拉取请求一样评审它们。

使用默认 `GITHUB_TOKEN` 打开的拉取请求不会触发其他工作流，因此同步拉取请求上的必需检查永远不会运行。创建一个细粒度个人访问令牌，授予模板仓库和生成仓库的 contents 与 pull requests 写入权限，然后把它保存为 `TEMPLATE_SYNC_TOKEN` 密钥。设置脚本会提示输入令牌，但绝不会把它写入 git。没有令牌时，同步拉取请求会卡在必需检查上；管理员绕过仅作为故障排除的备用手段。

## 同步的内容

从模板复制的文件包括：

- GitHub Actions 工作流、脚本和 Lint 配置。
- Lefthook 配置、Dev Container 文件和 EditorConfig。
- Issue 与 Discussion 表单、`labels.yml` 和漏洞报告表单。

被 `.templatesyncignore` 排除的文件包括：

- `README*.md`、`LICENSE`、`CITATION.cff` 和 `.github/FUNDING.yml`。
- `CHANGELOG.md`、`version.txt`、`.release-please-manifest.json`、`release-please-config.json`、`package.json` 和 `package-lock.json`。
- `CONTRIBUTING*.md`、`CODE_OF_CONDUCT*.md`、`SECURITY*.md`、`SUPPORT*.md`、`ACCESSIBILITY*.md` 和 `GOVERNANCE*.md`。
- `docs/src/content/docs/**`、`docs/public/**`、`docs/src/styles/**`、`docs/astro.config.mjs` 和 `docs/package.json`。
- `TEMPLATE_CHECKLIST*`、`.prelude.json` 和 `.github/CODEOWNERS`。
- `assets/brand/**`，以及会被 init 删除且不会继承的 `AGENTS.md`。

## 冲突与手动覆盖

生成的仓库已经替换了占位符并自定义了内容，因此同步可能会与本地修改冲突。请在同步拉取请求中解决冲突，并在检查通过后合并。如果希望修改在后续同步中保留下来，不要只在生成的仓库中编辑被同步的文件。

如果想使用最新的模板变更，可以在工作流中把 `is_sync_to_latest_semver` 设为 false，但要理解未发布的提交稳定性较低。`.prelude.json` 会记录模板来源、模板版本和初始化日期以供参考。

## 首次同步

1. 确认模板仓库至少有一个发布标签。
2. 设置 `TEMPLATE_REPO` 并创建 `TEMPLATE_SYNC_TOKEN` 密钥。
3. 在 Actions 标签页手动运行模板同步工作流。
4. 检查发往 `development` 的拉取请求，解决冲突并在检查通过后合并。

令牌和规则集的详细信息请阅读 [GitHub 设置指南](github-settings/)和 [FAQ](faq/)。
