---
title: Action 和 CLI
description: cards 配置和生成的刷新工作流，以及计划中的 GitHub Action 和命令行渲染器。
---
导出和发布对话框已经会生成 `cards.config.json` 和 `.github/workflows/cards.yml`。Action 和 CLI 运行部分将在下一阶段加入，并读取同一份配置。

## 生成的配置

```json
{
  "version": 1,
  "project": "cards.nocturne.json",
  "out": "cards",
  "mode": "pr",
  "base": "development",
  "branch": "feature/cards-update",
  "cards": [
    { "name": "Hero", "slug": "hero", "themes": ["dusk", "paper"], "fonts": "embedded" }
  ]
}
```

`mode` 为 `direct` 或 `pr`。在直接提交模式下 `branch` 为 `null`，Action 提交到 `base`。在拉取请求模式下，它会创建或复用 `branch`，并向 `base` 打开拉取请求。`cards.nocturne.json` 保存卡片和 GitHub 快照。

## 生成的工作流

`.github/workflows/cards.yml` 在每天 06:17 UTC 的定时计划、手动触发以及配置文件或项目文件变化时运行。它使用固定版本的 checkout 操作检出仓库，并以三个输入调用 `vionxmeren/nocturne@v1`：

| 输入 | 用途 |
| --- | --- |
| `config` | `cards.config.json` 的路径 |
| `out` | 渲染后 SVG 文件的输出文件夹 |
| `token` | 直接提交模式使用 `GITHUB_TOKEN`；拉取请求模式使用 `CARDS_TOKEN`，回退到 `GITHUB_TOKEN` |

拉取请求模式请求 contents 和 pull requests 写入权限。直接提交模式只请求 contents 写入权限。

## 计划中的 Action 覆盖输入

| 输入 | 用途 |
| --- | --- |
| `mode` | 可选覆盖 `direct` 或 `pr` |
| `branch` | 可选覆盖目标分支或头分支 |
| `commit-message` | 可选覆盖提交信息 |

## 计划的命令

```sh
nocturne render --config cards.nocturne.json --out cards
nocturne fetch --user octocat --out snapshot.json
nocturne preview --config cards.nocturne.json
```

## 定时刷新

Action 复用编辑器写出的配置。它获取新快照，以两个主题渲染每张卡片，比较输出并只提交变化的文件。没有变化的运行会直接退出而不提交。

## 相关指南

- [发布与分享](publish/)
- [数据与 GitHub](data/)
- [FAQ](faq/)
