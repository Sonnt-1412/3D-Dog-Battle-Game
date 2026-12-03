import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { cameraObstruction, collisionMeshes, streetGrid } from './conference-collision.mjs';

// The conference street level is -5.4 m. Place its original camera start at game (0, 0).
const originX = -138.564, originZ = 34.181;
const streetLevel = -5.4;
const point = ([x, z]) => ({ x: x - originX, z: z - originZ });
const spawn = point([originX, originZ]);
const refuges = [
  { ...spawn, radius: 1.9, name: 'Lối vào hẻm' },
  { ...point([-121, 21]), radius: 1.45, name: 'Góc đèn xanh' },
];
const markers = [
  { ...point([-141, 27]), kind: 'forage' },
  { ...point([-123, 36]), kind: 'forage' },
  { ...point([-111, 27]), kind: 'forage' },
  { ...point([-142, 37]), kind: 'drink' },
];
const ambientSpawns = [[-147, 33], [-119, 25]].map(point);

async function loadConference(renderer) {
  const draco = new DRACOLoader().setDecoderPath('/vendor/addons/libs/draco/gltf/');
  const basis = new KTX2Loader().setTranscoderPath('/vendor/addons/libs/basis/').detectSupport(renderer);
  const gltf = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(basis);
  const textures = new THREE.TextureLoader();
  const albedo = textures.loadAsync('/conference/textures/wet-puddles-albedo.jpg');
  const normal = textures.loadAsync('/conference/textures/wet-puddles-normal.jpg');
  const roughness = textures.loadAsync('/conference/textures/wet-puddles-roughness.jpg');
  const tasks = await Promise.allSettled([
    gltf.loadAsync('/conference/models/cyberpunk_compressed.glb'),
    gltf.loadAsync('/conference/models/colider.glb'),
    gltf.loadAsync('/conference/models/quadra.glb'),
    new HDRLoader().loadAsync('/conference/hdri/sunflowers_puresky_1k.hdr'),
    albedo, normal, roughness,
  ]);
  draco.dispose();
  basis.dispose();
  const failure = tasks.find(task => task.status === 'rejected');
  if (failure) throw failure.reason;
  return tasks.map(task => task.value);
}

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

export async function createWorld(scene, renderer) {
  const [cityAsset, boundaryAsset, carAsset, environment, map, normalMap, roughnessMap] = await loadConference(renderer);
  const city = cityAsset.scene, boundary = boundaryAsset.scene, car = carAsset.scene;
  for (const root of [city, boundary]) root.position.set(-originX, -20 - streetLevel, -originZ);
  car.position.set(-128 - originX, -5.47 - streetLevel, 33 - originZ);
  car.rotation.y = Math.PI / 2 + 0.6;
  car.scale.setScalar(1.1);
  for (const root of [city, car]) {
    root.traverse(node => {
      if (!node.isMesh) return;
      node.receiveShadow = true;
      node.castShadow = root === car && !node.material.transparent;
    });
    scene.add(root);
  }
  const solids = [...collisionMeshes(city), ...collisionMeshes(car)];
  const navigation = streetGrid([...solids, ...collisionMeshes(boundary)], new THREE.Box3().setFromObject(boundary));

  scene.background = new THREE.Color('#100d20');
  scene.fog = new THREE.FogExp2('#201a31', 0.014);
  environment.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = environment;
  scene.environmentIntensity = 0.38;

  map.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [map, normalMap, roughnessMap]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar(14.9);
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 0.6, metalness: 0.24 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(-originX, 0, -originZ);
  ground.receiveShadow = true;
  scene.add(ground);

  for (const [east, north, height, color, intensity] of [
    [-143, 37, 3.5, '#bd77ff', 115], [-134, 32, 4.6, '#97e3ff', 135],
    [-128, 35, 2.6, '#ff6751', 75], [-122, 28, 5, '#ff73b8', 145],
    [-112, 22, 4.5, '#6bd9ff', 139], [-151, 27, 4, '#ffba71', 105],
  ]) {
    const { x, z } = point([east, north]);
    const light = new THREE.PointLight(color, intensity, 26);
    light.position.set(x, height, z);
    scene.add(light);
  }

  const rings = refuges.map(zone => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(zone.radius - 0.05, zone.radius, 48),
      new THREE.MeshBasicMaterial({ color: '#86b7ae', transparent: true, opacity: 0.35, depthWrite: false }));
    ring.position.set(zone.x, 0.035, zone.z);
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    const light = new THREE.PointLight('#9bffe0', 6, 5);
    light.position.set(zone.x, 1.6, zone.z);
    scene.add(light);
    return ring;
  });

  const water = markers.find(marker => marker.kind === 'drink');
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.09, 20),
    new THREE.MeshStandardMaterial({ color: '#4b7bc1', metalness: 0.4, roughness: 0.4 }));
  bowl.position.set(water.x, 0.05, water.z);
  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.19, 20),
    new THREE.MeshStandardMaterial({ color: '#94d7ff', emissive: '#1761a0', roughness: 0.18 }));
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.046;
  bowl.add(surface);
  scene.add(bowl);

  return { spawn, point, refuges, markers, ambientSpawns, navigation, colliders: [navigation],
    clearCamera: cameraObstruction(solids), cameraYaw: -1.4, tick(time) {
    for (const ring of rings) ring.material.opacity = 0.32 + Math.sin(time * 1.4) * 0.05;
  } };
}
