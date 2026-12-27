---
title: 发布与分享
description: 导出卡片和项目包、分享链接，并通过直接提交或拉取请求模式发布到 GitHub。
---
顶栏中的导出和发布对话框负责文件、分享链接和 GitHub 发布。中间没有服务器或 OAuth 应用：文件在此浏览器中生成，并且只携带你输入的令牌发送到 api.github.com。

## 导出对话框

从顶栏或项目菜单打开 **导出**。它有三个标签页：

| 标签页 | 作用 |
| --- | --- |
| 卡片 | 为当前卡片或全部卡片下载动画或静态 SVG、2x PNG 和可直接复制的 README 片段。主题可选 Dusk、Paper 或主题对。 |
| 项目 | 生成包含 `cards.nocturne.json`、`cards.config.json`、`.github/workflows/cards.yml` 以及每张卡片 Dusk 和 Paper SVG 对的项目包。 |
| 分享 | 创建把压缩后的项目放在 URL 哈希中的链接。 |

### README 片段

主题对片段使用 `<picture>`，深色源指向 Dusk，浅色源指向 Paper，因此 GitHub 会选择与读者主题匹配的文件。堆叠卡片选 **100% 宽度**，三列行选 **33.333% 行**。标记标签之间不输出空白，以便各列对齐。

### 项目包

项目包把项目备份、Action 配置、工作流和动画卡片文件放在一起。在项目标签页中，下载前可以选择直接提交或拉取请求模式以及基础分支。卡片导出默认使用嵌入字体模式；如果文件大小更重要，可在检查器中把卡片切换为系统字体。

### 分享链接与备份

分享链接使用 lz-string 把整个项目编码到 `#doc=` 中。打开链接会把项目添加为新的本地项目并清除哈希。嵌入图片数据会从 URL 中移除，分享标签页会提示排除了多少张图片。项目包含图片时请使用项目包或 `.nocturne.json` 备份。链接过长时会显示警告，因为某些聊天应用会截断它们。

## 发布到 GitHub

从顶栏或项目菜单打开 **发布**。

1. **连接。** 输入 `owner/repo` 或 GitHub URL 形式的仓库，以及细粒度令牌。Nocturne 通过 `GET /user` 检查令牌，读取仓库及其分支，并确认令牌具有推送权限。对于使用 `production` 和 `development` 分支的仓库，会建议使用拉取请求模式。
2. **文件。** 选择直接提交或拉取请求模式、基础分支、输出文件夹以及要写入的文件。默认选中 SVG、`cards.config.json`、`cards.nocturne.json` 和 `.github/workflows/cards.yml`。
3. **报告。** 每个文件显示已创建、已更新、未变化或失败。未变化的文件会跳过。拉取请求模式会链接到新建或更新的拉取请求。

### 直接提交模式

直接提交模式通过 GitHub Contents API 写入所选基础分支。适用于没有分支保护的仓库。每个文件使用相同的提交信息分别提交。

### 拉取请求模式

拉取请求模式从基础分支创建 `feature/cards-update`，如果已存在则复用。文件提交到该分支，并创建或复用已打开的拉取请求。Nocturne 绝不启用自动合并。对于受保护的仓库，请使用能打开拉取请求的令牌，并由维护者合并。

### 令牌与安全

为一个仓库创建细粒度令牌，授予 **Contents: read and write**；拉取请求模式还需要 **Pull requests: read and write**。令牌只保留在内存中，仅在开启 **在此标签页中记住** 时写入 sessionStorage。它绝不会写入 localStorage、项目文件、导出文件、分享链接或日志。完成后请在 GitHub 设置中撤销令牌。可从 [GitHub 令牌设置](https://github.com/settings/personal-access-tokens/new) 开始。

如果写入文件时 GitHub 返回冲突，Nocturne 会刷新文件 sha 并重试一次。令牌过期、权限不足、速率限制或分支名冲突等错误会显示在对话框中。

### OAuth 代理（可选）

静态站点默认使用细粒度令牌，且不包含后端。如果部署可选的 `@nocturne/oauth-broker` Worker，把仓库变量 `PUBLIC_OAUTH_BROKER_URL` 设置为 Worker 的来源（例如 `https://nocturne-oauth.example.workers.dev`），发布对话框中就会显示 **使用 GitHub 连接**。部署和拉取请求构建工作流会从仓库变量传入该值，本地构建也可以把它设置为环境变量。保持未设置即可维持仅使用令牌的流程。

注册 GitHub OAuth App，回调地址为 `https://<broker>/callback`，作用域为 `public_repo`。通过密钥或环境绑定为 Worker 配置 `GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET` 和 `ALLOWED_ORIGINS`，不要提交到仓库。Worker 对绑定到白名单打开者来源的短有效期随机 state 进行签名（不需要 Cookie，因此在浏览器限制 Cookie 时弹窗登录仍可工作），在服务端交换代码，并只向白名单中的打开者来源发送令牌。令牌不会出现在 URL 或日志中，只保存在对话框内存或当前标签页，代理不存储令牌。已提交的 `workers/oauth/wrangler.toml` 绑定了一个 Durable Object，在所有 Cloudflare 位置严格执行每个客户端 IP 每 60 秒 20 个单位的限制，`/callback` 计 2 个单位，`/health` 豁免，并与内置的 per-isolate 限制同时生效。响应会发送 HSTS、`X-Frame-Options: DENY`、`Referrer-Policy: no-referrer`、`Permissions-Policy`，结果页面还使用基于 nonce 的 CSP。请在 OAuth App 设置中启用令牌过期，仅在以后使用自定义域名时添加区域 WAF 速率限制规则，并在部署前查看 `workers/oauth/README.md` 中的威胁模型。

## 相关指南

- [Action 和 CLI](action/)
- [主题与排版](themes/)
- [FAQ](faq/)
