// A periodically wrapped sample of carbonate sand. The plane is 0.36 m wide.
// Closest grains are individually resolved. The four padded tiles occupy the
// unused linear alpha of the ground colour layer, at either texture resolution.
export function packMineralGrains(texture) {
  const { width, height, depth, data } = texture.image;
  if (width !== height || width < 1024 || depth < 5) return;
  const size = 480, count = size * size, texelsPerMM = size / 360;
  const heights = new Float32Array(count), colour = new Float32Array(count);
  const material = new Float32Array(count);
  let seed = 574391;
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const wrap = i => (i + size) % size;
  for (let i = 0; i < count; i++) {
    heights[i] = 0.07 * rand();
    colour[i] = -0.038 + 0.075 * rand();
  }
  // Each exposed grain has a sloping surface and a mineral fraction. A thin
  // carbonate flake catches a different highlight from an iron-rich grain.
  for (let i = 0; i < 22300; i++) {
    const x = size * rand(), y = size * rand(), angle = Math.PI * rand();
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const fraction = rand(), shape = rand(), v = rand();
    const lengthMM = i < 19600 ? 0.55 + 2.0 * v : i < 22000 ? 1.7 + 3.6 * v : 3.0 + 5.8 * v;
    const radius = texelsPerMM * 0.5 * lengthMM;
    const minor = radius * (0.34 + 0.61 * rand());
    const earthy = fraction < 0.19, flake = fraction > 0.70;
    const gain = earthy ? -0.40 - 0.52 * rand() : flake ? 0.27 + 0.61 * rand() : -0.12 + 0.32 * rand();
    const lift = (flake ? 0.24 : 0.39) * minor;
    const materialType = earthy ? -0.85 : flake ? 0.85 : 0;
    for (let iy = Math.floor(y - radius); iy <= Math.ceil(y + radius); iy++) {
      for (let ix = Math.floor(x - radius); ix <= Math.ceil(x + radius); ix++) {
        const dx = ix + 0.5 - x, dy = iy + 0.5 - y;
        const u = (dx * ca + dy * sa) / radius, v = (-dx * sa + dy * ca) / minor;
        const body = 1 - u * u - v * v;
        if (body <= 0) continue;
        const index = wrap(iy) * size + wrap(ix);
        const facet = 1 - 0.20 * Math.abs(u + (shape - 0.5) * v);
        const z = lift * Math.sqrt(body) * facet;
        if (z < heights[index]) continue;
        heights[index] = z;
        const edge = Math.min(1, body * minor * 2.3);
        colour[index] += (gain - colour[index]) * edge;
        material[index] += (materialType - material[index]) * edge;
      }
    }
  }
  const base = 4 * width * height;
  const byte = value => Math.round(127.5 * (1 + Math.max(-1, Math.min(1, value))));
  for (let j = 0; j < 512; j++) {
    const y = wrap(j - 16);
    for (let i = 0; i < 512; i++) {
      const x = wrap(i - 16), k = y * size + x;
      const dx = (heights[y * size + wrap(x+1)] - heights[y * size + wrap(x-1)]) * 0.5;
      const dy = (heights[wrap(y+1) * size + x] - heights[wrap(y-1) * size + x]) * 0.5;
      const index = base + j * width + i;
      data[4 * index + 3] = byte(colour[k]);
      data[4 * (index + 512) + 3] = byte(dx);
      data[4 * (index + 512 * width) + 3] = byte(dy);
      data[4 * (index + 512 * width + 512) + 3] = byte(material[k]);
    }
  }
  texture.needsUpdate = true;
}
