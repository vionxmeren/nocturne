---
title: Markdown 与文件
description: Markdown 规则、命名、前置元数据、链接、图片、占位符和 template-only 块。
---

这些规则让整个仓库中的正文、配置和翻译保持一致。

## 文件与编码

- 使用 UTF-8、LF 换行和文件末尾换行。`.editorconfig` 会强制执行这些设置。
- 文档、脚本、资源和图片使用小写 kebab-case 名称。图片名称要能说明内容。
- 根目录健康文件使用 GitHub 期望的 UPPER_SNAKE 名称，例如 `CONTRIBUTING.md`。
- 根目录翻译文件添加 `.ja.md` 或 `.zh-CN.md` 后缀。
- 不要提交密钥、令牌、私人邮箱或个人数据。改用文档中规定的占位符。

## Markdown 规则

- 使用 `##` 形式的 ATX 标题。每个根文档只保留一个 H1，并且不要跳过标题层级。
- 每个围栏代码块都要指定语言。
- 保持表格竖线和列对齐一致。
- 除了 Markdown 强制换行外，不要留下行尾空格。
- 允许使用 `<picture>` 和 `<details>`，避免其他原始 HTML。
- 打开拉取请求前检查 Markdown 和 MDX 文件：

```sh
npm run lint:md
```

## 前置元数据

每个文档页面都以包含 `title` 和 `description` 的 YAML 前置元数据开头。`sidebar.order`、`sidebar.label` 等可选键必须在所有语言之间一致。不要翻译前置元数据的键名。

```yaml
---
title: Getting started
description: Install the project and run the docs site locally.
sidebar:
  order: 2
---
```

## 链接与图片

- 文档站点内的页面使用相对链接，以保留访问者的语言和仓库基础路径。
- 使用占位符 URL 链接到根目录仓库文件，例如 `https://github.com/{{OWNER}}/{{PROJECT_NAME}}/blob/production/CONTRIBUTING.md`。
- 当相对链接或占位符能解决问题时，不要把仓库所有者或名称写死。
- 使用描述性的链接文本，不要写“点击这里”之类的短语。
- 为每个有信息量的图片提供三种语言的替代文本。装饰性图片使用空替代文本。

## 占位符与 template-only 块

占位符使用 `{{UPPER_SNAKE}}` 标记，永远不要改名：

- `{{PROJECT_NAME}}` 表示 kebab-case 仓库名和包名。
- `{{PROJECT_TITLE}}` 表示供人阅读的标题。
- `{{OWNER}}` 表示 GitHub 用户或组织。
- `{{DESCRIPTION}}` 表示一行描述。
- `{{EMAIL}}` 表示联系邮箱。
- `{{YEAR}}` 表示版权年份。
- `{{TEMPLATE_REPO}}` 表示 `owner/prelude` 形式的模板来源。

每种翻译都保留相同的占位符标记。template-only 块由成对的标记包裹，并由 `npm run init` 移除：

```text
<!-- prelude:template-only:start -->
Content shown only in the Prelude template.
<!-- prelude:template-only:end -->
```

反向的 generated-only 注释块会在 `npm run init` 解开注释之前，把占位符徽章隐藏在 Prelude 自己的 README 中。完整替换规则请阅读[翻译工作流](../translations/)和[自定义指南](../handbook/customize/)。
