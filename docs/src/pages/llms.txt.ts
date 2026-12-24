import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';

// English-only docs index for LLM and agent consumption. Links are absolute
// and follow the configured site and base path.
const PREFERRED_ORDER = [
  'index',
  'getting-started',
  'guide/editor',
  'guide/blocks',
  'guide/themes',
  'guide/data',
  'guide/publish',
  'guide/action',
  'guide/faq',
  'stack',
  'releases',
  'contributing',
  'translations',
  'standards/commits',
  'standards/markdown-and-files',
  'standards/versioning',
  'standards/accessibility',
  'handbook/overview',
  'handbook/customize',
  'handbook/github-settings',
  'handbook/project-board',
  'handbook/template-sync',
  'handbook/faq',
];

export const GET: APIRoute = async ({ site }) => {
  const rawBase = import.meta.env.BASE_URL || '/';
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const origin = site ?? new URL('http://localhost:4321');

  const pageUrl = (id: string) => {
    const path = id === 'index' ? base : `${base}${id.replace(/\/index$/, '')}/`;
    return new URL(path, origin).href;
  };

  const isEnglish = (id: string) =>
    id !== 'ja' && id !== 'zh-cn' && !id.startsWith('ja/') && !id.startsWith('zh-cn/');

  const orderIndex = (id: string) => {
    const index = PREFERRED_ORDER.indexOf(id);
    return index === -1 ? PREFERRED_ORDER.length : index;
  };

  const entries = (await getCollection('docs'))
    .filter((entry) => isEnglish(entry.id))
    .sort((a, b) => {
      const byOrder = orderIndex(a.id) - orderIndex(b.id);
      return byOrder !== 0 ? byOrder : a.id.localeCompare(b.id);
    });

  const title = process.env.PROJECT_TITLE || 'Nocturne';
  const description = process.env.PROJECT_DESCRIPTION || 'Procedural profile-card studio: design and export animated SVG GitHub cards.';

  const lines = [
    `# ${title}`,
    '',
    `> ${description}`,
    '',
    `English documentation index for ${title}.`,
    '',
    '## Docs',
    '',
    ...entries.map((entry) => {
      const pageTitle = entry.data.title ?? entry.id;
      const pageDescription = entry.data.description ? `: ${entry.data.description}` : '';
      return `- [${pageTitle}](${pageUrl(entry.id)})${pageDescription}`;
    }),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
