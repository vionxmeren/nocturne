---
title: 项目看板
description: Projects v2 的字段、视图、内置工作流、标签和分拣流程。
---

项目看板是名为 `{{PROJECT_TITLE}} Roadmap` 的公开 GitHub Projects v2 看板。项目状态不存储在 git 中，因此设置脚本会尽力创建项目和字段，而视图和工作流需要在 GitHub 界面中配置。

## 项目设置

1. 打开仓库的 **Projects** 标签页并创建一个公开项目。
2. 把项目链接到仓库，并命名为 `{{PROJECT_TITLE}} Roadmap`。
3. 创建下面描述的字段和视图。设置脚本可能会自动创建项目、基本字段和仓库链接。
4. 在项目设置中配置内置工作流。
5. 如有需要，在 README 或侧边栏中添加看板链接。

当前界面的详细信息请阅读 GitHub 文档[使用项目进行规划和跟踪](https://docs.github.com/issues/planning-and-tracking-with-projects)。

## 字段

| 字段 | 类型 | 值 |
| --- | --- | --- |
| Status | 内置单选 | `Backlog`、`Ready`、`In Progress`、`In Review`、`Done` |
| Priority | 自定义单选 | `P1 - High`、`P2 - Medium`、`P3 - Low` |
| Size | 自定义单选 | `S`、`M`、`L` |
| Iteration | 自定义迭代 | 两周周期，共 6 次迭代 |

## 视图

| 视图 | 布局和筛选 | 用途 |
| --- | --- | --- |
| Board | 按 Status 分组；卡片字段为 Priority、Size 和关联的拉取请求 | 日常工作进展 |
| Triage | 按 `is:issue is:open label:status/triage` 筛选的表格；列为标签、Priority、Size、Created 和 Repository | 分拣新议题 |
| Roadmap | 按 Iteration 或 Milestone 的路线图布局，按 Priority 切分 | 规划后续发布 |
| Table | 所有项目按 Priority 分组，包含 Type 标签、Status、Priority、Size、Milestone 和关联的拉取请求列 | 完整待办事项检查 |
| My items | 按 `assignee:@me` 筛选 | 个人工作队列 |

## 内置工作流

- 自动添加仓库中的议题和拉取请求。
- 项目关闭时把 Status 设为 `Done`。
- 拉取请求合并时把 Status 设为 `Done`。
- 自动归档关闭超过两周的项目。

配置时请在当前 GitHub 界面中核对实际的工作流名称。

## 标签、状态与里程碑

看板列由 Project 的 Status 决定。`status/triage`、`status/needs-info`、`status/blocked` 和 `status/stale` 标签是分拣和阻塞状态的可见标记，不是看板列。里程碑是可选的发布分组，例如 `v0.x` 和 `v1.0.0`；它们用于 Roadmap 和 Table 视图，不与 release-please 标签同步。

## 分拣流程

```text
new issue -> type/* + status/triage -> Backlog -> Ready -> In Progress -> In Review -> Done
```

1. 新的议题表单会添加 `type/*` 标签和 `status/triage`。
2. 看板工作流会把议题作为 `Backlog` 添加到项目中。
3. 维护者设置 Priority 和 Size，把项目移到 `Ready`，并移除 `status/triage`。
4. 工作排期后添加迭代。使用 `status/needs-info` 或 `status/blocked` 暂停工作。
5. 完成后关闭议题；关闭工作流会把 Status 设为 `Done`。
