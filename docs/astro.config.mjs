// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';

const cfPagesUrl = process.env.CF_PAGES_URL;
const repository = process.env.GITHUB_REPOSITORY || '';
const [repoOwner, repoName] = repository.split('/');

const owner = repoOwner || 'vionxmeren';
const projectName = repoName || 'nocturne';
const hasPlaceholders = owner.includes('{{') || projectName.includes('{{');

const rawRootBase = process.env.SITE_BASE || (cfPagesUrl || hasPlaceholders ? '/' : `/${projectName}/`);
const rootBase = rawRootBase.endsWith('/') ? rawRootBase : `${rawRootBase}/`;
const docsBase = `${rootBase}docs/`;
const site = cfPagesUrl || (hasPlaceholders ? 'http://localhost:4321' : `https://${owner}.github.io`);
const projectTitle = process.env.PROJECT_TITLE || 'Nocturne';
const projectDescription =
  process.env.PROJECT_DESCRIPTION || 'Procedural profile-card studio for animated SVG GitHub README cards.';
const ogImage = new URL(`${docsBase}brand/og-default.png`, site).href;

// Cloudflare Web Analytics: optional, public site token, never a secret.
const cfAnalyticsToken = process.env.PUBLIC_CF_ANALYTICS_TOKEN?.trim();
const analyticsHead = cfAnalyticsToken
  ? [
      {
        tag: 'script',
        attrs: {
          type: 'module',
          src: 'https://static.cloudflareinsights.com/beacon.min.js',
          'data-cf-beacon': JSON.stringify({ token: cfAnalyticsToken }),
        },
      },
    ]
  : [];

const sidebar = [
  {
    label: 'Start here',
    translations: { ja: 'はじめに', 'zh-CN': '开始使用' },
    items: [
      { slug: 'index', label: 'Home', translations: { ja: 'ホーム', 'zh-CN': '首页' } },
      { slug: 'getting-started', label: 'Getting started', translations: { ja: 'はじめに', 'zh-CN': '快速开始' } },
      { slug: 'releases', label: 'Releases', translations: { ja: 'リリース', 'zh-CN': '发布记录' } },
    ],
  },
  {
    label: 'Guide',
    translations: { ja: 'ガイド', 'zh-CN': '指南' },
    items: [
      { slug: 'guide/editor', label: 'Editor', translations: { ja: 'エディター', 'zh-CN': '编辑器' } },
      { slug: 'guide/blocks', label: 'Blocks', translations: { ja: 'ブロック', 'zh-CN': '区块' } },
      {
        slug: 'guide/themes',
        label: 'Themes and typography',
        translations: { ja: 'テーマとタイポグラフィ', 'zh-CN': '主题与字体' },
      },
      { slug: 'guide/data', label: 'Data and GitHub', translations: { ja: 'データと GitHub', 'zh-CN': '数据与 GitHub' } },
      { slug: 'guide/publish', label: 'Publish and share', translations: { ja: '公開と共有', 'zh-CN': '发布与分享' } },
      { slug: 'guide/action', label: 'Action and CLI', translations: { ja: 'Action と CLI', 'zh-CN': 'Action 与 CLI' } },
      { slug: 'guide/faq', label: 'FAQ', translations: { ja: 'よくある質問', 'zh-CN': '常见问题' } },
      {
        slug: 'stack',
        label: 'Stack and credits',
        translations: { ja: 'スタックとクレジット', 'zh-CN': '技术栈与致谢' },
      },
    ],
  },
  {
    label: 'Contributing',
    translations: { ja: 'コントリビュート', 'zh-CN': '参与贡献' },
    items: [
      { slug: 'contributing', label: 'Contributing', translations: { ja: 'コントリビュート', 'zh-CN': '参与贡献' } },
      { slug: 'translations', label: 'Translations', translations: { ja: '翻訳', 'zh-CN': '翻译' } },
    ],
  },
  {
    label: 'Standards',
    translations: { ja: '標準', 'zh-CN': '规范' },
    items: [
      { slug: 'standards/commits', label: 'Commits', translations: { ja: 'コミット', 'zh-CN': '提交' } },
      {
        slug: 'standards/markdown-and-files',
        label: 'Markdown and files',
        translations: { ja: 'Markdown とファイル', 'zh-CN': 'Markdown 与文件' },
      },
      {
        slug: 'standards/versioning',
        label: 'Versioning',
        translations: { ja: 'バージョニング', 'zh-CN': '版本管理' },
      },
      {
        slug: 'standards/accessibility',
        label: 'Accessibility',
        translations: { ja: 'アクセシビリティ', 'zh-CN': '无障碍' },
      },
    ],
  },
  {
    label: 'Template handbook',
    translations: { ja: 'テンプレートハンドブック', 'zh-CN': '模板手册' },
    items: [
      { slug: 'handbook/overview', label: 'Overview', translations: { ja: '概要', 'zh-CN': '概览' } },
      { slug: 'handbook/customize', label: 'Customize', translations: { ja: 'カスタマイズ', 'zh-CN': '自定义' } },
      {
        slug: 'handbook/github-settings',
        label: 'GitHub settings',
        translations: { ja: 'GitHub 設定', 'zh-CN': 'GitHub 设置' },
      },
      {
        slug: 'handbook/project-board',
        label: 'Project board',
        translations: { ja: 'プロジェクトボード', 'zh-CN': '项目看板' },
      },
      {
        slug: 'handbook/template-sync',
        label: 'Template sync',
        translations: { ja: 'テンプレート同期', 'zh-CN': '模板同步' },
      },
      { slug: 'handbook/faq', label: 'FAQ', translations: { ja: 'よくある質問', 'zh-CN': '常见问题' } },
    ],
  },
];

export default defineConfig({
  site,
  base: docsBase,
  integrations: [
    starlight({
      title: projectTitle,
      description: projectDescription,
      defaultLocale: 'root',
      locales: {
        root: { label: 'English', lang: 'en' },
        ja: { label: '日本語', lang: 'ja' },
        'zh-cn': { label: '简体中文', lang: 'zh-CN' },
      },
      sidebar,
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: `https://github.com/${owner}/${projectName}`,
        },
      ],
      editLink: {
        baseUrl: `https://github.com/${owner}/${projectName}/edit/production/docs/`,
      },
      favicon: '/favicon.svg',
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: ogImage } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: 'Nocturne: cards that compose themselves.' } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: ogImage } },
        {
          tag: 'script',
          content: `(() => {
  const addSpaces = (element) => {
    Array.from(element.childNodes).forEach((node, index) => {
      if (index > 0) element.insertBefore(document.createTextNode(' '), node);
    });
  };
  const prepare = () => {
    const button = document.querySelector('button[data-open-modal]');
    if (!button) return null;
    if (button.dataset.a11ySpaces !== 'true') {
      addSpaces(button);
      button.querySelectorAll('kbd').forEach(addSpaces);
      button.dataset.a11ySpaces = 'true';
    }
    return button;
  };
  const sync = () => {
    const button = prepare();
    if (!button) return;
    const text = (button.innerText || '').replace(/\\s+/g, ' ').trim();
    if (text) button.setAttribute('aria-label', text);
  };
  const start = () => {
    sync();
    const button = prepare();
    if (button) new MutationObserver(sync).observe(button, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
    window.addEventListener('load', sync);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();`,
        },
        ...analyticsHead,
      ],
      customCss: ['./src/styles/custom.css'],
      lastUpdated: true,
    }),
    sitemap(),
  ],
});
