// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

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
    plugins: [tailwindcss()],
  },
});
