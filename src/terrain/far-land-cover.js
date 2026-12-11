import * as THREE from 'three';
import { fbm, makeNoise } from './heightfield.js';
import { canopyCover, SP, STRIDE } from '../veg/scatter.js';

const BELT = 210;
const TILE = 380;
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Along the join the crowns still resolve individually. Use the scene's existing
// grown plant atlases here, then reduce their canopy density into the far material.
export function addFarLandCover(terrain, mesh, layout, plants, uniforms) {
  const { x0, y0, size } = layout.extent, cx = x0 + size / 2, cy = y0 + size / 2;
  const group = new THREE.Group();
  const noise = makeNoise(layout.plants.seed);
  const positions = terrain.getAttribute('position').array, indices = terrain.index.array;
  const nominalSpacing = layout.plants.farSpacing;
  let randomState = 507239;
  const random = () => ((randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0) / 4294967296);
  const canopyInstances = [], batches = new Map(), point = new THREE.Vector3();
  const half = size / 2;
  for (let k = 0; k < indices.length; k += 3) {
    const a = 3 * indices[k], b = 3 * indices[k + 1], c = 3 * indices[k + 2];
    const ax = positions[a], ay = -positions[a + 2], az = positions[a + 1];
    const ux = positions[b] - ax, uy = -positions[b + 2] - ay, uz = positions[b + 1] - az;
    const vx = positions[c] - ax, vy = -positions[c + 2] - ay, vz = positions[c + 1] - az;
    const area2 = ux * vy - uy * vx;
    const normalUp = area2 / Math.hypot(area2, uy * vz - uz * vy, uz * vx - ux * vz);
    if (normalUp < .82 || Math.max(az, az + uz, az + vz) < 8) continue;
    const distance = Math.max(Math.abs(ax + (ux + vx) / 3 - cx), Math.abs(ay + (uy + vy) / 3 - cy)) - half;
    if (distance > BELT + 36) continue;
    const samples = Math.floor(area2 / (2 * nominalSpacing ** 2) + random());
    for (let j = 0; j < samples; j++) {
      const s = Math.sqrt((j + random()) / samples), v = s * random(), u = s - v;
      const x = ax + u * ux + v * vx, y = ay + u * uy + v * vy, h = az + u * uz + v * vz;
      const d = Math.max(Math.abs(x - cx), Math.abs(y - cy)) - half;
      if (h < 8 || random() < smooth(65, BELT, d)) continue;
      const wood = smooth(.38, .60, fbm(noise, x * .006 - 13, y * .006 + 5, 3) + .5);
      const clearing = smooth(.62, .72, fbm(noise, x * .02 + 40, y * .02, 3) + .5);
      if (random() > (.3 + .7 * wood) * (1 - .85 * clearing) * layout.plants.density) continue;
      const treeChance = (.35 + .55 * wood) * smooth(.84, .97, normalUp);
      const species = random() < treeChance ? SP.TREE : SP.SCAEVOLA;
      const variant = species === SP.TREE ? 1 : 0;
      const source = plants.impostors.kinds.get(species + ':' + variant);
      if (!source) continue;
      const scale = species === SP.TREE ? .80 + .64 * random() : .60 + .4 * random();
      const yaw = random() * 2 * Math.PI, tint = random();
      const cellX = Math.floor(x / TILE),
        cellY = Math.floor(y / TILE),
        key = species + ':' + cellX + ':' + cellY;
      let batch = batches.get(key);
      if (!batch) {
        batch = { source, positions: [], looks: [], bounds: new THREE.Box3() };
        batches.set(key, batch);
      }
      batch.positions.push(x, h - .12 * scale, -y, scale);
      batch.looks.push(yaw, tint * 2 - 1, 0, random());
      batch.bounds.expandByPoint(point.set(x, h, -y));
      canopyInstances.push(x, h, -y, scale, yaw, species, variant, tint);
    }
  }
  for (const batch of batches.values()) {
    const geometry = new THREE.InstancedBufferGeometry(), original = batch.source.geo;
    geometry.index = original.index;
    geometry.setAttribute('position', original.getAttribute('position'));
    geometry.setAttribute(
      'iPosScale',
      new THREE.InstancedBufferAttribute(new Float32Array(batch.positions), 4),
    );
    geometry.setAttribute('iYawTint', new THREE.InstancedBufferAttribute(new Float32Array(batch.looks), 4));
    geometry.instanceCount = batch.looks.length / 4;
    batch.bounds.expandByScalar(12);
    geometry.boundingBox = batch.bounds;
    geometry.boundingSphere = batch.bounds.getBoundingSphere(new THREE.Sphere());
    const crowns = new THREE.Mesh(geometry, batch.source.material);
    crowns.name = 'Distant island crowns';
    crowns.renderOrder = -1;
    group.add(crowns);
  }
  const extent = { x0: x0 - BELT, y0: y0 - BELT, size: size + 2 * BELT };
  const mapSize = 1024;
  const cover = canopyCover({ count: canopyInstances.length / STRIDE, data: canopyInstances }, extent, mapSize);
  const map = new THREE.DataTexture(
    Uint8Array.from(cover, (v) => Math.round(v * 255)),
    mapSize,
    mapSize,
    THREE.RedFormat,
  );
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  uniforms.uFarShade.value = map;
  uniforms.uFarBelt.value.set(cx, cy, half, BELT);
  group.name = 'Island edge vegetation';
  mesh.add(group);
  return {
    group,
    dispose() {
      group.removeFromParent();
      for (const child of group.children) {
        // The quad belongs to the original vegetation. Keep its GPU attributes
        // alive while disposing the instance attributes owned by this belt.
        child.geometry.setIndex(null);
        child.geometry.deleteAttribute('position');
        child.geometry.dispose();
      }
      map.dispose();
      uniforms.uFarShade.value = null;
      uniforms.uFarBelt.value.w = 0;
    },
  };
}
