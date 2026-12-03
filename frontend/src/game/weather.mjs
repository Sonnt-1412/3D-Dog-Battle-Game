import * as THREE from 'three';

export function createRain(scene, count = 420) {
  const vertices = new Float32Array(count * 6);
  const ends = new Float32Array(count * 2);
  let random = 7123;
  const next = () => { random = (random * 1664525 + 1013904223) >>> 0; return random / 4294967296; };
  for (let index = 0; index < count; index++) {
    const seed = [next() * 30, next() * 9, next() * 30];
    vertices.set(seed, index * 6);
    vertices.set(seed, index * 6 + 3);
    ends[index * 2 + 1] = 1;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.setAttribute('tip', new THREE.BufferAttribute(ends, 1));

  const uniforms = { elapsed: { value: 0 }, center: { value: new THREE.Vector2() },
    tint: { value: new THREE.Color('#b0c4dc') } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform float elapsed;
      uniform vec2 center;
      attribute float tip;
      varying float alpha;
      void main() {
        vec2 wind = vec2(0.75, 0.33);
        vec2 nearPlayer = mod(position.xz + elapsed * wind - center + 15.0, 30.0) - 15.0;
        float height = mod(position.y - elapsed * (7.0 + position.x * 0.08), 9.0);
        vec2 ground = nearPlayer + center - tip * wind * 0.07;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(ground.x, height + tip * 0.38, ground.y, 1.0);
        alpha = mix(0.3, 0.03, tip) * (1.0 - smoothstep(8.0, 15.0, length(nearPlayer)));
        alpha *= smoothstep(0.0, 0.42, height) * (1.0 - smoothstep(7.0, 9.0, height));
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float alpha;
      void main() {
        gl_FragColor = vec4(tint, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const rain = new THREE.LineSegments(geometry, material);
  rain.frustumCulled = false;
  scene.add(rain);
  return {
    update(time, player) {
      uniforms.elapsed.value = time;
      uniforms.center.value.set(player.x, player.z);
    },
  };
}
