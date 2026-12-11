import * as THREE from 'three';

// Sixteen metre tiles keep nearby grid rows together in the vertex cache.
// Morton order keeps neighbouring tiles in a few contiguous indexed draws.
const TILE_METRES = 16;
const MIN_SKIP = 3 * 4096;

// Interleave the 16 bits of a nonnegative cell coordinate with zero bits.
function spreadBits(v) {
  v = (v | (v << 8)) & 0x00ff00ff;
  v = (v | (v << 4)) & 0x0f0f0f0f;
  v = (v | (v << 2)) & 0x33333333;
  return (v | (v << 1)) & 0x55555555;
}

function tileIndex(geometry) {
  const src = geometry.index.array;
  const pos = geometry.attributes.position.array;
  geometry.computeBoundingBox();
  const origin = geometry.boundingBox.min;
  const inv = 1 / (3 * TILE_METRES);
  const tileFor = new Uint32Array(src.length / 3);
  const tiles = [], byKey = new Map();
  const gridEnd = geometry.userData.gridTris * 3;
  for (let i = 0; i < src.length; i += 3) {
    const a = src[i] * 3, b = src[i + 1] * 3, c = src[i + 2] * 3;
    const x = Math.floor((pos[a] + pos[b] + pos[c] - 3 * origin.x) * inv);
    const z = Math.floor((pos[a + 2] + pos[b + 2] + pos[c + 2] - 3 * origin.z) * inv);
    const morton = (spreadBits(x) | (spreadBits(z) << 1)) >>> 0;
    // The entire original ground grid still precedes the authored cliff strips.
    const key = morton + (i < gridEnd ? 0 : 2 ** 32);
    let tile = byKey.get(key);
    if (!tile) {
      tile = { key, id: tiles.length, count: 0, start: 0, end: 0, local: new THREE.Box3() };
      tiles.push(tile);
      byKey.set(key, tile);
    }
    tileFor[i / 3] = tile.id;
    tile.count += 3;
  }

  const spans = tiles.slice().sort((a, b) => a.key - b.key);
  let offset = 0;
  for (const tile of spans) {
    tile.start = tile.end = offset;
    offset += tile.count;
  }
  const drawIndex = new src.constructor(src.length);
  const point = new THREE.Vector3();
  for (let i = 0; i < src.length; i += 3) {
    const tile = tiles[tileFor[i / 3]];
    for (let j = i; j < i + 3; j++) {
      const v = src[j];
      drawIndex[tile.end++] = v;
      // A centroid owns the triangle. Every corner contributes to its bounds.
      tile.local.expandByPoint(point.fromArray(pos, v * 3));
    }
  }
  for (const tile of spans) tile.local.expandByScalar(0.15);
  const drawGeometry = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geometry.attributes)) drawGeometry.setAttribute(name, attr);
  drawGeometry.setIndex(new THREE.BufferAttribute(drawIndex, 1));
  drawGeometry.boundingSphere = geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
  return { spans, drawGeometry };
}

export function makeTerrainPasses(mesh) {
  const prepass = new THREE.Mesh(mesh.geometry,
    new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  prepass.renderOrder = -2;
  mesh.add(prepass);
  // Keep both original meshes available to inspectors. Only their grouped
  // children render, so primary and recursive picks retain their face IDs.
  const depth = new THREE.Mesh(mesh.geometry, [prepass.material]);
  const color = new THREE.Mesh(mesh.geometry, [mesh.material]);
  depth.renderOrder = -2;
  depth.frustumCulled = color.frustumCulled = false;
  depth.raycast = color.raycast = () => {};
  prepass.intersectsFrustum = () => false;
  prepass.add(depth);
  mesh.add(color);

  let spans = [];
  const lastWorld = new THREE.Matrix4();
  let lastFrustum = null;
  mesh.intersectsFrustum = (frustum) => {
    const geometry = color.geometry;
    // The renderer visits this parent before its two passes. Both submit exactly
    // these indexed groups, also for mask renders or a replacement debug material.
    color.material[0] = mesh.material;
    depth.material[0] = prepass.material;
    color.renderOrder = mesh.renderOrder;
    depth.renderOrder = prepass.renderOrder;
    if (!lastWorld.equals(mesh.matrixWorld)) {
      for (const span of spans) span.world.copy(span.local).applyMatrix4(mesh.matrixWorld);
      lastWorld.copy(mesh.matrixWorld);
      lastFrustum = null;
    }
    // A fixed camera can still render many frames of moving waves and foliage.
    // Its display ranges depend only on the actual frustum and ground transform.
    if (frustum.planes) {
      if (lastFrustum && frustum.planes.every((p, i) => p.equals(lastFrustum.planes[i]))) return false;
      (lastFrustum ??= new THREE.Frustum()).copy(frustum);
    } else {
      lastFrustum = null;
    }
    geometry.clearGroups();
    let start = -1, end = 0;
    for (const span of spans) {
      if (!frustum.intersectsBox(span.world)) continue;
      if (start >= 0 && span.start - end >= MIN_SKIP) {
        geometry.addGroup(start, end - start);
        start = -1;
      }
      if (start < 0) start = span.start;
      end = span.end;
    }
    if (start >= 0) geometry.addGroup(start, end - start);
    // Only the two children draw. The parent retains the single original
    // material and full geometry for raycasts, wireframe and diagnostic tools.
    return false;
  };

  return function setGeometry(geometry) {
    lastFrustum = null;
    const tiles = tileIndex(geometry);
    spans = tiles.spans;
    for (const span of spans) span.world = span.local.clone().applyMatrix4(mesh.matrixWorld);
    lastWorld.copy(mesh.matrixWorld);
    if (color.geometry !== mesh.geometry) color.geometry.dispose();
    mesh.geometry.dispose();
    mesh.geometry = prepass.geometry = geometry;
    depth.geometry = color.geometry = tiles.drawGeometry;
  };
}
