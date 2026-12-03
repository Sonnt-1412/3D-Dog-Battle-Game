import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, BoxGeometry, Group, Mesh, Vector3 } from 'three';
import { cameraObstruction, collisionMeshes, streetGrid } from '../src/game/conference-collision.mjs';
import { moveWithCollisions } from '../src/game/physics.mjs';
import { lineOfSight } from '../src/game/threats.mjs';

test('the conference street grid blocks thin walls and clears low curbs', () => {
  const root = new Group();
  const wall = new Mesh(new BoxGeometry(0.1, 2, 8));
  wall.position.y = 1;
  root.add(wall);
  const curb = new Mesh(new BoxGeometry(0.2, 0.15, 8));
  curb.position.set(-2, 0.075, 0);
  root.add(curb);
  const bounds = new Box3(new Vector3(-5, 0, -5), new Vector3(5, 2, 5));
  const grid = streetGrid(collisionMeshes(root), bounds);

  assert.equal(grid.intersectsCircle(-2, 0, 0.32), false);
  assert.equal(grid.intersectsCircle(5, 0, 0.32), true);
  assert.equal(lineOfSight({ x: -2, z: 0 }, { x: 2, z: 0 }, [grid]), false);
  const result = moveWithCollisions({ x: -4, z: 0 }, { x: 8, z: 2 }, [grid]);
  assert.ok(result.x < -0.7);
  assert.ok(result.z > 1.9);
});

test('camera collision uses the height of the original geometry', () => {
  const wall = new Mesh(new BoxGeometry(0.2, 3, 8));
  const clearCamera = cameraObstruction(collisionMeshes(wall));
  const blocked = new Vector3(2, 0, 0);
  clearCamera(new Vector3(-2, 0, 0), blocked);
  assert.ok(blocked.x < -0.3);

  const clear = new Vector3(2, 2, 0);
  clearCamera(new Vector3(-2, 2, 0), clear);
  assert.deepEqual(clear.toArray(), [2, 2, 0]);
});
