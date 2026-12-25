---
title: 常见问题
description: 发布 PR 检查、批准数、Dependabot、签名提交、徽章、Pages 路径和 Cloudflare 的常见问题。
---

本页面回答常见的设置问题。如果这里没有覆盖你的问题，请阅读 [SUPPORT.md](https://github.com/vionxmeren/nocturne/blob/production/SUPPORT.md)，然后打开 Discussion 或议题。

## 发布 PR 的检查没有运行

使用默认 `GITHUB_TOKEN` 打开的拉取请求不会触发其他工作流。因此必需检查不会在发布拉取请求上报告，拉取请求会一直等待。创建一个细粒度个人访问令牌，授予限定到该仓库的 contents 与 pull requests 写入权限，然后保存为 `RELEASE_PLEASE_TOKEN` 密钥并传给 release-please 工作流。模板同步拉取请求也有同样的问题，请在那里使用 `TEMPLATE_SYNC_TOKEN`。令牌设置请阅读[模板同步指南](template-sync/)。

## 什么时候应该提高必需批准数？

在只有一位维护者管理项目时，两个分支规则集都从必需批准数 0 开始，这样维护者可以在检查通过后合并自己已评审的拉取请求。第二位维护者加入后，把 `protect-production` 和 `protect-development` 的必需批准数提高到 1，启用 Code Owners 评审，核对 `.github/CODEOWNERS` 中的条目，并确认开启过期批准失效。管理员绕过只用于紧急情况。

## Dependabot 会自动合并吗？

不会。Dependabot 向 `development` 打开更新拉取请求，维护者在必需检查通过后手动评审并合并。模板不附带自动合并工作流，因此没有工作流需要使用 `pull_request_target` 触发器。主版本更新也需要手动处理。仓库设置 **Allow auto-merge** 已开启，维护者可以在需要时对单个拉取请求启用自动合并，但没有任何机制会自动启用它。完整规则集列表请阅读 [GitHub 设置指南](github-settings/)。

## 如何设置签名提交？

受保护的分支要求签名提交。GitHub 网页编辑和压缩合并会由 GitHub 自动签名。对于本地提交，请使用上传到 GitHub 账户的密钥配置 SSH 或 GPG 签名，然后在仓库或全局 Git 配置中启用签名。不要把私钥或口令短语提交到仓库。在本地验证提交，并确认 GitHub 显示 Verified 徽章：

```sh
git config --local commit.gpgsign true
git config --local user.signingkey <KEY_ID>
git log --show-signature -1
```

## 为什么占位符徽章不显示？

Prelude 自己的 README 把占位符徽章行包在 `prelude:generated-only` HTML 注释中，这样访问者不会看到损坏的占位符图片。普通模板文件保留 `vionxmeren` 和 `nocturne` 等纯占位符。在生成的仓库中运行 `npm run init` 会解开注释并替换占位符，让徽章指向你的仓库。如果徽章仍然显示占位符，请再次运行 `npm run init` 并检查残留占位符报告。Prelude 的真实徽章位于 init 会删除的 `prelude:template-only` 块中。

## 为什么文档链接在仓库路径下会失效？

GitHub Pages 项目站点从 `/<repo>/` 提供服务，文档站点在 Actions 中从 `GITHUB_REPOSITORY` 推导 `site` 和 `base`，在本地未初始化构建中则使用占位符。文档页面请使用相对链接而不是根绝对路径，并让 Starlight 处理基础路径中的资源。确认 **Pages → Source** 是 **GitHub Actions**，并且部署工作流运行 `npm run site:build` 并发布 `web/dist`。以后如需自定义域名，请添加 `docs/public/CNAME`，把 `site` 设置为域名并移除 `base`。

## 选择 Cloudflare 预览还是 GitHub Pages？

GitHub Pages 是位于 `https://vionxmeren.github.io/nocturne/` 的正式生产站点。Cloudflare Pages 是可选的，默认关闭。通过 Git 集成连接后，使用根目录 `/`、命令 `npm run site:build`、输出 `web/dist` 和 Node 24，为每个拉取请求构建预览。由于设置了 `CF_PAGES_URL`，预览从根路径提供。预览用于视觉检查，并可能在拉取请求上留言。如果 Cloudflare 的构建上限导致预览暂停，GitHub Pages 和 Lighthouse CI 仍然可用。移除该集成不会影响仓库文件。连接前请阅读 [GitHub 设置指南](github-settings/) 中的隐私说明。

## 为什么发布记录页面是空的？

[发布记录页面](../releases/)在构建时使用 `Changelog.astro` 渲染根目录的 `CHANGELOG.md`。在 release-please 第一次发布之前，更新日志可能不存在或为空，因此页面会显示简短的“No releases yet”消息。发布拉取请求合并到 `production` 后，更新日志会更新，下一次文档部署就会显示条目。条目保持英语。发布流程请阅读[版本管理标准](../standards/versioning/)。

## 在哪里寻求帮助？

请先阅读 [SUPPORT.md](https://github.com/vionxmeren/nocturne/blob/production/SUPPORT.md)，然后在 [GitHub Discussions 的 Q&A](https://github.com/vionxmeren/nocturne/discussions/new?category=q-a) 提问，或通过 [Issue 表单](https://github.com/vionxmeren/nocturne/issues/new/choose)报告缺陷、功能和文档问题。安全漏洞请通过 [SECURITY.md](https://github.com/vionxmeren/nocturne/blob/production/SECURITY.md) 非公开报告，不要提公开议题。欢迎通过文档议题表单报告无障碍障碍，详情请阅读 [ACCESSIBILITY.md](https://github.com/vionxmeren/nocturne/blob/production/ACCESSIBILITY.md)。
