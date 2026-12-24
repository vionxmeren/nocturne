import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createActivityDoc,
  createAsciiPortraitDoc,
  createBlankDoc,
  createEditorialDoc,
  createHeatmapDoc,
  createHeroDoc,
  createLanguagesDoc,
  createRepoDocs,
  createSectionTitleDocs,
  createStarterProfileProject,
  createStatsPanelDoc,
  createTileDocs,
  FIXTURE_REPOS,
} from '../dist/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'templates');

const files = new Map();
files.set('hero.json', createHeroDoc());
const [build, brand, learn] = createTileDocs();
files.set('build.json', build);
files.set('brand.json', brand);
files.set('learn.json', learn);
files.set('activity.json', createActivityDoc());
files.set('heatmap.json', createHeatmapDoc());
createRepoDocs().forEach((doc, index) => {
  const repoName = FIXTURE_REPOS[index]?.name ?? `repo-${index + 1}`;
  files.set(`repo-${repoName}.json`, doc);
});
const [dark, light] = createSectionTitleDocs();
files.set('title-dark.json', dark);
files.set('title-light.json', light);
files.set('editorial.json', createEditorialDoc());
files.set('stats-panel.json', createStatsPanelDoc());
files.set('ascii-portrait.json', createAsciiPortraitDoc());
files.set('languages.json', createLanguagesDoc());
files.set('blank.json', createBlankDoc());

await mkdir(join(outDir, 'projects'), { recursive: true });
for (const [name, doc] of files) {
  await writeFile(join(outDir, name), `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
}
const project = createStarterProfileProject();
await writeFile(join(outDir, 'projects', 'starter-profile.json'), `${JSON.stringify(project, null, 2)}\n`, 'utf8');
console.log(`Wrote ${files.size} templates and 1 starter project to ${outDir}`);
