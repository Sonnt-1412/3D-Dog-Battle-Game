import * as THREE from 'three';

export const waterEdge = 0.23;

export function createStreetWater(ground, roughnessMap) {
  // Read the road's roughness once. Use the same filtered mask for contact
  // detection and ripple fragments, with the same repeat as the road material.
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(roughnessMap.image, 0, 0, size, size);
  const rgba = context.getImageData(0, 0, size, size).data;
  const mask = new Uint8Array(size * size);
  for (let index = 0; index < mask.length; index++) mask[index] = rgba[index * 4 + 1];
  const texture = new THREE.DataTexture(mask, size, size, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;

  const scale = roughnessMap.repeat.x / ground.geometry.parameters.width;
  // The CPU rows run top to bottom, so world Z increases along the stored V axis.
  const offset = new THREE.Vector2(roughnessMap.repeat.x * 0.5 - ground.position.x * scale,
    -roughnessMap.repeat.y * 0.5 - ground.position.z * scale);
  const wrap = index => index & (size - 1);
  return {
    texture, scale, offset,
    isWet(x, z) {
      const u = (x * scale + offset.x) * size - 0.5;
      const v = (z * scale + offset.y) * size - 0.5;
      const col = Math.floor(u), row = Math.floor(v);
      const lower = wrap(row) * size, upper = wrap(row + 1) * size;
      const a = wrap(col), b = wrap(col + 1);
      const top = THREE.MathUtils.lerp(mask[lower + a], mask[lower + b], u - col);
      const bottom = THREE.MathUtils.lerp(mask[upper + a], mask[upper + b], u - col);
      return THREE.MathUtils.lerp(top, bottom, v - row) < waterEdge * 255;
    },
  };
}
