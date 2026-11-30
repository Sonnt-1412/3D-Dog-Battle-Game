import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { marketLayout } from '../src/game/market-layout.mjs';
import { blocked } from '../src/game/physics.mjs';

const layout = JSON.parse(readFileSync(new URL('../public/maps/cho-sai-gon.json', import.meta.url)));
const map = marketLayout(layout);

test('the largest player collision radius can reach the market routes and all quest markers', () => {
  const tile = 0.25;
  const { street } = map;
  const columns = street.width / tile;
  const rows = street.depth / tile;
  const west = street.x - street.width / 2, north = street.z - street.depth / 2;
  const indexOf = ({ x, z }) => Math.floor((z - north) / tile) * columns + Math.floor((x - west) / tile);
  const pointAt = index => ({
    x: west + (index % columns + 0.5) * tile,
    z: north + (Math.floor(index / columns) + 0.5) * tile,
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
  for (const [name, position] of [
    ['north gate', [26, 34.5]], ['west entry', [12, 24]], ['east entry', [40, 24]],
    ['vegetable aisle', [18.8, 17]], ['fish aisle', [32.6, 17]], ['dry goods aisle', [32.6, 30]],
    ['street south of the market', [26, -3]], ['street behind the market', [26, 48.5]],
  ]) {
    assert.ok(seen[indexOf(map.point(position))], name);
  }
  assert.equal(map.markers.filter(marker => marker.kind === 'forage').length, 3);
  for (const marker of map.markers) {
    assert.ok(queue.some(index => {
      const point = pointAt(index);
      return Math.hypot(point.x - marker.x, point.z - marker.z) < 0.75;
    }), marker.name);
  }
});
