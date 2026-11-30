import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join as joinMeshes, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = resolve(root, 'docs/design/cho-sai-gon-v2/output/cho-sai-gon-v2.blend');
const destination = resolve(root, 'frontend/public/maps/cho-sai-gon.glb');
const work = await mkdtemp(join(tmpdir(), 'pawtown-market-'));
const raw = join(work, 'market.glb');
try {
  const exportMeshes = `import bpy, sys
bpy.context.window.view_layer = bpy.context.scene.view_layers["ViewLayer"]
bpy.ops.object.select_all(action="DESELECT")
for obj in bpy.data.collections["CHO_SAI_GON_V2"].all_objects:
    if obj.type == "MESH" and not obj.hide_render:
        obj.hide_set(False)
        obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1], use_selection=True,
    export_animations=False, export_cameras=False, export_lights=False)
`;
  execFileSync(process.argv[2] || 'blender', ['-b', source, '--python-exit-code', '1',
    '--python-expr', exportMeshes, '--', raw]);
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const document = await io.read(raw);
  await document.transform(dedup(), flatten(), joinMeshes({ keepNamed: false }), weld(), prune(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizeTexcoord: 16 }));
  await io.write(destination, document);
  console.log(`Exported ${destination}`);
} finally {
  await rm(work, { recursive: true, force: true });
}
