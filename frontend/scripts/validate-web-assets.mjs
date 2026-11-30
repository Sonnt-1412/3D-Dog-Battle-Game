import { readFile, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAYABLE_IDS } from '../src/roster.mjs';

const publicRoot = process.argv[2] ? resolve(process.argv[2])
  : fileURLToPath(new URL('../public/', import.meta.url));
const catalogPath = process.argv[2] ? resolve(publicRoot, 'catalog.json')
  : new URL('../../database/catalog.json', import.meta.url);
const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
if (!catalog.dogs.length || !catalog.types.length) throw new Error('The web catalog is empty');
if (catalog.dogs.length !== PLAYABLE_IDS.length || !PLAYABLE_IDS.every(id => catalog.dogs.some(dog => dog.id === id))) {
  throw new Error('The game catalog must contain exactly the 10 playable dogs');
}
const ids = new Set();
let total = 0;
for (const dog of catalog.dogs) {
  if (ids.has(dog.id)) throw new Error(`Duplicate model ID: ${dog.id}`);
  ids.add(dog.id);
  if (!/^\/models\/[a-z0-9_.-]+\.[a-f0-9]{16}\.glb$/.test(dog.asset)) {
    throw new Error(`Invalid model URL: ${dog.asset}`);
  }
  const path = resolve(publicRoot, '.' + dog.asset);
  if (!path.startsWith(publicRoot.endsWith(sep) ? publicRoot : publicRoot + sep)) {
    throw new Error(`Model escapes public directory: ${dog.id}`);
  }
  const info = await stat(path);
  if (info.size !== dog.bytes || !info.size) throw new Error(`Wrong model size: ${dog.id}`);
  if (info.size >= 100 * 1024 * 1024) throw new Error(`Model exceeds GitHub's file limit: ${dog.id}`);
  total += info.size;
}
console.log(`Web assets: ${ids.size} models, ${(total / 1e6).toFixed(1)} MB; all files present.`);
const market = await stat(resolve(publicRoot, 'maps/cho-sai-gon.glb'));
if (!market.size) throw new Error('The Chợ Sài Gòn model is empty');
const layout = JSON.parse(await readFile(resolve(publicRoot, 'maps/cho-sai-gon.json'), 'utf8'));
if (!layout.street_buildings_m?.length || !layout.instances?.length) throw new Error('The full Chợ Sài Gòn layout is missing');
