import * as THREE from 'three';
import { marketLayout } from './market-layout.mjs';

export function textSprite(text, { color = '#ffffff', background = '#294535', size = 0.8 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 112;
  const context = canvas.getContext('2d');
  context.fillStyle = background;
  context.beginPath(); context.roundRect(4, 6, 504, 100, 28); context.fill();
  context.fillStyle = color;
  context.font = '600 38px system-ui, sans-serif';
  context.textAlign = 'center'; context.textBaseline = 'middle';
  context.fillText(text, 256, 58, 470);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  sprite.scale.set(size * 3, size * 0.65, 1);
  return sprite;
}

export function createWorld(scene, model, layout) {
  const market = marketLayout(layout);
  model.position.set(-market.width / 2, 0, market.depth / 2);
  model.traverse(node => {
    if (node.isMesh) node.receiveShadow = true;
  });
  scene.add(model);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ color: '#34342f', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.14;
  ground.receiveShadow = true;
  scene.add(ground);

  for (const [east, north, height, intensity] of [
    [26, 9, 3.3, 28], [26, 18, 3.7, 42], [26, 25, 4, 45],
    [26, 31, 3.7, 40], [18, 24, 3.6, 36], [34, 24, 3.6, 36], [15, 8, 2.6, 16], [37, 8, 2.6, 16],
  ]) {
    const { x, z } = market.point([east, north]);
    const light = new THREE.PointLight('#ffe0ae', intensity, 12);
    light.position.set(x, height, z);
    scene.add(light);
  }

  const rings = market.refuges.map(zone => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(zone.radius - 0.05, zone.radius, 48),
      new THREE.MeshBasicMaterial({ color: '#86b7ae', transparent: true, opacity: 0.35, depthWrite: false }));
    ring.position.set(zone.x, 0.035, zone.z);
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    return ring;
  });

  return { ...market, tick(time) {
    for (const ring of rings) ring.material.opacity = 0.32 + Math.sin(time * 1.4) * 0.05;
  } };
}
