---
title: Action 和 CLI
description: 使用 Nocturne GitHub Action 和命令行渲染器，从实时 GitHub 数据刷新卡片，并只提交发生变化的文件。
---
Nocturne Action 和 CLI 渲染与编辑器导出的相同的卡片和配置。Action 按计划运行，获取最新的 GitHub 数据，渲染每个已配置的卡片，并只用一个原子提交写入发生变化的 SVG 文件。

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

## Action 输入

| 输入 | 用途 |
| --- | --- |
| `config` | `cards.config.json` 的路径（默认 `cards.config.json`） |
| `out` | 可选的输出文件夹覆盖值；默认为配置中的 `out` |
| `token` | 用于获取个人资料数据并提交文件的令牌。必填。 |
| `mode` | 可选的 `direct` 或 `pr` 覆盖值 |
| `base` | 可选的基础分支或目标分支覆盖值 |
| `branch` | 可选的拉取请求分支覆盖值 |
| `commit-message` | 可选的提交信息覆盖值；默认 `chore(cards): refresh cards [skip ci]` |
| `repository` | 可选的 `owner/name` 覆盖值；默认为 `GITHUB_REPOSITORY` |

输出包括 `changed`、`files`（逗号分隔的变更路径）、`commit-sha`、`pr-url`、`pr-number` 和 `branch`。没有变化的运行不会创建提交，并把 `changed` 设为 `false`。

## 生成的工作流

`.github/workflows/cards.yml` 每天 06:17 UTC 运行，也支持手动触发以及在配置文件或项目文件变化时运行。

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
- uses: vionxmeren/nocturne@v1
  with:
    config: cards.config.json
    out: cards
    token: ${{ secrets.CARDS_TOKEN || secrets.GITHUB_TOKEN }}
```

拉取请求模式请求 contents 和 pull requests 写入权限。直接提交模式只请求 contents 写入权限。对于受保护的仓库，请添加 `CARDS_TOKEN` 细粒度个人访问令牌，以便在拉取请求上运行检查。Nocturne 绝不启用自动合并；由维护者合并拉取请求。要求完整提交 SHA 固定的仓库可以从检出目录运行 `./action`，或把 Action 固定到某个提交 SHA。

## 提交模式

直接提交模式创建一个包含所有变更文件的提交，并以快进方式更新目标分支。拉取请求模式在新提交处创建分支或更新现有分支，然后打开或复用已打开的拉取请求。已经与目标分支一致的文件保持不变；没有变化的运行不会创建提交、分支或拉取请求。

## CLI

先用 `npm run cli:build` 构建一次工作区 CLI，然后从工作区 bin 或 `node packages/cli/dist/bin.js` 运行 `nocturne`。

```sh
nocturne render --config cards.config.json
nocturne render --offline --check
nocturne fetch --user octocat --out snapshot.json
nocturne preview --config cards.config.json --port 4173
```

`render` 默认获取最新的 GitHub 数据，并只写入发生变化的文件。传入 `--token` 或设置 `GITHUB_TOKEN` 可获取贡献日历。`--offline` 使用项目快照渲染，`--data snapshot.json` 读取保存的快照，`--out` 覆盖输出文件夹，`--check` 在文件缺失或过时时以状态 1 退出，`--json` 输出机器可读的摘要。`fetch` 保存快照，省略 `--out` 时打印快照。`preview` 在本地页面以 Dusk 和 Paper 提供渲染后的卡片，并接受相同的获取参数。

## 定时刷新

Action 复用编辑器写出的配置。它获取新快照，以所选主题和配置的字体模式渲染每张卡片，将 blob 哈希与目标分支比较，并只写入发生变化的文件。没有变化的运行会直接退出而不提交。

## 相关指南

- [发布与分享](publish/)
- [数据与 GitHub](data/)
- [FAQ](faq/)
