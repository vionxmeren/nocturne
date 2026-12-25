import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'assets', 'brand', 'src');
const exportDir = path.join(root, 'assets', 'brand', 'export');
const docsBrandDir = path.join(root, 'docs', 'public', 'brand');
const webBrandDir = path.join(root, 'web', 'public', 'brand');

await mkdir(exportDir, { recursive: true });
await mkdir(docsBrandDir, { recursive: true });
await mkdir(webBrandDir, { recursive: true });

const exports = [
  ['logo.svg', 'logo-512.png'],
  ['logo-light.svg', 'logo-light-512.png'],
  ['banner-light.svg', 'banner-light.png'],
  ['banner-dark.svg', 'banner-dark.png'],
  ['social-preview.svg', 'social-preview.png'],
  ['og-default.svg', 'og-default.png'],
  ['favicon.svg', 'favicon-64.png'],
];

for (const [input, output] of exports) {
  await sharp(path.join(srcDir, input))
    .png({ compressionLevel: 9 })
    .toFile(path.join(exportDir, output));
  console.log(`rendered ${output}`);
}

await copyFile(path.join(srcDir, 'logo.svg'), path.join(docsBrandDir, 'logo.svg'));
await copyFile(path.join(exportDir, 'og-default.png'), path.join(docsBrandDir, 'og-default.png'));
await copyFile(path.join(srcDir, 'banner-light.svg'), path.join(docsBrandDir, 'banner-light.svg'));
await copyFile(path.join(srcDir, 'banner-dark.svg'), path.join(docsBrandDir, 'banner-dark.svg'));
await copyFile(path.join(srcDir, 'favicon.svg'), path.join(root, 'docs', 'public', 'favicon.svg'));
await copyFile(path.join(srcDir, 'favicon.svg'), path.join(root, 'web', 'public', 'favicon.svg'));
await copyFile(path.join(exportDir, 'og-default.png'), path.join(webBrandDir, 'og-default.png'));
await copyFile(path.join(exportDir, 'social-preview.png'), path.join(webBrandDir, 'social-preview.png'));

console.log('copied docs and web site brand assets');
