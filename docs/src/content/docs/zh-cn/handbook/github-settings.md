---
title: GitHub 设置
description: 仓库设置、规则集、Pages 部署、Cloudflare 预览、分析和安全功能。
---

本指南介绍 `npm run setup:github` 尝试应用的 GitHub 仓库设置，以及在仪表板中仍需手动完成的步骤。

## 仓库基本设置

- 把描述和网站 URL 设置为 `https://vionxmeren.github.io/nocturne/`。
- 添加 `github-template`、`repository-template`、`community-health`、`issue-forms`、`github-actions`、`release-please`、`astro-starlight`、`documentation`、`i18n`、`conventional-commits` 和 `prelude` 等主题标签。
- 开启 Issues、Discussions 和 Projects，关闭 Wiki。
- **Template repository** 只在 Prelude 自身上开启。生成的仓库保持关闭。
- 把拉取请求创建策略设置为 **collaborators only**（`pull_request_creation_policy: collaborators_only`）。只有协作者可以创建拉取请求。没有访问权限的用户可使用[协作者访问申请表单](https://github.com/vionxmeren/nocturne/issues/new?template=collaborator_access.yml)申请访问；维护者会授予所需的最低权限。
- 把 `assets/brand/export/social-preview.png`（1280 x 640，小于 1 MB）上传为社交预览图片。

## 合并与分支

- 把 `production` 设为默认分支，并把 `development` 保留为长期集成分支。不要创建 `main`。
- 只允许压缩合并，关闭合并提交和变基合并，开启自动删除头分支（`protect-production` 和 `protect-development` 规则集限制删除），开启自动合并（维护者可以在单个拉取请求上启用；模板不附带自动合并工作流），并启用分支更新建议。
- 把默认压缩提交信息设置为 **Pull request title and commit details**（`squash_merge_commit_title: PR_TITLE` 和 `squash_merge_commit_message: COMMIT_MESSAGES`）。
- 保护两个长期分支，让修改只能通过拉取请求进入。分支流程请阅读[贡献指南](../contributing/)。

## 拉取请求限制

公开仓库可能会收到反复出现的低质量拉取请求。只有协作者可以创建拉取请求，因此此限制适用于能创建拉取请求但没有写权限的协作者。请在 **Settings → Moderation options → Interaction limits → Pull request limits** 中设置：

| 设置 | 值 |
| --- | --- |
| 限制没有写权限的用户创建开放中的拉取请求 | 开启 |
| 每位用户的开放拉取请求上限 | 5 |
| 将草稿拉取请求计入上限 | 开启 |
| 根据账户年龄豁免用户 | 关闭（最少 30 天） |
| 根据已合并的拉取请求豁免用户 | 开启，此仓库中至少 10 个已合并拉取请求 |

此限制仅适用于没有写权限的用户。维护者和协作者不受影响。默认保持豁免列表为空，将值得信赖的外部贡献者加入豁免列表，而不是授予写权限；该列表最多支持 100 位用户。对于组织拥有的仓库，仓库级别的拉取请求限制设置会覆盖组织设置。

这与临时交互限制不同，后者会在一段时间内限制评论、Issue 和拉取请求。

`npm run setup:github` 会通过 REST API（`GET` 和 `PATCH /repos/{owner}/{repo}/interaction-limits/pulls/creation-cap`）应用创建上限。基于账户年龄和已合并拉取请求的豁免规则及绕过列表只能在界面中配置。

## 发布

在 **Settings → General → Releases** 中开启 **Enable release immutability**。

发布发布记录后，其 Git 标签和发布资源无法修改或删除。发布标题、说明、预发布状态和最新发布标记仍可更改。删除不可变发布后可以删除其标签，但该标签名称无法再次使用。

不可变发布还会生成发布证明，记录标签、提交 SHA 和资源。需要附加资源时，请先把发布保存为草稿，然后再发布。

也可以通过 `PUT /repos/{owner}/{repo}/immutable-releases` 开启发布不可变性，`npm run setup:github` 会开启它。

## 提交、归档、推送和 Issue

在 **Settings → General** 的 Commits、Archives、Pushes 和 Issues 部分设置以下选项：

| 设置 | 值 |
| --- | --- |
| 要求贡献者在基于网页的提交上签署 | 开启 |
| 允许对单个提交发表评论 | 关闭 |
| 在归档中包含 Git LFS 对象 | 关闭 |
| 限制单次推送中可以更新的分支和标签数量 | 关闭（公开预览） |
| 合并已链接的拉取请求时自动关闭 Issue | 开启 |

基于网页的提交签署要求贡献者对通过 GitHub 网页界面创建的提交确认 Developer Certificate of Origin（DCO）；本地提交仍需要单独签署。关闭提交评论会隐藏提交上的评论表单，但不会删除已有评论。除非项目使用 Git LFS，否则保持归档不包含 Git LFS 对象，因为下载归档会计入带宽用量。默认关闭单次推送的分支和标签限制：该功能处于公开预览，会阻止 `git push --mirror`，并拒绝更新超过所设上限的分支或标签的推送。开启自动关闭后，合并链接的拉取请求会让对应 Issue 自动关闭。

`npm run setup:github` 会通过 REST API 设置 `web_commit_signoff_required`。此表中的其他选项在仓库设置界面中配置。

## Actions 权限

在 **Settings → Actions → General → Actions permissions** 中选择可以运行的 Action 和可重用工作流：

| 设置 | 值 |
| --- | --- |
| Actions 权限 | 允许 `vionxmeren` 和非 `vionxmeren` 的 Actions 和可重用工作流 |
| 要求 Actions 固定到完整长度的提交 SHA | 开启 |

启用 **Allow actions created by GitHub**，可选允许已验证创建者，并把工作流使用的固定第三方 Action 加入列表：`amannn/action-semantic-pull-request@*`、`AndreasAugustin/actions-template-sync@*`、`crate-ci/typos@*`、`crazy-max/ghaction-github-labeler@*`、`googleapis/release-please-action@*`、`ibiqlik/action-yamllint@*`、`lycheeverse/lychee-action@*`、`ossf/scorecard-action@*`、`pnpm/action-setup@*`、`raven-actions/actionlint@*`、`withastro/action@*` 和 `zizmorcore/zizmor-action@*`。`pnpm/action-setup` 由 `withastro/action` 在内部使用。

仅所有者选项会阻止其他所有者的所有 Action，包括 `actions/checkout` 等 GitHub 编写的 Action。Prelude 的工作流会调用固定的外部 Action，因此必须把它们加入所选允许列表，检查才能运行。

完整长度 SHA 固定适用于所有 Action，包括所有者和 GitHub 编写的 Action。可重用工作流仍然可以通过标签引用。

`npm run setup:github` 会通过 `PUT /repos/{owner}/{repo}/actions/permissions` 和 `PUT /repos/{owner}/{repo}/actions/permissions/selected-actions` 应用这些设置。

## GitHub Copilot

在 **Settings → Copilot** 中配置 Copilot 代码审查、云代理、安全检查、自动化和 Dreaming。

### 代码审查

| 设置 | 值 |
| --- | --- |
| 审查工作量级别 | Adaptive |
| 最大审查工作量 | Balanced |
| 允许 Copilot 在审查拉取请求时使用 MCP 工具 | 开启 |
| 搜索公开仓库（预览） | 开启 |
| 按严重程度筛选评论 | 显示所有评论 |
| 使用自定义指令 | 开启 |

### 安全与批准

| 设置 | 值 |
| --- | --- |
| Secret Protection AI 扫描 | 开启 |
| 许可证合规 | 开启 |
| 依赖项漏洞 | 开启 |
| 允许 Copilot 批准拉取请求 | 开启 |
| 将批准限制到特定文件路径 | 留空（任意文件） |

将批准路径列表留空会让 Copilot 可以批准修改任意文件的拉取请求。若要限制批准范围，请每行输入一个文件 glob，最多 15 个。Secret Protection AI 扫描和许可证合规扫描会消耗 AI 积分。

### 沙盒、策略、自动化和验证

| 设置 | 值 |
| --- | --- |
| 沙盒大小 | Small（S） |
| 要求工作流运行获得批准 | 开启 |
| 允许自动化 | 开启 |
| 允许共享自动化 | 关闭 |
| 触发自动化需要写权限 | 开启 |
| 仅允许自动化更新触发它的资源 | 关闭 |
| 自动化拉取请求上的工作流需要批准 | 开启 |
| CodeQL 代码扫描 | 开启 |
| Copilot 代码审查 | 开启 |
| 密钥扫描 | 开启 |
| 依赖项漏洞检查 | 开启 |

### Dreaming

除非使用预算受限的套餐，否则建议开启 Dreaming。它需要 Copilot Pro、Pro+ 或 Max 套餐，因此在 Copilot Free 或预算套餐上请保持关闭。

Dreaming 在后台运行，用于改进 Copilot 在后续编码会话和代码审查中使用的记忆和指导。记忆完全由系统管理，Dreaming 会自动应用记忆更改，无需拉取请求或手动批准。仓库技能和自定义指令通过拉取请求管理，Dreaming 会提出文件更改供审查。Dreaming 仅在仓库 Memory 及其他所需策略和功能已启用时运行；基于会话的 Dreams 还需要上传会话。

## 规则集

| 规则集 | 目标 | 主要规则 |
| --- | --- | --- |
| `protect-production` | `production` | 限制删除、阻止强制推送、要求线性历史、签名提交、最新分支、带讨论解决的拉取请求以及必需状态检查 |
| `protect-development` | `development` | 与 `protect-production` 相同的规则，应用于 `development` |
| `protect-tags` | 匹配 `v*` 的标签 | 限制删除并阻止强制推送 |

在只有一位维护者时，两个分支规则集都从 **必需批准数 0** 开始。第二位维护者加入后，把必需批准数提高到 1，启用 Code Owners 评审，并确认 Dependabot 批准绕过。保持过期批准失效开启。管理员绕过只作为紧急情况下的备用手段。

第一次 CI 运行创建检查后，可能还需要再运行一次设置来补全必需检查名称。

## Issue 的智能体建议

在 **Settings → Planning → Agent suggestions for issues** 中，智能体会分析收到的 Issue，并推荐标签、优先级、负责人和其他元数据。自动化级别决定智能体应用更改的控制程度：

| 自动化级别 | 值 |
| --- | --- |
| Full automation | 开启 |

Full automation 会自动应用所有更改，仅在被标记为不确定的更改时才暂缓。Full control 会把所有建议保留供审查，Cautious 只会自动应用高置信度的更改（默认值），Balanced 会自动应用常规、明确的更改，并把任何有歧义的更改保留供审查。

被保留的建议会出现在 Issue 的审批面板中，可逐个或全部接受或拒绝。使用 `has:suggestions` 搜索可找到待处理建议的 Issue。

`npm run setup:github` 目前尚未设置此项。

## 安全功能

- 开启非公开漏洞报告、Dependabot 警报、Dependabot 安全更新、依赖关系图、密钥扫描和推送保护。
- 把 Actions 默认令牌权限设置为只读，并要求首次贡献者获得批准。
- 开启允许 GitHub Actions 创建和批准拉取请求（`can_approve_pull_request_reviews`），让基于令牌的工作流（如 release-please 和模板同步）可以打开拉取请求。默认令牌权限仍为只读，工作流按作业显式声明权限。
- 依赖审查在拉取请求上阻止高严重度和严重漏洞，中低严重度的发现只报告不失败。
- OpenSSF Scorecard 每周运行并把结果上传到代码扫描。CodeQL 保留在 `.github/workflows-optional/` 中，直到项目加入真正的代码。
- 在 CI 中运行 zizmor 审计工作流，并修复或说明每个发现。

### 非公开漏洞报告

在 **Settings → Security and quality → Advanced Security → Private vulnerability reporting** 中启用非公开漏洞报告，并设置提交要求：

| 设置 | 值 |
| --- | --- |
| 要求分配 CWE | 开启 |
| 每日咨询上限 | 10 |

要求分配 CWE 意味着报告者必须为每份新报告关联至少一个 Common Weakness Enumeration（CWE）。此要求适用于通过网页界面和 REST API 提交的报告，但不适用于维护者创建咨询或编辑现有报告。

每日咨询上限限制仓库每天接受的非公开漏洞报告数量。默认值为每 24 小时 10 份。为保护维护者免受垃圾信息和滥用，GitHub 还限制每位报告者在非受信任报告者的仓库中每 24 小时最多提交 25 份，单个仓库每 24 小时最多提交 5 份。

### 受信任报告者

添加受信任报告者后，他们向本仓库提交的报告将豁免于报告限制。受信任报告者提交的报告不会计入仓库限制，也不会计入其全局报告限制；他们向其他仓库提交的报告仍受那些仓库限制的约束。

添加受信任报告者的方法：

1. 打开 **Settings → Security and quality → Advanced Security → Private vulnerability reporting**。
2. 在 **Trusted reporters** 下的 **Find a trusted reporter** 中按用户名搜索研究者。
3. 选择结果并点击 **Add trusted reporter**。

仅添加您信任且有有用报告记录的人员，并先获得维护者批准。本仓库默认保持列表为空。受信任报告者状态仅对本仓库有效，不会授予写权限或任何其他仓库权限。

`npm run setup:github` 会启用非公开漏洞报告，但不会设置 CWE 要求、每日咨询上限或受信任报告者。请在仓库设置界面中配置这些选项。

## Pages 与文档部署

GitHub Pages 通过 `deploy-site` 工作流构建，并通过 `github-pages` 环境发布 `web/dist`。把 **Pages → Source** 设置为 **GitHub Actions**。站点通过以下 URL 提供：

- 英语：`https://vionxmeren.github.io/nocturne/` 和 `https://vionxmeren.github.io/nocturne/docs/`
- 日语：`https://vionxmeren.github.io/nocturne/ja/` 和 `https://vionxmeren.github.io/nocturne/docs/ja/`
- 简体中文：`https://vionxmeren.github.io/nocturne/zh-cn/` 和 `https://vionxmeren.github.io/nocturne/docs/zh-cn/`

在 Actions 中，站点和基础路径来自 `GITHUB_REPOSITORY`；在本地未初始化的构建中来自占位符。自定义域名是可选的：添加 `docs/public/CNAME`，在 `web/astro.config.mjs` 和 `docs/astro.config.mjs` 中把 `site` 设置为域名，并移除 `base`。

## Cloudflare Pages 预览

Cloudflare Pages 是可选的，默认关闭。仅当需要为每个拉取请求构建预览时，才通过 Git 集成连接仓库。使用根目录 `/`、构建命令 `npm run site:build`、输出目录 `web/dist` 和 Node 24。两个 Astro 配置都会检测 `CF_PAGES_URL`，并从根路径提供落地页和文档。GitHub Pages 仍然是正式站点，移除该集成不会影响仓库文件。预览部署是 Cloudflare 域名下的公开 URL，Cloudflare 会根据其隐私政策处理其请求日志。

## Cloudflare Web Analytics

Cloudflare Web Analytics 是可选的、默认关闭且不使用 Cookie。仅在需要分析时创建 Web Analytics 站点，并把公开站点令牌设置为构建变量 `PUBLIC_CF_ANALYTICS_TOKEN`。该令牌是公开站点令牌，不是密钥。本仓库保持不设置该变量。

设置该变量后，文档构建会使用以下确切的脚本 URL 和结构，把信标添加到 Starlight 的 `head` 中：

```html
<script
  type="module"
  src="https://static.cloudflareinsights.com/beacon.min.js"
  data-cf-beacon='{"token": "YOUR_SITE_TOKEN"}'
></script>
```

未设置该变量时，不会输出信标脚本，因此本地开发、分支仓库以及没有该变量的拉取请求构建不会发送任何数据。如果希望这些构建也启用分析，请在 GitHub Actions 变量或 Cloudflare Pages 环境变量中设置同一个变量。

隐私影响：启用后，文档页面会加载来自 `https://static.cloudflareinsights.com/beacon.min.js` 的第三方脚本，并向 Cloudflare 发送页面浏览遥测数据。Cloudflare 会接收页面 URL、来源站点、浏览器和设备信息以及根据请求得出的粗略地区等请求元数据，而且 Web Analytics 不使用 Cookie 或本地存储。Nocturne 不会发送卡片数据、编辑器内容、令牌或表单输入。移除该变量并重新构建后，信标就会停止发送。

Content Security Policy：GitHub Pages 站点不发送站点级 Content Security Policy，OAuth 代理的策略仅适用于其自身的结果页面。如果通过代理或托管平台添加策略，请在设置分析变量时允许 `script-src https://static.cloudflareinsights.com` 和 `connect-src https://cloudflareinsights.com`。无论变量未设置（默认）还是已设置，`npm run site:build` 都能成功；令牌只会渲染到生成的信标标签中。

## 自动设置

`npm run setup:github` 会尝试设置仓库描述、功能、合并设置、安全功能、拉取请求创建上限、Actions 权限、发布不可变性、Pages 来源、规则集、Discussions 分类、标签、变量、密钥提示，并尽力创建 Projects v2 看板。请查看其 dry-run 输出和打印出的手动缺口。常见问题请阅读[自定义指南](customize/)和 [FAQ](faq/)。
