import * as THREE from 'three';
import { blocked } from './physics.mjs';
import { waterEdge } from './street-water.mjs';

const footprintLifetime = 1.8;
const rippleLifetime = 0.78;

function effectTexture(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'));
  return new THREE.CanvasTexture(canvas);
}

function stampAtlas() {
  return effectTexture(128, 128, context => {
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

  });
}

function createStamps(scene, surface, capacity) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0,
    -0.5, 0, 1, 0.5, 0, 1, -0.5, 1, 1, 0.5, 1, 1,
  ], 3));
  geometry.setIndex([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]);
  geometry.instanceCount = capacity;
  const stamps = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const impacts = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  stamps.setUsage(THREE.DynamicDrawUsage);
  impacts.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('stamp', stamps);
  geometry.setAttribute('impact', impacts);

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    atlas: { value: stampAtlas() }, elapsed: { value: 0 },
    wetMask: { value: surface.texture },
    wetScale: { value: surface.scale },
    wetOffset: { value: surface.offset },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float elapsed;
      attribute vec4 stamp;
      attribute vec4 impact;
      varying vec2 local;
      varying vec2 world;
      varying vec3 tint;
      varying float age;
      varying float water;
      varying float spray;
      #include <fog_pars_vertex>
      void main() {
        spray = position.z;
        age = max(0.0, elapsed - impact.w);
        water = float(stamp.w < 0.0);
        if (stamp.w == 0.0 || age >= mix(${footprintLifetime}, ${rippleLifetime}, water)
            || (spray > 0.5 && (water < 0.5 || age >= 0.3))) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        local = position.xy;
        tint = impact.rgb;
        float progress = min(age / ${rippleLifetime}, 1.0);
        vec2 offset = local * abs(stamp.w) * mix(1.0, 0.20 + progress, water);
        float c = cos(stamp.z), s = sin(stamp.z);
        world = stamp.xy + vec2(c * offset.x + s * offset.y, -s * offset.x + c * offset.y);
        vec4 mvPosition = modelViewMatrix * vec4(world.x, 0.023, world.y, 1.0);
        if (spray > 0.5) {
          mvPosition = modelViewMatrix * vec4(stamp.x, 0.023, stamp.y, 1.0);
          mvPosition.xy += local * abs(stamp.w) * vec2(0.64, 0.33);
        }
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform sampler2D wetMask;
      uniform float wetScale;
      uniform vec2 wetOffset;
      varying vec2 local;
      varying vec2 world;
      varying vec3 tint;
      varying float age;
      varying float water;
      varying float spray;
      #include <fog_pars_fragment>
      void main() {
        float alpha;
        vec3 color = tint;
        if (spray > 0.5) {
          float t = age / 0.3;
          float droplets = 0.0;
          for (int i = 0; i < 5; i++) {
            float seed = float(i) - 2.0;
            vec2 center = vec2(seed * (0.045 + t * 0.145), t * (1.0 - t) * (3.15 - abs(seed) * 0.45));
            float distanceToDrop = length((local - center) * vec2(1.45, 1.0));
            droplets = max(droplets, 1.0 - smoothstep(0.012, 0.036, distanceToDrop));
          }
          alpha = droplets * (1.0 - t) * 0.85;
        } else {
          float wet = 1.0 - smoothstep(${waterEdge - 0.055}, ${waterEdge}, texture2D(wetMask, world * wetScale + wetOffset).r);
          if (water > 0.5) {
            float radius = length(local);
            float crest = 1.0 - smoothstep(0.009, 0.044, abs(radius - 0.37));
            float inner = 1.0 - smoothstep(0.011, 0.043, abs(radius - 0.245));
            float trough = 1.0 - smoothstep(0.009, 0.039, abs(radius - 0.304));
            float facing = 0.57 + 0.43 * abs(local.x) / max(0.04, radius);
            float fade = 1.0 - age / ${rippleLifetime};
            float highlight = (crest + inner * 0.46) * facing;
            color = mix(tint * 0.09, tint, clamp(highlight * 1.5, 0.0, 1.0));
            alpha = wet * (highlight * 0.85 + trough * 0.48) * fade * sqrt(fade);
          } else {
            alpha = (1.0 - wet) * texture2D(atlas, local + 0.5).a * (1.0 - age / ${footprintLifetime});
          }
        }
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(color, alpha);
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
  let next = 0, visibleUntil = -Infinity;
  let dirty = false;
  return {
    add(x, z, angle, size, tint, time) {
      stamps.setXYZW(next, x, z, angle, size);
      impacts.setXYZW(next, tint.r, tint.g, tint.b, time);
      dirty = true;
      next = (next + 1) % capacity;
      visibleUntil = Math.max(visibleUntil, time + (size < 0 ? rippleLifetime : footprintLifetime));
    },
    update(time) {
      if (dirty) {
        stamps.needsUpdate = true;
        impacts.needsUpdate = true;
        dirty = false;
      }
      uniforms.elapsed.value = time;
      mesh.visible = time < visibleUntil;
    },
    reset() {
      next = 0;
      visibleUntil = -Infinity;
      stamps.array.fill(0);
      dirty = true;
      mesh.visible = false;
    },
  };
}

export function createPawEffects(scene, surface, lighting, colliders, compact) {
  const stamps = createStamps(scene, surface, compact ? 36 : 60);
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
  const contact = new THREE.Vector3();
  const rippleTint = new THREE.Color();
  const dampPrint = new THREE.Color('#486472').multiplyScalar(0.84);
  const dryPrint = new THREE.Color('#242936');
  let paws = [];
  let airborne = false;

  return {
    makeShadow(height) {
      const shadow = createShadow();
      shadow.setSize(height);
      return shadow;
    },
    sizeShadow: playerShadow.setSize,
    attach(root) {
      const rootY = root.getWorldPosition(contact).y;
      paws = ['frontpaw.L', 'frontpaw.R', 'hindpaw.L', 'hindpaw.R']
        .map(name => root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(`${name}.toe2.tip`))).filter(Boolean)
        .map(bone => ({ bone, floor: bone.getWorldPosition(contact).y - rootY,
          planted: true, wetUntil: -Infinity }));
    },
    update(time, position, heading, height, speed) {
      const landing = airborne && position.y <= 0.015;
      airborne = position.y > 0.015;
      if (airborne || speed > 0.16 || landing) {
        for (const paw of paws) {
          paw.bone.getWorldPosition(contact);
          const aboveFloor = contact.y - position.y - paw.floor;
          if (airborne || aboveFloor > Math.max(0.018, height * 0.05)) {
            paw.planted = false;
          } else if (!paw.planted && aboveFloor < Math.max(0.013, height * 0.032)) {
            paw.planted = true;
            const { x, z } = contact;
            if (blocked(x, z, 0.04, colliders)) continue;
            if (surface.isWet(x, z)) {
              paw.wetUntil = time + 1.1;
              lighting.rippleColor(x, z, rippleTint);
              const spread = Math.max(0.51, height * 1.02) * (landing ? 1.28 : 1 + Math.min(speed, 6) * 0.045);
              stamps.add(x, z, heading, -spread, rippleTint, time);
            } else {
              stamps.add(x, z, heading, Math.max(0.085, height * 0.22),
                time < paw.wetUntil ? dampPrint : dryPrint, time);
            }
          }
        }
      }
      stamps.update(time);
      playerShadow.place(position.x, position.y, position.z, heading);
    },
    reset() {
      airborne = false;
      for (const paw of paws) {
        paw.planted = true;
        paw.wetUntil = -Infinity;
      }
      stamps.reset();
    },
  };
}
