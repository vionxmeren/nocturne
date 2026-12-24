import { strict as assert } from 'node:assert';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkRepository,
  formatReport,
  scopeFromChangedFiles,
} from './check-i18n.mjs';

const TEST_CONFIG = {
  rootFiles: ['README', 'CONTRIBUTING', 'TEMPLATE_CHECKLIST'],
  rootFileSuffixes: {
    en: '.md',
    ja: '.ja.md',
    'zh-CN': '.zh-CN.md',
  },
  optionalRootFiles: ['TEMPLATE_CHECKLIST'],
  docs: {
    root: 'docs/src/content/docs',
    localeDirs: {
      en: '',
      ja: 'ja',
      'zh-CN': 'zh-cn',
    },
  },
  ignore: [],
};

function baseFiles() {
  return {
    'README.md': `**English** · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

# {{PROJECT_TITLE}}

## Overview

{{PROJECT_TITLE}} ships {{DESCRIPTION}}. Read the [contributing guide](CONTRIBUTING.md) and the [checklist](TEMPLATE_CHECKLIST.md).

\`\`\`sh
npm run test
\`\`\`

### Details

- Item one
- Item two

## Next steps

See [license](LICENSE).
`,
    'README.ja.md': `[English](README.md) · **日本語** · [简体中文](README.zh-CN.md)

# {{PROJECT_TITLE}}

## 概要

{{PROJECT_TITLE}} は {{DESCRIPTION}} を提供します。[コントリビューションガイド](CONTRIBUTING.ja.md) と [チェックリスト](TEMPLATE_CHECKLIST.ja.md) を読んでください。

\`\`\`sh
npm run test
\`\`\`

### 詳細

- 項目 1
- 項目 2

## 次のステップ

[ライセンス](LICENSE) を参照してください。
`,
    'README.zh-CN.md': `[English](README.md) · [日本語](README.ja.md) · **简体中文**

# {{PROJECT_TITLE}}

## 概览

{{PROJECT_TITLE}} 提供 {{DESCRIPTION}}。请阅读[贡献指南](CONTRIBUTING.zh-CN.md)和[检查清单](TEMPLATE_CHECKLIST.zh-CN.md)。

\`\`\`sh
npm run test
\`\`\`

### 详情

- 项目 1
- 项目 2

## 后续步骤

请参阅[许可证](LICENSE)。
`,
    'CONTRIBUTING.md': `**English** · [日本語](CONTRIBUTING.ja.md) · [简体中文](CONTRIBUTING.zh-CN.md)

# Contributing

## Setup

Install and run. Back to [README](README.md).
`,
    'CONTRIBUTING.ja.md': `[English](CONTRIBUTING.md) · **日本語** · [简体中文](CONTRIBUTING.zh-CN.md)

# コントリビューション

## セットアップ

インストールして実行します。[README](README.ja.md) に戻る。
`,
    'CONTRIBUTING.zh-CN.md': `[English](CONTRIBUTING.md) · [日本語](CONTRIBUTING.ja.md) · **简体中文**

# 贡献

## 设置

安装并运行。返回 [README](README.zh-CN.md)。
`,
    LICENSE: 'MIT\n',
    'docs/src/content/docs/index.mdx': `---
title: Home
description: Home page
sidebar:
  order: 1
---

## Welcome

Docs body.
`,
    'docs/src/content/docs/ja/index.mdx': `---
title: ホーム
description: ホームページ
sidebar:
  order: 1
---

## ようこそ

ドキュメント本文。
`,
    'docs/src/content/docs/zh-cn/index.mdx': `---
title: 首页
description: 首页说明
sidebar:
  order: 1
---

## 欢迎

文档正文。
`,
  };
}

function createFixture(t, files) {
  const root = mkdtempSync(path.join(tmpdir(), 'prelude-i18n-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [rel, content] of Object.entries(files)) {
    if (content === null || content === undefined) continue;
    const abs = path.join(root, ...rel.split('/'));
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content, 'utf8');
  }
  return root;
}

function runCheck(t, overrides = {}, options = {}) {
  const files = { ...baseFiles(), ...overrides };
  const root = createFixture(t, files);
  const result = checkRepository({
    repoRoot: root,
    config: options.config ?? TEST_CONFIG,
    changedFiles: options.changedFiles,
  });
  return { root, result };
}

function messagesFor(result, rule, filePart) {
  return result.diagnostics
    .filter(
      (diagnostic) =>
        (!rule || diagnostic.rule === rule) &&
        (!filePart || diagnostic.file.includes(filePart)),
    )
    .map((diagnostic) => diagnostic.message);
}

test('passes on a valid trilingual fixture and skips the absent optional root file', (t) => {
  const { result } = runCheck(t);
  assert.deepEqual(result.diagnostics, []);
  assert.equal(result.skipped.length, 1);
  assert.match(result.skipped[0].file, /^TEMPLATE_CHECKLIST\.md$/);
  assert.match(result.skipped[0].message, /optional root file/);
  assert.equal(result.stats.rootUnits, 2);
  assert.equal(result.stats.docsUnits, 1);
  assert.equal(result.stats.pairs, 6);
});

test('checks all three locales once the optional root file exists', (t) => {
  const checklist = (locale) => {
    const labels = {
      en: '**English** · [日本語](TEMPLATE_CHECKLIST.ja.md) · [简体中文](TEMPLATE_CHECKLIST.zh-CN.md)',
      ja: '[English](TEMPLATE_CHECKLIST.md) · **日本語** · [简体中文](TEMPLATE_CHECKLIST.zh-CN.md)',
      'zh-CN': '[English](TEMPLATE_CHECKLIST.md) · [日本語](TEMPLATE_CHECKLIST.ja.md) · **简体中文**',
    };
    return `${labels[locale]}

# Checklist ${locale}

## Steps

- Done
`;
  };
  const { result } = runCheck(t, {
    'TEMPLATE_CHECKLIST.md': checklist('en'),
    'TEMPLATE_CHECKLIST.ja.md': checklist('ja'),
    'TEMPLATE_CHECKLIST.zh-CN.md': checklist('zh-CN'),
  });
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual(result.skipped, []);
  assert.equal(result.stats.rootUnits, 3);
});

test('requires the English root file when a localized optional file exists', (t) => {
  const { result } = runCheck(t, {
    'TEMPLATE_CHECKLIST.ja.md': `[English](TEMPLATE_CHECKLIST.md) · **日本語** · [简体中文](TEMPLATE_CHECKLIST.zh-CN.md)

# チェックリスト
`,
  });
  assert.ok(
    messagesFor(result, 'coverage', 'TEMPLATE_CHECKLIST.md').some((message) =>
      message.includes('Missing English root file'),
    ),
  );
});

test('reports missing root and docs counterparts and orphan files', (t) => {
  const missing = runCheck(t, { 'README.zh-CN.md': null });
  assert.ok(
    messagesFor(missing.result, 'coverage', 'README.zh-CN.md').some((message) =>
      message.includes('Missing zh-CN counterpart'),
    ),
  );

  const orphanDocs = runCheck(t, {
    'docs/src/content/docs/ja/orphan.md': `---
title: 孤立
description: 孤立ページ
---

## 見出し
`,
  });
  assert.ok(
    messagesFor(
      orphanDocs.result,
      'coverage',
      'docs/src/content/docs/ja/orphan.md',
    ).some((message) => message.includes('Orphan ja docs page')),
  );

  const orphanRoot = runCheck(t, {
    'EXTRA.ja.md': '# 余分\n',
  });
  assert.ok(
    messagesFor(orphanRoot.result, 'coverage', 'EXTRA.ja.md').some((message) =>
      message.includes('Orphan ja root file'),
    ),
  );

  const missingDocs = runCheck(t, {
    'docs/src/content/docs/zh-cn/index.mdx': null,
  });
  assert.ok(
    messagesFor(
      missingDocs.result,
      'coverage',
      'docs/src/content/docs/zh-cn/index.mdx',
    ).some((message) => message.includes('Missing zh-CN docs page')),
  );
});

test('detects heading depth drift and heading count drift', (t) => {
  const depthDrift = runCheck(t, {
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      '## 次のステップ',
      '### 次のステップ',
    ),
  });
  assert.ok(
    messagesFor(depthDrift.result, 'headings', 'README.ja.md').some((message) =>
      message.includes('en: [2, 3, 2], ja: [2, 3, 3]'),
    ),
  );

  const removed = runCheck(t, {
    'CONTRIBUTING.zh-CN.md': baseFiles()['CONTRIBUTING.zh-CN.md'].replace(
      '## 设置\n\n',
      '',
    ),
  });
  assert.ok(
    messagesFor(removed.result, 'headings', 'CONTRIBUTING.zh-CN.md').some(
      (message) => message.includes('en: [2], zh-CN: []'),
    ),
  );
});

test('ignores heading-like lines inside code fences', (t) => {
  const withFakeHeading = baseFiles()['README.md'].replace(
    'npm run test\n```',
    'npm run test\n## Not a heading\n```',
  );
  const { result } = runCheck(t, { 'README.md': withFakeHeading });
  assert.deepEqual(result.diagnostics, []);
});

test('detects fenced code language drift including untyped fences', (t) => {
  const typedDrift = runCheck(t, {
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      '```sh\nnpm run test',
      '```bash\nnpm run test',
    ),
  });
  assert.ok(
    messagesFor(typedDrift.result, 'code-fences', 'README.ja.md').some(
      (message) =>
        message.includes('en: [sh], ja: [bash]'),
    ),
  );

  const untyped = runCheck(t, {
    'README.zh-CN.md': baseFiles()['README.zh-CN.md'].replace(
      '```sh\nnpm run test',
      '```\nnpm run test',
    ),
  });
  assert.ok(
    messagesFor(untyped.result, 'code-fences', 'README.zh-CN.md').some(
      (message) => message.includes('zh-CN: [(none)]'),
    ),
  );

  const extraFence = runCheck(t, {
    'CONTRIBUTING.ja.md': `${baseFiles()['CONTRIBUTING.ja.md']}
\`\`\`sh
echo extra
\`\`\`
`,
  });
  assert.ok(
    messagesFor(extraFence.result, 'code-fences', 'CONTRIBUTING.ja.md').some(
      (message) => message.includes('en: [], ja: [sh]'),
    ),
  );
});

test('handles tilde fences and fenced info strings', (t) => {
  const tilde = (content) =>
    content.replace('```sh\n', '~~~sh\n').replace('\n```\n', '\n~~~\n');
  const tildeFiles = baseFiles();
  const same = runCheck(t, {
    'README.md': tilde(tildeFiles['README.md']),
    'README.ja.md': tilde(tildeFiles['README.ja.md']),
    'README.zh-CN.md': tilde(tildeFiles['README.zh-CN.md']),
  });
  assert.deepEqual(same.result.diagnostics, []);

  const tildeDrift = runCheck(t, {
    'README.md': tilde(tildeFiles['README.md']),
    'README.ja.md': tildeFiles['README.ja.md'].replace(
      '```sh\n',
      '```bash\n',
    ),
  });
  assert.ok(
    messagesFor(tildeDrift.result, 'code-fences', 'README.ja.md').some(
      (message) => message.includes('en: [sh], ja: [bash]'),
    ),
  );

  const infoStrings = runCheck(t, {
    'README.md': baseFiles()['README.md'].replace('```sh\n', '```sh title="test"\n'),
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      '```sh\n',
      '```sh title="test"\n',
    ),
    'README.zh-CN.md': baseFiles()['README.zh-CN.md'].replace(
      '```sh\n',
      '```sh title="test"\n',
    ),
  });
  assert.deepEqual(infoStrings.result.diagnostics, []);
});

test('detects placeholder multiset drift, including inside code fences', (t) => {
  const removed = runCheck(t, {
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      '{{PROJECT_TITLE}} は',
      'プロジェクトは',
    ),
  });
  assert.ok(
    messagesFor(removed.result, 'placeholders', 'README.ja.md').some(
      (message) =>
        message.includes('{{PROJECT_TITLE}}') &&
        message.includes('en: 2, ja: 1'),
    ),
  );

  const extra = runCheck(t, {
    'README.zh-CN.md': `${baseFiles()['README.zh-CN.md']}\n{{EXTRA_TOKEN}}\n`,
  });
  assert.ok(
    messagesFor(extra.result, 'placeholders', 'README.zh-CN.md').some(
      (message) =>
        message.includes('{{EXTRA_TOKEN}}') &&
        message.includes('en: 0, zh-CN: 1'),
    ),
  );

  const inFence = runCheck(t, {
    'README.md': baseFiles()['README.md'].replace(
      'npm run test',
      'npm run test {{DESCRIPTION}}',
    ),
  });
  assert.ok(
    messagesFor(inFence.result, 'placeholders', 'README.zh-CN.md').some(
      (message) =>
        message.includes('{{DESCRIPTION}}') &&
        message.includes('en: 2, zh-CN: 1'),
    ),
  );
});

test('detects internal link drift and allows switcher and language-row links', (t) => {
  const wrongLocale = runCheck(t, {
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      'CONTRIBUTING.ja.md',
      'CONTRIBUTING.md',
    ),
  });
  assert.ok(
    messagesFor(wrongLocale.result, 'internal-links', 'README.ja.md').some(
      (message) =>
        message.includes('CONTRIBUTING.md') &&
        message.includes('points to the en locale'),
    ),
  );

  const broken = runCheck(t, {
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      'CONTRIBUTING.ja.md',
      'MISSING.ja.md',
    ),
  });
  assert.ok(
    messagesFor(broken.result, 'internal-links', 'README.ja.md').some(
      (message) => message.includes('does not resolve'),
    ),
  );

  const wrongOptionalLocale = runCheck(t, {
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      'TEMPLATE_CHECKLIST.ja.md',
      'TEMPLATE_CHECKLIST.md',
    ),
  });
  assert.ok(
    messagesFor(
      wrongOptionalLocale.result,
      'internal-links',
      'README.ja.md',
    ).some((message) => message.includes('points to the en locale')),
  );

  const languageRow = runCheck(t, {
    'README.ja.md': `${baseFiles()['README.ja.md']}
- **English:** [README](README.md) · [Contributing](CONTRIBUTING.md)
`,
  });
  assert.deepEqual(languageRow.result.diagnostics, []);

  const fragmentAndQuery = runCheck(t, {
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      '(CONTRIBUTING.ja.md)',
      '(CONTRIBUTING.ja.md?view=1#setup)',
    ),
  });
  assert.deepEqual(fragmentAndQuery.result.diagnostics, []);
});

test('detects cross-locale docs links in both directions', (t) => {
  const files = baseFiles();
  const { result } = runCheck(t, {
    'docs/src/content/docs/index.mdx': `${files['docs/src/content/docs/index.mdx']}
See [Japanese](ja/index.mdx).
`,
    'docs/src/content/docs/ja/index.mdx': `${files['docs/src/content/docs/ja/index.mdx']}
[English](../index.mdx) を参照してください。
`,
  });
  assert.ok(
    messagesFor(result, 'internal-links', 'docs/src/content/docs/index.mdx').some(
      (message) => message.includes('points to the ja locale'),
    ),
  );
  assert.ok(
    messagesFor(
      result,
      'internal-links',
      'docs/src/content/docs/ja/index.mdx',
    ).some((message) => message.includes('points to the en locale')),
  );
});

test('checks frontmatter requirements and sidebar.order parity', (t) => {
  const files = baseFiles();
  const missingDescription = runCheck(t, {
    'docs/src/content/docs/ja/index.mdx': files[
      'docs/src/content/docs/ja/index.mdx'
    ].replace('description: ホームページ\n', ''),
  });
  assert.ok(
    messagesFor(
      missingDescription.result,
      'frontmatter',
      'docs/src/content/docs/ja/index.mdx',
    ).some((message) => message.includes('"description"')),
  );

  const orderMismatch = runCheck(t, {
    'docs/src/content/docs/ja/index.mdx': files[
      'docs/src/content/docs/ja/index.mdx'
    ].replace('  order: 1', '  order: 2'),
  });
  assert.ok(
    messagesFor(
      orderMismatch.result,
      'frontmatter',
      'docs/src/content/docs/ja/index.mdx',
    ).some((message) => message.includes('sidebar.order') && message.includes('en: 1, ja: 2')),
  );

  const orderMissing = runCheck(t, {
    'docs/src/content/docs/zh-cn/index.mdx': files[
      'docs/src/content/docs/zh-cn/index.mdx'
    ].replace('sidebar:\n  order: 1\n', ''),
  });
  assert.ok(
    messagesFor(
      orderMissing.result,
      'frontmatter',
      'docs/src/content/docs/zh-cn/index.mdx',
    ).some((message) => message.includes('Missing frontmatter key "sidebar.order"')),
  );
});

test('requires the language switcher line on every root file', (t) => {
  const badSwitcher = runCheck(t, {
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      '[English](README.md) · **日本語** · [简体中文](README.zh-CN.md)',
      '**English** · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)',
    ),
  });
  assert.ok(
    messagesFor(badSwitcher.result, 'switcher', 'README.ja.md').some((message) =>
      message.includes('[English](README.md) · **日本語** · [简体中文](README.zh-CN.md)'),
    ),
  );

  const missingSwitcher = runCheck(t, {
    'CONTRIBUTING.zh-CN.md': baseFiles()['CONTRIBUTING.zh-CN.md'].replace(
      '[English](CONTRIBUTING.md) · [日本語](CONTRIBUTING.ja.md) · **简体中文**\n\n',
      '',
    ),
  });
  assert.ok(
    messagesFor(
      missingSwitcher.result,
      'switcher',
      'CONTRIBUTING.zh-CN.md',
    ).some((message) => message.includes('must start with')),
  );
});

test('--staged style changedFiles only checks touched locale sets', (t) => {
  const files = baseFiles();
  const driftedContributing = files['CONTRIBUTING.ja.md'].replace(
    '## セットアップ',
    '### セットアップ',
  );
  const root = createFixture(t, {
    ...files,
    'CONTRIBUTING.ja.md': driftedContributing,
  });

  const readmeOnly = checkRepository({
    repoRoot: root,
    config: TEST_CONFIG,
    changedFiles: ['README.ja.md'],
  });
  assert.deepEqual(readmeOnly.diagnostics, []);

  const contributing = checkRepository({
    repoRoot: root,
    config: TEST_CONFIG,
    changedFiles: ['CONTRIBUTING.ja.md'],
  });
  assert.ok(
    messagesFor(contributing, 'headings', 'CONTRIBUTING.ja.md').length > 0,
  );

  const missingCounterpart = createFixture(t, {
    ...files,
    'README.zh-CN.md': null,
  });
  const stagedRoot = checkRepository({
    repoRoot: missingCounterpart,
    config: TEST_CONFIG,
    changedFiles: ['README.md'],
  });
  assert.ok(
    messagesFor(stagedRoot, 'coverage', 'README.zh-CN.md').some((message) =>
      message.includes('Missing zh-CN counterpart'),
    ),
  );

  const scope = scopeFromChangedFiles(
    [
      'README.ja.md',
      'docs/src/content/docs/zh-cn/guide.md',
      'scripts/check-i18n.mjs',
      'AGENTS.md',
    ],
    TEST_CONFIG,
  );
  assert.deepEqual([...scope.rootBases], ['README']);
  assert.deepEqual([...scope.docsRels], ['guide.md']);
});

test('ignore entries skip matching docs paths', (t) => {
  const files = {
    ...baseFiles(),
    'docs/src/content/docs/handbook/overview.md': `---
title: Handbook
description: Handbook page
---

## Overview
`,
  };
  const root = createFixture(t, files);
  const withoutIgnore = checkRepository({
    repoRoot: root,
    config: TEST_CONFIG,
  });
  assert.ok(
    messagesFor(withoutIgnore, 'coverage', 'handbook/overview.md').length > 0,
  );
  const withIgnore = checkRepository({
    repoRoot: root,
    config: { ...TEST_CONFIG, ignore: ['handbook/'] },
  });
  assert.deepEqual(withIgnore.diagnostics, []);
});

test('formats grouped errors and GitHub Actions annotations', (t) => {
  const { result } = runCheck(t, {
    'README.ja.md': baseFiles()['README.ja.md'].replace(
      '## 次のステップ',
      '### 次のステップ',
    ),
  });
  const report = formatReport(result);
  assert.match(report, /Translation parity check failed with 1 error\(s\):/);
  assert.match(report, /README\.ja\.md\n  line \d+ \[headings\]/);
  assert.match(
    report,
    /::error file=README\.ja\.md,line=\d+::\[headings\] Heading depths/,
  );
});
