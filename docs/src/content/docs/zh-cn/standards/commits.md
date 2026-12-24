---
title: 提交规范
description: Conventional Commits 格式、允许的类型和范围、拉取请求标题以及发布映射。
---

每个提交和拉取请求标题都遵循 [Conventional Commits](https://www.conventionalcommits.org/)。格式为 `type(scope): summary`。

## 格式

- `type` 必填，从下方允许的列表中选择。
- `scope` 可选，表示发生变化的领域。
- `summary` 必填，使用祈使语气，冒号后小写，末尾不加句号。
- 整个标题行保持在 72 个字符以内。
- 破坏性变更在类型或范围后加 `!`，或者添加 `BREAKING CHANGE:` 脚注。

```text
feat(docs): add project board handbook page
fix(ci): pin lychee action commit
feat(api)!: rename the public endpoint
```

## 类型

| 类型 | 目的 |
| --- | --- |
| `feat` | 新的用户可见功能 |
| `fix` | 缺陷修复 |
| `docs` | 文档修改 |
| `style` | 不改变行为的格式或空白修改 |
| `refactor` | 不添加功能或修复的代码重构 |
| `perf` | 性能改进 |
| `test` | 测试和测试数据 |
| `build` | 构建系统或依赖打包修改 |
| `ci` | CI 配置和工作流 |
| `chore` | 不属于其他类型的维护工作 |
| `revert` | 撤销先前的提交 |
| `i18n` | 翻译和国际化修改 |
| `a11y` | 无障碍改进 |

## 范围

范围有文档说明，但不强制执行。合适时使用以下之一：

- `docs`
- `i18n`
- `ci`
- `templates`
- `labels`
- `scripts`
- `deps`
- `brand`
- `release`

修改涉及多个领域或没有合适的范围时，可以省略范围。

## 拉取请求标题

拉取请求标题使用相同格式，因为压缩合并会让标题成为 `production` 和 `development` 上的提交主题。CI 只使用 [`amannn/action-semantic-pull-request`](https://github.com/amannn/action-semantic-pull-request) 检查拉取请求标题。分支上的提交对人类贡献者没有格式限制，但遵循 Conventional Commits 能让历史更易读。

## 破坏性变更

简短说明时在类型或范围后加 `!`，需要较长解释时添加 `BREAKING CHANGE:` 脚注：

```text
feat(docs)!: restructure the handbook sidebar

BREAKING CHANGE: handbook page paths moved under /handbook/.
```

## 发布映射

[release-please](https://github.com/googleapis/release-please) 读取 Conventional Commits 并映射到版本更新：

- `fix` 产生补丁发布。
- `feat` 产生次版本发布。
- `!` 或 `BREAKING CHANGE:` 脚注产生主版本发布。
- 其他类型不会单独触发发布。

在 1.0.0 之前，破坏性变更会提升次版本号，这是 release-please 的默认行为。完整发布流程请阅读[版本管理标准](versioning/)。
