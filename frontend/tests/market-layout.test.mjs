import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { marketLayout } from '../src/game/market-layout.mjs';
import { blocked } from '../src/game/physics.mjs';

const layout = JSON.parse(readFileSync(new URL('../../docs/design/cho-sai-gon-v2/bo-tri.json', import.meta.url)));
const map = marketLayout(layout);

test('the largest player collision radius can reach the market routes and all quest markers', () => {
  const tile = 0.25;
  const columns = map.width / tile;
  const rows = map.depth / tile;
  const indexOf = ({ x, z }) => Math.floor((z + map.depth / 2) / tile) * columns +
    Math.floor((x + map.width / 2) / tile);
  const pointAt = index => ({
    x: (index % columns + 0.5) * tile - map.width / 2,
    z: (Math.floor(index / columns) + 0.5) * tile - map.depth / 2,
  });
  const seen = new Uint8Array(columns * rows);
  const queue = [indexOf(map.spawn)];
  seen[queue[0]] = 1;
  assert.equal(blocked(map.spawn.x, map.spawn.z, 0.32, map.movementColliders), false);
  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    const col = index % columns, row = Math.floor(index / columns);
    for (const [x, z] of [[col - 1, row], [col + 1, row], [col, row - 1], [col, row + 1]]) {
      if (x < 0 || x >= columns || z < 0 || z >= rows) continue;
      const neighbor = z * columns + x;
      if (seen[neighbor]) continue;
      const point = pointAt(neighbor);
      if (blocked(point.x, point.z, 0.32, map.movementColliders)) continue;
      seen[neighbor] = 1;
      queue.push(neighbor);
    }
  }
  for (const route of layout.clear_routes) {
    const [x, y, east, north] = route.rect_xyxy_m;
    assert.ok(seen[indexOf(map.point([(x + east) / 2, (y + north) / 2]))], route.name);
  }
  assert.equal(map.markers.filter(marker => marker.kind === 'forage').length, 3);
  for (const marker of map.markers) {
    assert.ok(queue.some(index => {
      const point = pointAt(index);
      return Math.hypot(point.x - marker.x, point.z - marker.z) < 0.75;
    }), marker.name);
  }
});
