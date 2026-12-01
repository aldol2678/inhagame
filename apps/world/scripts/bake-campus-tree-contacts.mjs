// Run with Node 22+ after editing campus geometry. --check never writes files.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const check = args[0] === '--check';
if (args.length > (check ? 2 : 0)) throw new Error('Usage: bake-campus-tree-contacts.mjs [--check [built-world]]');
const world = args[1] ? resolve(args[1]) : fileURLToPath(new URL('../', import.meta.url));
const load = name => import(pathToFileURL(resolve(world, 'src', name)).href);
const [{ CONTACT_CHUNK_IDS, campusTreeContactGeometry }, { RENDER_CHUNKS }] = await Promise.all([
  load('campus-contact-shading-layout.js'), load('render-chunk-registry.js')
]);
const entries = CONTACT_CHUNK_IDS.map(id => {
  const chunk = RENDER_CHUNKS.find(item => item.id === id);
  if (!chunk) throw new Error('Missing tree contact chunk: ' + id);
  return [id, {
    trees: chunk.trees.map(({ id, x, z }) => [id, x, z]),
    geometry: campusTreeContactGeometry(chunk)
  }];
});
const output = JSON.stringify(Object.fromEntries(entries)) + '\n';
const file = resolve(world, 'data/campus-tree-contact-bake.json');

if (check) {
  if (readFileSync(file, 'utf8') !== output) {
    throw new Error('Stale campus tree contact bake: run node apps/world/scripts/bake-campus-tree-contacts.mjs');
  }
} else {
  writeFileSync(file, output);
}
