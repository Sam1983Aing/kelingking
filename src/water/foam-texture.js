import * as THREE from 'three';

// Tile a field of two sizes of weighted Worley cells. The filtered channels store
// broken large walls, fine walls, raft density and distance from the nearest wall.
// All water materials share this one generated texture and its mip levels.
export function createFoamTexture() {
  const cells = 32;
  const size = 512;
  const sites = new Float32Array(cells * cells * 4);
  let seed = 1822741;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < sites.length; i += 4) {
    sites[i] = 0.12 + 0.76 * random();
    sites[i + 1] = 0.12 + 0.76 * random();
    sites[i + 2] = 0.22 * random();
    sites[i + 3] = random();
  }

  function ease(low, high, value) {
    const t = Math.min(1, Math.max(0, (value - low) / (high - low)));
    return t * t * (3 - 2 * t);
  }
  function siteIndex(x, y, period = cells) {
    return 4 * ((x & (period - 1)) + (y & (period - 1)) * cells);
  }
  function noise(x, y, period = cells) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const u = ease(0, 1, x - ix), v = ease(0, 1, y - iy);
    const a = sites[siteIndex(ix, iy, period) + 3];
    const b = sites[siteIndex(ix + 1, iy, period) + 3];
    const c = sites[siteIndex(ix, iy + 1, period) + 3];
    const d = sites[siteIndex(ix + 1, iy + 1, period) + 3];
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
  function wallDistance(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    let first = 5, second = 5;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const site = siteIndex(ix + i, iy + j);
        const dx = i + sites[site] - fx, dy = j + sites[site + 1] - fy;
        const distance = Math.sqrt(dx * dx + dy * dy) - sites[site + 2];
        if (distance < first) {
          second = first;
          first = distance;
        } else if (distance < second) {
          second = distance;
        }
      }
    }
    return second - first;
  }

  const pixels = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = (i + 0.5) * cells / size, v = (j + 0.5) * cells / size;
      const x = u + 0.54 * (noise(u + 3.7, v) - 0.5);
      const y = v + 0.54 * (noise(u, v - 9.2) - 0.5);
      const wide = wallDistance(x, y);
      const fine = wallDistance(3 * x + 13.2, 3 * y - 4.7);
      const coarseWall = 1 - ease(0.035, 0.27, wide);
      const fineWall = 1 - ease(0.025, 0.22, fine);
      const body = 0.69 * noise(u * 0.5 + 3, v * 0.5, 16) + 0.31 * noise(u * 2 + 7.4, v * 2 + 8.2);
      const gaps = 0.31 + 0.69 * ease(0.25, 0.71, noise(2 * u - 9.4, 2 * v + 11.3));
      const k = 4 * (j * size + i);
      pixels[k] = Math.round(255 * coarseWall * gaps);
      pixels[k + 1] = Math.round(255 * fineWall * (0.45 + 0.55 * noise(u + 7.4, v - 5)));
      pixels[k + 2] = Math.round(255 * body);
      pixels[k + 3] = Math.round(255 * Math.min(1, wide));
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
