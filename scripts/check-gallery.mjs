import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEMPLATES, validateCardDoc } from '../packages/core/dist/index.js';

export const GALLERY_CATEGORIES = ['profile', 'tiles', 'stats', 'repos', 'titles', 'utility'];
export const GALLERY_LICENSES = ['MIT', 'CC-BY-4.0', 'CC0-1.0', 'Apache-2.0'];
const ALLOWED_KEYS = new Set(['slug', 'title', 'description', 'author', 'authorUrl', 'license', 'category', 'template', 'doc']);
const SLUG_RE = /^[a-z0-9][a-z0-9-]{2,39}$/;
const UNSAFE_RE = /data:image\/|<script|javascript:|<foreignObject|xlink:href/i;

function text(value, max) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

export function validateGalleryManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return { ok: false, errors: ['Manifest must be a JSON object'], count: 0 };
  }
  const extraTop = Object.keys(manifest).filter((key) => !['version', 'entries'].includes(key));
  if (extraTop.length > 0) errors.push(`Unknown top-level keys: ${extraTop.join(', ')}`);
  if (manifest.version !== 1) errors.push('Manifest version must be 1');
  if (!Array.isArray(manifest.entries)) {
    errors.push('Manifest entries must be an array');
    return { ok: false, errors, count: 0 };
  }
  if (manifest.entries.length > 200) errors.push('Manifest supports at most 200 entries');
  const slugs = new Set();
  const templateIds = new Set(TEMPLATES.map((entry) => entry.id));
  manifest.entries.forEach((entry, index) => {
    const prefix = `entries[${index}]`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      errors.push(`${prefix}: entry must be an object`);
      return;
    }
    const extraKeys = Object.keys(entry).filter((key) => !ALLOWED_KEYS.has(key));
    if (extraKeys.length > 0) errors.push(`${prefix}: unknown keys ${extraKeys.join(', ')}`);
    if (!SLUG_RE.test(entry.slug ?? '')) errors.push(`${prefix}.slug: expected 3 to 40 lowercase letters, digits or dash`);
    else if (slugs.has(entry.slug)) errors.push(`${prefix}.slug: duplicate slug ${entry.slug}`);
    else slugs.add(entry.slug);
    if (!text(entry.title, 80)) errors.push(`${prefix}.title: required string up to 80 characters`);
    if (!text(entry.description, 240)) errors.push(`${prefix}.description: required string up to 240 characters`);
    if (!text(entry.author, 80)) errors.push(`${prefix}.author: required string up to 80 characters`);
    try {
      const url = new URL(entry.authorUrl);
      if (!/^https?:$/.test(url.protocol)) errors.push(`${prefix}.authorUrl: expected an http or https URL`);
    } catch {
      errors.push(`${prefix}.authorUrl: expected a valid URL`);
    }
    if (!GALLERY_LICENSES.includes(entry.license)) errors.push(`${prefix}.license: expected one of ${GALLERY_LICENSES.join(', ')}`);
    if (!GALLERY_CATEGORIES.includes(entry.category)) errors.push(`${prefix}.category: expected one of ${GALLERY_CATEGORIES.join(', ')}`);
    const hasTemplate = typeof entry.template === 'string' && entry.template.length > 0;
    const hasDoc = entry.doc && typeof entry.doc === 'object';
    if (hasTemplate === hasDoc) errors.push(`${prefix}: include exactly one of template or doc`);
    if (hasTemplate && !templateIds.has(entry.template)) errors.push(`${prefix}.template: unknown template ${entry.template}`);
    if (hasDoc) {
      const validation = validateCardDoc(entry.doc);
      if (!validation.success) errors.push(`${prefix}.doc: ${validation.issues.join('; ')}`);
      if (UNSAFE_RE.test(JSON.stringify(entry.doc))) {
        errors.push(`${prefix}.doc: embedded images, scripts and external references are not allowed`);
      }
    }
  });
  return { ok: errors.length === 0, errors, count: manifest.entries.length };
}

export function checkGalleryFile(path) {
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  return validateGalleryManifest(manifest);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = resolve(fileURLToPath(new URL('../gallery/templates.json', import.meta.url)));
  try {
    const result = checkGalleryFile(file);
    if (!result.ok) {
      console.error(`Gallery manifest failed with ${result.errors.length} error(s):`);
      for (const error of result.errors) console.error(`- ${error}`);
      process.exitCode = 1;
    } else {
      console.log(`Gallery manifest is valid (${result.count} entries).`);
    }
  } catch (error) {
    console.error(`Gallery manifest could not be read: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
