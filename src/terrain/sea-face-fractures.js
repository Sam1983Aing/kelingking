// Exposed limestone around Batu Satu, the north sea face and the beach jaw.
// Each entry locates a rear joint plane in east/north/height metres. Side joints
// lean independently. Bedding partings meet those joints and stop with the fall.
const scars = [
  // Batu Satu: two distinctly oriented falls split the wide, curving north face.
  { at: [99, -57, 29], out: [0.08, 1], width: 23, height: 40, back: 4.9,
    lean: [0.26, -0.11], dip: 0.17, strike: 0.15, tip: -0.09, ledge: 1.55 },
  { at: [81, -65, 31], out: [-0.52, 0.85], width: 13.5, height: 24, back: 3.6,
    lean: [-0.22, 0.08], dip: -0.17, strike: -0.19, tip: 0.06, ledge: 0.85 },
  { at: [110, -59, 17], out: [0.59, 0.81], width: 9, height: 20, back: 2.8,
    lean: [0.07, 0.3], dip: 0.26, strike: -0.2, tip: 0.12, ledge: 0.6 },
  // Truncated slabs on the exposed seaward head, interspersed with intact ribs.
  { at: [13, 55, 34], out: [-0.92, 0.4], width: 30, height: 52, back: 4.7,
    lean: [0.21, -0.06], dip: 0.19, strike: -0.17, tip: 0.04, ledge: 1.2 },
  { at: [-22, 23, 23], out: [-0.5, 0.87], width: 26, height: 27, back: 4.6,
    lean: [-0.16, 0.18], dip: -0.11, strike: 0.27, tip: -0.07, ledge: 1.55 },
  { at: [-56, 28, 24], out: [0.25, 0.97], width: 16, height: 29, back: 4.1,
    lean: [0.31, 0.05], dip: 0.13, strike: -0.22, tip: 0.11, ledge: 1.35 },
  { at: [-106, 25, 23], out: [-0.49, 0.87], width: 31, height: 40, back: 5.5,
    lean: [-0.12, 0.24], dip: 0.15, strike: 0.16, tip: -0.06, ledge: 1.65 },
  { at: [-126, 12, 36], out: [-0.73, 0.68], width: 13, height: 28, back: 3.8,
    lean: [0.24, 0.13], dip: -0.24, strike: -0.08, tip: -0.14, ledge: 0.95 },
  // Two different breakaways on the jaw. The lower slab ends against the bay.
  { at: [40, 92, 13], out: [0.77, 0.64], width: 12.8, height: 17, back: 3.65,
    lean: [0.34, 0.08], dip: -0.26, strike: 0.22, tip: 0.04, ledge: 1.1 },
  { at: [48, 80, 21], out: [0.94, 0.34], width: 14, height: 24, back: 3.25,
    lean: [-0.15, 0.22], dip: 0.19, strike: -0.31, tip: 0.08, ledge: 0.85 }
];
for (const s of scars) {
  const length = Math.hypot(...s.out);
  s.out = s.out.map((v) => v / length);
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (lo, hi, v) => {
  const u = clamp((v - lo) / (hi - lo), 0, 1);
  return u * u * (3 - 2 * u);
};

function depth(s, x, y, h, alignment) {
  const dx = x - s.at[0],
    dy = y - s.at[1],
    v = h - s.at[2];
  const [nx, ny] = s.out;
  const u = dx * ny - dy * nx,
    r = dx * nx + dy * ny;
  const bed = v + s.dip * u;
  // A fracture changes plane at the intersection with the next bed. The
  // little zipper of displaced ends is local to that one side of the scar.
  const crossBed = smooth(-1.4, 0.7, bed + s.height * 0.09);
  const left = -s.width * 0.48 + s.lean[0] * v - crossBed * s.ledge + Math.max(0, -v - s.height * 0.1) * 0.38;
  const right = s.width * 0.52 + s.lean[1] * v + Math.max(0, v * 0.14);
  const lower = -s.height * 0.49 + Math.max(0, (u - 0.18 * s.width) * 0.43);
  const upper =
    s.height * 0.51 - Math.max(0, (u + 0.1 * s.width) * 0.71) - Math.max(0, (-u - 0.09 * s.width) * 0.43);
  // A plane daylights into the old face on one flank. Limiting all four
  // boundaries steeply would leave a rectangular excavation in every bed.
  const leftSlope = s.strike > 0 ? 0.43 : 1.45,
    rightSlope = s.strike > 0 ? 1.75 : 0.48;
  const edge = Math.min(
    (u - left) * leftSlope,
    (right - u) * rightSlope,
    (bed - lower) * 0.6,
    (upper - bed) * 1.55
  );
  if (edge <= 0) return 0;
  // The rear plane cuts ACROSS the pre-existing curved face and its beds.
  // Below one oblique broken shelf, a subordinate bed stands a metre proud.
  const shelf = (1 - smooth(0.0, 1.1, bed + s.height * 0.19)) * (1 - smooth(s.width * 0.06, s.width * 0.28, u));
  const rear = (r + s.back - s.strike * u - s.tip * v - s.ledge * shelf) / alignment;
  return clamp(Math.min(edge, rear), 0, s.back + 2.0);
}

// Trees, palms and pandanus keep their original supporting rock. The distance
// is in three dimensions, so a tree on the crest protects only its own roots.
// Small clumps are reseated on their original triangles after the cut.
function rootCells(plants) {
  const cell = 6,
    data = new Map();
  const key = (i, j, k) => (i + 128) * 65536 + (j + 128) * 256 + k;
  for (let v = 0; v < plants.length; v += 8) {
    const species = plants[v + 5];
    if (species !== 2 && species !== 3 && species !== 4) continue;
    const x = plants[v],
      h = plants[v + 1],
      y = -plants[v + 2];
    if (
      !scars.some(
        (s) => Math.abs(h - s.at[2]) < s.height * 0.65 + 8 && Math.hypot(x - s.at[0], y - s.at[1]) < s.width + 13
      )
    )
      continue;
    const id = key(Math.floor(x / cell), Math.floor(y / cell), Math.floor(h / cell));
    let list = data.get(id);
    if (!list) data.set(id, (list = []));
    list.push([x, y, h]);
  }
  return (x, y, h) => {
    const i = Math.floor(x / cell),
      j = Math.floor(y / cell),
      k = Math.floor(h / cell);
    let d2 = 25;
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++)
        for (let dk = -1; dk <= 1; dk++) {
          const list = data.get(key(i + di, j + dj, k + dk));
          if (!list) continue;
          for (const [px, py, ph] of list) d2 = Math.min(d2, (px - x) ** 2 + (py - y) ** 2 + (ph - h) ** 2);
        }
    return smooth(1.8, 4.9, Math.sqrt(d2));
  };
}

const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub3 = (a, b) => a.map((n, i) => n - b[i]);
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => v.map((n) => n / (Math.hypot(...v) || 1));
const grid3 = (x, y, z) => (x + 256) * 1048576 + (y + 256) * 1024 + z + 256;

// Closest point on the original physical triangle, including its three edges.
function footOnTriangle(p, a, b, c) {
  const ab = sub3(b, a),
    ac = sub3(c, a),
    ap = sub3(p, a);
  const aa = dot3(ab, ab),
    bb = dot3(ac, ac),
    cc = dot3(ab, ac);
  const d = aa * bb - cc * cc;
  if (d < 1e-12) return null;
  const pa = dot3(ap, ab),
    pb = dot3(ap, ac);
  const u = (bb * pa - cc * pb) / d,
    v = (aa * pb - cc * pa) / d;
  const point = (w) => a.map((n, i) => w[0] * n + w[1] * b[i] + w[2] * c[i]);
  let w = [1 - u - v, u, v];
  if (Math.min(...w) < 0) {
    const t = clamp(pa / aa, 0, 1),
      s = clamp(pb / bb, 0, 1),
      bc = sub3(c, b);
    const r = clamp(dot3(sub3(p, b), bc) / dot3(bc, bc), 0, 1);
    w = [
      [1 - t, t, 0],
      [1 - s, 0, s],
      [0, 1 - r, r]
    ].reduce((m, k) => (Math.hypot(...sub3(p, point(k))) < Math.hypot(...sub3(p, point(m))) ? k : m));
  }
  const offset = sub3(p, point(w));
  return { w, offset, distance: dot3(offset, offset) };
}

// Preserve the original root-to-rock distance on each affected clump. A root
// on a broad face and one tucked onto the lip of a shelf can have the same plan
// position but different supporting triangles. Query them in all three axes.
export function seatClumps(bands, plants, original) {
  const cells = new Map(),
    cell = 6,
    shifts = [];
  const point = (id) => bands.pos.slice(id * 3, id * 3 + 3);
  const old = (id) => original.get(id) ?? point(id);
  // Index affected triangles and the undisturbed strip immediately around them.
  const needed = new Set();
  for (const p of original.values()) {
    const x = Math.floor(p[0] / cell),
      y = Math.floor(p[1] / cell),
      z = Math.floor(p[2] / cell);
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) needed.add(grid3(x + i, y + j, z + k));
  }
  for (let t = 0; t < bands.idx.length; t += 3) {
    const a = bands.idx[t],
      p = old(a),
      x = Math.floor(p[0] / cell),
      y = Math.floor(p[1] / cell),
      z = Math.floor(p[2] / cell);
    const key = grid3(x, y, z);
    if (!needed.has(key)) continue;
    let list = cells.get(key);
    if (!list) cells.set(key, (list = []));
    const b = bands.idx[t + 1],
      c = bands.idx[t + 2];
    const pb = old(b), pc = old(c);
    const reach = 3 + Math.max(Math.hypot(...sub3(pb,p)), Math.hypot(...sub3(pc,p)));
    list.push({ ids: [a, b, c], a: p, b: pb, c: pc, radius2: reach * reach });
  }
  for (let i = 0; i < plants.length; i += 8) {
    const p = Array.from(plants.subarray(i, i + 3));
    const x = Math.floor(p[0] / cell),
      y = Math.floor(p[1] / cell),
      z = Math.floor(p[2] / cell);
    if (!needed.has(grid3(x, y, z))) continue;
    let best = null,
      face = null;
    for (let u = -1; u <= 1; u++)
      for (let v = -1; v <= 1; v++)
        for (let w = -1; w <= 1; w++) {
          const list = cells.get(grid3(x + u, y + v, z + w));
          if (!list) continue;
          for (const tri of list) {
            const dx = p[0]-tri.a[0], dy = p[1]-tri.a[1], dz = p[2]-tri.a[2];
            if (dx*dx + dy*dy + dz*dz > tri.radius2) continue;
            const hit = footOnTriangle(p, tri.a, tri.b, tri.c);
            if (hit && hit.distance < 9 && (!best || hit.distance < best.distance)) {
              face = tri;
              best = hit;
            }
          }
        }
    if (!face || !face.ids.some((id) => original.has(id))) continue;
    const next = face.ids.map(point);
    const no = unit(cross3(sub3(face.b, face.a), sub3(face.c, face.a)));
    const nn = unit(cross3(sub3(next[1], next[0]), sub3(next[2], next[0])));
    const axis = cross3(no, nn),
      along = dot3(no, nn),
      spin = cross3(axis, best.offset);
    const bend = cross3(axis, spin);
    const q = best.offset.map(
      (v, d) =>
        v + spin[d] + bend[d] / Math.max(0.001, 1 + along) + next.reduce((sum, n, k) => sum + best.w[k] * n[d], 0)
    );
    shifts.push([i, ...q]);
  }
  return shifts;
}

// At a few failures the low lip has gone with the higher block. Use the actual
// water crossing to draw the newly exposed face back behind it. The toe stays
// anchored below, with intact ledges between the individual breaches.
const breaches = [
  [99, -56, 8.9, 13.4, 1],
  [80, -65, 8.5, 9.2],
  [9, 55, 8.0, 11.2, 1],
  [-59, 31, 7.5, 13.0],
  [-121, 18, 10.2, 13.9],
  [37, 95, 7.7, 10.4, 1]
];

// A buried ground-grid triangle originally lay behind the outer wall. When
// several metres of its overlying slab go, seat that backing grid behind the
// exposed face as well. Match both elevation and strike, including adjacent
// vertices spanned by a coarse grid triangle.
function backfill(bands, original, cuts) {
  const cells = new Map(),
    cell = 6;
  for (const [v, p] of original) {
    if (!cuts.has(v)) continue;
    const dx = bands.pos[v * 3] - p[0],
      dy = p[2] - bands.pos[v * 3 + 2],
      d = Math.hypot(dx, dy);
    if (d < 0.04) continue;
    const x = p[0],
      y = -p[2],
      h = p[1],
      id = grid3(Math.floor(x / cell), Math.floor(y / cell), Math.floor(h / cell));
    let list = cells.get(id);
    if (!list) cells.set(id, (list = []));
    list.push({ x, y, h, dx: dx / d, dy: dy / d, d });
  }
  return (pos, M) => {
    for (let j = 1; j < M - 1; j++)
      for (let i = 1; i < M - 1; i++) {
        const v = j * M + i,
          o = v * 3,
          x = pos[o],
          h = pos[o + 1],
          y = -pos[o + 2];
        if (h < 2.5 || h > 84 || x < -162 || x > 141 || y < -125 || y > 119) continue;
        // An adjacent submerged grid corner makes this point part of an original
        // shoreline crossing. All three crossing vertices stay exactly as baked.
        let water = false;
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) if (pos[(v + dj * M + di) * 3 + 1] <= 0) water = true;
        if (water) continue;
        const ci = Math.floor(x / cell),
          cj = Math.floor(y / cell),
          ck = Math.floor(h / cell);
        let best = 0,
          bx = 0,
          by = 0;
        for (let di = -1; di <= 1; di++)
          for (let dj = -1; dj <= 1; dj++)
            for (let dk = -1; dk <= 1; dk++) {
              const list = cells.get(grid3(ci + di, cj + dj, ck + dk));
              if (!list) continue;
              for (const q of list) {
                const rx = x - q.x,
                  ry = y - q.y,
                  along = Math.abs(rx * q.dy - ry * q.dx),
                  inward = rx * q.dx + ry * q.dy;
                if (along > 5 || Math.abs(h - q.h) > 6 || inward < -2.5) continue;
                const reach = q.d + 1.65 * smooth(0.1, 1.1, q.d);
                const w = (1 - smooth(2.5, 5, along)) * (1 - smooth(2.5, 6, Math.abs(h - q.h)));
                const step = (reach - inward) * w;
                if (step > best) {
                  best = step;
                  bx = q.dx;
                  by = q.dy;
                }
              }
            }
        if (best > 0.01) {
          pos[o] += bx * best;
          pos[o + 2] -= by * best;
        }
      }
  };
}

export function cutSeaFaces(bands, plants, route) {
  const rootWeight = rootCells(plants),
    original = new Map(),
    cuts = new Set(),
    atSea = new Set();
  for (let t = 0; t < bands.idx.length; t += 3) {
    const a = bands.idx[t],
      b = bands.idx[t + 1],
      c = bands.idx[t + 2];
    const ha = bands.pos[a * 3 + 1],
      hb = bands.pos[b * 3 + 1],
      hc = bands.pos[c * 3 + 1];
    if (Math.min(ha, hb, hc) <= 0 && Math.max(ha, hb, hc) > 0) {
      atSea.add(a);
      atSea.add(b);
      atSea.add(c);
    }
  }
  for (const strip of bands.strips)
    for (const col of strip) {
      const near = scars.filter(
        (s) =>
          Math.hypot(col.x - s.at[0], col.y - s.at[1]) < s.width + 26 &&
          -col.gx * s.out[0] - col.gy * s.out[1] > 0.43
      );
      if (!near.length || col.fade < 0.01) continue;
      const face = col.P.feat;
      let shoreOut = null,
        gap = null,
        gapWeight = 0,
        highOut = -Infinity,
        highH = 8,
        maxPlan = -Infinity;
      // The outermost point of a profile is a load-bearing lip. Measure its
      // footprint in the surveyed overhead projection, then keep that rib.
      const planAt = (x, y, h) => (((167 - x) * col.gx + (194 - y) * col.gy) * 1096) / (1096 - h);
      for (let row = 0; row < col.R; row++) {
        const v = (col.first + row) * 3,
          x = bands.pos[v],
          h = bands.pos[v + 1],
          y = -bands.pos[v + 2];
        if (h >= 0) maxPlan = Math.max(maxPlan, planAt(x, y, h));
        const o = -x * col.gx - y * col.gy;
        if (h > 3 && h < 10.5 && o > highOut) {
          highOut = o;
          highH = h;
        }
      }
      for (let r = 1; r < col.R && !gap; r++) {
        const a = (col.first + r - 1) * 3,
          b = a + 3;
        const ha = bands.pos[a + 1],
          hb = bands.pos[b + 1];
        if (ha > 0 || hb <= 0) continue;
        const t = -ha / (hb - ha),
          sx = bands.pos[a] + t * (bands.pos[b] - bands.pos[a]),
          sy = -bands.pos[a + 2] - t * (bands.pos[b + 2] - bands.pos[a + 2]);
        shoreOut = -sx * col.gx - sy * col.gy;
        for (const candidate of breaches) {
          const d = Math.hypot(sx - candidate[0], sy - candidate[1]);
          if (d < candidate[2]) {
            gap = candidate;
            gapWeight = 1 - smooth(candidate[2] * 0.45, candidate[2], d);
            break;
          }
        }
      }
      for (let row = 1; row < col.R - 1; row++) {
        const v = (col.first + row) * 3,
          x = bands.pos[v],
          h = bands.pos[v + 1],
          y = -bands.pos[v + 2];
        if (h < 0.55 || h > 82 || h > face.hRim - 4 || atSea.has(col.first + row)) continue;
        const rim = 1 - smooth(face.hRim - 13, face.hRim - 4, h);
        let cut = 0;
        for (const s of near) {
          const align = -col.gx * s.out[0] - col.gy * s.out[1];
          cut = Math.max(cut, smooth(0.43, 0.77, align) * depth(s, x, y, h, align));
        }
        cut *= smooth(2.8, 6.1, h);
        if (gap && h < gap[3]) {
          const out = -x * col.gx - y * col.gy;
          const recess = Math.max(0, out - shoreOut + 0.2 * h + 0.14);
          const weight = gapWeight * smooth(0.55, 1.5, h) * (1 - smooth(gap[3] - 4, gap[3], h));
          if (gap[4] === 1 && h < highH && Number.isFinite(highOut)) {
            const bridge = shoreOut + clamp(h / highH, 0, 1) * (highOut - shoreOut);
            const fill = clamp(bridge - out, 0, 4.6);
            cut = cut * (1 - weight) - fill * weight;
          } else {
            cut = Math.max(cut, Math.min(5.8, recess) * weight);
          }
        }
        if (Math.abs(cut) < 0.002) continue;
        if (route?.nearest(x, y, 9)) continue;
        const support = rootWeight(x, y, h);
        let amount = Math.min(0.5 * face.maxIn, cut) * support * rim * col.fade;
        const reserve = smooth(0.35, 1.6, maxPlan - planAt(x, y, h));
        // The outer head keeps its oblique buttress. The scar behind it
        // changes the exposed beds without taking the supported cheek away.
        const ribX = -112.1 - 0.25 * (h - 33),
          ribY = 21.3 - 0.42 * (h - 33);
        const rib = smooth(6.6, 10.5, Math.hypot(x - ribX, y - ribY));
        // The narrow seaward tooth at the end of the jaw carries the cap on
        // both sides of the old notch. Keep its corner and fracture the flank.
        const tooth = smooth(3.7, 7.2, Math.hypot(x - 34.4, y - 99.0));
        amount *= reserve * rib * tooth;
        if (Math.abs(amount) < 0.001) continue;
        original.set(col.first + row, [x, h, -y]);
        if (amount > 0) cuts.add(col.first + row);
        bands.pos[v] += col.gx * amount;
        bands.pos[v + 2] -= col.gy * amount;
        bands.rock[v + 2] = Math.max(0, bands.rock[v + 2] + amount);
      }
    }
  return { roots: seatClumps(bands, plants, original), recessGrid: backfill(bands, original, cuts) };
}
