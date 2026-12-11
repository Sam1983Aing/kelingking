// Sun visibility for the undercuts and loose blocks around the beach. A
// heightfield cannot represent two pieces of limestone above the same point.
import * as THREE from 'three';
import { createRockfallShadow } from './rockfall-shadow.js';

export function createCliffShadow(renderer) {
  const size = 2048;
  const target = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat });
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  target.depthTexture = depth;

  // The close views span the back wall, the outer jaw and the beach between.
  const center = new THREE.Vector3(95, 23, -180);
  const camera = new THREE.OrthographicCamera(-180, 180, 180, -180, 1, 1100);
  const matrix = new THREE.Matrix4();
  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    colorWrite: false,
    blending: THREE.NoBlending,
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
  });
  const caster = new THREE.Mesh(undefined, material);
  caster.frustumCulled = false;
  scene.add(caster);
  const loose = createRockfallShadow(renderer, scene, caster);
  let currentGeometry = null;
  const previousSun = new THREE.Vector3();
  function update(geometry, sun) {
    if (sun.y < 0.02 || (geometry === currentGeometry && previousSun.equals(sun))) return;
    caster.geometry = geometry;
    camera.up.set(0, 1, 0);
    if (Math.abs(sun.y) > 0.99) camera.up.set(0, 0, 1);
    camera.position.copy(center).addScaledVector(sun, 530);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const previous = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.clearDepth();
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(previous);
    }
    loose.update(geometry, sun);
    currentGeometry = geometry;
    previousSun.copy(sun);
  }
  return { depth, matrix, loose, update };
}
