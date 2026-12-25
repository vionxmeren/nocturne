import { cp, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDist = path.join(root, 'web', 'dist');
const docsDist = path.join(root, 'docs', 'dist');
const target = path.join(webDist, 'docs');

for (const dir of [webDist, docsDist]) {
  const info = await stat(dir).catch(() => null);
  if (!info?.isDirectory()) {
    console.error(`Missing build output: ${path.relative(root, dir)}. Run the web and docs builds first.`);
    process.exit(1);
  }
}

await rm(target, { recursive: true, force: true });
await cp(docsDist, target, { recursive: true });
console.log(`assembled docs into ${path.relative(root, target)}`);
