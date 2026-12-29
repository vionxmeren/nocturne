---
title: 数据与 GitHub
description: Nocturne 如何加载和缓存 GitHub 快照，并保护令牌隐私。
---
卡片从 GitHub 快照渲染。快照是一个普通 JSON 对象，包含用户、仓库、汇总、语言占比和贡献日历。模板把字段绑定到快照，字段缺失时回退到字面量值。

## 快照结构

```json
{
  "user": { "login": "octocat", "name": "Mona Lisa", "bio": "Builder" },
  "repos": [{ "name": "hello-world", "language": "TypeScript", "stars": 42 }],
  "totals": { "stars": 42, "forks": 3, "followers": 12, "publicRepos": 1 },
  "languages": [{ "name": "TypeScript", "pct": 100 }],
  "contributions": { "total": 120, "activeDays": 60, "days": [] }
}
```

## 入门流程

从项目菜单打开 **从入门档案开始**，或从落地页进入编辑器。输入用户名，可选添加令牌，检查加载的个人资料。然后选择模板、主题、卡片集、密度和种子并创建项目。生成的卡片会拆分显示姓名，让最后一个词保留斜体强调；编辑风格模板会把个人简介用作引用文字。

没有令牌时，公开个人资料和仓库从 GitHub REST API 加载，贡献活动使用示例数据。对话框会提示当前显示的是示例贡献。

## 令牌与隐私

个人访问令牌是可选的。它用于 GraphQL 贡献日历，并提高 API 速率限制。令牌保存在内存中，只有打开 **在此标签页保留令牌** 时才会写入 sessionStorage。它绝不会写入 localStorage、项目文件或网络缓存。

## 缓存与回退

快照以 `nocturne.github.cache.v1` 为键缓存在 localStorage 中六小时。新的缓存会直接使用，不发网络请求。如果无法连接 GitHub 但有过期缓存，会显示缓存档案并附带提示。如果没有任何缓存，对话框会提供示例数据，保证编辑器仍可使用。

## 数据绑定

绑定使用点号路径，例如 `github.user.location`、`github.repos.0.stars` 或 `github.contributions.currentStreak`。在检查器中编辑字面量值和绑定路径。在新项目中更改快照会更新所有卡片上的绑定图层。

## 相关指南

- [区块](blocks/)
- [编辑器](editor/)
- [常见问题](faq/)
