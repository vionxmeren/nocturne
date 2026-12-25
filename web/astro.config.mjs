// @ts-check
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

const webRoot = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(webRoot, '..');

/** Writes module attribution per chunk for scripts/check-bundle-size.mjs. */
function bundleReportPlugin() {
  return {
    name: 'nocturne-bundle-report',
    /**
     * @param {unknown} _options
     * @param {Record<string, any>} bundle
     */
    generateBundle(_options, bundle) {
      const chunks = [];
      for (const [fileName, output] of Object.entries(bundle)) {
        if (output.type !== 'chunk') continue;
        /** @type {Record<string, number>} */
        const groups = { motion: 0, beui: 0, keyline: 0, uisfx: 0, react: 0, core: 0, other: 0 };
        for (const [id, info] of Object.entries(output.modules ?? {})) {
          const length = info && typeof info === 'object' && 'renderedLength' in info ? Number(info.renderedLength) || 0 : 0;
          const normalized = id.replace(/\\/g, '/');
          let group = 'other';
          if (normalized.includes('/node_modules/motion/') || normalized.includes('/node_modules/framer-motion/')) group = 'motion';
          else if (normalized.includes('/components/beui/')) group = 'beui';
          else if (normalized.includes('/node_modules/@keyline-icons/')) group = 'keyline';
          else if (normalized.includes('/node_modules/uisfx/')) group = 'uisfx';
          else if (normalized.includes('/node_modules/react') || normalized.includes('/node_modules/scheduler/')) group = 'react';
          else if (normalized.includes('/packages/core/')) group = 'core';
          groups[group] += length;
        }
        chunks.push({
          fileName,
          bytes: Buffer.byteLength(output.code, 'utf8'),
          isEntry: output.isEntry === true,
          isDynamicEntry: output.isDynamicEntry === true,
          imports: output.imports ?? [],
          dynamicImports: output.dynamicImports ?? [],
          groups,
        });
      }
      const reportPath = path.join(rootDir, '.cache', 'bundle-report.json');
      mkdirSync(path.dirname(reportPath), { recursive: true });
      writeFileSync(reportPath, `${JSON.stringify({ generatedAt: new Date().toISOString(), chunks }, null, 2)}\n`, 'utf8');
    },
  };
}

const cfPagesUrl = process.env.CF_PAGES_URL;
const repository = process.env.GITHUB_REPOSITORY || '';
const [repoOwner, repoName] = repository.split('/');

const owner = repoOwner || 'vionxmeren';
const projectName = repoName || 'nocturne';
const hasPlaceholders = owner.includes('{{') || projectName.includes('{{');

const site = cfPagesUrl || (hasPlaceholders ? 'http://localhost:4321' : `https://${owner}.github.io`);
const base = process.env.SITE_BASE || (cfPagesUrl || hasPlaceholders ? '/' : `/${projectName}`);

export default defineConfig({
  site,
  base,
  integrations: [react()],
  vite: {
    plugins: [tailwindcss(), bundleReportPlugin()],
  },
});
