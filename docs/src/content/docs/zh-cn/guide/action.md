---
title: Action 与 CLI
description: 计划中的 GitHub Action 和命令行渲染器，用于自动更新卡片。
---
GitHub Action 和 CLI 计划在导出与发布之后的自动化阶段实现。本页记录已约定的接口，便于文档和测试一起演进。

## 当前状态

核心渲染器已经以纯 TypeScript 接收卡片文档、数据覆盖、主题覆盖和字体模式。Action 与 CLI 包将包装该渲染器，不依赖 React、Tailwind 或浏览器 API。

## 计划中的 Action 输入

| 输入 | 用途 |
| --- | --- |
| `github-token` | 用于获取个人资料和贡献的令牌 |
| `config` | 项目或卡片配置的路径 |
| `mode` | `direct` 直接提交，`pr` 打开拉取请求 |
| `branch` | 直接更新的目标分支 |
| `commit-message` | 覆盖生成的提交消息 |

## 计划中的命令

```sh
nocturne render --config cards.nocturne.json --out cards
nocturne fetch --user octocat --out snapshot.json
nocturne preview --config cards.nocturne.json
```

## 定时刷新

定时工作流会获取新的快照，用两个主题渲染每张卡片，比较输出并只提交有变化的文件。没有变化时直接退出，不创建提交。

## 相关指南

- [数据与 GitHub](data/)
- [发布与分享](publish/)
- [常见问题](faq/)
