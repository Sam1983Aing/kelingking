// Loads the scanned surfaces into three texture arrays (colour, normal, mask), one layer
// per surface. Arrays keep the sampler count down: WebGL only guarantees 16 per shader.

import * as THREE from 'three';
import { packSandSteps } from './sand-footprints.js';
import { packMineralGrains } from './sand-grains.js';
import { SURFACES } from './surfaces.js';

// A scan that will not load becomes (v11, the standalone file offline) flat, in the scan's own
// average colour, so the shader's target / avg still lands on the island's colour.
function generated(s, kind, size) {
  const px = new Uint8Array(size * size * 4);
  const v = kind === 'mask' ? [235, 255, 0, 255] : kind === 'color' && s.avg ? [...s.avg.map((c) => Math.round(c * 255)), 255] : [128, 128, 128, 255];
  for (let i = 0; i < px.length; i += 4) px.set(v, i);
  return px;
}

// The scans ship as WebP (V36 speed pass, December 11: 24.2 MB of JPEG became 15.3 MB, colour at
// quality 82, normals 85, masks 90, checked on the close views). A copy of the assets kept
// elsewhere (the standalone file's CDN, __klAssets) still has only the JPEGs.
const EXT = globalThis.__klAssets?.textures ? 'jpg' : 'webp';

async function pixels(url, size) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  // No flip: layer rows stay in file order, and the shader's uv is laid out to match. (Typed by
  // its extension whatever the server said: GitHub's raw file server calls everything text/plain.)
  const type = url.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  const bmp = await createImageBitmap(new Blob([await res.arrayBuffer()], { type }), { colorSpaceConversion: 'none' });
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, size, size);
  return ctx.getImageData(0, 0, size, size).data;
}

async function arrayTexture(kind, size, colorSpace, base, list) {
  // (A layer that will not load is left flat, with a warning, rather than failing the rest.)
  const layers = await Promise.all(list.map((s) => (s.gen ? generated(s, kind, size)
    : pixels(`${base}${s.id}_${kind}.${EXT}`, size).catch((e) => { console.warn(`texture ${s.id} ${kind}: ${e.message}`); return generated({ avg: s.avg }, kind, size); }))));
  const data = new Uint8Array(size * size * 4 * layers.length);
  layers.forEach((px, i) => data.set(px, i * size * size * 4));
  const tex = new THREE.DataArrayTexture(data, size, size, layers.length);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.colorSpace = colorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// (list: which surfaces, in layer order; the path's are in src/trail/surfaces.js, v6.)
export async function loadSurfaceTextures(base = 'assets/textures/', list = SURFACES, colorSize = 2048) {
  const [color, normal, mask] = await Promise.all([
    arrayTexture('color', colorSize, THREE.SRGBColorSpace, base, list),
    arrayTexture('normal', 1024, THREE.NoColorSpace, base, list),
    arrayTexture('mask', 1024, THREE.NoColorSpace, base, list),
  ]);
  if (list === SURFACES) {
    await packSandSteps(color);
    packMineralGrains(color);
    // The terrain uses tangent X/Y only. The original roughness and AO maps
    // have the same dimensions, transfer function and filtering as the normals.
    const packed = normal.image.data, masks = mask.image.data;
    for (let i = 0; i < packed.length; i += 4) {
      packed[i + 2] = masks[i];
      packed[i + 3] = masks[i + 1];
    }
  }
  return { color, normal, mask, sizes: list.map((s) => s.size) };
}
