import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { assets, categories, references } from './catalog.mjs';

const $ = id => document.getElementById(id);
const format = new Intl.NumberFormat('vi-VN');
const centimeters = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const normalize = search => search.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');
const isProduct = new Set(['stool','crate','scale','kettle']);
const byId = new Map(assets.map(asset => [asset.id, asset]));
const indexedAssets = assets.map(asset => ({ ...asset, searchable: normalize(`${asset.name} ${asset.material} ${asset.id}`) }));

function createViewer(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;

  const scene = new T.Scene();
  scene.background = new T.Color('#e7e9e7');
  scene.fog = new T.Fog('#e7e9e7', 6, 15);
  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, .04).texture;
  scene.environmentIntensity = .70;
  room.dispose();
  pmrem.dispose();

  const floor = new T.Mesh(new T.PlaneGeometry(60,60),
    new T.MeshStandardMaterial({ color: '#f1eee9', roughness: .98 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.006;
  floor.receiveShadow = true;
  scene.add(floor, new T.HemisphereLight('#f8f9fc','#94918a', .54));
  const grid = new T.GridHelper(12,48,'#a7b6a8','#bac9bc');
  grid.material.transparent = true;
  grid.material.opacity = .46;
  grid.position.y = -.004;
  grid.visible = false;
  scene.add(grid);
  const key = new T.DirectionalLight('#fff9ee', 1.60);
  key.position.set(3.5,5,2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.normalBias = .012;
  key.shadow.bias = -.00025;
  key.shadow.radius = 3;
  key.shadow.intensity = .92;
  Object.assign(key.shadow.camera, { left:-2.5,right:2.5,top:2.5,bottom:-2.5,near:.5,far:12 });
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key);

  const camera = new T.PerspectiveCamera(35, 1, .025, 75);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 1.2;
  controls.maxDistance = 11;
  controls.minPolarAngle = .09;
  controls.maxPolarAngle = Math.PI / 2 - .035;
  controls.rotateSpeed = .65;
  const render = () => renderer.render(scene,camera);
  new HDRLoader().loadAsync('/lighting/studio.hdr').then(environment => {
    const generator = new T.PMREMGenerator(renderer);
    const lighting = generator.fromEquirectangular(environment);
    scene.environment.dispose();
    scene.environment = lighting.texture;
    scene.environmentIntensity = .86;
    scene.environmentRotation.y = -.5;
    environment.dispose();
    generator.dispose();
    render();
  }).catch(() => { /* The studio has local fallback lighting. */ });
  controls.addEventListener('change', render);
  let model, wireframe = false, height = .75;
  const wireMaterial = new T.MeshBasicMaterial({ color:'#356354', wireframe:true });
  function fit() {
    const frame = Math.max(1, 1.32 / camera.aspect);
    controls.target.set(0, height * .42, 0);
    camera.position.set(2.65 * frame, (1.85 + height * .31) * frame, 3.5 * frame);
    controls.update();
    render();
  }
  let compact = false;
  function resize() {
    const { width, height: viewHeight } = canvas.getBoundingClientRect();
    if (!width || !viewHeight) return;
    renderer.setSize(width, viewHeight, false);
    camera.aspect = width / viewHeight;
    camera.updateProjectionMatrix();
    const wasCompact = compact;
    compact = camera.aspect < 1;
    if (compact !== wasCompact) fit();
    else render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  fit();
  resize();

  const useMaterial = node => {
    if (!node.isMesh) return;
    node.userData.solid ??= node.material;
    node.material = wireframe ? wireMaterial : node.userData.solid;
    node.castShadow = !wireframe;
    node.receiveShadow = !wireframe;
  };
  const dispose = object => {
    const materials = new Set(), textures = new Set(), images = new Set();
    object.traverse(node => {
      if (!node.isMesh) return;
      node.geometry.dispose();
      materials.add(node.userData.solid || node.material);
    });
    for (const material of materials) {
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      material.dispose();
    }
    for (const texture of textures) {
      if (texture.source.data?.close) images.add(texture.source.data);
      texture.dispose();
    }
    for (const image of images) image.close();
  };
  return {
    fit, dispose,
    swap(next) {
      if (model) {
        scene.remove(model);
        dispose(model);
      }
      model = next;
      const bounds = new T.Box3().setFromObject(model);
      const size = bounds.getSize(new T.Vector3());
      const center = bounds.getCenter(new T.Vector3());
      const scale = 1.8 / Math.max(size.x, size.y, size.z);
      height = size.y * scale;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale,-bounds.min.y * scale,-center.z * scale);
      model.traverse(useMaterial);
      scene.add(model);
      fit();
    },
    setWire(enabled) {
      wireframe = enabled;
      grid.visible = enabled;
      model?.traverse(useMaterial);
      render();
    },
  };
}

const loader = new GLTFLoader();
let viewer;
try { viewer = createViewer($('model')); }
catch (error) { console.error(error); }
const manifest = await fetch('/models/manifest.json').then(response => {
  if (!response.ok) throw new Error('Không đọc được thông tin asset.');
  return response.json();
}).catch(error => { $('status').textContent = error.message; return {}; });

let selected, category = 'Tất cả', requestId = 0;
function fillCategories() {
  for (const name of ['Tất cả', ...categories]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.setAttribute('aria-pressed', String(name === category));
    button.addEventListener('click', () => {
      category = name;
      for (const node of $('categories').children) node.setAttribute('aria-pressed', String(node === button));
      fillList();
    });
    $('categories').append(button);
  }
}
function fillList() {
  const query = normalize($('search').value.trim());
  const matches = indexedAssets.filter(asset => (category === 'Tất cả' || asset.category === category) &&
    asset.searchable.includes(query));
  $('assets').replaceChildren();
  for (const asset of matches) {
    const item = document.createElement('li'), button = document.createElement('button');
    button.type = 'button';
    button.dataset.asset = asset.id;
    button.textContent = asset.name;
    button.setAttribute('aria-current', String(asset.id === selected?.id));
    button.addEventListener('click', () => select(asset));
    item.append(button);
    $('assets').append(item);
  }
  if (!matches.length) {
    const empty = document.createElement('li');
    empty.className = 'empty-list';
    empty.textContent = 'Không tìm thấy asset.';
    $('assets').append(empty);
  }
}

async function select(asset) {
  if (selected?.id === asset.id) return;
  selected = asset;
  const ticket = ++requestId;
  const url = new URL(location.href);
  url.searchParams.set('asset', asset.id);
  history.replaceState(null, '', url);
  for (const button of $('assets').querySelectorAll('button')) {
    button.setAttribute('aria-current', String(button.dataset.asset === asset.id));
  }
  $('section').textContent = asset.category;
  $('asset-title').textContent = asset.name;
  $('asset-id').textContent = asset.id;
  $('asset-note').textContent = asset.note;
  $('material').textContent = asset.material;
  const [credit, source, note] = references[asset.reference];
  $('photo-link').href = source;
  $('reference-image').src = `/references/${asset.reference}.webp`;
  $('reference-image').alt = `Ảnh tham chiếu cho ${asset.name}`;
  $('reference-image').classList.toggle('product',isProduct.has(asset.reference));
  $('credit').textContent = credit;
  $('reference-note').textContent = note;
  const info = manifest[asset.id];
  $('dimensions').textContent = info ? info.size.map(n => centimeters.format(n*100)).join(' × ') + ' cm' : '—';
  $('triangles').textContent = info ? format.format(info.triangles) : '—';
  $('filesize').textContent = info ? `${format.format(Math.round(info.bytes/1024))} KB` : '—';
  const path = `/models/${asset.id}.glb`;
  $('download').href = path;
  $('download').download = `pawtown-${asset.id}.glb`;
  if (!viewer) {
    $('status').textContent = 'WebGL chưa khả dụng. Bạn vẫn có thể tải GLB.';
    return;
  }
  $('status').textContent = 'Đang tải mô hình…';
  try {
    const { scene } = await loader.loadAsync(path);
    if (ticket !== requestId) {
      viewer.dispose(scene);
      return;
    }
    viewer.swap(scene);
    $('status').textContent = '';
  } catch (error) {
    if (ticket === requestId) $('status').textContent = 'Không tải được mô hình.';
    console.error(error);
  }
}

$('total').textContent = assets.length;
$('search').addEventListener('input',fillList);
$('reset').addEventListener('click',() => viewer?.fit());
for (const name of ['solid','wire']) {
  $(name).addEventListener('click',() => {
    $('solid').setAttribute('aria-pressed',String(name === 'solid'));
    $('wire').setAttribute('aria-pressed',String(name === 'wire'));
    viewer?.setWire(name === 'wire');
  });
}
$('model').addEventListener('webglcontextlost', () => {
  $('status').textContent = 'Hiển thị 3D đã dừng. Hãy tải lại trang để xem tiếp.';
});
fillCategories();
fillList();
select(byId.get(new URL(location.href).searchParams.get('asset')) || byId.get('basket'));
