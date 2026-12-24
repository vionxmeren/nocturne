import test from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  CHANGELOG_HEADER,
  parseInitArgs,
  processBlocks,
  processBlocksDetailed,
  removeHandbookSidebar,
  replacePlaceholders,
  runInit,
  titleCase,
  validateDescription,
  validateEmail,
  validateOwner,
  validateProjectName,
  validateTemplateRepo,
  validateTitle,
  validateYear,
} from './init.mjs';

const BASE_VALUES = {
  name: 'acme-widget',
  title: 'Acme Widget',
  owner: 'octocat',
  description: 'A tiny widget toolkit.',
  email: 'maintainer@example.com',
  year: '2026',
  templateRepo: 'octocat/prelude',
};

const BASE_OPTIONS = {
  yes: true,
  ...BASE_VALUES,
  now: new Date('2026-12-21T12:00:00.000Z'),
};

const HANDBOOK_CONFIG = `// @ts-check
export default defineConfig({
  integrations: [
    starlight({
      title: 'Test',
      sidebar: [
        { label: 'Start here', items: ['index', 'getting-started'] },
        {
          label: 'Template handbook',
          translations: { ja: 'テンプレートハンドブック', 'zh-CN': '模板手册' },
          items: [
            { slug: 'handbook/overview' },
            { autogenerate: { directory: 'handbook' } },
          ],
        },
        { label: 'Standards', items: ['standards/commits'] },
      ],
    }),
  ],
});
`;

const NO_SIDEBAR_CONFIG = `export default defineConfig({
  integrations: [starlight({ title: 'Test' })],
});
`;

const VARIABLE_SIDEBAR_CONFIG = `const sidebar = [
  { label: 'Start here', items: ['index', 'getting-started'] },
  {
    label: 'Template handbook',
    translations: { ja: 'テンプレートハンドブック', 'zh-CN': '模板手册' },
    items: [{ slug: 'handbook/overview' }],
  },
  { label: 'Standards', items: ['standards/commits'] },
];

export default defineConfig({
  integrations: [starlight({ sidebar })],
});
`;

function fixtureFiles(extra = {}) {
  return {
    'package.json': `${JSON.stringify(
      {
        name: 'prelude',
        version: '0.0.0',
        private: true,
        description: '{{DESCRIPTION}}',
      },
      null,
      2,
    )}\n`,
    'README.md': `**English** · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

<!-- prelude:template-only:start -->
# Prelude

Storefront link to vionxmeren/prelude.
<!-- prelude:template-only:end -->

<!-- prelude:generated-only:start
[![CI](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/ci.yml/badge.svg?branch=production)](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/actions/workflows/ci.yml)
prelude:generated-only:end -->

# {{PROJECT_TITLE}}

{{DESCRIPTION}}

- **Template handbook:** [Overview](https://{{OWNER}}.github.io/{{PROJECT_NAME}}/handbook/overview/)

See {{TEMPLATE_REPO}}.
`,
    LICENSE: 'MIT License\n\nCopyright (c) {{YEAR}} {{OWNER}}\n',
    'CHANGELOG.md': '# Changelog\n\n## [0.1.0] (2026-12-01)\n\n- Old entry.\n',
    'version.txt': '0.1.0\n',
    '.release-please-manifest.json': '{\n  ".": "0.1.0"\n}\n',
    'release-please-config.json': `${JSON.stringify(
      {
        'include-component-in-tag': false,
        packages: {
          '.': {
            'release-type': 'simple',
            'package-name': 'prelude',
            'initial-version': '0.1.0',
            'include-v-in-tag': true,
          },
        },
      },
      null,
      2,
    )}\n`,
    'AGENTS.md': '# AGENTS\n\nPersonal {{OWNER}} handle and GPG rules.\n',
    '.lychee.toml': 'exclude = [\n  "localhost",\n  # Generated GitHub Pages URL exclusion is inserted by init.\n]\n',
    'package-lock.json': `${JSON.stringify(
      {
        name: 'prelude',
        lockfileVersion: 3,
        packages: {
          '': { name: 'prelude', version: '0.0.0' },
          docs: { name: 'prelude-docs', version: '0.0.0' },
          'node_modules/@rolldown/binding-linux-x64-gnu': { version: '1.0.0', optional: true },
        },
      },
      null,
      4,
    )}\n`,
    'docs/package.json': `${JSON.stringify(
      { name: 'prelude-docs', version: '0.0.0', private: true, type: 'module' },
      null,
      2,
    )}\n`,
    'docs/astro.config.mjs': HANDBOOK_CONFIG,
    'docs/src/content/docs/handbook/overview.md': '# Overview\n',
    'docs/src/content/docs/ja/handbook/overview.md': '# 概要\n',
    'docs/src/content/docs/zh-cn/handbook/overview.md': '# 概述\n',
    'docs/index.mdx': '# {{PROJECT_TITLE}}\n\n{{DESCRIPTION}}\n',
    '.github/CODEOWNERS': '# Owners\n* @{{OWNER}}\n/docs/ @{{OWNER}}\n',
    '.github/labels.yml': `# prelude:template-only:start
- name: internal-only
  color: '000000'
# prelude:template-only:end
- name: bug
  color: 'b42318'
  description: Something is broken.
`,
    '.github/workflows/ci.yml':
      'jobs:\n  build:\n    if: ${{ github.event_name == \'pull_request\' }}\n    env:\n      TOKEN: ${{GITHUB_TOKEN}}\n',
    'src/example.mjs': 'export const owner = "{{OWNER}}";\nexport const email = "{{EMAIL}}";\n',
    'scripts/init.mjs': 'export const marker = "Malformed prelude:generated-only:start marker";\n',
    'scripts/init.test.mjs':
      "const fixture = '{{OWNER}} {{PROJECT_NAME}}';\n// <!-- prelude:template-only:start -->\n",
    'scripts/render-brand.mjs': 'export const owner = "{{OWNER}}";\n',
    'assets/logo.png': Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x00, 0x7b, 0x7b, 0x4f, 0x57, 0x4e, 0x45, 0x52, 0x7d, 0x7d,
    ]),
    'node_modules/pkg/README.md': '{{OWNER}} should stay untouched\n',
    'docs/dist/index.html': '{{OWNER}} should stay untouched\n',
    'docs/.astro/types.d.ts': 'export type X = "{{OWNER}}";\n',
    'assets/brand/export/note.svg': '<svg><!-- {{OWNER}} should stay untouched --></svg>\n',
    ...extra,
  };
}

async function makeFixture(extraFiles = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prelude-init-'));
  const files = fixtureFiles(extraFiles);
  for (const [relativePath, content] of Object.entries(files)) {
    const absolutePath = path.join(root, ...relativePath.split('/'));
    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, content);
  }
  return root;
}

async function removeFixture(root) {
  await fs.rm(root, { recursive: true, force: true });
}

async function snapshotTree(root) {
  const snapshot = new Map();
  async function walk(dir, rel) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      const absolutePath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        snapshot.set(`${childRel}/`, 'dir');
        await walk(absolutePath, childRel);
      } else if (entry.isFile()) {
        const buffer = await fs.readFile(absolutePath);
        snapshot.set(childRel, buffer.toString('base64'));
      }
    }
  }
  await walk(root, '');
  return snapshot;
}

async function exists(root, relativePath) {
  try {
    await fs.access(path.join(root, ...relativePath.split('/')));
    return true;
  } catch {
    return false;
  }
}

async function read(root, relativePath) {
  return fs.readFile(path.join(root, ...relativePath.split('/')), 'utf8');
}

test('validation helpers accept valid values and reject invalid ones', () => {
  assert.equal(validateProjectName('acme-widget'), true);
  assert.equal(validateProjectName('a1'), true);
  assert.equal(validateProjectName('Acme-Widget'), false);
  assert.equal(validateProjectName('-acme'), false);
  assert.equal(validateProjectName('.acme'), false);
  assert.equal(validateProjectName('acme_widget'), false);
  assert.equal(validateProjectName(''), false);

  assert.equal(validateOwner('octocat'), true);
  assert.equal(validateOwner('my-org'), true);
  assert.equal(validateOwner('a'), true);
  assert.equal(validateOwner('-bad'), false);
  assert.equal(validateOwner('bad-'), false);
  assert.equal(validateOwner('bad--name'), false);
  assert.equal(validateOwner('bad_name'), false);
  assert.equal(validateOwner('a'.repeat(40)), false);

  assert.equal(validateEmail('maintainer@example.com'), true);
  assert.equal(validateEmail('bad'), false);
  assert.equal(validateEmail('bad@example'), false);
  assert.equal(validateEmail('bad @example.com'), false);

  assert.equal(validateYear('2026'), true);
  assert.equal(validateYear(2026), true);
  assert.equal(validateYear('26'), false);
  assert.equal(validateYear('abcd'), false);
  assert.equal(validateYear('20266'), false);

  assert.equal(validateDescription('A tiny widget toolkit.'), true);
  assert.equal(validateDescription(''), false);
  assert.equal(validateDescription('line one\nline two'), false);
  assert.equal(validateTitle('Acme Widget'), true);
  assert.equal(validateTitle(''), false);
  assert.equal(validateTemplateRepo('octocat/prelude'), true);
  assert.equal(validateTemplateRepo('octocat'), false);
  assert.equal(validateTemplateRepo('bad owner/prelude'), false);

  assert.equal(titleCase('acme-widget'), 'Acme Widget');
  assert.equal(titleCase('my-cool-app'), 'My Cool App');
});

test('parseInitArgs handles flags, inline values, and errors', () => {
  const parsed = parseInitArgs([
    '--name',
    'acme-widget',
    '--title=Acme Widget',
    '--owner',
    'octocat',
    '--description',
    'A tiny widget toolkit.',
    '--email=maintainer@example.com',
    '--year',
    '2026',
    '--template-repo',
    'octocat/prelude',
    '--strip-handbook',
    '--setup-github',
    '--dry-run',
    '--yes',
    '--force',
  ]);
  assert.equal(parsed.name, 'acme-widget');
  assert.equal(parsed.title, 'Acme Widget');
  assert.equal(parsed.email, 'maintainer@example.com');
  assert.equal(parsed.stripHandbook, true);
  assert.equal(parsed.setupGithub, true);
  assert.equal(parsed.dryRun, true);
  assert.equal(parsed.yes, true);
  assert.equal(parsed.force, true);
  assert.throws(() => parseInitArgs(['--unknown']), /Unknown option/);
  assert.throws(() => parseInitArgs(['--name']), /requires a value/);
  assert.throws(() => parseInitArgs(['positional']), /Unknown option/);
});

test('replacePlaceholders replaces all tokens and leaves unknown tokens alone', () => {
  const input =
    '{{PROJECT_NAME}}|{{PROJECT_TITLE}}|{{OWNER}}|{{DESCRIPTION}}|{{EMAIL}}|{{YEAR}}|{{TEMPLATE_REPO}}|{{UNKNOWN_TOKEN}}|${{ github.sha }}|${{GITHUB_TOKEN}}|{{lowercase}}';
  const output = replacePlaceholders(input, BASE_VALUES);
  assert.equal(
    output,
    'acme-widget|Acme Widget|octocat|A tiny widget toolkit.|maintainer@example.com|2026|octocat/prelude|{{UNKNOWN_TOKEN}}|${{ github.sha }}|${{GITHUB_TOKEN}}|{{lowercase}}',
  );
});

test('processBlocks strips template-only blocks and unwraps generated-only blocks', () => {
  const input = `Before

<!-- prelude:template-only:start -->
Secret storefront
<!-- prelude:template-only:end -->

<!-- prelude:generated-only:start
[![CI](https://github.com/{{OWNER}}/{{PROJECT_NAME}}/badge.svg)](https://github.com/{{OWNER}}/{{PROJECT_NAME}})
prelude:generated-only:end -->

# {{PROJECT_TITLE}}

# prelude:template-only:start
yaml-secret: true
# prelude:template-only:end
After
`;
  const result = processBlocksDetailed(input);
  assert.equal(result.strippedBlocks, 2);
  assert.equal(result.unwrappedBlocks, 1);
  assert.doesNotMatch(result.content, /Secret storefront/);
  assert.doesNotMatch(result.content, /prelude:template-only/);
  assert.doesNotMatch(result.content, /prelude:generated-only/);
  assert.doesNotMatch(result.content, /yaml-secret/);
  assert.match(result.content, /\[!\[CI\]\(https:\/\/github\.com\/\{\{OWNER\}\}\/\{\{PROJECT_NAME\}\}\/badge\.svg\)/);
  assert.match(result.content, /# \{\{PROJECT_TITLE\}\}/);
  assert.match(result.content, /^Before\n\n\[!\[CI\]/);
  assert.match(result.content, /After\n$/);
  assert.equal(processBlocks(input), result.content);
});

test('processBlocks handles inline markers and keeps generated content', () => {
  const input = 'Start <!-- prelude:template-only:start -->hidden<!-- prelude:template-only:end -->middle <!-- prelude:generated-only:start visible prelude:generated-only:end -->end';
  const result = processBlocks(input);
  assert.equal(result, 'Start middle  visible end');
});

test('processBlocks fails on malformed, nested, and unbalanced markers', () => {
  assert.throws(
    () => processBlocks('<!-- prelude:template-only:start -->\nno end\n'),
    /Unclosed/,
  );
  assert.throws(
    () => processBlocks('# prelude:template-only:end\n'),
    /Unmatched/,
  );
  assert.throws(
    () =>
      processBlocks(
        '<!-- prelude:template-only:start -->\n<!-- prelude:template-only:start -->\nx\n<!-- prelude:template-only:end -->\n<!-- prelude:template-only:end -->\n',
      ),
    /Nested/,
  );
  assert.throws(
    () =>
      processBlocks(
        '<!-- prelude:template-only:start -->\n<!-- prelude:generated-only:start\nx\nprelude:generated-only:end -->\n<!-- prelude:template-only:end -->\n',
      ),
    /Nested/,
  );
  assert.throws(
    () =>
      processBlocks(
        '<!-- prelude:generated-only:start\nx\n',
      ),
    /Unclosed/,
  );
  assert.throws(
    () => processBlocks('prelude:generated-only:end -->\n'),
    /Unmatched/,
  );
  assert.throws(
    () => processBlocks('<!-- prelude:template-only:start ->\nx\n'),
    /Malformed/,
  );
  assert.throws(
    () => processBlocks('<!-- prelude:generated-only:start -->\nx\nprelude:generated-only:end -->\n'),
    /Malformed/,
  );
  assert.throws(
    () => processBlocks('prelude:template-only:start\n'),
    /Malformed/,
  );
});

test('full init personalizes files, resets release state, and writes metadata', async () => {
  const root = await makeFixture();
  try {
    const result = await runInit({ ...BASE_OPTIONS, root });
    assert.equal(result.exitCode, 0, result.error ?? JSON.stringify(result.leftovers));
    assert.equal(result.ok, true);

    const readme = await read(root, 'README.md');
    assert.doesNotMatch(readme, /Storefront link/);
    assert.doesNotMatch(readme, /prelude:template-only/);
    assert.doesNotMatch(readme, /prelude:generated-only/);
    assert.match(readme, /\[!\[CI\]\(https:\/\/github\.com\/octocat\/acme-widget\/actions\/workflows\/ci\.yml\/badge\.svg\?branch=production\)\]/);
    assert.match(readme, /# Acme Widget/);
    assert.match(readme, /A tiny widget toolkit\./);
    assert.match(readme, /See octocat\/prelude\./);
    assert.doesNotMatch(readme, /\{\{[A-Z_]+\}\}/);

    const license = await read(root, 'LICENSE');
    assert.equal(license, 'MIT License\n\nCopyright (c) 2026 octocat\n');
    const codeowners = await read(root, '.github/CODEOWNERS');
    assert.match(codeowners, /\* @octocat/);
    assert.match(codeowners, /\/docs\/ @octocat/);

    const labels = await read(root, '.github/labels.yml');
    assert.doesNotMatch(labels, /internal-only/);
    assert.doesNotMatch(labels, /prelude:template-only/);
    assert.match(labels, /name: bug/);

    const rootPkg = JSON.parse(await read(root, 'package.json'));
    assert.equal(rootPkg.name, 'acme-widget');
    assert.equal(rootPkg.description, 'A tiny widget toolkit.');
    const docsPkg = JSON.parse(await read(root, 'docs/package.json'));
    assert.equal(docsPkg.name, 'acme-widget-docs');

    assert.equal(await read(root, 'CHANGELOG.md'), CHANGELOG_HEADER);
    assert.deepEqual(JSON.parse(await read(root, '.release-please-manifest.json')), { '.': '0.0.0' });
    assert.equal((await read(root, 'version.txt')).trim(), '0.0.0');
    const releaseConfig = JSON.parse(await read(root, 'release-please-config.json'));
    assert.equal(releaseConfig.packages['.']['package-name'], 'acme-widget');
    assert.equal(releaseConfig.packages['.']['initial-version'], '0.1.0');
    assert.equal(releaseConfig['include-component-in-tag'], false);
    const lycheeConfig = await read(root, '.lychee.toml');
    assert.ok(lycheeConfig.includes('  "https://octocat\\\\.github\\\\.io/acme-widget/",'));

    const lock = JSON.parse(await read(root, 'package-lock.json'));
    assert.equal(lock.name, 'acme-widget');
    assert.equal(lock.packages[''].name, 'acme-widget');
    assert.equal(lock.packages.docs.name, 'acme-widget-docs');
    assert.equal(lock.packages['node_modules/@rolldown/binding-linux-x64-gnu'].version, '1.0.0');

    assert.equal(await exists(root, 'AGENTS.md'), false);
    assert.equal(await exists(root, 'package-lock.json'), true);

    const metadata = JSON.parse(await read(root, '.prelude.json'));
    assert.deepEqual(metadata, {
      initialized: true,
      template: 'octocat/prelude',
      templateVersion: '0.1.0',
      initializedAt: '2026-12-21T12:00:00.000Z',
      name: 'acme-widget',
      owner: 'octocat',
      title: 'Acme Widget',
      description: 'A tiny widget toolkit.',
    });

    const example = await read(root, 'src/example.mjs');
    assert.match(example, /octocat/);
    assert.match(example, /maintainer@example\.com/);
    const mdx = await read(root, 'docs/index.mdx');
    assert.match(mdx, /# Acme Widget/);
    assert.match(mdx, /A tiny widget toolkit\./);

    const workflow = await read(root, '.github/workflows/ci.yml');
    assert.match(workflow, /\$\{\{ github\.event_name == 'pull_request' \}\}/);
    assert.match(workflow, /\$\{\{GITHUB_TOKEN\}\}/);

    assert.equal(
      await read(root, 'scripts/init.mjs'),
      'export const marker = "Malformed prelude:generated-only:start marker";\n',
    );
    assert.equal(
      await read(root, 'scripts/init.test.mjs'),
      "const fixture = '{{OWNER}} {{PROJECT_NAME}}';\n// <!-- prelude:template-only:start -->\n",
    );
    assert.equal(await read(root, 'scripts/render-brand.mjs'), 'export const owner = "octocat";\n');

    const binary = await fs.readFile(path.join(root, 'assets', 'logo.png'));
    assert.equal(binary.includes(Buffer.from('{{OWNER}}')), true);

    assert.equal(await read(root, 'node_modules/pkg/README.md'), '{{OWNER}} should stay untouched\n');
    assert.equal(await read(root, 'docs/dist/index.html'), '{{OWNER}} should stay untouched\n');
    assert.equal(await read(root, 'docs/.astro/types.d.ts'), 'export type X = "{{OWNER}}";\n');
    assert.equal(
      await read(root, 'assets/brand/export/note.svg'),
      '<svg><!-- {{OWNER}} should stay untouched --></svg>\n',
    );
  } finally {
    await removeFixture(root);
  }
});

test('defaults title, year, and template repo; custom template repo is replaced', async () => {
  const root = await makeFixture({
    'docs/extra.txt': 'Template source: {{TEMPLATE_REPO}}\n',
  });
  try {
    const result = await runInit({
      root,
      yes: true,
      name: 'my-cool-app',
      owner: 'octocat',
      description: 'Another toolkit.',
      email: 'dev@example.com',
    });
    assert.equal(result.exitCode, 0, result.error);
    assert.equal(result.values.title, 'My Cool App');
    assert.equal(result.values.year, String(new Date().getFullYear()));
    assert.equal(result.values.templateRepo, 'octocat/prelude');
    const pkg = JSON.parse(await read(root, 'package.json'));
    assert.equal(pkg.name, 'my-cool-app');
    assert.equal(JSON.parse(await read(root, 'docs/package.json')).name, 'my-cool-app-docs');
    assert.match(await read(root, 'docs/extra.txt'), /Template source: octocat\/prelude/);
    const metadata = JSON.parse(await read(root, '.prelude.json'));
    assert.equal(metadata.templateVersion, '0.1.0');
  } finally {
    await removeFixture(root);
  }
});

test('dry-run leaves every file untouched', async () => {
  const root = await makeFixture();
  try {
    const before = await snapshotTree(root);
    const result = await runInit({ ...BASE_OPTIONS, root, dryRun: true });
    assert.equal(result.exitCode, 0, result.error);
    assert.equal(result.dryRun, true);
    assert.equal(await exists(root, '.prelude.json'), false);
    assert.equal(await exists(root, 'AGENTS.md'), true);
    assert.equal(await exists(root, 'package-lock.json'), true);
    assert.ok(result.changed.length > 0);
    assert.ok(result.deleted.includes('AGENTS.md'));
    assert.equal(result.deleted.includes('package-lock.json'), false);
    const after = await snapshotTree(root);
    assert.deepEqual(after, before);
  } finally {
    await removeFixture(root);
  }
});

test('second run is refused unless --force is passed', async () => {
  const root = await makeFixture();
  try {
    const first = await runInit({ ...BASE_OPTIONS, root });
    assert.equal(first.exitCode, 0, first.error);
    const before = await snapshotTree(root);

    const second = await runInit({ ...BASE_OPTIONS, root });
    assert.equal(second.exitCode, 1);
    assert.equal(second.ok, false);
    assert.match(second.error, /already initialized/);
    assert.deepEqual(await snapshotTree(root), before);

    const forced = await runInit({ ...BASE_OPTIONS, root, force: true });
    assert.equal(forced.exitCode, 0, forced.error);
    assert.equal(forced.ok, true);
  } finally {
    await removeFixture(root);
  }
});

test('leftover placeholders are reported and fail init unless --force is passed', async () => {
  const root = await makeFixture({
    'docs/extra.md': '# Extra\n\nThis line has {{UNKNOWN_TOKEN}} left.\n',
  });
  try {
    const result = await runInit({ ...BASE_OPTIONS, root });
    assert.equal(result.exitCode, 1);
    assert.equal(result.ok, false);
    assert.equal(result.leftovers.length, 1);
    assert.equal(result.leftovers[0].file, 'docs/extra.md');
    assert.equal(result.leftovers[0].line, 3);
    assert.equal(result.leftovers[0].token, '{{UNKNOWN_TOKEN}}');
  } finally {
    await removeFixture(root);
  }

  const forcedRoot = await makeFixture({
    'docs/extra.md': '# Extra\n\nThis line has {{UNKNOWN_TOKEN}} left.\n',
  });
  try {
    const result = await runInit({ ...BASE_OPTIONS, root: forcedRoot, force: true });
    assert.equal(result.exitCode, 0, result.error);
    assert.equal(result.ok, true);
    assert.equal(result.leftovers.length, 1);
  } finally {
    await removeFixture(forcedRoot);
  }
});

test('documentation examples using {{UPPER_SNAKE}} do not fail the leftover check', async () => {
  const root = await makeFixture({
    'docs/example.md': '# Example\n\nUse `{{UPPER_SNAKE}}` tokens as a naming pattern.\n',
  });
  try {
    const result = await runInit({ ...BASE_OPTIONS, root });
    assert.equal(result.exitCode, 0, result.error ?? JSON.stringify(result.leftovers));
    assert.equal(result.ok, true);
    assert.equal(result.leftovers.length, 0);
  } finally {
    await removeFixture(root);
  }
});

test('invalid input fails before changing files', async () => {
  const root = await makeFixture();
  try {
    const before = await snapshotTree(root);
    const result = await runInit({
      ...BASE_OPTIONS,
      root,
      name: 'Bad Name',
      email: 'not-an-email',
      year: '20',
    });
    assert.equal(result.exitCode, 1);
    assert.equal(result.ok, false);
    assert.match(result.error, /Project name/);
    assert.match(result.error, /Email/);
    assert.match(result.error, /Year/);
    assert.deepEqual(await snapshotTree(root), before);
  } finally {
    await removeFixture(root);
  }
});

test('missing required files and missing non-interactive flags are refused', async () => {
  const emptyRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'prelude-empty-'));
  try {
    const result = await runInit({ ...BASE_OPTIONS, root: emptyRoot });
    assert.equal(result.exitCode, 1);
    assert.match(result.error, /package\.json/);
    assert.match(result.error, /README\.md/);
  } finally {
    await removeFixture(emptyRoot);
  }

  const root = await makeFixture();
  try {
    const result = await runInit({ root, yes: true, name: 'acme-widget', owner: 'octocat' });
    assert.equal(result.exitCode, 1);
    assert.match(result.error, /Description/);
    assert.match(result.error, /Email/);
  } finally {
    await removeFixture(root);
  }
});

test('malformed markers abort init without changing files', async () => {
  const root = await makeFixture({
    'README.md': '# {{PROJECT_TITLE}}\n\n<!-- prelude:template-only:start -->\nNever closed\n',
  });
  try {
    const before = await snapshotTree(root);
    const result = await runInit({ ...BASE_OPTIONS, root });
    assert.equal(result.exitCode, 1);
    assert.equal(result.ok, false);
    assert.match(result.error, /Unclosed/);
    assert.deepEqual(await snapshotTree(root), before);
  } finally {
    await removeFixture(root);
  }
});

test('strip-handbook removes handbook directories, sidebar group, and README bullet', async () => {
  const root = await makeFixture();
  try {
    const result = await runInit({ ...BASE_OPTIONS, root, stripHandbook: true });
    assert.equal(result.exitCode, 0, result.error);
    assert.equal(await exists(root, 'docs/src/content/docs/handbook'), false);
    assert.equal(await exists(root, 'docs/src/content/docs/ja/handbook'), false);
    assert.equal(await exists(root, 'docs/src/content/docs/zh-cn/handbook'), false);
    assert.equal(result.handbook.removedDirs.length, 3);
    assert.equal(result.handbook.sidebarChanged, true);

    const config = await read(root, 'docs/astro.config.mjs');
    assert.doesNotMatch(config, /Template handbook/);
    assert.doesNotMatch(config, /handbook\/overview/);
    assert.doesNotMatch(config, /directory: 'handbook'/);
    assert.match(config, /label: 'Start here'/);
    assert.match(config, /label: 'Standards'/);
    assert.doesNotMatch(config, /\{\{[A-Z_]+\}\}/);

    const readme = await read(root, 'README.md');
    assert.doesNotMatch(readme, /Template handbook:/);
    assert.doesNotMatch(readme, /\/handbook\//);
  } finally {
    await removeFixture(root);
  }
});

test('without --strip-handbook the handbook and sidebar stay intact', async () => {
  const root = await makeFixture();
  try {
    const result = await runInit({ ...BASE_OPTIONS, root });
    assert.equal(result.exitCode, 0, result.error);
    assert.equal(await exists(root, 'docs/src/content/docs/handbook/overview.md'), true);
    assert.equal(await exists(root, 'docs/src/content/docs/ja/handbook/overview.md'), true);
    assert.equal(await exists(root, 'docs/src/content/docs/zh-cn/handbook/overview.md'), true);
    assert.match(await read(root, 'docs/astro.config.mjs'), /Template handbook/);
    assert.match(await read(root, 'README.md'), /Template handbook:/);
  } finally {
    await removeFixture(root);
  }
});

test('strip-handbook handles a config without a sidebar gracefully', async () => {
  const root = await makeFixture({ 'docs/astro.config.mjs': NO_SIDEBAR_CONFIG });
  try {
    const result = await runInit({ ...BASE_OPTIONS, root, stripHandbook: true });
    assert.equal(result.exitCode, 0, result.error);
    assert.equal(result.handbook.sidebarChanged, false);
    assert.match(result.handbook.sidebarNote, /no sidebar/);
    assert.equal(await read(root, 'docs/astro.config.mjs'), NO_SIDEBAR_CONFIG);
  } finally {
    await removeFixture(root);
  }
});

test('removeHandbookSidebar removes only the handbook group and keeps valid syntax', () => {
  const result = removeHandbookSidebar(HANDBOOK_CONFIG);
  assert.equal(result.changed, true);
  assert.equal(result.removedCount, 1);
  assert.doesNotMatch(result.content, /Template handbook/);
  assert.match(result.content, /label: 'Start here'/);
  assert.match(result.content, /label: 'Standards'/);
  assert.match(result.content, /items: \['standards\/commits'\]/);
  const noMatch = removeHandbookSidebar(NO_SIDEBAR_CONFIG);
  assert.equal(noMatch.changed, false);
  assert.equal(noMatch.content, NO_SIDEBAR_CONFIG);
  const otherOnly = removeHandbookSidebar(
    "sidebar: [{ label: 'Start here', items: ['index'] }, { label: 'Guides', items: ['guides/a'] }]",
  );
  assert.equal(otherOnly.changed, false);
});

test('removeHandbookSidebar handles a sidebar declared as a const variable', () => {
  const result = removeHandbookSidebar(VARIABLE_SIDEBAR_CONFIG);
  assert.equal(result.changed, true);
  assert.equal(result.removedCount, 1);
  assert.doesNotMatch(result.content, /Template handbook/);
  assert.doesNotMatch(result.content, /handbook\/overview/);
  assert.match(result.content, /label: 'Start here'/);
  assert.match(result.content, /label: 'Standards'/);
  assert.match(result.content, /starlight\(\{ sidebar \}\)/);
  assert.match(result.content, /const sidebar = \[/);
});

test('--setup-github invokes the setup callback with args based on --yes and --dry-run', async () => {
  const root = await makeFixture();
  try {
    const calls = [];
    const result = await runInit({
      ...BASE_OPTIONS,
      root,
      setupGithub: true,
      invokeSetupGithub: async (args) => {
        calls.push(args);
        return 0;
      },
    });
    assert.equal(result.exitCode, 0, result.error);
    assert.deepEqual(calls, [{ repo: 'octocat/acme-widget', yes: true, dryRun: false }]);
    assert.equal(result.setupGithub.invoked, true);
    assert.equal(result.setupGithub.exitCode, 0);
  } finally {
    await removeFixture(root);
  }

  const dryRoot = await makeFixture();
  try {
    const calls = [];
    const result = await runInit({
      ...BASE_OPTIONS,
      root: dryRoot,
      dryRun: true,
      setupGithub: true,
      invokeSetupGithub: async (args) => {
        calls.push(args);
        return 0;
      },
    });
    assert.equal(result.exitCode, 0, result.error);
    assert.equal(calls.length, 0);
    assert.equal(result.setupGithub.invoked, false);
    assert.equal(result.setupGithub.planned, true);
  } finally {
    await removeFixture(dryRoot);
  }
});

test('strip-handbook with no handbook group still succeeds', async () => {
  const root = await makeFixture({
    'docs/astro.config.mjs': "export default defineConfig({ integrations: [starlight({ sidebar: [{ label: 'Start here', items: ['index'] }] })] });\n",
  });
  try {
    const result = await runInit({ ...BASE_OPTIONS, root, stripHandbook: true });
    assert.equal(result.exitCode, 0, result.error);
    assert.equal(result.handbook.sidebarChanged, false);
    assert.match(result.handbook.sidebarNote, /no Template handbook sidebar group/);
  } finally {
    await removeFixture(root);
  }
});
