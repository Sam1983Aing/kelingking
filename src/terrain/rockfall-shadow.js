// Fine solar visibility for the detached limestone. Its orthographic camera
// fits the light-space footprint of the actual stones at the current sun angle.
import * as THREE from 'three';

export function createRockfallShadow(renderer, scene, caster) {
  const target = new THREE.WebGLRenderTarget(1024, 2048, { format: THREE.RedFormat });
  const depth = new THREE.DepthTexture(1024, 2048, THREE.UnsignedIntType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  target.depthTexture = depth;
  const matrix = new THREE.Matrix4();
  matrix.elements.fill(0);
  const camera = new THREE.OrthographicCamera();
  const bounds = new THREE.Box3(), lightBox = new THREE.Box3();
  const center = new THREE.Vector3(), point = new THREE.Vector3();
  const along = new THREE.Vector3();
  let source, loose, points = [];

  function select(geometry) {
    source = geometry;
    loose?.dispose();
    const pos = geometry.getAttribute('position');
    const facing = geometry.getAttribute('aHorizon'), index = geometry.index?.array;
    const indices = [], used = new Set();
    if (pos && facing && index) {
      for (let k = 3 * (geometry.userData.gridTris ?? 0); k < index.length; k += 3) {
        const a = index[k];
        const x = 2 * facing.getY(a) - 1, z = 2 * facing.getZ(a) - 1;
        const len2 = x*x + z*z;
        if (len2 <= 0.16 || len2 >= 0.36) continue;
        for (let j = k; j < k + 3; j++) { indices.push(index[j]); used.add(index[j]); }
      }
    }
    points = [...used];
    if (!points.length) { loose = null; matrix.elements.fill(0); return; }
    loose = new THREE.BufferGeometry();
    loose.setAttribute('position', pos);
    loose.setIndex(indices);
    bounds.makeEmpty();
    for (const id of points) bounds.expandByPoint(point.fromBufferAttribute(pos, id));
    bounds.getCenter(center);
    // Fit the long texture dimension to the long axis of the rockfall sites.
    let xx=0, zz=0, xz=0;
    for (const id of points) {
      const x=pos.getX(id)-center.x, z=pos.getZ(id)-center.z;
      xx+=x*x; zz+=z*z; xz+=x*z;
    }
    const angle=0.5*Math.atan2(2*xz,xx-zz);
    along.set(Math.cos(angle),0,Math.sin(angle));
  }

  function update(geometry, sun) {
    if (source !== geometry) select(geometry);
    if (!loose) return;
    camera.up.copy(along);
    if (Math.abs(along.dot(sun)) > 0.96) camera.up.set(0,1,0);
    camera.position.copy(center).addScaledVector(sun, 530);
    camera.lookAt(center); camera.updateMatrixWorld();
    lightBox.makeEmpty();
    const pos = loose.getAttribute('position');
    for (const id of points) {
      point.fromBufferAttribute(pos, id).applyMatrix4(camera.matrixWorldInverse);
      lightBox.expandByPoint(point);
    }
    camera.left = lightBox.min.x - 0.42; camera.right = lightBox.max.x + 0.42;
    camera.bottom = lightBox.min.y - 0.42; camera.top = lightBox.max.y + 0.42;
    camera.near = Math.max(0.1, -lightBox.max.z - 1);
    camera.far = -lightBox.min.z + 550;
    camera.updateProjectionMatrix();
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const previous = renderer.getRenderTarget();
    const oldGeometry = caster.geometry;
    try {
      caster.geometry = loose;
      renderer.setRenderTarget(target);
      renderer.clearDepth();
      renderer.render(scene, camera);
    } finally {
      caster.geometry = oldGeometry;
      renderer.setRenderTarget(previous);
    }
  }
  return {depth,matrix,update};
}
