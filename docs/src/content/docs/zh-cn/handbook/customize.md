---
title: 自定义
description: 占位符、npm run init 的标志和提示、重置发布状态、setup:github 以及模板检查清单。
---

`npm run init` 会把基于 Prelude 生成的仓库个性化。它会替换占位符、移除 template-only 块、重置发布状态，并为第一次推送做好准备。

## 占位符

| 占位符 | 含义 | 示例 |
| --- | --- | --- |
| `nocturne` | kebab-case 仓库名和包名 | `acme-widget` |
| `Nocturne` | 供人阅读的项目标题 | `Acme Widget` |
| `vionxmeren` | GitHub 用户或组织 | `octocat` |
| `Procedural profile-card studio: design and export animated SVG GitHub cards.` | 一行项目描述 | `A tiny widget toolkit.` |
| `xeivia@proton.me` | 政策和安全文件使用的联系邮箱 | `maintainer@example.com` |
| `2026` | 版权年份 | `2026` |
| `vionxmeren/prelude` | `owner/name` 形式的模板来源 | `octocat/prelude` |

占位符永远不会改名。脚本会在文本文件中替换它们，如果还残留 `{{UPPER_SNAKE}}` 标记就会报错停止。

## 运行 init

运行 `npm run init` 进入交互式提示。脚本化设置时可以传入标志：

```sh
npm run init
npm run init -- --name acme-widget --title "Acme Widget" --owner octocat --description "A tiny widget toolkit." --email maintainer@example.com --year 2026
```

- `--name`、`--title`、`--owner`、`--description`、`--email`、`--year` 和 `--template-repo` 无需提示即可提供值。
- `--dry-run` 只打印计划中的修改，不写入文件。
- `--yes` 跳过确认提示，并且需要通过标志提供所需的值。
- `--strip-handbook` 删除三种语言的手册页面和侧边栏分组。
- `--setup-github` 在初始化后运行 GitHub 设置步骤。
- `--force` 允许在已初始化的项目上再次运行。

没有 `--force` 时，脚本不会覆盖已经初始化的项目。

## init 会修改什么

- 在源代码、文档、配置和工作流文件中替换占位符标记。
- 删除 `prelude:template-only` 块，并解开 `prelude:generated-only` 注释块。
- 把 `CHANGELOG.md`、`.release-please-manifest.json` 和 `version.txt` 重置为干净的 `0.0.0` 状态。
- 把根包名改写为项目名，把文档包名改写为 `<name>-docs`。
- 删除 `AGENTS.md`，并在要求时删除手册。保留 `package-lock.json`，并改写其中的根包名和文档包名，使可选的平台绑定在所有操作系统上得以保留。
- 把模板来源、模板版本、初始化日期和项目值写入 `.prelude.json`。
- 扫描残留的占位符，发现任何残留就以错误退出。

运行 init 后请执行 `npm install`，更新保留的锁文件以匹配新的包名。

## GitHub 设置

`npm run setup:github` 使用 GitHub CLI 配置仓库设置。默认只打印计划，只有传入 `--yes` 才会修改设置。脚本可以重复运行且结果一致，对于无法自动完成的步骤会打印手动替代方案，例如上传社交预览、设置 Cloudflare 和创建细粒度令牌。

```sh
npm run setup:github -- --dry-run
npm run setup:github -- --yes
```

## 模板检查清单

[TEMPLATE_CHECKLIST.md](https://github.com/vionxmeren/nocturne/blob/production/TEMPLATE_CHECKLIST.md) 列出了剩余的手动步骤：分支、仓库基本设置、Discussions、标签、规则集、安全、Actions 与 Pages、令牌、文档附加项、项目看板和收尾清理。请结合 [GitHub 设置指南](github-settings/)和[模板同步指南](template-sync/)一起阅读，并将检查清单保留作为设置参考。设置完成后删除 `plan.md`。
