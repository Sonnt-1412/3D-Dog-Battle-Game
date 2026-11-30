import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join as joinMeshes, meshopt, prune, simplify } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const root = fileURLToPath(new URL('../../', import.meta.url));
const design = resolve(root, 'docs/design/cho-sai-gon-v2');
const source = resolve(design, 'output/cho-sai-gon-nha-long.blend');
const layout = resolve(design, 'bo-tri.json');
const exporter = fileURLToPath(new URL('./export-market.py', import.meta.url));
const destination = resolve(root, 'frontend/public/maps/cho-sai-gon.glb');
const work = await mkdtemp(join(tmpdir(), 'pawtown-market-'));
const raw = join(work, 'market.glb');
const runtimeLayout = join(work, 'market.json');
try {
  execFileSync(process.argv[2] || 'blender', ['-b', source, '--python-exit-code', '1',
    '--python', exporter, '--', layout, raw, runtimeLayout]);
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const document = await io.read(raw);
  await document.transform(dedup(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.65, error: 0.0005 }),
    flatten(), joinMeshes({ keepNamed: false }), prune(),
    meshopt({ encoder: MeshoptEncoder, quantizeTexcoord: 16 }));
  await io.write(destination, document);
  await copyFile(runtimeLayout, resolve(root, 'frontend/public/maps/cho-sai-gon.json'));
  console.log(`Exported ${destination} and its layout`);
} finally {
  await rm(work, { recursive: true, force: true });
}
