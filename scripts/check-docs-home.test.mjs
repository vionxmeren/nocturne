import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

const DOCS_HOME_PAGES = {
  en: 'docs/src/content/docs/index.mdx',
  ja: 'docs/src/content/docs/ja/index.mdx',
  'zh-CN': 'docs/src/content/docs/zh-cn/index.mdx',
};

const starlightDir = path.dirname(fileURLToPath(import.meta.resolve('@astrojs/starlight')));
const { Icons } = await import(
  pathToFileURL(path.join(starlightDir, 'components-internals', 'Icons.js')).href
);

function readCardIcons(relativePath) {
  const source = readFileSync(path.join(REPO_ROOT, relativePath), 'utf8');
  return [...source.matchAll(/<Card\b[^>]*\bicon="([^"]+)"/g)].map((match) => match[1]);
}

test('docs home cards use built-in Starlight icons in every locale', () => {
  const localeIcons = Object.fromEntries(
    Object.entries(DOCS_HOME_PAGES).map(([locale, relativePath]) => [locale, readCardIcons(relativePath)]),
  );

  for (const [locale, icons] of Object.entries(localeIcons)) {
    assert.equal(icons.length, 6, `${locale} docs home should render six cards`);
    for (const icon of icons) {
      assert.ok(
        Object.hasOwn(Icons, icon) && Icons[icon],
        `${locale} docs home card icon "${icon}" is not a built-in Starlight icon`,
      );
    }
  }

  assert.deepEqual(localeIcons.ja, localeIcons.en, 'ja docs home card icons should match English');
  assert.deepEqual(localeIcons['zh-CN'], localeIcons.en, 'zh-CN docs home card icons should match English');
});
