// The original path carve records the bench, exposed bank and distance from the
// path in a quarter-metre mask. Transfer it to the ground grid only. Authored
// cliff walls, the beach and the tread meshes keep their own materials.
export function trailBankWeights(hf) {
  const { positions, normals, M } = hf.mesh;
  const weights = new Uint8Array(positions.length / 3);
  const mask = hf.trail?.mask;
  if (!mask) return weights;
  const smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const end = Math.min(weights.length, M * M);
  for (let i = 0; i < end; i++) {
    const k = i * 3, h = positions[k + 1];
    if (h <= 8 || normals[k + 1] < 0.2) continue;
    const x = Math.round((positions[k] - mask.x0) / mask.cell);
    const y = Math.round((-positions[k + 2] - mask.y0) / mask.cell);
    if (x < 0 || y < 0 || x >= mask.nx || y >= mask.ny) continue;
    const q = 4 * (y * mask.nx + x), data = mask.data;
    if (!data[q + 3]) continue;
    const outside = 1 - data[q] / 255;
    const near = 1 - smooth(0.57, 0.91, data[q + 2] / 255);
    const steep = (1 - smooth(0.59, 0.84, normals[k + 1])) * smooth(0.2, 0.35, normals[k + 1]);
    const cut = data[q + 1] / 255;
    weights[i] = Math.round(255 * steep * outside * near * smooth(8, 16, h) * (0.78 + 0.22 * cut));
  }
  return weights;
}
