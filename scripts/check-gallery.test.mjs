import assert from 'node:assert/strict';
import test from 'node:test';
import { validateGalleryManifest } from './check-gallery.mjs';

const baseEntry = {
  slug: 'sample-card',
  title: 'Sample card',
  description: 'A valid community sample.',
  author: 'Ada',
  authorUrl: 'https://example.com/ada',
  license: 'MIT',
  category: 'stats',
  template: 'stats-panel',
};

test('accepts valid template and inline doc entries', () => {
  const result = validateGalleryManifest({
    version: 1,
    entries: [
      baseEntry,
      {
        ...baseEntry,
        slug: 'inline-doc',
        template: undefined,
        doc: {
          version: 1,
          name: 'inline',
          canvas: { width: 320, height: 180 },
          layers: [{ id: 'title', type: 'text', x: 12, y: 12, w: 280, h: 40, props: { text: 'Hello' } }],
        },
      },
    ],
  });
  assert.equal(result.ok, true, result.errors.join('; '));
  assert.equal(result.count, 2);
});

test('rejects duplicate slugs, unknown templates, unsafe docs and bad metadata', () => {
  const duplicate = validateGalleryManifest({ version: 1, entries: [baseEntry, { ...baseEntry }] });
  assert.equal(duplicate.ok, false);
  assert.match(duplicate.errors.join('; '), /duplicate slug/);
  const bad = validateGalleryManifest({
    version: 1,
    entries: [
      {
        ...baseEntry,
        slug: 'Bad Slug',
        template: 'missing',
        license: 'Proprietary',
        category: 'misc',
        authorUrl: 'ftp://example.com',
      },
      {
        ...baseEntry,
        slug: 'unsafe-doc',
        template: undefined,
        doc: {
          version: 1,
          name: 'unsafe',
          canvas: { width: 320, height: 180 },
          layers: [{ id: 'x', type: 'avatar', x: 0, y: 0, w: 80, h: 80, props: { asset: 'data:image/png;base64,AAAA' } }],
        },
      },
      { ...baseEntry, slug: 'both-fields', doc: { version: 1 } },
      { slug: 'missing-fields' },
    ],
  });
  const text = bad.errors.join('\n');
  assert.equal(bad.ok, false);
  assert.match(text, /lowercase letters/);
  assert.match(text, /unknown template/);
  assert.match(text, /license/);
  assert.match(text, /category/);
  assert.match(text, /authorUrl/);
  assert.match(text, /embedded images/);
  assert.match(text, /exactly one of template or doc/);
  assert.match(text, /title/);
});

test('rejects a malformed manifest', () => {
  assert.equal(validateGalleryManifest(null).ok, false);
  assert.equal(validateGalleryManifest({ version: 2, entries: [] }).ok, false);
  assert.equal(validateGalleryManifest({ version: 1 }).ok, false);
});
