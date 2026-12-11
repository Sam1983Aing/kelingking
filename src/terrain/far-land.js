import * as THREE from 'three';
import { COAST, PEAKS } from './geo.js';
import { fbm, makeNoise } from './heightfield.js';
import { addFarLandCover } from './far-land-cover.js';
import { createFarLandMaterial } from './far-land-material.js';

const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

// Beyond the ends of the local OSM survey, only a low, distant skyline is
// needed. The rough envelope and its eroded coves are procedural.
function coastline(noise) {
  const remote = [
    COAST.at(-1),
    [1770, -1580],
    [2270, -2130],
    [2680, -2960],
    [3920, -3820],
    [5280, -4500],
    [6900, -5020],
    [8700, -4570],
    [10300, -4500],
    [12520, -3300],
    [14400, -850],
    [14700, 1900],
    [13700, 4800],
    [11500, 7200],
    [7600, 9300],
    [3700, 10100],
    [490, 8600],
    [-2400, 6700],
    [-4270, 4760],
    [-5030, 2710],
    [-4580, 1550],
    [-3660, 830],
    [-2980, 560],
    COAST[0],
  ];
  const ring = COAST.map(([x, y]) => [x, y]);
  for (let k = 0; k < remote.length - 1; k++) {
    const a = remote[k], b = remote[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
    const n = Math.ceil(length / 140);
    for (let j = 1; j <= n; j++) {
      const t = j / n, x = mix(a[0], b[0], t), y = mix(a[1], b[1], t);
      const erosion = Math.sin(t * Math.PI) * Math.min(175, length * .20) * fbm(noise, x / 270, y / 270, 3);
      ring.push([x + dy / length * erosion, y - dx / length * erosion]);
    }
  }
  return ring;
}

// Latitude bands suffice for the point-in-polygon test. Search distances only
// inside the short coastal profile where they actually shape the terrain.
function coastalProfile(ring) {
  const cell = 240;
  const near = new Map(), crossings = new Map();
  const key = (i, j) => j * 1024 + i;
  function put(map, bucket, edge) {
    let items = map.get(bucket);
    if (!items) map.set(bucket, items = []);
    items.push(edge);
  }
  const reach = 180;
  for (let i = 1; i < ring.length; i++) {
    const [ax, ay] = ring[i - 1], [bx, by] = ring[i];
    const dx = bx - ax, dy = by - ay;
    const edge = { ax, ay, dx, dy, inv: 1 / (dx * dx + dy * dy || 1) };
    const lowY = Math.min(ay, by), highY = Math.max(ay, by);
    for (let j = Math.floor(lowY / cell); j <= Math.floor(highY / cell); j++) put(crossings, j, edge);
    for (let j = Math.floor((lowY - reach) / cell); j <= Math.floor((highY + reach) / cell); j++) {
      for (
        let k = Math.floor((Math.min(ax, bx) - reach) / cell);
        k <= Math.floor((Math.max(ax, bx) + reach) / cell);
        k++
      ) {
        put(near, key(k, j), edge);
      }
    }
  }
  const empty = [];
  return (x, y) => {
    const j = Math.floor(y / cell);
    let inside = false;
    for (const { ax, ay, dx, dy } of crossings.get(j) || empty) {
      if ((ay > y) !== (ay + dy > y) && x < ax + dx * (y - ay) / dy) inside = !inside;
    }
    let squared = reach * reach;
    for (const { ax, ay, dx, dy, inv } of near.get(key(Math.floor(x / cell), j)) || empty) {
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) * inv));
      squared = Math.min(squared, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2);
    }
    return (inside ? 1 : -1) * Math.sqrt(squared);
  };
}

function terrainHeight(layout) {
  const noise = makeNoise(layout.noise.seed);
  const coastAt = coastalProfile(coastline(noise));
  return (x, y) => {
    const coast = coastAt(x, y);
    if (coast < 0) return -Math.min(45, -coast * 1.15);
    // The 106 m western summit is lower than the main plateau. The western
    // coast also has a wider eroded flank than the sheer eastern mapped crest.
    const west = smooth(670, 1670, -x);
    const base = layout.plateau.base - 55 * west;
    let plateau = base;
    for (const peak of PEAKS) {
      const r2 = (x - peak.p[0]) ** 2 + (y - peak.p[1]) ** 2;
      plateau += (peak.ele - base) * Math.exp(-r2 / (peak.ele < 120 ? 100000 : 36000));
    }
    const remote = smooth(850, 4600, Math.max(Math.abs(x - 100), Math.abs(y - 100)));
    plateau += fbm(noise, x / 530 + 3, y / 530 - 6, 4) * (12 + 145 * remote);
    plateau += fbm(noise, x / 145, y / 145, 3) * (11 + 25 * west);
    // Beyond the western survey the coastal foothills remain subordinate to
    // the measured 106 m summit. The higher interior rises farther north.
    const inland = 1 - west * (1 - smooth(1050, 2300, y));
    plateau += 120 * remote * smooth(30, 180, coast) * inland;
    plateau *= 1 - .32 * smooth(2250, 4100, -x) * (1 - smooth(900, 2100, y));
    const toe = Math.max(0, coast + 2.5 * noise(x / 25, y / 25));
    const erodedWest = smooth(690, 940, -x);
    const faceWidth = 21 + 11 * (noise(x / 77, y / 77) + .5) +
      erodedWest * (78 + 42 * noise(x / 140 + 4, y / 140)) + remote * 55;
    const cliff = smooth(-2, faceWidth, toe);
    const weathered = 1 - erodedWest * .30 * (1 - smooth(60, 180, coast));
    return plateau * cliff * weathered * (.78 + .22 * smooth(15, 108, coast));
  };
}

const radialSteps = [0, 4, 11, 20];
for (let r = 31; r < 1950; r += Math.max(12, Math.min(36, r * .038))) radialSteps.push(r);
for (let r = 2000; r < 19500; r += Math.max(85, r * .075)) radialSteps.push(r);
radialSteps.push(20000);

function buildGeometry(bake, layout) {
  const { x0, y0, size } = bake.extent, half = size / 2, cx = x0 + half, cy = y0 + half;
  const gridSize = bake.mesh.M, source = bake.mesh.positions, heightAt = terrainHeight(layout);
  const positions = [], exposedTriangles = [], edge = [];
  const borderIndex = (side, i) =>
    [
      i * gridSize + gridSize - 1,
      (gridSize - 1) * gridSize + gridSize - 1 - i,
      (gridSize - 1 - i) * gridSize,
      i,
    ][side];
  for (let side = 0; side < 4; side++) {
    const points = [];
    for (let i = 0; i < gridSize; i++) {
      const v = 3 * borderIndex(side, i), x = source[v], y = -source[v + 2], h = source[v + 1];
      const s = [(y - y0) / size, (x0 + size - x) / size, (y0 + size - y) / size, (x - x0) / size][side];
      points.push({ x, y, h, s, delta: h - heightAt(x, y) });
    }
    edge.push(points);
  }
  function border(side, t) {
    const a = edge[side];
    let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (a[mid].s < t) lo = mid;
      else hi = mid;
    }
    const w = (t - a[lo].s) / (a[hi].s - a[lo].s || 1);
    return {
      x: mix(a[lo].x, a[hi].x, w),
      y: mix(a[lo].y, a[hi].y, w),
      delta: mix(a[lo].delta, a[hi].delta, w),
    };
  }
  let last;
  for (const r of radialSteps) {
    const n = r === 0 ? gridSize - 1 : (r < 1900 ? 160 : r < 4500 ? 96 : 64);
    const indices = [], u = [];
    for (let side = 0; side < 4; side++) {
      for (let j = 0; j < n; j++) {
        const borderPoint = r === 0 ? edge[side][j] : border(side, j / n);
        const x = cx + (borderPoint.x - cx) * (1 + r / half), y = cy + (borderPoint.y - cy) * (1 + r / half);
        const h = r === 0 ? borderPoint.h : heightAt(x, y) + borderPoint.delta * (1 - smooth(0, 80, r));
        indices.push(positions.length / 3);
        u.push(side + (r === 0 ? borderPoint.s : j / n));
        positions.push(x, h, -y);
      }
    }
    indices.push(indices[0]);
    u.push(4);
    const current = { indices, u };
    if (last) {
      let a = 0, b = 0;
      const put = (i, j, k) => {
        if (Math.max(positions[3 * i + 1], positions[3 * j + 1], positions[3 * k + 1]) > -.4) {
          exposedTriangles.push(i, j, k);
        }
      };
      while (a + 1 < last.u.length || b + 1 < u.length) {
        if (b + 1 >= u.length || (a + 1 < last.u.length && last.u[a + 1] < u[b + 1])) {
          put(last.indices[a], indices[b], last.indices[a + 1]);
          a++;
        } else {
          put(last.indices[a], indices[b], indices[b + 1]);
          b++;
        }
      }
    }
    last = current;
  }
  // A small set of angular sectors and distance bands keeps the southern sea,
  // out-of-view slopes and the far side of the island out of each camera pass.
  const tiles = new Map();
  const vertexMap = new Int32Array(positions.length / 3).fill(-1);
  const used = [], point = new THREE.Vector3();
  for (let i = 0; i < exposedTriangles.length; i += 3) {
    const a = 3 * exposedTriangles[i], b = 3 * exposedTriangles[i + 1], c = 3 * exposedTriangles[i + 2];
    const x = (positions[a] + positions[b] + positions[c]) / 3 - cx,
      y = -(positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3 - cy;
    const angle = (Math.atan2(y, x) + Math.PI) / (Math.PI * 2);
    const distance = Math.max(Math.abs(x), Math.abs(y)) - half;
    const band = distance < 320 ? 0 : distance < 880 ? 1 : distance < 1900 ? 2 : distance < 4500 ? 3 : 4;
    const key = 48 * band + Math.min(47, Math.floor(angle * 48));
    let tile = tiles.get(key);
    if (!tile) {
      tile = { index: [], bounds: new THREE.Box3() };
      tiles.set(key, tile);
    }
    for (let j = 0; j < 3; j++) {
      const original = exposedTriangles[i + j];
      point.fromArray(positions, 3 * original);
      if (vertexMap[original] < 0) {
        vertexMap[original] = used.length / 3;
        used.push(point.x, point.y, point.z);
      }
      tile.bounds.expandByPoint(point);
      tile.index.push(vertexMap[original]);
    }
  }
  const indices = [], ranges = [];
  for (const [, tile] of [...tiles].sort((a, b) => a[0] - b[0])) {
    ranges.push({ start: indices.length, count: tile.index.length, bounds: tile.bounds });
    for (const i of tile.index) indices.push(i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(used, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, ranges };
}

export function createFarLand(atmosphere, grade, terrainUniforms) {
  const coverUniforms = { uFarBelt: { value: new THREE.Vector4() }, uFarShade: { value: null } };
  const material = createFarLandMaterial(atmosphere, grade, terrainUniforms, coverUniforms);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), [material]);
  mesh.name = 'Distant island terrain';
  mesh.renderOrder = 1;
  let ranges = [], lastFrustum = null, cover = null, plants = null, currentLayout = null;
  function refreshCover() {
    cover?.dispose();
    cover = plants && currentLayout
      ? addFarLandCover(mesh.geometry, mesh, currentLayout, plants, coverUniforms)
      : null;
  }
  // The terrain is authored in world metres and the group's transform is fixed.
  // Merge adjacent visible sectors to keep the driver submission count small.
  mesh.intersectsFrustum = (frustum) => {
    if (cover) cover.group.visible = plants.group.visible;
    const geometry = mesh.geometry;
    if (!lastFrustum || !frustum.planes || !frustum.planes.every((p, i) => p.equals(lastFrustum.planes[i]))) {
      if (frustum.planes) (lastFrustum ??= new THREE.Frustum()).copy(frustum);
      else lastFrustum = null;
      geometry.clearGroups();
      let start = -1, end = 0;
      for (const range of ranges) {
        if (!frustum.intersectsBox(range.bounds)) continue;
        if (start >= 0 && range.start - end > 960) {
          geometry.addGroup(start, end - start, 0);
          start = -1;
        }
        if (start < 0) start = range.start;
        end = range.start + range.count;
      }
      if (start >= 0) geometry.addGroup(start, end - start, 0);
    }
    return geometry.groups.length > 0;
  };
  function update(hf, layout) {
    const next = buildGeometry(hf, layout);
    mesh.geometry.dispose();
    mesh.geometry = next.geometry;
    ranges = next.ranges;
    lastFrustum = null;
    currentLayout = layout;
    refreshCover();
  }
  function setVegetation(value) {
    plants = value;
    refreshCover();
  }
  function dispose() {
    cover?.dispose();
    mesh.removeFromParent();
    mesh.geometry.dispose();
    material.dispose();
  }
  return { mesh, update, setVegetation, dispose };
}
