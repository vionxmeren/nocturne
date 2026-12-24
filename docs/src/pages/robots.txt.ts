import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const origin = site ?? new URL('http://localhost:4321');
  const sitemapUrl = new URL(`${base}sitemap-index.xml`, origin).href;

  const body = ['User-agent: *', 'Allow: /', '', `Sitemap: ${sitemapUrl}`, ''].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
