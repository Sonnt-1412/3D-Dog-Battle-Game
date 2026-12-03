import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';

export function collisionMeshes(root) {
  const meshes = [];
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  root.updateWorldMatrix(true, true);
  root.traverse(node => {
    if (!node.isMesh) return;
    const geometry = node.geometry;
    geometry.boundsTree ??= new MeshBVH(geometry, { indirect: true });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.matrixWorld.copy(node.matrixWorld);
    mesh.raycast = acceleratedRaycast;
    meshes.push(mesh);
  });
  return meshes;
}

export function streetGrid(meshes, bounds) {
  const tile = 0.5;
  const west = Math.floor(bounds.min.x);
  const north = Math.floor(bounds.min.z);
  const columns = Math.ceil((bounds.max.x - west) / tile);
  const rows = Math.ceil((bounds.max.z - north) / tile);
  const walls = new Uint8Array(columns * rows);
  const columnAt = x => Math.floor((x - west) / tile);
  const rowAt = z => Math.floor((z - north) / tile);
  const inside = (col, row) => col >= 0 && col < columns && row >= 0 && row < rows;
  const ray = new THREE.Raycaster();
  const origin = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const hits = [];
  // Scan across walls in both directions at paw, body and camera-target height.
  // The lowest slice clears the shallow curbs near the playable alley.
  for (const height of [0.26, 0.75, 1.35]) {
    for (const alongX of [true, false]) {
      direction.set(alongX ? 1 : 0, 0, alongX ? 0 : 1);
      ray.far = (alongX ? columns : rows) * tile;
      const count = alongX ? rows : columns;
      for (let line = 0; line < count; line++) {
        const offset = (line + 0.5) * tile;
        origin.set(west + (alongX ? 0 : offset), height, north + (alongX ? offset : 0));
        ray.set(origin, direction);
        hits.length = 0;
        ray.intersectObjects(meshes, false, hits);
        for (const { point } of hits) {
          const col = columnAt(point.x), row = rowAt(point.z);
          if (inside(col, row)) walls[row * columns + col] = 1;
        }
      }
    }
  }
  return {
    west, north, tile, columns, rows, walls,
    intersectsCircle(x, z, radius) {
      const left = columnAt(x - radius), right = columnAt(x + radius);
      const top = rowAt(z - radius), bottom = rowAt(z + radius);
      if (!inside(left, top) || !inside(right, bottom)) return true;
      for (let row = top; row <= bottom; row++) {
        for (let col = left; col <= right; col++) {
          if (!walls[row * columns + col]) continue;
          const dx = x - THREE.MathUtils.clamp(x, west + col * tile, west + (col + 1) * tile);
          const dz = z - THREE.MathUtils.clamp(z, north + row * tile, north + (row + 1) * tile);
          if (dx * dx + dz * dz < radius * radius) return true;
        }
      }
      return false;
    },
  };
}

export function cameraObstruction(meshes) {
  const ray = new THREE.Raycaster();
  const direction = new THREE.Vector3();
  const hits = [];
  ray.firstHitOnly = true;
  return (target, desired) => {
    direction.subVectors(desired, target);
    ray.far = direction.length();
    ray.set(target, direction.normalize());
    hits.length = 0;
    ray.intersectObjects(meshes, false, hits);
    if (hits.length) desired.copy(target).addScaledVector(direction, Math.max(0.1, hits[0].distance - 0.23));
  };
}
