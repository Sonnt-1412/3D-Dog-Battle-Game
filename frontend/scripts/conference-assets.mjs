import { stat } from 'node:fs/promises';

export const conferenceAssets = [
  'models/cyberpunk_compressed.glb',
  'models/colider.glb',
  'models/quadra.glb',
  'textures/wet-puddles-albedo.jpg',
  'textures/wet-puddles-normal.jpg',
  'textures/wet-puddles-roughness.jpg',
  'hdri/sunflowers_puresky_1k.hdr',
];

export const conferenceRoot = new URL('../../threejs-conference/public/', import.meta.url);

export async function validateConferenceAssets(root) {
  for (const path of conferenceAssets) {
    const info = await stat(new URL(path, root)).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      throw new Error(`Missing conference map asset: ${path}. Run git submodule update --init --recursive before building.`, { cause: error });
    });
    if (!info.isFile() || info.size < 256) throw new Error(`Invalid conference map asset: ${path}`);
  }
}
