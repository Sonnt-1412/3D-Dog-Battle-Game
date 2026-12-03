import sharp from 'sharp';
import { readFile } from 'node:fs/promises';

const size = 128;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const TAU = Math.PI * 2;

function noise(u, v, width, height, seed) {
  const x = u * width, y = v * height;
  const ix = Math.floor(x), iy = Math.floor(y);
  const hash = (a, b) => {
    const x = ((a % width) + width) % width;
    const y = ((b % height) + height) % height;
    let k = Math.imul(x + 73, 0x9e3779b1) ^ Math.imul(y + seed, 0x85ebca77);
    k = Math.imul(k ^ (k >>> 15), 0xc2b2ae3d);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967295;
  };
  const fx = smooth(x - ix), fy = smooth(y - iy);
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), fx),
    mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy);
}

// Maps are generated in neutral tones. Each model's PBR base color supplies its dye or pigment.
const recipes = {
  matte: { repeat: .16, depth: .055, color: .08, grit: .07, pattern: (u,v) => noise(u,v,22,20,43) },
  wood: { repeat: .63, scan: 'wood', normalScale: .92, occlusion: .72 },
  bamboo: { repeat: .22, scan: 'bamboo', normalScale: .29, occlusion: .26 },
  plastic: { repeat: .23, scan: 'plastic', normalScale: .38 },
  enamel: { repeat: .15, depth: .058, color: .08, grit: .13,
    pattern: (u,v) => noise(u,v,55,55,24) },
  aluminum: { repeat: .20, scan: 'nickel', normalScale: .72 },
  steel: { repeat: .23, scan: 'nickel', normalScale: .35 },
  cloth: { repeat: .27, scan: 'cloth', normalScale: .65, occlusion: .85 },
  tarp: { repeat: .19, depth: .12, color: .23, grit: .19,
    pattern: (u,v) => .31 * (Math.sin(u * 41 * TAU) * Math.sin(v * 44 * TAU) * .5 + .5) + .69 * noise(u,v,9,23,42) },
  produce: { repeat: .073, depth: .09, color: .19, grit: .19, warm: .024,
    pattern: (u,v) => .56 * noise(u,v,52,50,63) + .44 * noise(u,v,15,11,17) },
  citrus: { repeat: .058, depth: .22, color: .21, grit: .22, warm: .025,
    pattern: (u,v) => .76 * noise(u,v,46,42,39) + .24 * noise(u,v,15,13,43) },
  fish: { repeat: .12, depth: .13, color: .26, grit: .24, cool: .06,
    pattern: (u,v) => {
      const rows = Math.sin(v * 19 * TAU);
      const scales = Math.cos(u * 35 * TAU + rows * 2.8) * rows;
      return .5 + scales * .23 + (noise(u,v,18,41,16) - .5) * .33;
    } },
  paper: { repeat: .085, depth: .11, color: .20, grit: .16, warm: .017,
    pattern: (u,v) => .7 * noise(u,v,53,61,102) + .3 * noise(u,v,17,19,10) },
  ceramic: { repeat: .14, depth: .028, color: .065, grit: .075, warm: .008,
    pattern: (u,v) => noise(u,v,31,29,77) },
};

export const surfaceRepeat = Object.fromEntries(Object.entries(recipes).map(([key, recipe]) => [key, recipe.repeat]));
// Finishes whose grain follows the geometry's longest dimension.
export const directionalSurfaces = new Set(['wood', 'bamboo', 'aluminum', 'steel']);

const byte = value => Math.round(clamp(value, 0, 1) * 255);
function buildMaps(recipe) {
  const height = new Float32Array(size * size);
  const base = Buffer.alloc(size * size * 3);
  const normal = Buffer.alloc(base.length);
  const roughness = Buffer.alloc(base.length);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = y * size + x, out = i * 3;
    const pattern = recipe.pattern(u, v);
    const macro = noise(u, v, 5, 4, 113);
    const detail = noise(u, v, 63, 63, 47);
    const stain = (.45 * (1 - pattern) + .37 * (1 - macro) + .18 * (1 - detail)) * recipe.color;
    const warmth = (recipe.warm ?? 0) * (1 - macro), coolness = (recipe.cool ?? 0) * pattern;
    base[out] = byte(1 - stain + warmth - coolness);
    base[out + 1] = byte(1 - stain - warmth * .25 - coolness * .4);
    base[out + 2] = byte(1 - stain - warmth - coolness * .18);
    roughness[out] = roughness[out + 2] = 255;
    roughness[out + 1] = byte(1 - recipe.grit * (.22 * detail + .78 * macro));
    height[i] = pattern * .70 + detail * .30;
  }
  const sample = (x,y) => height[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (sample(x - 1, y) - sample(x + 1, y)) * recipe.depth * 2;
    const dy = (sample(x, y - 1) - sample(x, y + 1)) * recipe.depth * 2;
    const inverseLength = 1 / Math.hypot(dx, dy, 1), out = (y * size + x) * 3;
    normal[out] = byte(.5 + .5 * dx * inverseLength);
    normal[out + 1] = byte(.5 + .5 * dy * inverseLength);
    normal[out + 2] = byte(.5 + .5 * inverseLength);
  }
  const png = pixels => sharp(pixels, { raw: { width:size, height:size, channels:3 } }).png().toBuffer();
  return Promise.all([png(base), png(normal), png(roughness)]);
}

const encodedMaps = new Map();
export async function embedSurfaceTextures(document) {
  const textures = new Map();
  for (const material of document.getRoot().listMaterials()) {
    const finish = material.getName().split(' ')[0];
    const recipe = recipes[finish];
    if (!recipe) throw new Error(`Unknown finish: ${material.getName()}`);
    const source = recipe.scan || finish;
    if (!textures.has(source)) {
      if (!encodedMaps.has(source)) {
        const maps = recipe.scan ? Promise.all(['color.jpg', 'normal.jpg', 'packed.png'].map(file =>
          readFile(new URL(`./scans/${source}-${file}`, import.meta.url)))) : buildMaps(recipe);
        encodedMaps.set(source, maps);
      }
      const maps = await encodedMaps.get(source);
      const names = ['color', 'normal', 'roughness'];
      textures.set(source, maps.map((image, index) => document.createTexture(`${source} ${names[index]}`)
        .setMimeType(recipe.scan && index < 2 ? 'image/jpeg' : 'image/png').setImage(image)));
    }
    const [base, normal, roughness] = textures.get(source);
    material.setBaseColorTexture(base).setNormalTexture(normal).setMetallicRoughnessTexture(roughness);
    if (recipe.normalScale) material.setNormalScale(recipe.normalScale);
    if (recipe.occlusion) material.setOcclusionTexture(roughness).setOcclusionStrength(recipe.occlusion);
  }
}
