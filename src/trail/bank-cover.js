// A cut bank exposes short roots and pockets of limestone. Work directly on
// its rendered triangles so the small pieces stay seated on steep ground.
export function buildBankCover(hf, weights) {
  const { positions, index, gridTris } = hf.mesh;
  const cells = new Map(),
    faces = [],
    groups = new Map();
  const counts = { clumps: 0, blades: 0, stones: 0, roots: 0 };
  const key = (x, z) => Math.floor(x) * 65536 + Math.floor(z);
  const route = hf.trail?.line;
  const corridor = new Map();
  for (let j = 0; j < (route?.x.length || 0); j++) {
    const radius = route.w[j] * 0.5 + 1.05;
    for (let x = Math.floor(route.x[j] - radius); x <= Math.floor(route.x[j] + radius); x++) {
      for (let z = Math.floor(-route.y[j] - radius); z <= Math.floor(-route.y[j] + radius); z++) {
        const k = key(x, z);
        if (!corridor.has(k)) corridor.set(k, []);
        corridor.get(k).push(j);
      }
    }
  }
  const vec = (i) => Array.from(positions.subarray(3 * i, 3 * i + 3));
  const add = (a, b) => a.map((x, i) => x + b[i]);
  const scale = (a, s) => a.map((x) => x * s);
  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (v) => scale(v, 1 / (Math.hypot(...v) || 1));
  const lerp = (a, b, t) => add(scale(a, 1 - t), scale(b, t));
  const randomAt = (id) => {
    let seed = Math.imul(id + 79, 2654435761) >>> 0;
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 3 * gridTris; i += 3) {
    const ia = index[i],
      ib = index[i + 1],
      ic = index[i + 2];
    if (Math.max(weights[ia] || 0, weights[ib] || 0, weights[ic] || 0) < 20) continue;
    const a = vec(ia),
      b = vec(ib),
      c = vec(ic),
      ab = sub(b, a),
      ac = sub(c, a);
    const det = ab[0] * ac[2] - ab[2] * ac[0],
      normal = unit(cross(ab, ac));
    if (Math.abs(det) < 1e-5 || normal[1] < 0.2) continue;
    const face = {
      a,
      ab,
      ac,
      det,
      normal,
      w: [weights[ia], weights[ib], weights[ic]],
      id: ia * 31 + ib * 17 + ic,
    };
    faces.push(face);
    for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.floor(Math.max(a[0], b[0], c[0])); x++)
      for (let z = Math.floor(Math.min(a[2], b[2], c[2])); z <= Math.floor(Math.max(a[2], b[2], c[2])); z++) {
        const k = key(x, z);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(face);
      }
  }
  function surface(x, z) {
    for (const f of cells.get(key(x, z)) || []) {
      const dx = x - f.a[0],
        dz = z - f.a[2];
      const u = (dx * f.ac[2] - dz * f.ac[0]) / f.det,
        v = (dz * f.ab[0] - dx * f.ab[2]) / f.det;
      if (u >= -1e-5 && v >= -1e-5 && u + v <= 1.00001) return f.a[1] + u * f.ab[1] + v * f.ac[1];
    }
    return null;
  }
  for (const f of faces) {
    const rand = randomAt(f.id);
    // Uniform samples per square metre in plan, then let bank steepness and
    // shelter choose the patch contents. Rock cuts can stay almost bare.
    const attempts = Math.ceil(Math.abs(f.det) * 0.76);
    for (let j = 0; j < attempts; j++) {
      let u = rand(),
        v = rand();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const p = add(f.a, add(scale(f.ab, u), scale(f.ac, v)));
      if (
        (corridor.get(key(p[0], p[2])) || []).some(
          (j) => Math.hypot(p[0] - route.x[j], p[2] + route.y[j]) < route.w[j] * 0.5 + 1.05
        )
      )
        continue;
      const weight = (f.w[0] * (1 - u - v) + f.w[1] * u + f.w[2] * v) / 255;
      const pocket = 0.51 + 0.24 * Math.sin(p[0] * 1.3 + p[2] * 0.83) + 0.18 * Math.cos(p[1] * 2.1 - p[2] * 0.66);
      if (rand() > (weight * (0.22 + 0.71 * pocket) * Math.abs(f.det) * 0.76) / attempts) continue;
      const cell = key(p[0] / 15, p[2] / 15);
      if (!groups.has(cell)) groups.set(cell, { position: [], color: [] });
      const g = groups.get(cell),
        n = f.normal,
        along = unit([n[0], 0, n[2]]),
        across = [along[2], 0, -along[0]];
      const tri = (a, b, c, shade) => {
        g.position.push(...a, ...b, ...c);
        for (let k = 0; k < 3; k++) g.color.push(...shade);
      };
      const tan = (a, b) => [a[0] * b, a[1] * b, a[2] * b];
      function root(x, z, forward, length, radius, colour) {
        let last;
        const phase = rand() * 6.28,
          turns = 6;
        for (let s = 0; s <= turns; s++) {
          const t = s / turns,
            bend = 0.05 * Math.sin(t * 6.7 + phase) * Math.sin(t * Math.PI);
          const xx = x + forward[0] * t * length + across[0] * bend,
            zz = z + forward[2] * t * length + across[2] * bend;
          const h = surface(xx, zz);
          if (h === null) break;
          const rr = radius * (1 - 0.73 * t);
          const centre = [xx, h + (-0.016 + 0.029 * Math.sin(Math.PI * t)), zz];
          const side = unit(cross(forward, n));
          const ring = Array.from({ length: 5 }, (_, k) =>
            add(centre, add(scale(side, rr * Math.cos(k * 1.25664)), scale(n, rr * Math.sin(k * 1.25664))))
          );
          if (last)
            for (let k = 0; k < 5; k++) {
              const l = (k + 1) % 5;
              tri(last[k], last[l], ring[l], colour);
              tri(last[k], ring[l], ring[k], colour);
            }
          last = ring;
        }
        counts.roots++;
      }
      const dry = 0.74 + 0.22 * rand();
      if (n[1] > 0.32 && rand() < 0.33 + 0.43 * pocket) {
        const blades = 5 + Math.floor(9 * rand()),
          h0 = 0.11 + 0.2 * rand();
        for (let i = 0; i < blades; i++) {
          const a = rand() * Math.PI * 2,
            d = [Math.cos(a), 0, Math.sin(a)],
            side = [-d[2], 0, d[0]];
          const width = 0.003 + 0.007 * rand(),
            h = h0 * (0.43 + 0.75 * rand()),
            lean = (0.27 + 0.72 * rand()) * h;
          const x = p[0] + (rand() - 0.5) * 0.05,
            z = p[2] + (rand() - 0.5) * 0.05,
            base = surface(x, z);
          if (base === null) continue;
          const b = [x, base - 0.008, z],
            mid = add(b, add([0, h * 0.68, 0], scale(d, lean * 0.31)));
          const tip = add(b, add([0, h, 0], scale(d, lean)));
          const tone = rand(),
            col = tan([0.36 + 0.26 * tone, 0.32 + 0.22 * tone, 0.16 + 0.13 * tone], dry);
          const bl = add(b, scale(side, width)),
            br = add(b, scale(side, -width)),
            ml = add(mid, scale(side, width * 0.65)),
            mr = add(mid, scale(side, -width * 0.65));
          tri(bl, br, mr, tan(col, 0.76));
          tri(bl, mr, ml, tan(col, 0.9));
          tri(ml, mr, tip, col);
          counts.blades++;
        }
        counts.clumps++;
        if (n[1] < 0.74 && rand() < 0.65) {
          const len = 0.19 + 0.43 * rand(),
            colour = tan([0.4, 0.3, 0.19], 0.76 + 0.35 * rand());
          root(p[0], p[2], along, len, 0.008 + 0.009 * rand(), colour);
          root(
            p[0] + along[0] * len * 0.2,
            p[2] + along[2] * len * 0.2,
            unit(add(along, scale(across, (rand() < 0.5 ? -1 : 1) * 0.78))),
            len * 0.67,
            0.007,
            colour
          );
        }
      }
      if (rand() < 0.35 + 0.42 * pocket) {
        const count = 1 + Math.floor(2.8 * rand());
        for (let i = 0; i < count; i++) {
          const x = p[0] + (rand() - 0.5) * 0.29,
            z = p[2] + (rand() - 0.5) * 0.29,
            base = surface(x, z);
          if (base === null) continue;
          const size = 0.035 + 0.12 * rand() ** 2,
            centre = [x, base, z],
            v = unit(cross(n, across));
          const angle = rand() * 6.28,
            tint = rand(),
            col = [0.49 + 0.18 * tint, 0.44 + 0.16 * tint, 0.34 + 0.15 * tint];
          const rings = [[], []];
          for (let k = 0; k < 6; k++) {
            const a = angle + (k * Math.PI) / 3,
              r = size * (0.73 + 0.35 * rand()),
              edge = add(scale(across, r * Math.cos(a)), scale(v, r * 0.66 * Math.sin(a)));
            rings[0].push(add(centre, add(edge, scale(n, -size * 0.33))));
            rings[1].push(add(centre, add(scale(edge, 0.73), scale(n, size * (0.19 + 0.19 * rand())))));
          }
          const top = add(centre, scale(n, 0.42 * size));
          for (let k = 0; k < 6; k++) {
            const l = (k + 1) % 6;
            tri(rings[0][k], rings[1][k], rings[1][l], tan(col, 0.82));
            tri(rings[0][k], rings[1][l], rings[0][l], tan(col, 0.79));
            tri(rings[1][k], top, rings[1][l], col);
          }
          counts.stones++;
        }
      }
    }
  }
  return { groups: [...groups.values()].filter((g) => g.position.length), counts };
}
