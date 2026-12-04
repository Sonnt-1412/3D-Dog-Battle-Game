import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { cameraObstruction, collisionMeshes, streetGrid } from './conference-collision.mjs';
import { createStreetDetails } from './street-details.mjs';
import { createStreetWater } from './street-water.mjs';

// The conference street level is -5.4 m. Place its original camera start at game (0, 0).
const originX = -138.564, originZ = 34.181;
const streetLevel = -5.4;
const point = ([x, z]) => ({ x: x - originX, z: z - originZ });
const spawn = point([originX, originZ]);
const refuges = [
  { ...spawn, radius: 1.9, name: 'Lối vào hẻm' },
  { ...point([-121, 21]), radius: 1.45, name: 'Góc đèn xanh' },
];
const water = point([-142, 37]);
const ambientSpawns = [[-147, 33], [-119, 25]].map(point);
const panelColors = new Map([['Green_Neon', '#62edb5'], ['Blue_Neon', '#38beff'], ['Pink_Neon', '#fc66bd']]);

function createStreetLighting(scene, streetLights) {
  const entrance = [
    [-135, 30.5, 3.5, '#55d8ff', 190], [-128, 35.8, 3.0, '#ff4cb3', 155],
    [-116.5, 28.7, 5.4, '#a75bff', 220], [-109, 19.0, 4.3, '#64e7ff', 165],
  ].map(([east, north, y, color, intensity]) => ({ ...point([east, north]), y, color, intensity, reach: 26 }));
  const sources = [...entrance, ...streetLights];
  // Keep the same per-pixel lighting cost as the entrance throughout the map.
  const lights = entrance.map(() => {
    const light = new THREE.PointLight();
    scene.add(light);
    return light;
  });
  let lastX = Infinity, lastZ = Infinity;
  const base = new THREE.Color('#8dc8dc');
  const tint = new THREE.Color();
  return {
    update({ x, z }) {
      if (Math.hypot(x - lastX, z - lastZ) < 2) return;
      lastX = x;
      lastZ = z;
      const nearest = x > -8 && x < 16 && Math.abs(z) < 9 ? entrance : sources.sort((a, b) =>
        ((a.x - x) ** 2 + (a.z - z) ** 2) - ((b.x - x) ** 2 + (b.z - z) ** 2));
      for (const [index, light] of lights.entries()) {
        const source = nearest[index];
        light.position.set(source.x, source.y, source.z);
        light.color.set(source.color);
        light.intensity = source.intensity;
        light.distance = source.reach;
      }
    },
    rippleColor(x, z, target) {
      target.copy(base);
      for (const light of lights) {
        const distance = (x - light.position.x) ** 2 + (z - light.position.z) ** 2 + light.position.y ** 2;
        target.add(tint.copy(light.color).multiplyScalar(light.intensity / Math.max(50, distance * 3)));
      }
      target.r = Math.min(target.r, 1);
      target.g = Math.min(target.g, 1);
      target.b = Math.min(target.b, 1);
    },
  };
}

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
  city.traverse(node => {
    const material = node.material;
    const color = panelColors.get(material?.name);
    if (!color) return;
    material.color.set('#262334');
    material.emissive.set(color);
    material.emissiveIntensity = 0.56;
  });
  scene.add(city, car);
  const solids = [...collisionMeshes(city), ...collisionMeshes(car)];
  const navigation = streetGrid([...solids, ...collisionMeshes(boundary)], new THREE.Box3().setFromObject(boundary));

  scene.background = new THREE.Color('#110b24');
  scene.fog = new THREE.FogExp2('#211534', 0.0165);
  environment.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = environment;
  scene.environmentIntensity = 0.27;

  map.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [map, normalMap, roughnessMap]) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar(14.9);
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 0.71, metalness: 0.17 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(-originX, 0, -originZ);
  scene.add(ground);

  const streetWater = createStreetWater(ground, roughnessMap);
  const lighting = createStreetLighting(scene, createStreetDetails(scene, point, navigation));
  lighting.update(spawn);
  const rings = refuges.map(zone => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(zone.radius - 0.05, zone.radius, 48),
      new THREE.MeshBasicMaterial({ color: '#86b7ae', transparent: true, opacity: 0.35, depthWrite: false }));
    ring.position.set(zone.x, 0.035, zone.z);
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);
    return ring;
  });

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.09, 20),
    new THREE.MeshStandardMaterial({ color: '#4b7bc1', metalness: 0.4, roughness: 0.4 }));
  bowl.position.set(water.x, 0.05, water.z);
  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.19, 20),
    new THREE.MeshStandardMaterial({ color: '#94d7ff', emissive: '#1761a0', roughness: 0.18 }));
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.046;
  bowl.add(surface);
  scene.add(bowl);

  return { spawn, point, refuges, water, ambientSpawns, navigation, streetWater, lighting, colliders: [navigation],
    clearCamera: cameraObstruction(solids), cameraYaw: -1.4, tick(time, position) {
    lighting.update(position);
    for (const ring of rings) ring.material.opacity = 0.32 + Math.sin(time * 1.4) * 0.05;
  } };
}
