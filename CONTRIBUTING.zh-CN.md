[English](CONTRIBUTING.md) · [日本語](CONTRIBUTING.ja.md) · **简体中文**

# 为 {{PROJECT_TITLE}} 做贡献

感谢你抽出时间参与贡献。本指南介绍开发环境设置、分支流程、提交规则、拉取请求流程和翻译工作流。

参与本项目即表示你同意遵守[行为准则](CODE_OF_CONDUCT.zh-CN.md)。如需报告安全问题，请阅读 [SECURITY.zh-CN.md](SECURITY.zh-CN.md)，切勿创建公开 Issue。

## 参与贡献的方式

- 使用错误报告表单报告错误。
- 使用功能请求表单提出功能建议。
- 使用文档与翻译 Issue 表单改进文档和翻译。
- 如果还不能创建拉取请求，使用协作者访问申请表单申请协作者访问权限。
- 协助分类 Issue、审查拉取请求，或在 Discussion 中回答问题。
- 如果你是项目新成员，可以选择带有 `good first issue` 标签的 Issue。

## 开发环境设置

你需要 Node.js 24 或更高版本以及 Git。GitHub CLI（`gh`）是可选的，仅在运行 `npm run setup:github` 时需要。

```sh
git clone https://github.com/{{OWNER}}/{{PROJECT_NAME}}.git
cd {{PROJECT_NAME}}
npm install
npm run docs:dev
```

文档站点默认运行在 `http://localhost:4321`。除了用于工具和文档的 Node.js 之外，本项目没有其他编程语言运行时。

### 常用脚本

| 命令 | 用途 |
| --- | --- |
| `npm run docs:dev` | 启动 Astro Starlight 开发服务器 |
| `npm run docs:build` | 将文档站点构建到 `docs/dist` |
| `npm run docs:preview` | 预览已构建的文档站点 |
| `npm run lint:md` | 使用 markdownlint-cli2 检查 Markdown 和 MDX 文件 |
| `npm run lint:yaml` | 验证 YAML 文件和工作流 |
| `npm run lint:actions` | 使用 zizmor 审计 GitHub Actions 工作流 |
| `npm run lint:spell` | 使用 typos 检查拼写 |
| `npm run lint:links` | 使用 lychee 检查链接 |
| `npm run lint:i18n` | 检查英语、日语和简体中文之间的翻译一致性 |
| `npm run lighthouse` | 对已构建的文档运行 Lighthouse CI |
| `npm run brand:export` | 渲染品牌 PNG 导出文件并刷新文档中的副本 |
| `npm run test` | 运行脚本的 Node 测试套件 |
| `npm run check` | 运行提交拉取请求前所需的本地检查 |

部分检查命令需要 Dev Container 和 CI 中提供的额外二进制文件。如果本地缺少某个二进制文件，命令会显示安装提示，或者你可以在 Dev Container 中运行检查。

## 分支与发布

本仓库使用四类分支，从不使用 `main`：

| 分支 | 用途 | 拉取请求目标 |
| --- | --- | --- |
| `production` | 默认分支和发布分支。文档从此处部署。切勿直接提交。 | 接收发布和热修复拉取请求 |
| `development` | 集成分支。在此开始功能开发。切勿直接提交。 | 接收功能拉取请求 |
| `feature/<short-slug>` | 用于功能、文档、杂项和修复的短期分支 | `development` |
| `hotfix/<short-slug>` | 用于紧急生产修复的短期分支 | `production` |

- 从最新的 `development` 创建功能分支，或从 `production` 创建热修复分支。
- 使用 `type/short-kebab-summary` 形式的分支名称，其中 `type` 为 `feature` 或 `hotfix`。例如：`feature/link-checker`。
- 已合并的分支会自动删除。不要创建长期存活的分支。
- 当 `development` 可以发布时，维护者会创建从 `development` 到 `production` 的发布拉取请求。
- 热修复合并到 `production` 后，维护者会创建从 `production` 到 `development` 的合并回传拉取请求。
- 只有维护者可以合并拉取请求。请使用压缩合并（squash merge）。

## 提交与拉取请求标题

提交使用 [Conventional Commits](https://www.conventionalcommits.org/)：

`type(scope): summary`

- 允许的 type：`feat`、`fix`、`docs`、`style`、`refactor`、`perf`、`test`、`build`、`ci`、`chore`、`revert`、`i18n`、`a11y`。
- scope 是可选的。常用 scope：`docs`、`i18n`、`ci`、`templates`、`labels`、`scripts`、`deps`、`brand`、`release`。
- summary 使用祈使语气，冒号后为小写，末尾不加句号。标题总长度不超过 72 个字符。
- 破坏性变更在 type 或 scope 后加 `!`，或添加 `BREAKING CHANGE:` 页脚。
- 由于压缩合并会使拉取请求标题成为提交主题，拉取请求标题也使用相同的 Conventional Commits 格式。

示例：

- `feat(docs): add project board guide`
- `fix(ci): pin lychee action commit`
- `docs(i18n): sync Japanese getting started page`
- `chore(deps): bump actions/checkout`

## 拉取请求

只有协作者可以在此仓库创建拉取请求。如果尚未有协作者访问权限，请先提交协作者访问申请 Issue，并说明计划贡献的内容。维护者会授予工作所需的最低权限。

1. 每个拉取请求聚焦于一项完整的变更。
2. 使用拉取请求模板，并填写所有相关部分。
3. 在请求审查之前运行 `npm run check`（文档变更还需运行 `npm run docs:build`）。
4. 对于视觉变更，附上截图或简短录屏；必要时同时提供浅色和深色主题。
5. 在同一个拉取请求中更新翻译。英语是唯一事实来源，日语和简体中文必须与其结构一致。
6. 检查通过后将拉取请求设为可供审查的状态。仅在进行中的工作时使用草稿拉取请求。
7. 不要合并自己的拉取请求。审查后由维护者合并。

### 审查者关注的内容

- 变更解决了所述问题，并保持在范围内。
- 测试、检查和文档已更新。
- 翻译完整且读起来自然。
- 文档或界面变更考虑了无障碍。
- 不包含密钥、令牌或私人数据。

## AI 辅助贡献

在遵守以下规则的前提下，允许将 AI 辅助用于代码、文档和翻译：

- **在拉取请求中披露 AI 辅助**（模板会询问使用的工具以及 AI 辅助的范围），并确认在合并前已由人工审查准确性、许可和语气。
- **你仍需对贡献负责**，包括准确性、许可和自然的语气。不要提交原始的机器输出。
- **翻译必须读起来自然**，并与人工撰写的文本一样通过严格的翻译一致性检查。
- **切勿在提示词或生成结果中包含密钥或私人数据。**

## 翻译

英语是唯一事实来源。每次修改正文都必须在同一个拉取请求中更新日语和简体中文。有关文件命名、术语表和语气规则，请参阅[翻译指南](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/translations/)。

- 根目录健康文件使用 `NAME.md`、`NAME.ja.md` 和 `NAME.zh-CN.md`。
- 文档页面位于 `docs/src/content/docs/` 下，并配有对应的 `ja/` 和 `zh-cn/` 文件夹。
- CI 运行阻断式一致性检查。包含过时或缺失翻译的拉取请求不会合并。

## 文档

文档站点位于 `docs/`，使用 Astro Starlight。

- `npm run docs:dev` 启动本地服务器。
- `npm run docs:build` 将静态站点构建到 `docs/dist`。
- `npm run brand:export` 从 `assets/brand/src` 刷新文档品牌资源。
- 内容规则在 [Markdown 与文件标准](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/markdown-and-files/)中说明。

## 发布流程

- 发布遵循语义化版本控制。
- 当 `development` 准备好后，维护者向 `production` 创建发布拉取请求。请使用 `feat:` 或 `fix:` 等面向用户的 Conventional Commits 标题，以便压缩合并后 release-please 能将其纳入发布。
- 发布拉取请求合并后，release-please 会在 `production` 上创建包含版本提升和变更日志的发布拉取请求。
- 合并 release-please 拉取请求会创建版本标签和 GitHub Release。
- 生成的项目在变更日志和发布说明中以英语显示。请参阅[版本管理标准](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/standards/versioning/)。

## 报告安全问题

请勿为安全问题创建公开 Issue。请通过仓库的 Security 标签页使用 GitHub 非公开漏洞报告，或阅读 [SECURITY.zh-CN.md](SECURITY.zh-CN.md) 了解范围和响应时限。

## 样式规则

- 使用 UTF-8 和 LF 换行符。
- 使用平实、直接的语言。短句和短段落更易阅读和翻译。
- 使用 ATX 标题，每份根文档只有一个 H1，并为每个围栏代码块指定语言。
- 不要为品牌添加颜色、渐变或图库素材。品牌套件是单色且手工编写的 SVG。
- 不要向此模板添加编程语言脚手架。它保持语言无关。

## 许可证

参与贡献即表示你同意你的贡献在 [LICENSE](LICENSE) 中的 MIT 许可证下授权。
