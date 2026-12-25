import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { RenderedCardFile } from './render.js';

export interface PreviewServerOptions {
  files: RenderedCardFile[];
  title: string;
  host?: string;
  port?: number;
}

export interface PreviewServerHandle {
  server: Server;
  url: string;
  port: number;
  close: () => Promise<void>;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function cardUrl(file: RenderedCardFile): string {
  return `/files/${file.path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')}`;
}

/** Builds the local preview page with every rendered card in Dusk and Paper. */
export function buildPreviewHtml(files: RenderedCardFile[], title: string): string {
  const groups = new Map<string, { label: string; items: RenderedCardFile[] }>();
  for (const file of files) {
    const group = groups.get(file.slug) ?? { label: file.slug, items: [] };
    group.items.push(file);
    groups.set(file.slug, group);
  }
  const sections = [...groups.values()]
    .map((group) => {
      const panels = group.items
        .map(
          (file) => `<figure class="panel"><figcaption>${file.theme === 'dusk' ? 'Dusk' : 'Paper'}</figcaption><img src="${cardUrl(file)}" alt="${escapeHtml(group.label)} in ${file.theme} theme"></figure>`,
        )
        .join('\n');
      return `<section class="card"><h2>${escapeHtml(group.label)}</h2><div class="panels">${panels}</div></section>`;
    })
    .join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nocturne preview | ${escapeHtml(title)}</title>
<style>
  :root { color-scheme: dark; --void: #090812; --ink: #100f1f; --dusk: #17152e; --line: rgba(200, 198, 255, 0.14); --mist: #eceaf8; --fog: #a5a3c2; --iris: #9a8cff; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--void); color: var(--mist); font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; line-height: 1.5; }
  header { padding: 32px clamp(16px, 4vw, 48px) 20px; border-bottom: 1px solid var(--line); }
  header p { margin: 0 0 4px; color: var(--iris); font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase; }
  h1 { margin: 0; font-family: Fraunces, Georgia, serif; font-size: clamp(28px, 4vw, 40px); font-weight: 600; letter-spacing: -0.02em; }
  header small { display: block; margin-top: 8px; color: var(--fog); font-size: 13px; }
  main { display: flex; flex-direction: column; gap: 28px; padding: 28px clamp(16px, 4vw, 48px) 64px; max-width: 1280px; margin: 0 auto; }
  .card { display: flex; flex-direction: column; gap: 12px; }
  h2 { margin: 0; font-size: 14px; font-weight: 600; color: var(--fog); letter-spacing: 0.02em; }
  .panels { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 360px), 1fr)); gap: 16px; align-items: start; }
  .panel { margin: 0; padding: 12px; border: 1px solid var(--line); border-radius: 16px; background: var(--ink); display: flex; flex-direction: column; gap: 8px; }
  figcaption { font-size: 11px; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: var(--fog); padding: 0 2px; }
  img { display: block; width: 100%; height: auto; border-radius: 10px; background: var(--dusk); }
  footer { padding: 0 clamp(16px, 4vw, 48px) 32px; max-width: 1280px; margin: 0 auto; color: var(--fog); font-size: 12px; width: 100%; }
  code { font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--mist); }
</style>
</head>
<body>
<header>
  <p>Nocturne preview</p>
  <h1>${escapeHtml(title)}</h1>
  <small>${files.length} rendered SVG files. Refresh data or close this server with Ctrl+C.</small>
</header>
<main>
${sections}
</main>
<footer>Rendered locally by <code>nocturne preview</code>. Cards are served as standalone SVG files, like a README image.</footer>
</body>
</html>
`;
}

/** Starts a local HTTP server that serves the preview page and each SVG file. */
export async function startPreviewServer(options: PreviewServerOptions): Promise<PreviewServerHandle> {
  const host = options.host ?? '127.0.0.1';
  const filesByPath = new Map(options.files.map((file) => [file.path, file]));
  const html = buildPreviewHtml(options.files, options.title);
  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' });
      response.end('Method Not Allowed');
      return;
    }
    if (url.pathname === '/' || url.pathname === '/index.html') {
      response.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(request.method === 'HEAD' ? undefined : html);
      return;
    }
    if (url.pathname.startsWith('/files/')) {
      let requested: string;
      try {
        requested = decodeURIComponent(url.pathname.slice('/files/'.length));
      } catch {
        response.writeHead(400);
        response.end('Bad Request');
        return;
      }
      const file = filesByPath.get(requested);
      if (!file) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('Not found');
        return;
      }
      response.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(request.method === 'HEAD' ? undefined : file.content);
      return;
    }
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? 4173, host, () => {
      server.off('error', reject);
      resolve();
    });
  });
  const address = server.address() as AddressInfo;
  const displayHost = address.address.includes(':') ? `[${address.address}]` : address.address;
  return {
    server,
    port: address.port,
    url: `http://${displayHost}:${address.port}/`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}
