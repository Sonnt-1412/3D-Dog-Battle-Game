import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '/vendor/meshopt_decoder.mjs';
import { Pawtown } from './game/engine.mjs';
import { ROSTER, initialDog, portrait, recall, remember } from './roster.mjs';

const $ = id => document.getElementById(id);
let game, dogs = [], selected, storage, toastTimer, hurtTimer;
try { storage = window.localStorage; } catch { /* Selection works without storage. */ }

function toast(message) {
  clearTimeout(toastTimer); $('toast').textContent = message; $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3200);
}

function modeChanged(mode) {
  document.body.dataset.mode = mode;
  $('choose-title').hidden = mode !== 'choose'; $('picker').hidden = mode !== 'choose';
  $('hud').hidden = mode === 'choose'; $('pause-screen').hidden = !['paused', 'caught'].includes(mode);
  $('joystick').classList.remove('active'); $('stick-knob').style.transform = '';
  $('pause-title').textContent = mode === 'caught' ? 'Bạn bị dồn vào góc' : 'Ẩn trong bóng tối';
  $('pause-description').textContent = mode === 'caught'
    ? 'Thử lại từ cổng chợ. Né vòng đỏ trước khi họ ném và giữ đủ sức để chạy.'
    : 'Quan sát hướng tuần tra trước khi bước tiếp.';
  $('resume').innerHTML = (mode === 'caught' ? 'Về nơi trú' : 'Tiếp tục') + '<span>↗</span>';
  if (['paused', 'caught'].includes(mode)) $('resume').focus();
}

function chooseDog(dog) {
  selected = dog;
  remember(storage, dog.id);
  const url = new URL(location.href); url.searchParams.set('dog', dog.id); history.replaceState(null, '', url);
  $('selected-name').textContent = dog.name;
  $('selected-tag').textContent = dog.tag;
  $('selected-description').textContent = dog.description;
  $('player-name').textContent = dog.name;
  $('player-portrait').innerHTML = portrait(dog);
  $('model-error').hidden = true;
  for (const button of $('roster').children) button.setAttribute('aria-pressed', String(button.dataset.id === dog.id));
  game.select(dog);
}

function drawMap(state, world) {
  const canvas = $('minimap'), context = canvas.getContext('2d');
  const { street } = world;
  const size = canvas.width, center = size / 2, scale = size / (Math.hypot(street.width, street.depth) + 2);
  const x = value => center + (value - street.x) * scale, z = value => center + (value - street.z) * scale;
  context.clearRect(0, 0, size, size);
  context.save(); context.beginPath(); context.arc(center, center, center - 4, 0, Math.PI * 2); context.clip();
  context.fillStyle = '#202c35'; context.fillRect(0, 0, size, size);
  const area = item => context.fillRect(x(item.x - item.width / 2), z(item.z - item.depth / 2),
    item.width * scale, item.depth * scale);
  const colors = { NC: '#705d4f', DP: '#363d43', HE: '#424c54', TR: '#445b52', SC: '#59636b' };
  for (const floor of world.floors) {
    context.fillStyle = colors[floor.zone] || '#50585d';
    area(floor);
  }
  context.fillStyle = '#333e47';
  for (const house of world.buildingFootprints) area(house);
  for (const resident of state.residents) {
    if (resident.hostile && resident.awareness > 0.15) {
      context.fillStyle = resident.state === 'windup' ? '#d37b5550' : '#ba6b5530';
      const angle = Math.PI / 2 - resident.heading;
      context.beginPath(); context.moveTo(x(resident.x), z(resident.z));
      context.arc(x(resident.x), z(resident.z), 8 * scale, angle - 1.05, angle + 1.05); context.closePath(); context.fill();
    }
    context.fillStyle = resident.hostile ? '#c8836c' : '#9bacb5';
    context.beginPath(); context.arc(x(resident.x), z(resident.z), resident.hostile ? 3.5 : 2.7, 0, Math.PI * 2); context.fill();
  }
  for (const refuge of world.refuges) {
    context.strokeStyle = '#86b4ae'; context.lineWidth = 2;
    context.beginPath(); context.arc(x(refuge.x), z(refuge.z), refuge.radius * scale, 0, Math.PI * 2); context.stroke();
  }
  context.translate(x(state.x), z(state.z)); context.rotate(Math.PI - state.heading);
  context.fillStyle = '#cbd9dc'; context.strokeStyle = '#62828c'; context.lineWidth = 2;
  context.beginPath(); context.moveTo(0, -8); context.lineTo(-5.5, 5); context.lineTo(0, 2); context.lineTo(5.5, 5); context.closePath(); context.fill(); context.stroke();
  context.restore();
}

function renderHUD(state, world) {
  $('stamina-fill').style.transform = `scaleX(${state.stamina})`;
  $('stamina-track').setAttribute('aria-valuenow', Math.round(state.stamina * 100));
  $('treat-count').textContent = state.treats;
  $('quest-count').textContent = `${Math.min(3, state.treats)}/3`;
  $('quest-title').textContent = state.completed ? 'Đã trở về an toàn' : state.treats >= 3 ? 'Quay về nơi trú' : 'Tìm 3 phần thức ăn';
  $('quest-hint').textContent = state.completed ? 'Bạn có thể tiếp tục khám phá hoặc nghỉ lại.' : state.treats >= 3 ? 'Tìm vòng đèn xanh trên bản đồ.' : 'Tránh người gác. Giữ sức để chạy.';
  document.querySelector('.quest').classList.toggle('complete', state.completed);
  $('health-status').setAttribute('aria-label', `Thể lực ${state.health} trên 3`);
  for (const [index, pip] of [...$('health-status').querySelectorAll('i')].entries()) pip.classList.toggle('lost', index >= state.health);
  const safety = state.safe ? 'safe' : state.windup ? 'windup' : state.danger ? 'chase' : state.alert > 0.15 ? 'alert' : 'quiet';
  document.body.dataset.safety = safety;
  $('danger-label').textContent = state.safe ? 'TRONG VÙNG TRÚ ẨN' : state.windup ? 'NÉ ĐÒN — RỜI VÒNG ĐỎ' : state.danger ? 'BỊ TRUY ĐUỔI' : state.alert > 0.15 ? 'ĐANG BỊ CHÚ Ý' : 'ẨN MÌNH TRONG ĐÊM';
  $('awareness-fill').style.transform = `scaleX(${state.safe ? 0 : state.alert})`;
  const action = state.safe ? 'Nghỉ' : state.water ? 'Uống nước' : state.near ? `Nghe ${state.near}` : '';
  $('interact').disabled = !action;
  $('interact-label').textContent = action || 'Tương tác';
  $('near-prompt').hidden = !action || state.talking;
  $('near-label').textContent = state.safe ? `Nghỉ tại ${state.refuge.toLocaleLowerCase('vi')}` : action;
  if (!state.talking) $('dialogue').hidden = true;
  drawMap(state, world);
}

function play() {
  if ($('start').disabled) return;
  game.setMode('playing'); $('start').blur(); $('world').focus({ preventScroll: true });
}
$('start').addEventListener('click', play);
$('pause').addEventListener('click', () => game?.setMode('paused'));
$('resume').addEventListener('click', () => { if (game?.mode === 'caught') game.restart(); else game?.setMode('playing'); $('world').focus({ preventScroll: true }); });
$('change-dog').addEventListener('click', () => game?.setMode('choose'));
$('bark').addEventListener('click', () => game?.bark());
$('jump').addEventListener('click', () => game?.jump());
$('interact').addEventListener('click', () => game?.interact());
window.addEventListener('keydown', event => {
  if (game?.mode !== 'choose' || event.repeat) return;
  if (event.code === 'Enter') { event.preventDefault(); play(); }
  if (/^Digit\d$/.test(event.code)) {
    const index = (Number(event.code.slice(-1)) + 9) % 10;
    if (dogs[index]) chooseDog(dogs[index]);
  }
});

let stickPointer = null;
function moveStick(event) {
  if (event.pointerId !== stickPointer || !game) return;
  const bounds = $('joystick').getBoundingClientRect();
  const dx = event.clientX - bounds.left - bounds.width / 2;
  const dy = event.clientY - bounds.top - bounds.height / 2;
  const length = Math.hypot(dx, dy), factor = Math.min(1, 34 / Math.max(1, length));
  $('stick-knob').style.transform = `translate(${dx * factor}px, ${dy * factor}px)`;
  game.stick = { x: dx * factor / 34, z: -dy * factor / 34 };
}
$('joystick').addEventListener('pointerdown', event => {
  stickPointer = event.pointerId; $('joystick').setPointerCapture(event.pointerId);
  $('joystick').classList.add('active'); moveStick(event);
});
$('joystick').addEventListener('pointermove', moveStick);
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) $('joystick').addEventListener(type, () => {
  stickPointer = null; if (game) game.stick = { x: 0, z: 0 };
  $('stick-knob').style.transform = ''; $('joystick').classList.remove('active');
});
$('touch-sprint').addEventListener('pointerdown', event => {
  if (game) game.touchSprint = true; $('touch-sprint').setPointerCapture(event.pointerId);
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) $('touch-sprint').addEventListener(type, () => { if (game) game.touchSprint = false; });

try {
  const readJSON = async (url, message) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(message);
    return response.json();
  };
  const mapError = 'Không tải được bản đồ Chợ Sài Gòn. Kiểm tra kết nối và thử lại nhé.';
  const [catalog, layout, model] = await Promise.all([
    readJSON('/catalog.json', 'Không tải được danh sách nhân vật. Kiểm tra kết nối và thử lại nhé.'),
    readJSON('/maps/cho-sai-gon.json', mapError),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/maps/cho-sai-gon.glb')
      .catch(cause => { throw new Error(mapError, { cause }); }),
  ]);
  dogs = ROSTER.map(character => {
    const asset = catalog.dogs.find(dog => dog.id === character.id);
    if (!asset) throw new Error(`Thiếu nhân vật ${character.name}.`);
    return { ...asset, ...character };
  });
  game = new Pawtown($('world'), { layout, model: model.scene }, {
    mode: modeChanged, frame: renderHUD, toast,
    damage() {
      clearTimeout(hurtTimer); $('hit-overlay').classList.add('active');
      hurtTimer = setTimeout(() => $('hit-overlay').classList.remove('active'), 450);
    },
    loading(loading) {
      $('start').disabled = loading;
      $('start-label').textContent = loading ? 'Đang chuẩn bị…' : 'Bước vào đêm';
      $('picker').classList.toggle('loading', loading);
    },
    error(message) {
      $('model-error').textContent = message; $('model-error').hidden = false;
      $('start').disabled = true; $('start-label').textContent = 'Hãy chọn lại bạn chó';
    },
    dialogue(name, text) {
      $('speaker').textContent = name; $('speech').textContent = text; $('dialogue').hidden = false;
    },
  });
  for (const [index, dog] of dogs.entries()) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'dog-card';
    button.dataset.id = dog.id; button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `<span class="card-number">${index === 9 ? '0' : index + 1}</span>${portrait(dog)}<strong></strong><span class="selection-dot"></span>`;
    button.querySelector('strong').textContent = dog.name;
    button.addEventListener('click', () => chooseDog(dog)); $('roster').append(button);
  }
  chooseDog(initialDog(dogs, new URL(location.href).searchParams.get('dog'), recall(storage)));
  game.addAmbientDogs(dogs);
  if (new URL(location.href).searchParams.has('debug')) {
    window.__pawtown = Object.freeze({ snapshot: () => game.snapshot(), renderer: () => game.renderer.info.render });
  }
} catch (error) {
  console.error(error); $('fatal-message').textContent = error.message || 'Trình duyệt chưa sẵn sàng cho đồ họa 3D. Hãy bật tăng tốc đồ họa và tải lại.';
  $('fatal').hidden = false;
}
