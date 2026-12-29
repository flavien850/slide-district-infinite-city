import * as THREE from 'three';

// Deterministic tileable material maps generated once in the browser. This keeps
// GitHub Pages binary-free while still providing base-colour, normal and roughness maps.
function hash(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}
function smoothNoise(x, y, scale, seed) {
  const sx = x / scale, sy = y / scale;
  const ix = Math.floor(sx), iy = Math.floor(sy);
  const fx = sx - ix, fy = sy - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}

const CONFIG = {
  asphalt: { base: [48, 53, 56], seed: 3, rough: 216, type: 'asphalt' },
  concrete: { base: [139, 137, 128], seed: 5, rough: 232, type: 'concrete' },
  brick: { base: [137, 91, 67], seed: 7, rough: 225, type: 'brick' },
  sidewalk: { base: [151, 151, 143], seed: 11, rough: 238, type: 'tile' },
  metal: { base: [101, 111, 116], seed: 13, rough: 116, type: 'metal' },
};

function surfaceHeight(type, x, y, n) {
  if (type === 'brick') {
    const row = Math.floor(y / 36), offset = row % 2 ? 31 : 0;
    const bx = (x + offset) % 64, by = y % 36;
    if (bx < 3 || by < 3) return 0.24 + n * 0.05;
    return 0.52 + n * 0.28;
  }
  if (type === 'tile') {
    const tx = x % 96, ty = y % 96;
    if (tx < 3 || ty < 3) return 0.18 + n * 0.04;
    return 0.48 + n * 0.22;
  }
  if (type === 'metal') return 0.5 + n * 0.1 + (Math.sin(y * 0.63) * 0.025);
  if (type === 'asphalt') return 0.35 + n * 0.22;
  return 0.42 + n * 0.18;
}

export function createPBRTextures(name, repeats = [4, 4], size = 512) {
  const cfg = CONFIG[name] ?? CONFIG.concrete;
  const colorCanvas = document.createElement('canvas');
  const normalCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  for (const c of [colorCanvas, normalCanvas, roughCanvas]) { c.width = c.height = size; }
  const colorCtx = colorCanvas.getContext('2d', { willReadFrequently: true });
  const normalCtx = normalCanvas.getContext('2d');
  const roughCtx = roughCanvas.getContext('2d');
  const color = colorCtx.createImageData(size, size);
  const normal = normalCtx.createImageData(size, size);
  const rough = roughCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const base = cfg.base;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const n = smoothNoise(x, y, 42, cfg.seed) * 0.50 + smoothNoise(x, y, 13, cfg.seed + 1) * 0.32 + hash(x, y, cfg.seed + 2) * 0.18;
      const micro = hash(x, y, cfg.seed + 5);
      let h = surfaceHeight(cfg.type, x, y, n);
      heights[i] = h;
      let shade = (n - 0.5) * 31 + (micro - 0.5) * 12;
      if (cfg.type === 'brick') {
        const bx = (x + (Math.floor(y / 36) % 2 ? 31 : 0)) % 64, by = y % 36;
        if (bx < 3 || by < 3) shade -= 28;
        else shade += (hash(Math.floor(x / 64), Math.floor(y / 36), cfg.seed) - 0.5) * 24;
      } else if (cfg.type === 'tile') {
        if (x % 96 < 3 || y % 96 < 3) shade -= 24;
        else shade += (hash(Math.floor(x / 96), Math.floor(y / 96), cfg.seed) - 0.5) * 10;
      } else if (cfg.type === 'metal') {
        const scratch = hash(Math.floor(y * 1.8), Math.floor(x / 11), cfg.seed + 10);
        shade += scratch > 0.992 ? 48 : (Math.sin(y * 0.65) * 2.5);
      } else if (cfg.type === 'asphalt' && micro > 0.985) shade += 27;
      const ci = i * 4;
      color.data[ci] = Math.max(0, Math.min(255, base[0] + shade));
      color.data[ci + 1] = Math.max(0, Math.min(255, base[1] + shade));
      color.data[ci + 2] = Math.max(0, Math.min(255, base[2] + shade));
      color.data[ci + 3] = 255;
      const rv = cfg.rough + (n - 0.5) * 46 + (micro - 0.5) * 18;
      rough.data[ci] = rough.data[ci + 1] = rough.data[ci + 2] = Math.max(0, Math.min(255, rv));
      rough.data[ci + 3] = 255;
    }
  }
  const heightAt = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const dx = (heightAt(x + 1, y) - heightAt(x - 1, y)) * 6.5;
    const dy = (heightAt(x, y + 1) - heightAt(x, y - 1)) * 6.5;
    const nx = -dx, ny = -dy, nz = 1;
    const inv = 1 / Math.hypot(nx, ny, nz);
    normal.data[i] = (nx * inv * 0.5 + 0.5) * 255;
    normal.data[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
    normal.data[i + 2] = (nz * inv * 0.5 + 0.5) * 255;
    normal.data[i + 3] = 255;
  }
  colorCtx.putImageData(color, 0, 0); normalCtx.putImageData(normal, 0, 0); roughCtx.putImageData(rough, 0, 0);
  const make = (canvas, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeats[0], repeats[1]);
    tex.anisotropy = 4;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  };
  return { map: make(colorCanvas, true), normalMap: make(normalCanvas), roughnessMap: make(roughCanvas), dispose() { this.map.dispose(); this.normalMap.dispose(); this.roughnessMap.dispose(); } };
}
