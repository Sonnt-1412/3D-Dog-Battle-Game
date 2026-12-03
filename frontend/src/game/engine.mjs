import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DogAssets } from './assets.mjs';
import { createWorld } from './world.mjs';
import { damping, integrateVelocity, movementIntent, moveWithCollisions,
  turnTo, updateStamina } from './physics.mjs';
import { refugeAt } from './threats.mjs';
import { createRain } from './weather.mjs';
import { createPawEffects } from './paw-effects.mjs';

export class Pawtown {
  static async create(canvas, callbacks) {
    const compact = matchMedia('(pointer: coarse)').matches;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    const scene = new THREE.Scene();
    let world;
    try {
      world = await createWorld(scene, renderer);
    } catch (cause) {
      renderer.dispose();
      throw new Error('Không tải được bản đồ Threejs-Punk. Kiểm tra kết nối và thử lại nhé.', { cause });
    }
    return new Pawtown(canvas, renderer, scene, world, callbacks, compact);
  }

  constructor(canvas, renderer, scene, world, callbacks = {}, compact = false) {
    this.callbacks = callbacks;
    this.canvas = canvas;
    this.mode = 'choose'; this.elapsed = 0; this.lastTime = null;
    this.scene = scene;
    this.world = world;
    const { x, z } = this.world.spawn;
    this.position = new THREE.Vector3(x, 0, z);
    this.velocity = { x: 0, z: 0 }; this.heading = world.cameraYaw; this.verticalSpeed = 0;
    this.keys = new Set(); this.stick = { x: 0, z: 0 }; this.touchSprint = false;
    this.stamina = 1; this.exhausted = false; this.treats = 0;
    this.cameraYaw = world.cameraYaw; this.cameraPitch = 0.2; this.cameraDistance = 7;
    this.gestureUntil = 0; this.selectionToken = 0;
    this.assets = new DogAssets(); this.ambient = [];
    this.movementSpeed = 0; this.sprinting = false;
    this.completed = false; this.accumulator = 0;
    this.previousPosition = this.position.clone(); this.renderPosition = this.position.clone();
    this.previousHeading = this.heading; this.turnRate = 0;
    this.lastHUDTime = -Infinity;
    this.lastRest = -Infinity;
    this._cameraTarget = new THREE.Vector3(); this._cameraDesired = new THREE.Vector3();
    this.viewFrustum = new THREE.Frustum();
    this.viewProjection = new THREE.Matrix4();
    this.ambientBounds = new THREE.Sphere();
    this.renderer = renderer;
    this.maxPixelRatio = Math.min(window.devicePixelRatio, compact ? 1 : 1.2);
    this.minPixelRatio = Math.min(this.maxPixelRatio, 0.75);
    this.pixelRatio = this.maxPixelRatio;
    this.averageFrameTime = 1 / 60;
    this.resolutionFrames = 0;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.08, 300);
    this.camera.position.set(x + 3.5 * Math.sin(this.cameraYaw), 1.55, z + 3.5 * Math.cos(this.cameraYaw));
    this.scene.add(new THREE.HemisphereLight('#c5cfff', '#423751', 1.05));
    const moonlight = new THREE.DirectionalLight('#abc7e1', 1.35);
    moonlight.position.set(-16, 25, 12);
    this.scene.add(moonlight);
    this.rain = createRain(this.scene, compact ? 250 : 420);
    this.pawEffects = createPawEffects(this.scene, world.isPuddle, world.colliders, compact);
    this.player = new THREE.Group(); this.scene.add(this.player);
    this.player.position.copy(this.position);
    this.player.rotation.y = this.heading;
    this.createTreats(); this.bindInput();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault(); this.setMode('paused');
      callbacks.error?.('Thiết bị tạm ngừng hiển thị 3D. Bạn hãy tải lại để tiếp tục.');
    });
    this.renderer.setAnimationLoop(time => this.frame(time));
  }

  resize() {
    const { width, height } = this.canvas.getBoundingClientRect();
    this.renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    this.camera.aspect = width / Math.max(1, height); this.camera.updateProjectionMatrix();
  }

  adjustResolution(dt) {
    // Smooth frame times before resizing the drawing buffer.
    this.averageFrameTime += (dt - this.averageFrameTime) * 0.07;
    if (++this.resolutionFrames < 90) return;
    this.resolutionFrames = 0;
    const slow = this.averageFrameTime > 1 / 48;
    const fast = this.averageFrameTime < 1 / 59;
    const ratio = THREE.MathUtils.clamp(this.pixelRatio + (slow ? -0.15 : fast ? 0.075 : 0),
      this.minPixelRatio, this.maxPixelRatio);
    if (ratio === this.pixelRatio) return;
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
  }

  async select(dog) {
    const token = ++this.selectionToken;
    this.callbacks.loading?.(true);
    try {
      const actor = await this.assets.acquire(dog);
      if (token !== this.selectionToken) { actor.release(); return false; }
      this.actor?.release(); this.actor = actor; this.dog = dog;
      this.cameraDistance = THREE.MathUtils.clamp(actor.height * 7, 4.5, 7);
      this.player.add(actor.root);
      this.pawEffects.sizeShadow(actor.height);
      this.gestureUntil = 0; this.actor.play('Idle');
      this.callbacks.loading?.(false);
      return true;
    } catch (error) {
      if (token === this.selectionToken) {
        this.callbacks.loading?.(false);
        this.callbacks.error?.('Chưa tải được bạn chó này. Hãy thử lại hoặc chọn một bạn khác.');
      }
      console.error(error); return false;
    }
  }

  async addAmbientDogs(dogs) {
    for (const [index, id] of ['labrador', 'corgi'].entries()) {
      const dog = dogs.find(item => item.id === id);
      if (!dog) continue;
      try {
        const actor = await this.assets.acquire(dog);
        actor.root.scale.multiplyScalar(0.8);
        actor.height *= 0.8; actor.animation.height *= 0.8;
        this.scene.add(actor.root); actor.play('Walk');
        const center = this.world.ambientSpawns[index];
        actor.root.position.set(center.x, 0, center.z);
        const shadow = this.pawEffects.makeShadow(actor.height);
        this.ambient.push({ actor, shadow, index, ...center, center, heading: 0 });
      } catch (error) { console.warn('Ambient dog unavailable', error); }
    }
  }

  createTreats() {
    const points = this.world.markers.filter(marker => marker.kind === 'forage');
    const material = new THREE.MeshStandardMaterial({ color: '#a99470', emissive: '#3f3523', emissiveIntensity: 0.45, roughness: 0.9 });
    const pieces = [new THREE.CylinderGeometry(0.055, 0.055, 0.3, 6).rotateZ(Math.PI / 2)];
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      pieces.push(new THREE.SphereGeometry(0.09, 6, 5).translate(side * 0.17, 0, end * 0.065));
    }
    const shape = mergeGeometries(pieces);
    for (const piece of pieces) piece.dispose();
    this.pickups = points.map(({ x, z }, index) => {
      const root = new THREE.Mesh(shape, material);
      root.position.set(x, 0.5, z);
      this.scene.add(root);
      return { root, x, z, index, collected: false };
    });
  }

  resetRun() {
    this.stamina = 1; this.exhausted = false; this.treats = 0;
    this.completed = false; this.movementSpeed = 0; this.gestureUntil = 0;
    this.lastRest = -Infinity;
    this.pawEffects.reset();
    this.position.set(this.world.spawn.x, 0, this.world.spawn.z); this.previousPosition.copy(this.position); this.renderPosition.copy(this.position);
    this.verticalSpeed = 0; this.heading = this.world.cameraYaw; this.previousHeading = this.heading;
    this.cameraYaw = this.world.cameraYaw; this.cameraPitch = 0.2;
    for (const pickup of this.pickups) { pickup.collected = false; pickup.root.visible = true; }
  }

  setMode(mode) {
    if (mode === 'playing' && !this.actor) return;
    const previousMode = this.mode;
    this.mode = mode; this.keys.clear(); this.stick = { x: 0, z: 0 }; this.touchSprint = false;
    this.velocity.x = 0; this.velocity.z = 0; this.accumulator = 0;
    if (mode === 'choose') this.resetRun();
    if (mode === 'playing' && previousMode === 'choose') {
      this.heading = this.cameraYaw + Math.PI; this.previousHeading = this.heading;
    }
    this.sprinting = false;
    this.player.position.copy(this.position); this.player.rotation.y = this.heading;
    this.callbacks.mode?.(mode);
  }

  jump() {
    if (this.mode === 'playing' && this.position.y < 0.01) this.verticalSpeed = 5.0;
  }
  bark() {
    if (this.mode !== 'playing' || !this.actor || this.gestureUntil > this.elapsed) return;
    this.actor.play('Bark'); this.gestureUntil = this.elapsed + 1;
  }
  nearWater() {
    return this.world.markers.some(marker => marker.kind === 'drink' &&
      Math.hypot(this.position.x - marker.x, this.position.z - marker.z) < 0.75);
  }
  interact() {
    if (this.mode !== 'playing') return;
    if (refugeAt(this.position, this.world.refuges)) {
      if (this.elapsed - this.lastRest < 8) { this.callbacks.toast?.(`Chờ ${Math.ceil(8 - (this.elapsed - this.lastRest))} giây để nghỉ lại. Bạn đang ở nơi an toàn.`); return; }
      this.stamina = 1; this.lastRest = this.elapsed;
      this.actor.play('Lie_Idle');
      this.callbacks.toast?.('Đã nghỉ tại nơi trú. Năng lượng được hồi phục.');
      return;
    }
    if (this.nearWater()) {
      this.stamina = 1;
      this.callbacks.toast?.('Đã uống nước. Năng lượng được hồi phục.');
      return;
    }
    this.callbacks.toast?.('Tìm bát nước hoặc trở về vùng đèn xanh để nghỉ.');
  }

  bindInput() {
    const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
    window.addEventListener('keydown', event => {
      if (event.code === 'Escape') {
        if (this.mode === 'playing') this.setMode('paused');
        else if (this.mode === 'paused') this.setMode('playing');
        return;
      }
      if (this.mode !== 'playing') return;
      if (movementKeys.has(event.code) || event.code === 'Space') event.preventDefault();
      this.keys.add(event.code);
      if (event.repeat) return;
      if (event.code === 'Space') this.jump();
      if (event.code === 'KeyB') this.bark();
      if (event.code === 'KeyE') this.interact();
    });
    window.addEventListener('keyup', event => this.keys.delete(event.code));
    window.addEventListener('blur', () => { if (this.mode === 'playing') this.setMode('paused'); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'playing') this.setMode('paused');
    });
    let drag = null;
    this.canvas.addEventListener('contextmenu', event => event.preventDefault());
    this.canvas.addEventListener('pointerdown', event => {
      if (this.mode !== 'playing') return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      this.cameraYaw -= (event.clientX - drag.x) * 0.006;
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + (event.clientY - drag.y) * 0.004, 0.12, 0.9);
      drag.x = event.clientX; drag.y = event.clientY;
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) this.canvas.addEventListener(type, () => { drag = null; });
    this.canvas.addEventListener('wheel', event => {
      if (this.mode !== 'playing') return;
      event.preventDefault(); this.cameraDistance = THREE.MathUtils.clamp(this.cameraDistance + event.deltaY * 0.008, 4, 12);
    }, { passive: false });
  }

  updatePlayer(dt) {
    const key = (...codes) => codes.some(code => this.keys.has(code)) ? 1 : 0;
    const input = { x: key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + this.stick.x,
      z: key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') + this.stick.z };
    const intent = movementIntent(input, this.cameraYaw);
    if (this.stamina < 0.015) this.exhausted = true;
    if (this.stamina > 0.28) this.exhausted = false;
    const sprint = (key('ShiftLeft', 'ShiftRight') || this.touchSprint) && !this.exhausted;
    this.sprinting = Boolean(sprint && intent.strength > 0.1);
    const speed = this.dog.speed * (sprint ? 1.65 : 1) * intent.strength;
    const x = integrateVelocity(this.velocity.x, intent.x * speed, 10, dt);
    const z = integrateVelocity(this.velocity.z, intent.z * speed, 10, dt);
    this.velocity.x = x.value; this.velocity.z = z.value;
    const next = moveWithCollisions(this.position, { x: x.distance, z: z.distance }, this.world.colliders, 0.32, Infinity);
    const actualSpeed = Math.hypot(next.x - this.position.x, next.z - this.position.z) / Math.max(dt, 0.001);
    this.position.x = next.x; this.position.z = next.z;
    this.previousHeading = this.heading;
    if (Math.hypot(this.velocity.x, this.velocity.z) > 0.1) this.heading = turnTo(this.heading, Math.atan2(this.velocity.x, this.velocity.z), 12, dt);
    this.turnRate = Math.atan2(Math.sin(this.heading - this.previousHeading), Math.cos(this.heading - this.previousHeading)) / dt;
    this.verticalSpeed -= 14 * dt;
    this.position.y = Math.max(0, this.position.y + this.verticalSpeed * dt);
    if (!this.position.y) this.verticalSpeed = 0;
    this.stamina = updateStamina(this.stamina, Boolean(sprint), actualSpeed > 0.15, dt, this.dog.stamina);
    this.movementSpeed += (actualSpeed - this.movementSpeed) * damping(10, dt);
    this.pawEffects.step(this.previousPosition, this.position, this.heading, this.actor.height, this.elapsed);
    for (const pickup of this.pickups) {
      if (!pickup.collected && Math.hypot(pickup.x - this.position.x, pickup.z - this.position.z) < 0.75) {
        pickup.collected = true; pickup.root.visible = false; this.treats++;
        this.callbacks.toast?.(`Đã nhặt thức ăn · ${Math.min(3, this.treats)}/3`);
        this.stamina = Math.min(1, this.stamina + 0.13);
      }
    }
  }

  updateCamera(dt) {
    const desired = this._cameraDesired;
    const target = this._cameraTarget;
    if (this.mode === 'choose') {
      const height = this.actor?.height || 0.72;
      const framing = Math.sqrt(height / 0.72);
      desired.set(this.position.x + 3.6 * framing * Math.sin(this.cameraYaw), 0.88 + height * 0.65,
        this.position.z + 3.6 * framing * Math.cos(this.cameraYaw));
      target.set(this.position.x, height * 0.54, this.position.z);
    } else {
      desired.set(this.renderPosition.x + Math.sin(this.cameraYaw) * this.cameraDistance,
        1.05 + this.cameraDistance * Math.sin(this.cameraPitch),
        this.renderPosition.z + Math.cos(this.cameraYaw) * this.cameraDistance);
      target.set(this.renderPosition.x, 0.75 + (this.actor?.height || 0.7) * 0.3, this.renderPosition.z);
    }
    desired.lerpVectors(this.camera.position, desired, damping(6, dt));
    this.world.clearCamera(target, desired);
    this.camera.position.copy(desired);
    this.camera.lookAt(target);
    const desiredFov = this.sprinting && this.mode === 'playing' ? 58 : 55;
    this.camera.fov += (desiredFov - this.camera.fov) * damping(5, dt); this.camera.updateProjectionMatrix();
  }

  simulate(dt) {
    this.elapsed += dt;
    this.previousPosition.copy(this.position);
    if (this.mode !== 'playing' || !this.actor) return;
    this.updatePlayer(dt);
    if (this.treats >= 3 && refugeAt(this.position, this.world.refuges) && !this.completed) {
      this.completed = true;
      this.callbacks.toast?.('Đã mang đủ thức ăn về nơi trú.');
    }
  }

  frame(time) {
    const dt = this.lastTime === null ? 1 / 60 : Math.min(0.15, Math.max(0, (time - this.lastTime) / 1000));
    this.lastTime = time;
    const active = this.mode === 'playing' || this.mode === 'choose';
    const step = 1 / 60;
    if (active) {
      this.adjustResolution(dt);
      this.accumulator = Math.min(0.15, this.accumulator + dt);
      while (this.accumulator >= step) {
        this.simulate(step); this.accumulator -= step;
      }
    }
    if (this.mode === 'playing') this.renderPosition.lerpVectors(this.previousPosition, this.position, this.accumulator / step);
    else this.renderPosition.copy(this.position);
    this.player.position.copy(this.renderPosition); this.player.rotation.y = this.heading;
    this.updateCamera(dt);
    if (active) {
      this.world.tick(this.elapsed); this.rain.update(this.elapsed, this.position);
      this.pawEffects.update(this.elapsed, this.renderPosition, this.heading);
      this.actor?.animate(dt, this.mode === 'playing' ? this.movementSpeed : 0);
      if (this.actor) {
        const lean = -THREE.MathUtils.clamp(this.turnRate, -2, 2) * 0.025;
        this.actor.root.rotation.z += (lean - this.actor.root.rotation.z) * damping(12, dt);
      }
      this.camera.updateMatrixWorld();
      this.viewProjection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
      this.viewFrustum.setFromProjectionMatrix(this.viewProjection);
      for (const dog of this.ambient) {
        const t = this.elapsed * 0.13 + dog.index * 1.7;
        const targetX = dog.center.x + Math.sin(t) * 0.55;
        const targetZ = dog.center.z + Math.cos(t) * 2;
        const dx = targetX - dog.x, dz = targetZ - dog.z, distance = Math.hypot(dx, dz);
        const speed = Math.min(0.85, distance * 2);
        const next = moveWithCollisions(dog, { x: dx / Math.max(0.01, distance) * speed * dt,
          z: dz / Math.max(0.01, distance) * speed * dt }, this.world.colliders, 0.22, Infinity);
        const actualSpeed = Math.hypot(next.x - dog.x, next.z - dog.z) / Math.max(dt, 0.001);
        if (actualSpeed > 0.02) dog.heading = turnTo(dog.heading, Math.atan2(next.x - dog.x, next.z - dog.z), 8, dt);
        dog.x = next.x; dog.z = next.z;
        this.ambientBounds.center.set(dog.x, dog.actor.height * 0.5, dog.z);
        this.ambientBounds.radius = dog.actor.height * 1.35;
        const visible = this.viewFrustum.intersectsSphere(this.ambientBounds);
        dog.actor.root.visible = visible;
        dog.shadow.setVisible(visible);
        if (!visible) continue;
        dog.actor.root.position.set(dog.x, 0, dog.z);
        dog.actor.root.rotation.y = dog.heading;
        dog.shadow.place(dog.x, 0, dog.z, dog.heading);
        dog.actor.animate(dt, actualSpeed);
      }
      for (const pickup of this.pickups) if (!pickup.collected) {
        pickup.root.rotation.y = this.elapsed * 0.35;
        pickup.root.position.y = 0.35 + Math.sin(this.elapsed * 1.5 + pickup.index) * 0.025;
      }
    }
    this.renderer.render(this.scene, this.camera);
    if (time - this.lastHUDTime >= 80) {
      this.lastHUDTime = time; this.callbacks.frame?.(this.snapshot(), this.world);
    }
  }

  snapshot() {
    const refuge = refugeAt(this.position, this.world.refuges);
    return { mode: this.mode, dog: this.dog?.id, x: this.position.x, y: this.position.y, z: this.position.z,
      heading: this.heading, stamina: this.stamina, treats: this.treats, completed: this.completed,
      safe: Boolean(refuge), refuge: refuge?.name || '', water: this.nearWater(),
      supplies: this.pickups.filter(item => !item.collected).map(({ x, z }) => ({ x, z })),
      weights: this.actor?.animation.weights || [1, 0, 0, 0],
      clip: this.actor?.clip(), ready: Boolean(this.actor), elapsed: this.elapsed, residents: [],
    };
  }
}
