import * as THREE from 'three';

// The ground grid is indexed row by row, followed by strips around the cliffs.
// Each short run therefore has local bounds. Keep the original order (including
// coplanar joins) and skip long runs whose bounds miss the current camera.
const INDICES_PER_BOX = 3 * 1024;
const MIN_SKIP = 4 * INDICES_PER_BOX;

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
  mesh.intersectsFrustum = (frustum) => {
    const geometry = mesh.geometry;
    // The renderer visits this parent before its two passes. Both submit exactly
    // these indexed groups, also for mask renders or a replacement debug material.
    color.material[0] = mesh.material;
    depth.material[0] = prepass.material;
    color.renderOrder = mesh.renderOrder;
    depth.renderOrder = prepass.renderOrder;
    if (!lastWorld.equals(mesh.matrixWorld)) {
      for (const span of spans) span.world.copy(span.local).applyMatrix4(mesh.matrixWorld);
      lastWorld.copy(mesh.matrixWorld);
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
    const indices = geometry.index.array;
    const positions = geometry.attributes.position;
    const point = new THREE.Vector3();
    spans = [];
    for (let start = 0; start < indices.length; start += INDICES_PER_BOX) {
      const end = Math.min(start + INDICES_PER_BOX, indices.length);
      const local = new THREE.Box3();
      for (let i = start; i < end; i++) {
        local.expandByPoint(point.fromBufferAttribute(positions, indices[i]));
      }
      // The GPU evaluates its transform at float precision. Keep a margin on
      // grazing boundaries (and the edges drawn by wireframe diagnostics).
      local.expandByScalar(0.15);
      spans.push({ start, end, local, world: local.clone().applyMatrix4(mesh.matrixWorld) });
    }
    lastWorld.copy(mesh.matrixWorld);
    mesh.geometry.dispose();
    mesh.geometry = prepass.geometry = depth.geometry = color.geometry = geometry;
  };
}
