import { mkdir, cp, copyFile, readFile, writeFile, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { conferenceAssets, conferenceRoot } from './conference-assets.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const dist = resolve(root, 'dist');
await rm(dist, { recursive: true, force: true });
await mkdir(resolve(dist, 'vendor'), { recursive: true });
await cp(resolve(root, 'frontend/src'), dist, { recursive: true });
const publicRoot = resolve(root, 'frontend/public');
await cp(publicRoot, dist, {
  recursive: true,
  filter: path => path !== resolve(publicRoot, 'maps'),
});
await copyFile(resolve(root, 'database/catalog.json'), resolve(dist, 'catalog.json'));
for (const path of conferenceAssets) {
  const destination = resolve(dist, 'conference', path);
  await mkdir(dirname(destination), { recursive: true });
  await copyFile(new URL(path, conferenceRoot), destination);
}
for (const filename of ['three.module.js', 'three.core.js']) {
  await copyFile(resolve(root, 'node_modules/three/build', filename), resolve(dist, 'vendor', filename));
}
for (const filename of [
  'loaders/GLTFLoader.js', 'loaders/DRACOLoader.js', 'loaders/KTX2Loader.js', 'loaders/HDRLoader.js',
  'utils/BufferGeometryUtils.js', 'utils/SkeletonUtils.js', 'utils/WorkerPool.js', 'math/ColorSpaces.js',
  'libs/ktx-parse.module.js', 'libs/zstddec.module.js',
  'libs/draco/gltf/draco_decoder.js', 'libs/draco/gltf/draco_wasm_wrapper.js', 'libs/draco/gltf/draco_decoder.wasm',
  'libs/basis/basis_transcoder.js', 'libs/basis/basis_transcoder.wasm',
]) {
  const destination = resolve(dist, 'vendor/addons', filename);
  await mkdir(resolve(destination, '..'), { recursive: true });
  await copyFile(resolve(root, 'node_modules/three/examples/jsm', filename), destination);
}
await copyFile(resolve(root, 'node_modules/meshoptimizer/meshopt_decoder.mjs'),
  resolve(dist, 'vendor/meshopt_decoder.mjs'));
await copyFile(resolve(root, 'node_modules/three-mesh-bvh/build/index.module.js'),
  resolve(dist, 'vendor/three-mesh-bvh.mjs'));
await mkdir(resolve(dist, 'licenses'), { recursive: true });
await copyFile(resolve(root, 'threejs-conference/LICENSE'), resolve(dist, 'licenses/THREEJS_CONFERENCE_CODE.txt'));
const packages = ['three', 'meshoptimizer', 'three-mesh-bvh'];
const notices = [];
for (const name of packages) {
  const directory = resolve(root, 'node_modules', name);
  const metadata = JSON.parse(await readFile(resolve(directory, 'package.json'), 'utf8'));
  notices.push(`${metadata.name} ${metadata.version} — ${metadata.license}\n${metadata.homepage || ''}`);
  for (const filename of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) {
    try {
      await copyFile(resolve(directory, filename), resolve(dist, 'licenses', `${name.replaceAll('/', '-')}-${filename}`));
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
}
await writeFile(resolve(dist, 'licenses/DEPENDENCIES.txt'), notices.join('\n\n') + '\n');
await writeFile(resolve(dist, 'licenses/index.html'), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Credits &amp; licenses — Pawtown</title>
<body style="max-width:720px;margin:60px auto;padding:24px;font:16px/1.7 system-ui;color:#294d3b">
<a href="/">← Back to Pawtown</a><h1>Credits &amp; licenses</h1>
<ul><li><a href="LABRADOR_SOURCE.txt">Labrador source model usage notice</a></li>
<li><a href="PUG_LICENSE.txt">Quaternius source notice</a></li>
<li><a href="GOBKIT_LICENSE.txt">Gobkit source notice</a></li>
<li>Map from Threejs-Punk by Anderson Mancini and Sunag. See the <a href="https://github.com/ektogamat/threejs-conference#license-and-assets">source asset notice</a> and <a href="THREEJS_CONFERENCE_CODE.txt">upstream code license</a>.</li>
<li><a href="DEPENDENCIES.txt">Game engine and decoder dependencies</a></li></ul>
<p>Models are included for use in this application. Source-model redistribution restrictions still apply.</p></body></html>`);
await writeFile(resolve(dist, 'healthz'), 'ok\n');
console.log('Built dist/: Pawtown with the Threejs-Punk map and 10 playable dogs.');
