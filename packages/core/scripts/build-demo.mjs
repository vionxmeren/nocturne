import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDemoDoc, renderCard } from '../dist/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'demo');

export function buildDemoHtml() {
  const doc = createDemoDoc();
  const dusk = renderCard(doc, { themeOverride: 'dusk', idSalt: 'dusk-demo' });
  const paper = renderCard(doc, { themeOverride: 'paper', idSalt: 'paper-demo' });
  const duskStatic = renderCard(doc, { themeOverride: 'dusk', static: true, idSalt: 'dusk-static-demo' });
  const paperStatic = renderCard(doc, { themeOverride: 'paper', static: true, idSalt: 'paper-static-demo' });
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nocturne core demo</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #0B0B12; color: #DDDDF5; font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 960px; margin: 0 auto; padding: 40px 20px 72px; }
  h1 { font-family: Fraunces, Georgia, "Times New Roman", serif; font-weight: 500; font-size: 34px; margin: 0 0 8px; }
  p { color: #8E90B8; line-height: 1.55; margin: 0 0 28px; }
  section { margin: 0 0 40px; }
  h2 { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 12px; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: #8085C9; margin: 0 0 12px; }
  .stage { padding: 16px; border: 1px solid #262644; border-radius: 20px; background: #1B1B2D; overflow-x: auto; }
  .stage.paper { background: #DFDFF0; border-color: #C6C7E2; }
  .stage svg { display: block; width: 100%; height: auto; min-width: 560px; border-radius: 14px; }
  .grid { display: grid; grid-template-columns: 1fr; gap: 24px; }
</style>
</head>
<body>
<main>
  <h1>Nocturne core demo</h1>
  <p>Both theme presets rendered by <code>@nocturne/core</code> from one document and one data snapshot. The lower pair is the static twin; the animated pair honors reduced motion.</p>
  <div class="grid">
    <section>
      <h2>Dusk, animated</h2>
      <div class="stage">${dusk}</div>
    </section>
    <section>
      <h2>Paper, animated</h2>
      <div class="stage paper">${paper}</div>
    </section>
    <section>
      <h2>Dusk, static</h2>
      <div class="stage">${duskStatic}</div>
    </section>
    <section>
      <h2>Paper, static</h2>
      <div class="stage paper">${paperStatic}</div>
    </section>
  </div>
</main>
</body>
</html>
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await mkdir(outDir, { recursive: true });
  const doc = createDemoDoc();
  const html = buildDemoHtml();
  await writeFile(join(outDir, 'index.html'), html, 'utf8');
  await writeFile(join(outDir, 'dusk.svg'), renderCard(doc, { themeOverride: 'dusk', idSalt: 'dusk-demo' }), 'utf8');
  await writeFile(join(outDir, 'paper.svg'), renderCard(doc, { themeOverride: 'paper', idSalt: 'paper-demo' }), 'utf8');
  console.log(`Wrote demo page to ${join(outDir, 'index.html')} (${html.length} bytes)`);
}
