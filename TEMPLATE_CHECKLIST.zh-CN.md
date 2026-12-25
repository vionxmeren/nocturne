[English](TEMPLATE_CHECKLIST.md) · [日本語](TEMPLATE_CHECKLIST.ja.md) · **简体中文**

# 模板检查清单

在 `npm run init` 完成 Nocturne（`vionxmeren/nocturne`）的个性化配置后，请使用本检查清单。它列出 `npm run setup:github` 仍无法自动完成的手动检查。请将 `TEMPLATE_CHECKLIST*.md` 保留作为设置参考；设置完成后删除 `plan.md`。

## 1. 运行 init 和分支

- [ ] 确认 `production` 是默认分支。绝不创建 `main`。
- [ ] 确认 `development` 存在。如果缺失，从 `production` 创建。
- [ ] 从 `development` 创建 `feature/initial-setup` 并在其上工作。不要直接向 `production` 或 `development` 提交。
- [ ] 运行 `npm install`（init 会改写保留的锁文件中的包名），如果尚未运行则执行 `npm run init`，然后再次运行 `npm install`。
- [ ] 运行 `npm run check` 和 `npm run site:build`。
- [ ] 确认本地提交已签名（GPG 或 SSH），并且公钥已上传到 GitHub。两个受保护分支都要求签名提交。

```sh
git switch production
git switch -c development
git push -u origin development
git switch development
git switch -c feature/initial-setup
npm install
npm run init
npm install
npm run check
npm run site:build
```

## 2. 自动设置

- [ ] 运行 `npm run setup:github -- --dry-run`，阅读每条计划中的 API 调用和手动缺口。
- [ ] 运行 `npm run setup:github -- --yes`，确认密钥值从未被打印。
- [ ] 用 `gh auth login` 或 `gh auth refresh -s project` 修复缺失的认证或权限范围，然后重新运行。
- [ ] 如果首次 CI 后必需的状态检查名称尚未报告，请重新运行设置。

```sh
npm run setup:github -- --dry-run
npm run setup:github -- --yes
```

## 3. 仓库基础设置（手动缺口）

- [ ] 描述为项目专属描述或默认模板描述。
- [ ] 网站 URL 指向 GitHub Pages（`https://vionxmeren.github.io/nocturne/`）。
- [ ] 已设置主题标签：`github-template`、`repository-template`、`community-health`、`issue-forms`、`github-actions`、`release-please`、`astro-starlight`、`documentation`、`i18n`、`conventional-commits`、`prelude`。
- [ ] 已从 `assets/brand/export/social-preview.png` 上传社交预览图（Settings、General、Social preview）。
- [ ] 功能设置：Issues 开启、Discussions 开启、Projects 开启、Wiki 关闭。
- [ ] 拉取请求创建策略为仅协作者（`pull_request_creation_policy: collaborators_only`）。没有访问权限的用户通过协作者访问申请表单申请。授予所需的最低权限。
- [ ] 发布不可变性已开启（Settings、General、Releases）：已发布发布的标签和资源无法修改或删除；需要附加资源时先使用草稿发布。
- [ ] Commits：要求贡献者在基于网页的提交上签署开启；允许对单个提交发表评论关闭。
- [ ] Archives：在归档中包含 Git LFS 对象关闭。
- [ ] Pushes：限制单次推送中可以更新的分支和标签数量关闭（公开预览）。
- [ ] Issues：合并已链接的拉取请求时自动关闭 Issue 开启。
- [ ] 生成的项目关闭 Template repository（仅 Prelude 本身开启）。

## 4. 合并设置

- [ ] 允许 squash merging；关闭 merge commits；关闭 rebase merging。
- [ ] 自动删除头分支已开启（受保护的 `production` 和 `development` 不会被删除；已合并的 feature 和 hotfix 分支会自动删除）。
- [ ] 允许自动合并已开启（维护者可以在单个拉取请求上启用自动合并；模板不附带自动合并工作流）。
- [ ] 始终建议更新拉取请求分支已开启。
- [ ] 默认 squash 提交信息设为 Pull request title and commit details。

### 拉取请求限制

- [ ] 在 Settings、Moderation options、Interaction limits 中开启拉取请求限制，每位用户的开放拉取请求上限为 5，并将草稿拉取请求计入上限。
- [ ] 在同一 Pull request limits 区域中，基于账户年龄的豁免关闭（最少 30 天），基于已合并拉取请求的豁免开启（此仓库中至少 10 个已合并拉取请求）。
- [ ] 在同一区域中，豁免列表（绕过列表）默认保持为空。将值得信赖的贡献者加入豁免列表，而不是授予写权限。

## 5. Discussions

- [ ] Discussions 功能已开启。
- [ ] 分类按以下顺序存在：Announcements（Announcement）、General（Open-ended）、Ideas（Open-ended）、Q&A（Question and answer）、Show and tell（Open-ended）、Polls（Poll）。
- [ ] 如果设置脚本无法创建分类，请手动创建缺失的分类。
- [ ] 分类 slug 与 `.github/DISCUSSION_TEMPLATE` 中的表单一致：`general`、`ideas`、`q-a`、`show-and-tell`。

## 6. 标签

- [ ] 仓库中存在 `.github/labels.yml` 里的全部 23 个标签。
- [ ] 首次推送后 `label-sync` 工作流已运行，或标签已由设置脚本创建。
- [ ] 如有需要，用 `gh workflow run label-sync.yml --repo vionxmeren/nocturne` 手动触发 `label-sync`。

## 7. 规则集

- [ ] `protect-production` 针对 `production`：已启用、单人维护期间需要 0 个批准、签名提交、分支必须最新、撤销过时批准、解决对话、线性历史、禁止删除、禁止强推、必需状态检查、管理员和 Dependabot 绕过。
- [ ] `protect-development` 针对 `development`：已启用、单人维护期间需要 0 个批准、签名提交、分支必须最新、撤销过时批准、解决对话、线性历史、禁止删除、禁止强推、必需状态检查、管理员和 Dependabot 绕过。
- [ ] `protect-tags` 针对 `v*` 标签：已启用、限制删除、阻止强推、管理员绕过。
- [ ] 默认分支是 `production`，`development` 存在，且不存在 `main` 分支。
- [ ] 移交给第二位维护者时，将必需批准数提高到 1 并启用 Code Owners 审查。

## 8. 安全

- [ ] 在 Settings、Security and quality、Advanced Security、Private vulnerability reporting 中，非公开漏洞报告已开启，要求分配 CWE 已开启，每日咨询上限为 10。
- [ ] 在同一 Private vulnerability reporting 区域的 Trusted reporters 中，列表默认保持为空。仅添加有有用报告记录并获得维护者批准的人员。他们向本仓库提交的报告不计入每日限制或其全局限制。
- [ ] 在 Settings、Planning、Agent suggestions for issues 中，自动化级别为 Full automation。
- [ ] Dependabot 警报已开启。
- [ ] Dependabot 安全更新已开启。
- [ ] 依赖关系图已开启。
- [ ] 密钥扫描已开启，推送保护已开启。
- [ ] 等出现真实代码后，再启用 CodeQL。

## 9. Actions 和 Pages

- [ ] 默认 `GITHUB_TOKEN` 权限为只读。
- [ ] 首次贡献者的 fork 拉取请求工作流需要批准。
- [ ] 允许 GitHub Actions 创建和批准拉取请求已开启（`can_approve_pull_request_reviews`），让基于令牌的工作流可以打开拉取请求。默认令牌权限仍为只读。
- [ ] Actions 权限使用允许所有者及所选非所有者 Actions 和可重用工作流：允许 GitHub 编写的 Action、已验证创建者以及工作流使用的固定第三方 Action。要求 Actions 固定到完整长度的提交 SHA 开启。
- [ ] 在 Settings、Copilot 的代码审查中：审查工作量级别 Adaptive、最大审查工作量 Balanced、MCP 工具 开启、搜索公开仓库 开启、显示所有评论、自定义指令 开启；Secret Protection AI 扫描、许可证合规、依赖项漏洞 开启；允许 Copilot 批准拉取请求 开启，将批准限制到特定文件路径留空。
- [ ] 在 Settings、Copilot 的云代理中：沙盒大小 Small（S）、要求工作流运行获得批准 开启；允许自动化 开启、允许共享自动化 关闭、触发自动化需要写权限 开启、仅允许自动化更新触发它的资源 关闭、自动化拉取请求上的工作流需要批准 开启；CodeQL 代码扫描、Copilot 代码审查、密钥扫描、依赖项漏洞检查 开启。
- [ ] 在 Settings、Copilot 的 Dreaming 在 Copilot Pro、Pro+ 或 Max 套餐上开启，在 Copilot Free 或预算套餐上关闭。
- [ ] GitHub Pages 来源为 GitHub Actions。
- [ ] 首次部署后 `github-pages` 环境存在。
- [ ] 从 `production` 进行的首次文档部署成功。

## 10. 令牌和变量

- [ ] 仓库变量 `PROJECT_TITLE` 和 `PROJECT_DESCRIPTION` 已设置。
- [ ] 仓库变量 `TEMPLATE_REPO` 仅为生成的项目设置（Prelude 本身跳过）。
- [ ] 已创建细粒度 PAT：`RELEASE_PLEASE_TOKEN`（contents 和 pull requests: write）以及 `TEMPLATE_SYNC_TOKEN`（对模板和本仓库拥有 contents 和 pull requests: write）。
- [ ] 密钥使用隐藏输入设置，其值从未被打印或写入磁盘。

```sh
gh variable set PROJECT_TITLE --repo vionxmeren/nocturne --body "Nocturne"
gh variable set PROJECT_DESCRIPTION --repo vionxmeren/nocturne --body "Procedural profile-card studio: design and export animated SVG GitHub cards."
gh variable set TEMPLATE_REPO --repo vionxmeren/nocturne --body "vionxmeren/prelude"
gh secret set RELEASE_PLEASE_TOKEN --repo vionxmeren/nocturne
gh secret set TEMPLATE_SYNC_TOKEN --repo vionxmeren/nocturne
```

## 11. 文档附加项

- [ ] 可选且默认关闭：仅当需要预览构建时，才连接 Cloudflare Pages Git 集成（根目录 `/`、构建命令 `npm run site:build`、输出目录 `web/dist`、Node 24）。连接前请阅读 GitHub 设置指南中的隐私说明。
- [ ] `PUBLIC_CF_ANALYTICS_TOKEN` 默认未设置，仅当需要无 Cookie 的 Cloudflare Web Analytics 时，才将其设置为公开构建变量。启用前请阅读 GitHub 设置指南中的隐私影响和 CSP 说明。
- [ ] 在未设置 `PUBLIC_CF_ANALYTICS_TOKEN` 时，`npm run site:build` 成功，生成的文档页面中不包含 Cloudflare 信标脚本。
- [ ] 部署后，`/sitemap-index.xml`、`/robots.txt`、`/llms.txt` 和 `/releases/` 均可访问。
- [ ] Lighthouse CI 在严格预算下通过。

## 12. 项目看板

- [ ] 已创建公开项目 `Nocturne Roadmap` 并链接到仓库；如果 GraphQL 失败，则手动创建。
- [ ] 字段存在：Status、Priority（P1 - High、P2 - Medium、P3 - Low）、Size（S、M、L）、Iteration（两周周期，共 6 次迭代）。
- [ ] 已添加其余视图：Board、Triage、Roadmap、Table、My items。
- [ ] 已启用内置工作流：自动添加条目、关闭时设为 Done、合并时设为 Done、两周后自动归档。

## 13. 完成

- [ ] 将 `TEMPLATE_CHECKLIST*.md` 保留作为设置参考。如果存在 `plan.md`，请删除它。
- [ ] `npm run check` 通过。
- [ ] 使用 Conventional Commits 在 `feature/initial-setup` 上提交（例如 `feat: initial project setup`）。
- [ ] 从 `feature/initial-setup` 向 `development` 打开拉取请求。由维护者合并，绝不直接合并。
- [ ] 维护者打开并合并从 `development` 到 `production` 的发布 PR。随后 release-please 在 `production` 上打开自己的发布 PR；合并它会创建标签和 GitHub Release。
- [ ] 确认机器人分支（`release-please--...` 和 `dependabot/...`）是合并后删除的短期、仅用于 PR 的例外，人工工作保持在 `feature/*` 或 `hotfix/*` 分支。热修复合并到 `production` 后，再向 `development` 创建回合并 PR。
- [ ] 确认 Dependabot 更新拉取请求由人工评审并合并到 `development`，以及 Prelude 首个发布标签后的模板同步正常工作。

## 14. Prelude 本身

- [ ] 仅模板仓库：开启 Template repository。
- [ ] 将真实展示链接和徽章保留在 `prelude:template-only` 块内。普通模板文件只保留占位符。
- [ ] `AGENTS.md` 只保留在 Prelude 中。生成的项目不会继承它，`.templatesyncignore` 也会排除它。
- [ ] 可选：使用相同的规则集和安全设置保护 Prelude 自己的仓库。
