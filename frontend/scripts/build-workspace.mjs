import { copyFile, cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Box3, Vector3 } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { NodeIO } from '@gltf-transform/core';
import { assets, references } from '../workspace/catalog.mjs';
import { createAsset } from '../workspace/lib/models.mjs';
import { embedSurfaceTextures } from '../workspace/lib/surfaces.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = resolve(root, 'frontend/workspace');
const output = resolve(root, 'dist-workspace');
const vendor = resolve(root, 'node_modules/three');

for (const { reference } of assets) {
  if (!references[reference]) throw new Error(`Missing visual reference: ${reference}`);
}
for (const reference of new Set(assets.map(asset => asset.reference))) {
  if (!(await stat(resolve(source, 'references', `${reference}.webp`))).size) {
    throw new Error(`Empty reference image: ${reference}`);
  }
}

await rm(output, { recursive: true, force: true });
await cp(source, output, { recursive: true, filter: path => path !== resolve(source, 'lib') });
await mkdir(resolve(output, 'models'), { recursive: true });
for (const [from, to] of [
  ['LICENSE', 'three-LICENSE.txt'],
  ['build/three.module.js', 'vendor/three.module.js'],
  ['build/three.core.js', 'vendor/three.core.js'],
  ['examples/jsm/loaders/GLTFLoader.js', 'vendor/addons/loaders/GLTFLoader.js'],
  ['examples/jsm/loaders/HDRLoader.js', 'vendor/addons/loaders/HDRLoader.js'],
  ['examples/jsm/controls/OrbitControls.js', 'vendor/addons/controls/OrbitControls.js'],
  ['examples/jsm/environments/RoomEnvironment.js', 'vendor/addons/environments/RoomEnvironment.js'],
  ['examples/jsm/utils/BufferGeometryUtils.js', 'vendor/addons/utils/BufferGeometryUtils.js'],
  ['examples/jsm/utils/SkeletonUtils.js', 'vendor/addons/utils/SkeletonUtils.js'],
]) {
  const target = resolve(output, to);
  await mkdir(dirname(target), { recursive: true });
  await copyFile(resolve(vendor, from), target);
}

// The Three.js binary exporter reads the final Blob through the browser FileReader API.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
const exporter = new GLTFExporter();
const io = new NodeIO();
const manifest = {};
for (const { id } of assets) {
  const model = createAsset(id);
  const size = new Box3().setFromObject(model).getSize(new Vector3()).toArray();
  const triangles = model.children.reduce((total, { geometry }) =>
    total + (geometry.index?.count ?? geometry.attributes.position.count) / 3, 0);
  const geometry = new Uint8Array(await exporter.parseAsync(model, { binary: true }));
  const document = await io.readBinary(geometry);
  await embedSurfaceTextures(document);
  const buffer = await io.writeBinary(document);
  await writeFile(resolve(output, 'models', id + '.glb'), buffer);
  manifest[id] = { size, triangles, bytes: buffer.length };
  model.children.forEach(({ geometry }) => geometry.dispose());
}
await writeFile(resolve(output, 'models', 'manifest.json'), JSON.stringify(manifest));
await writeFile(resolve(output, 'healthz'), 'ok\n');
console.log(`Workspace built with ${assets.length} standalone GLBs into dist-workspace/.`);
