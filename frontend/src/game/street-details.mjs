import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const marketSign = {
  label: 'CHỢ ĐÊM', detail: 'ẨM THỰC · MỞ ĐẾN SÁNG', at: [-116.35, 5.9, 31.1],
  yaw: -Math.PI / 2, width: 7.4, height: 2.05, color: '#ff67c9',
};

const signs = [
  { label: 'CÀ PHÊ', detail: 'MỞ ĐÊM', at: [-127.2, 2.8, 40.72], yaw: 3.55, width: 2.6, color: '#ff9861' },
  { label: 'TIỆM TẠP HÓA', detail: 'ĐỒ ĂN · NƯỚC UỐNG', at: [-131, 3.36, 43.83], yaw: Math.PI, width: 3.15, color: '#ff6fac' },
  { label: 'BÁNH MÌ', detail: 'NÓNG GIÒN', at: [-125, 2.64, 40.98], yaw: Math.PI, width: 2.45, color: '#ffe090' },
  { label: 'SỬA XE', detail: 'VÁ LỐP · THAY NHỚT', at: [-121.05, 2.82, 40.82], yaw: Math.PI, width: 2.72, color: '#8cf5fa' },
  { label: 'PHỞ ĐÊM', detail: 'PHỞ BÒ · PHỞ GÀ', at: [-114, 3.65, 39.16], yaw: Math.PI, width: 2.95, color: '#ff6d94' },
  { label: 'NHÀ THUỐC', detail: 'TRỰC ĐÊM', at: [-136.17, 3.64, 10.35], yaw: -0.58, width: 3.45, color: '#a9ffce' },
  { label: 'QUÁN ĂN', detail: 'CƠM · MÌ · HỦ TIẾU', at: [-126.11, 3.18, 6.48], yaw: -0.63, width: 3.1, color: '#ffa779' },
  { label: 'GIẶT SẤY', detail: 'NHẬN ĐỒ ĐẾN 23:00', at: [-140, 3.76, 54.53], yaw: Math.PI, width: 3.25, color: '#bd9aff' },
  { label: 'CÀ PHÊ', detail: 'MỞ ĐÊM', at: [-126.5, 4.12, 39.94], yaw: -Math.PI / 2,
    width: 1.18, height: 1.63, color: '#ffb978', bracket: 1.32 },
  { label: 'SỬA XE', detail: '24 GIỜ', at: [-121, 3.85, 39.82], yaw: -Math.PI / 2,
    width: 1.12, height: 1.52, color: '#88f4f6', bracket: 1.31 },
  { label: 'PHỞ ĐÊM', detail: 'MỞ CỬA', at: [-112.9, 4.35, 38.37], yaw: -Math.PI / 2,
    width: 1.17, height: 1.67, color: '#ff82b4', bracket: 1.10 },
  marketSign,
  { label: 'TRẠM SẠC', detail: '24 GIỜ', at: [-110.7, 5.7, 13.65], yaw: -Math.PI / 2,
    width: 1.75, height: 2.7, color: '#66f7ff', bracket: -3.35 },
  { label: 'ĐIỆN TỬ', detail: 'LINH KIỆN · SỬA MÁY', at: [-104.9, 6.7, 11.65], yaw: -0.26,
    width: 4.6, height: 1.4, color: '#a790ff' },
  { label: 'LINH KIỆN', detail: 'MỞ KHUYA', at: [-116.8, 6.7, 40.83], yaw: -Math.PI / 2,
    width: 1.37, height: 2.35, color: '#7d8eff', bracket: 1.64 },
];

const neonStrips = [
  { at: [-116.2, 6.89, 18.65], yaw: -Math.PI / 2, length: 15.7, color: '#69eaff' },
  { at: [-116.2, 6.89, marketSign.at[2]], yaw: -Math.PI / 2, length: 7.2, color: '#ff56c5' },
  { at: [-116.2, 6.89, 38.55], yaw: -Math.PI / 2, length: 7.2, color: '#a17aff' },
  { at: [-116.42, 5.04, marketSign.at[2]], yaw: -Math.PI / 2, length: 6.5, color: '#ff72d0' },
  { at: [-109.9, 5.65, 11.15], yaw: 0, length: 4.2, color: '#5cf6ff', upright: true },
  { at: [-106.3, 5.65, 11.15], yaw: 0, length: 4.2, color: '#a171ff', upright: true },
  { at: [-109.7, 3.47, 11.05], yaw: 0, length: 6.2, color: '#45d9ff' },
  { at: [-123.4, 3.51, 40.93], yaw: 3.26, length: 4.4, color: '#ff55ab' },
  { at: [-127.1, 2.85, 40.76], yaw: -Math.PI / 2, length: 3.1, color: '#fa73bc', upright: true },
  { at: [-121.25, 2.85, 40.39], yaw: -Math.PI / 2, length: 3.5, color: '#54ebff', upright: true },
  { at: [-118.3, 4.64, 41.81], yaw: Math.PI, length: 4.9, color: '#ad86ff' },
  { at: [-114.18, 2.81, 38.73], yaw: -Math.PI / 2, length: 3.1, color: '#ff56a4', upright: true },
  { at: [-86.2, 7.95, 42.06], yaw: Math.PI, length: 6.8, color: '#788aff' },
];

const puddleSpots = [
  [-136, 33.7, 1.05, 0.68, 0.1], [-134.4, 35.9, 0.74, 1.26, -0.18],
  [-139, 30.8, 1.35, 0.78, 0.3], [-141.1, 34.8, 0.88, 0.77, 0.67],
  [-130.6, 31.8, 1.45, 0.74, 0.1], [-130, 35.7, 0.78, 0.61, -0.25],
  [-123.8, 27.6, 1.15, 0.63, -0.36], [-120.5, 34.2, 0.75, 1.1, -0.28],
  [-114.5, 26.4, 1.12, 0.77, 0.9], [-143.4, 37.8, 0.95, 0.69, 0.42],
  [-148, 34, 1.31, 0.72, 0.51], [-121.5, 22.3, 0.81, 0.61, -0.34],
];

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function signAtlas() {
  return canvasTexture(1024, 1024, context => {
    for (const [index, { label, detail, color, bracket }] of signs.entries()) {
      context.save();
      context.translate((index % 2) * 512, Math.floor(index / 2) * 128);
      if (bracket) {
        context.scale(4, 1);
        context.fillStyle = '#25202b';
        context.beginPath();
        context.roundRect(10, 6, 108, 116, 8);
        context.fill();
        context.shadowColor = color;
        context.shadowBlur = 8;
        context.strokeStyle = color;
        context.lineWidth = 2;
        context.beginPath();
        context.roundRect(17, 14, 94, 100, 5);
        context.stroke();
        const [first, second] = label.split(' ');
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillStyle = color;
        context.font = '900 32px sans-serif';
        context.fillText(first, 64, 42, 81);
        context.fillText(second, 64, 74, 81);
        context.shadowBlur = 2;
        context.font = '700 10px sans-serif';
        context.fillText(detail, 64, 101, 86);
        context.restore();
        continue;
      }
      const background = context.createLinearGradient(0, 7, 0, 121);
      background.addColorStop(0, '#28313a');
      background.addColorStop(1, '#100e14');
      context.fillStyle = background;
      context.beginPath();
      context.roundRect(10, 9, 492, 110, 9);
      context.fill();
      context.strokeStyle = '#6d6562';
      context.lineWidth = 3;
      context.stroke();

      context.strokeStyle = color;
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.lineWidth = 2;
      context.beginPath();
      context.roundRect(22, 20, 468, 88, 5);
      context.stroke();
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillStyle = color;
      context.font = '900 49px sans-serif';
      context.fillText(label, 256, 59, 430);
      context.fillStyle = '#ffeafa';
      context.font = '700 46px sans-serif';
      context.fillText(label, 256, 59, 430);
      context.shadowBlur = 3;
      context.fillStyle = color;
      context.font = '600 16px sans-serif';
      context.fillText(detail, 256, 94, 420);
      context.restore();
    }
  });
}

function neonAtlas() {
  return canvasTexture(512, 512, context => {
    const halo = context.createRadialGradient(128, 128, 0, 128, 128, 125);
    halo.addColorStop(0, 'rgba(255,255,255,.42)');
    halo.addColorStop(0.38, 'rgba(255,255,255,.25)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = halo;
    context.fillRect(0, 0, 256, 256);

    context.save();
    context.translate(256, 0);
    const shine = context.createRadialGradient(128, 128, 0, 128, 128, 124);
    shine.addColorStop(0, 'rgba(255,255,255,.47)');
    shine.addColorStop(0.45, 'rgba(255,255,255,.23)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = shine;
    context.fillRect(0, 0, 256, 256);
    // Break up the spill along the grain of the wet pavement.
    context.fillStyle = 'rgba(255,255,255,.11)';
    for (let index = 0; index < 24; index++) {
      const y = 35 + index * 8;
      const width = (25 + index * 29 % 53) * Math.sin(index * Math.PI / 24);
      context.fillRect(128 - width / 2 + (index * 13 % 21) - 10, y, width, index % 3 + 1);
    }
    context.restore();

    context.save();
    context.translate(0, 256);
    context.shadowColor = '#fff';
    context.shadowBlur = 44;
    context.strokeStyle = 'rgba(255,255,255,.8)';
    context.lineWidth = 12;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(15, 128);
    context.lineTo(241, 128);
    context.stroke();
    context.lineWidth = 4;
    context.strokeStyle = '#fff';
    context.stroke();
    context.restore();
  });
}

function groundAtlas() {
  return canvasTexture(512, 512, context => {
    // Uneven debris at the waterline breaks up the dark, shallow pool.
    context.save();
    context.translate(128, 128);
    context.scale(105, 105);
    const gradient = context.createRadialGradient(-0.17, -0.21, 0, 0, 0, 1);
    gradient.addColorStop(0, 'rgba(43, 67, 84, .45)');
    gradient.addColorStop(0.76, 'rgba(24, 39, 55, .33)');
    gradient.addColorStop(0.94, 'rgba(11, 21, 34, .18)');
    gradient.addColorStop(1, 'rgba(11, 21, 34, 0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(-0.95, 0.1);
    context.bezierCurveTo(-1.04, -0.41, -0.47, -0.79, -0.27, -0.66);
    context.bezierCurveTo(-0.01, -0.57, 0.45, -1.01, 0.75, -0.53);
    context.bezierCurveTo(1.08, -0.16, 0.96, 0.22, 0.75, 0.29);
    context.bezierCurveTo(0.51, 0.37, 0.42, 0.91, 0.02, 0.9);
    context.bezierCurveTo(-0.28, 0.81, -0.48, 0.48, -0.67, 0.48);
    context.quadraticCurveTo(-0.9, 0.59, -0.95, 0.1);
    context.fill();
    context.strokeStyle = 'rgba(169, 216, 230, .31)';
    context.lineWidth = 0.016;
    context.beginPath();
    context.ellipse(-0.08, 0.06, 0.69, 0.43, -0.32, 0.01, 0.95);
    context.stroke();
    context.restore();

    const glow = context.createRadialGradient(384, 128, 0, 384, 128, 124);
    glow.addColorStop(0, 'rgba(255,255,255,.47)');
    glow.addColorStop(0.45, 'rgba(255,255,255,.20)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = glow;
    context.fillRect(256, 0, 256, 256);

    context.fillStyle = 'rgba(194, 164, 108, .55)';
    context.fillRect(22, 363, 212, 34);
    context.clearRect(51, 364, 21, 3);
    context.clearRect(169, 386, 27, 5);
    context.clearRect(205, 377, 9, 13);
    context.clearRect(103, 388, 18, 8);

    context.fillStyle = '#555b60';
    context.fillRect(277, 308, 214, 152);
    context.strokeStyle = '#979798';
    context.lineWidth = 4;
    context.strokeRect(281, 312, 206, 144);
    context.fillStyle = '#172028';
    for (let i = 0; i < 10; i++) context.fillRect(291 + i * 19, 325, 9, 118);
  });
}

function quad({ x, y, z, yaw, width, height, cell, ground, tint, roll = 0 }) {
  const geometry = new THREE.PlaneGeometry(width, height);
  if (roll) geometry.rotateZ(roll);
  if (ground) geometry.rotateX(-Math.PI / 2);
  geometry.rotateY(yaw);
  geometry.translate(x, y, z);
  const [column, row, columns, rows] = cell;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (column + uv.getX(i)) / columns, 1 - (row + 1 - uv.getY(i)) / rows);
  }
  const color = new THREE.Color(tint);
  const colors = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function addBatch(scene, name, quads, material, order) {
  const geometry = mergeGeometries(quads);
  for (const item of quads) item.dispose();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.renderOrder = order;
  scene.add(mesh);
}

export function createStreetDetails(scene, point, navigation) {
  const signsGeometry = [];
  const brackets = [];
  const lighting = [];
  function reflect(x, z, yaw, width, length, color) {
    lighting.push(quad({
      x, y: 0.019, z, yaw, width, height: length, cell: [1, 0, 2, 2], ground: true, tint: color,
    }));
  }
  for (const [index, sign] of signs.entries()) {
    const [east, y, north] = sign.at;
    const { x, z } = point([east, north]);
    signsGeometry.push(quad({
      x, y, z, yaw: sign.yaw, width: sign.width, height: sign.height ?? sign.width / 4,
      cell: [index % 2, Math.floor(index / 2), 2, 8],
    }));
    if (sign.bracket) {
      for (const height of [-0.56, 0.56]) {
        brackets.push(new THREE.BoxGeometry(0.065, 0.065, Math.abs(sign.bracket))
          .translate(x + 0.02, y + height, z + sign.bracket * 0.5));
      }
    }
    const glowYaw = sign.bracket ? (sign.bracket > 0 ? Math.PI : 0) : sign.yaw;
    reflect(x + Math.sin(glowYaw) * 2.7, z + Math.cos(glowYaw) * 2.7, glowYaw,
      Math.max(2.7, sign.width * 0.95), 7.2, new THREE.Color(sign.color).multiplyScalar(0.54));
    lighting.push(quad({
      x: x + Math.sin(sign.yaw) * 0.035, y, z: z + Math.cos(sign.yaw) * 0.035,
      yaw: sign.yaw, width: sign.width * 1.65, height: (sign.height ?? sign.width / 4) * 2.2,
      cell: [0, 0, 2, 2], tint: new THREE.Color(sign.color).multiplyScalar(0.52),
    }));
  }
  const gantry = point([-116.06, 26.4]);
  brackets.push(new THREE.BoxGeometry(0.24, 0.2, 32.4).translate(gantry.x, 6.89, gantry.z));
  brackets.push(new THREE.BoxGeometry(0.16, 0.11, 32.4).translate(gantry.x, 7.29, gantry.z));
  for (const north of [12, 16, 20, 24, 28, 32, 36, 40]) {
    const position = point([-116.06, north]);
    brackets.push(new THREE.BoxGeometry(0.12, 0.46, 0.10).translate(position.x, 7.09, position.z));
  }
  const [marketEast, marketHeight, marketNorth] = marketSign.at;
  const market = point([marketEast, marketNorth]);
  brackets.push(new THREE.BoxGeometry(0.14, marketSign.height * 0.89, marketSign.width * 0.94)
    .translate(market.x + 0.09, marketHeight, market.z));
  for (const side of [-1, 1]) {
    brackets.push(new THREE.BoxGeometry(0.08, 0.5, 0.09)
      .translate(market.x + 0.15, 6.66, market.z + side * 2.45));
  }
  for (const { at: [east, y, north], yaw, length, color, upright } of neonStrips) {
    const { x, z } = point([east, north]);
    const roll = upright ? Math.PI / 2 : 0;
    lighting.push(quad({ x, y, z, yaw, roll, width: length, height: 1.35, cell: [0, 1, 2, 2], tint: color }));
  }
  for (const [east, north, color, width, length] of [
    [-136.9, 31.0, '#2cbeff', 2.8, 8.6], [-132.3, 35.1, '#fd36b3', 2.8, 7.6],
    [-125.8, 29.1, '#9b41ff', 2.3, 8.4], [-117.9, 35.5, '#454bff', 2.9, 8.9],
  ]) {
    const { x, z } = point([east, north]);
    reflect(x, z, -Math.PI / 2, width, length, new THREE.Color(color).multiplyScalar(0.46));
  }
  const signsMaterial = new THREE.MeshBasicMaterial({ map: signAtlas(), alphaTest: 0.5, toneMapped: false });
  addBatch(scene, 'neon-storefront-signs', signsGeometry, signsMaterial, 0);
  addBatch(scene, 'sign-brackets', brackets, new THREE.MeshBasicMaterial({ color: '#343341' }), 0);

  const atlas = groundAtlas();
  const car = point([-128, 33]);
  const decals = [quad({
    ...car, y: 0.009, yaw: Math.PI / 2 + 0.6, width: 4.1, height: 6.8,
    cell: [1, 0, 2, 2], ground: true, tint: '#080b13',
  })];
  const puddles = [];
  for (const [east, north, rx, rz, yaw] of puddleSpots) {
    const { x, z } = point([east, north]);
    if (navigation.intersectsCircle(x, z, 0.25)) continue;
    puddles.push({ x, z, rx, rz, sin: Math.sin(yaw), cos: Math.cos(yaw) });
    decals.push(quad({ x, y: 0.016, z, yaw, width: rx * 2.44, height: rz * 2.44, cell: [0, 0, 2, 2], ground: true }));
  }
  for (const [east, north] of [[-144, 41.2], [-138, 41.2], [-132, 41.2], [-126, 38], [-120, 38], [-114, 38]]) {
    const { x, z } = point([east, north]);
    if (navigation.intersectsCircle(x, z, 0.55)) continue;
    decals.push(quad({ x, y: 0.015, z, yaw: 0, width: 2.3, height: 0.9, cell: [0, 1, 2, 2], ground: true }));
  }
  for (const [east, north] of [[-144, 36.7], [-132, 36.3], [-123, 37.9], [-116, 24]]) {
    const { x, z } = point([east, north]);
    if (navigation.intersectsCircle(x, z, 0.3)) continue;
    decals.push(quad({ x, y: 0.018, z, yaw: 0, width: 0.69, height: 0.49, cell: [1, 1, 2, 2], ground: true }));
  }
  addBatch(scene, 'street-puddles-and-markings', decals, new THREE.MeshBasicMaterial({
    map: atlas, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, vertexColors: true,
  }), 1);
  addBatch(scene, 'neon-tubes-and-spill', lighting, new THREE.MeshBasicMaterial({
    map: neonAtlas(), transparent: true, depthWrite: false, vertexColors: true,
    blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  }), 2);

  return function isPuddle(x, z) {
    return puddles.some(puddle => {
      const dx = x - puddle.x, dz = z - puddle.z;
      const localX = (dx * puddle.cos - dz * puddle.sin) / puddle.rx;
      const localZ = (dx * puddle.sin + dz * puddle.cos) / puddle.rz;
      return localX * localX + localZ * localZ < 0.83;
    });
  };
}
