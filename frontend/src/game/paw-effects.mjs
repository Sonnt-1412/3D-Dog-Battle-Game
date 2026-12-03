import * as THREE from 'three';
import { blocked } from './physics.mjs';

const footprintLifetime = 2.5;
const rippleLifetime = 0.58;

function effectTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  return new THREE.CanvasTexture(canvas);
}

function stampAtlas() {
  return effectTexture(256, 128, context => {
    context.fillStyle = '#fff';
    context.beginPath();
    context.moveTo(40, 84);
    context.bezierCurveTo(44, 73, 53, 62, 63, 62);
    context.bezierCurveTo(75, 62, 84, 73, 88, 84);
    context.bezierCurveTo(96, 105, 75, 102, 64, 98);
    context.bezierCurveTo(52, 102, 32, 105, 40, 84);
    context.fill();
    for (const [x, y, angle] of [[39, 56, -0.36], [54, 42, -0.14], [73, 42, 0.14], [89, 55, 0.36]]) {
      context.beginPath();
      context.ellipse(x, y, 8, 12, angle, 0, Math.PI * 2);
      context.fill();
    }

    const ring = context.createRadialGradient(192, 64, 0, 192, 64, 60);
    ring.addColorStop(0, 'rgba(255,255,255,0)');
    ring.addColorStop(0.48, 'rgba(255,255,255,0)');
    ring.addColorStop(0.56, 'rgba(255,255,255,.29)');
    ring.addColorStop(0.62, 'rgba(255,255,255,0)');
    ring.addColorStop(0.76, 'rgba(255,255,255,0)');
    ring.addColorStop(0.81, 'rgba(255,255,255,.85)');
    ring.addColorStop(0.86, 'rgba(255,255,255,.32)');
    ring.addColorStop(0.94, 'rgba(255,255,255,0)');
    context.fillStyle = ring;
    context.fillRect(128, 0, 128, 128);
  });
}

function createStamps(scene, capacity) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry().copy(plane);
  plane.dispose();
  geometry.instanceCount = capacity;
  const stamps = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const births = new THREE.InstancedBufferAttribute(new Float32Array(capacity).fill(-10), 1);
  stamps.setUsage(THREE.DynamicDrawUsage);
  births.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('stamp', stamps);
  geometry.setAttribute('born', births);

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    atlas: { value: stampAtlas() }, elapsed: { value: 0 },
    markColor: { value: new THREE.Color('#79a5b5') },
    waterColor: { value: new THREE.Color('#bef0ff') },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float elapsed;
      attribute vec4 stamp;
      attribute float born;
      varying vec2 stampUv;
      varying float opacity;
      varying float water;
      #include <fog_pars_vertex>
      void main() {
        water = 1.0 - step(0.0, stamp.w);
        float age = max(0.0, elapsed - born);
        float progress = clamp(age / mix(${footprintLifetime.toFixed(2)}, ${rippleLifetime.toFixed(2)}, water), 0.0, 1.0);
        opacity = mix(0.69, 0.88, water) * (1.0 - progress) * (1.0 - progress);
        float size = abs(stamp.w) * mix(1.0, 0.25 + progress, water);
        vec2 local = vec2(position.x, position.y) * size;
        float c = cos(stamp.z), s = sin(stamp.z);
        vec2 world = stamp.xy + vec2(c * local.x + s * local.y, -s * local.x + c * local.y);
        vec4 mvPosition = modelViewMatrix * vec4(world.x, 0.034, world.y, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        stampUv = vec2((uv.x + water) * 0.5, uv.y);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform vec3 markColor;
      uniform vec3 waterColor;
      varying vec2 stampUv;
      varying float opacity;
      varying float water;
      #include <fog_pars_fragment>
      void main() {
        float alpha = texture2D(atlas, stampUv).a * opacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(mix(markColor, waterColor, water), alpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  material.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'paw-prints-and-water-ripples';
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.visible = false;
  scene.add(mesh);
  let next = 0, lastStamp = -10;
  return {
    add(x, z, angle, size, time) {
      stamps.setXYZW(next, x, z, angle, size);
      births.setX(next, time);
      stamps.needsUpdate = true;
      births.needsUpdate = true;
      next = (next + 1) % capacity;
      lastStamp = time;
    },
    update(time) {
      uniforms.elapsed.value = time;
      mesh.visible = time - lastStamp < footprintLifetime;
    },
    reset() {
      next = 0;
      lastStamp = -10;
      births.array.fill(-10);
      births.needsUpdate = true;
      mesh.visible = false;
    },
  };
}

export function createPawEffects(scene, isPuddle, colliders, compact) {
  const stamps = createStamps(scene, compact ? 36 : 60);
  const shadowGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const shadowMap = effectTexture(64, 64, context => {
    const falloff = context.createRadialGradient(32, 32, 2, 32, 32, 31);
    falloff.addColorStop(0, 'rgba(8, 10, 16, .61)');
    falloff.addColorStop(0.55, 'rgba(8, 10, 16, .34)');
    falloff.addColorStop(1, 'rgba(8, 10, 16, 0)');
    context.fillStyle = falloff;
    context.fillRect(0, 0, 64, 64);
  });

  function createShadow() {
    const material = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });
    const mesh = new THREE.Mesh(shadowGeometry, material);
    mesh.renderOrder = 3;
    mesh.visible = false;
    scene.add(mesh);
    return {
      setSize(size) { mesh.scale.set(size * 1.27, 1, size * 2.15); mesh.visible = true; },
      setVisible(visible) { mesh.visible = visible; },
      place(x, y, z, heading) {
        mesh.position.set(x, 0.026, z);
        mesh.rotation.y = heading;
        material.opacity = 0.9 / (1 + y * 4);
      },
    };
  }

  const playerShadow = createShadow();
  let distance = 0, left = true;

  function stampPaw(x, z, angle, size, time) {
    if (blocked(x, z, 0.055, colliders)) return;
    if (isPuddle(x, z)) stamps.add(x, z, angle, -size * 3.6, time);
    else stamps.add(x, z, angle, size, time);
  }

  return {
    makeShadow(height) {
      const shadow = createShadow();
      shadow.setSize(height);
      return shadow;
    },
    sizeShadow: playerShadow.setSize,
    step(previous, position, heading, height, time) {
      if (position.y > 0) { distance = 0; return; }
      if (previous.y > 0.01 && isPuddle(position.x, position.z)) {
        stamps.add(position.x, position.z, heading, -Math.max(0.33, height * 0.92), time);
      }
      const travelled = Math.hypot(position.x - previous.x, position.z - previous.z);
      distance += travelled;
      const stride = Math.max(0.23, height * 0.54);
      if (distance < stride) return;
      distance %= stride;
      const size = Math.max(0.15, height * 0.31);
      const sin = Math.sin(heading), cos = Math.cos(heading);
      const side = height * (left ? 0.25 : -0.25);
      const front = height * 0.43;
      const back = height * 0.49;
      stampPaw(position.x + cos * side + sin * front, position.z - sin * side + cos * front, heading, size, time);
      stampPaw(position.x - cos * side - sin * back, position.z + sin * side - cos * back, heading, size * 0.88, time);
      left = !left;
    },
    update(time, position, heading) {
      stamps.update(time);
      playerShadow.place(position.x, position.y, position.z, heading);
    },
    reset() {
      distance = 0;
      left = true;
      stamps.reset();
    },
  };
}
