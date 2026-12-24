---
title: 版本管理
description: 语义化版本、基于提交的版本更新、标签、更新日志以及 1.0 之前的规则。
---

发布遵循[语义化版本](https://semver.org/)，格式为 `MAJOR.MINOR.PATCH`，标签格式为 `vX.Y.Z`。

## 语义化版本

- 有破坏性变更时提升 `MAJOR`。
- 以向后兼容方式添加功能时提升 `MINOR`。
- 向后兼容的缺陷修复提升 `PATCH`。

发布清单从 `0.0.0` 开始，第一个发布拉取请求会把它提升到 `0.1.0`。生成的仓库会重置清单、更新日志和版本文件，让发布历史从干净状态开始。

## 由提交决定的版本更新

[release-please](https://github.com/googleapis/release-please) 读取 Conventional Commits 并决定下一个版本：

| 提交 | 版本更新 |
| --- | --- |
| `fix` | 补丁 |
| `feat` | 次版本 |
| `!` 或 `BREAKING CHANGE:` 脚注 | 主版本 |
| `docs`、`chore`、`ci`、`build`、`refactor`、`style`、`test`、`revert`、`i18n`、`a11y` | 不单独触发发布 |

## 发布流程

```text
feature/* -> development -> release PR -> production
release-please PR on production -> tag vX.Y.Z + GitHub Release
hotfix/* -> production -> back-merge PR -> development
```

1. 功能拉取请求合并到 `development`。
2. 当 `development` 准备就绪时，维护者从 `development` 向 `production` 打开发布拉取请求并压缩合并。
3. 发布拉取请求合并后，release-please 在 `production` 上打开包含版本更新和更新日志的发布拉取请求。
4. 合并 release-please 的拉取请求会创建标签 `vX.Y.Z` 和 GitHub Release。
5. 热修复从 `production` 分支，合并到 `production`，然后从 `production` 向 `development` 打开回合并拉取请求。

## 标签与更新日志

release-please 管理 `CHANGELOG.md`、`version.txt`、标签和 GitHub Releases。更新日志条目和发布说明保持英语。文档中的[发布记录页面](../releases/)在构建时渲染根目录的 `CHANGELOG.md`。

## 1.0 之前的说明

当项目处于 `0.y.z` 时，破坏性变更提升次版本而不是主版本。这是 release-please 的默认行为，既能保持早期发布可用，又不会过早宣称稳定。Prelude 在重要节点打标签：第一个可用的模板为 `v0.1.0`，稳定后为 `v1.0.0`。会触发发布的类型请阅读[提交规范](commits/)。
