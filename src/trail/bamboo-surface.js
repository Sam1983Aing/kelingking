import * as THREE from 'three';

// A repeating strip of culm skin. Its width wraps once round a pole and its
// height spans two metres. All instances share the strip and shift its origin.
export function makeBambooSkin() {
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  let state = 137;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const smooth = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  function field(cols, rows) {
    const grid = Float32Array.from({ length: cols * rows }, random);
    return (u, v) => {
      const x = (u - Math.floor(u)) * cols, y = (v - Math.floor(v)) * rows;
      const a = Math.floor(x), b = Math.floor(y), c = (a + 1) % cols, d = (b + 1) % rows;
      const f = smooth(x - a);
      return mix(mix(grid[b * cols + a], grid[b * cols + c], f),
        mix(grid[d * cols + a], grid[d * cols + c], f), smooth(y - b));
    };
  }
  const drift = field(4, 5), bundles = field(37, 5), strands = field(127, 14);
  const bloom = field(11, 37), stains = field(28, 91), rind = field(47, 9);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + .5) / size, v = (y + .5) / size;
      const across = u + (drift(u, v) - .5) * .018;
      const i = 4 * (y * size + x);
      data[i] = Math.round(255 * (.76 * bundles(across, v) + .24 * rind(across, v)));
      data[i + 1] = Math.round(255 * (.64 * bloom(u, v) + .36 * stains(u, v)));
      data[i + 3] = Math.round(255 * strands(across, v));
    }
  }
  // Long, narrow weather checks stop inside the internode. A tapered,
  // wandering second strand sometimes separates near the end of a check.
  for (let n = 0; n < 21; n++) {
    const u0 = random(), v0 = random(), span = .035 + random() * .125;
    const width = .52 + random() * 1.30, bend = (random() - .5) * 2.4;
    const split = random() > .63;
    for (let j = 0; j < Math.ceil(span * size); j++) {
      const t = j / (span * size);
      const v = v0 + j / size;
      const x0 = size * u0 + bend * Math.sin(5 * t + 2 * u0) + 6 * (drift(u0,v) - .5);
      const profile = smooth(Math.min(1, t * 7)) * smooth(Math.min(1, (1 - t) * 5));
      const y = Math.floor(v * size) % size;
      for (let x = Math.floor(x0) - 4; x < x0 + 6; x++) {
        let d = Math.abs(x + .5 - x0);
        if (split && t > .53) d = Math.min(d, 1.7 * Math.abs(x + .5 - x0 - 8 * (t - .53)));
        const fissure = Math.max(0, 1 - d / (width * profile + .30)) * profile;
        const idx = 4 * (y * size + (x + size) % size) + 2;
        data[idx] = Math.max(data[idx], Math.round(255 * fissure));
      }
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// Input coordinates measure distance along and around each pole in its own frame.
// The fragment derivative of the polar angle has a discontinuity at its seam.
// Derive its continuous gradients from x and z for mip selection and bump instead.
export const BAMBOO_SURFACE = /* glsl */ `
  vec2 radial = vLocal.xz;
  float radius = max(vScale.x, 0.001);
  float turn = atan(radial.x, radial.y) / 6.2831853;
  vec2 du = vec2(radial.y, -radial.x) / (6.2831853 * max(dot(radial, radial), 1e-8));
  vec2 gx = vec2(dot(du, dFdx(radial)), dFdx(vLocal.y) * 0.5);
  vec2 gy = vec2(dot(du, dFdy(radial)), dFdy(vLocal.y) * 0.5);
  vec2 uv = vec2(turn + vRand * 13.17, vLocal.y * 0.5 + vRand * 5.71);
  vec4 skin = textureGrad(uBambooSkin, uv, gx, gy);
  float bundles = skin.r - 0.5, strands = skin.a - 0.5;
  float exposure = smoothstep(-0.40, 0.74, N.y);
  float age = fract(vRand * 7.13 + 0.21);
  float grip = smoothstep(-0.12, 0.56, N.y) * (0.74 + 0.26 * skin.g);
#ifdef BAMBOO_POST
  grip *= smoothstep(0.02, 0.32, vLocal.y / max(vScale.y, 0.01));
#endif
  float grey = clamp(0.16 + 0.67 * age + 0.19 * skin.g + 0.12 * exposure, 0.0, 1.0);
  vec3 sheltered = mix(vec3(.46,.345,.205), vec3(.425,.385,.305), grey);
  vec3 sunCured = mix(vec3(.68,.545,.337), vec3(.665,.613,.498), grey);
  vec3 rind = mix(sheltered, sunCured, exposure);
  vec3 rubbed = mix(vec3(.565,.425,.245), vec3(.605,.535,.405), grey);
  rind = mix(rind, rubbed, grip * 0.48);

  float segment = mix(0.245, 0.375, vRand);
  float growth = vLocal.y / segment + vRand * 7.83;
  growth += 0.075 * sin(growth * 1.37 + vRand * 5.1)
    + 0.009 * sin(12.56637 * turn + vRand * 15.0);
  float sd = (fract(growth) - 0.5) * segment;
  float axialPixel = max(fwidth(vLocal.y), 0.0002);
  float nodeFade = 1.0 - smoothstep(0.012, 0.050, axialPixel);
  float collar = exp(-pow(sd / (0.0065 + 0.28 * axialPixel), 2.0)) * nodeFade;
  float groove = exp(-pow((sd + 0.0065) / (0.0025 + 0.3 * axialPixel), 2.0)) * nodeFade;
  float shoulder = exp(-pow((sd - 0.0065) / (0.009 + 0.28 * axialPixel), 2.0)) * nodeFade;
  float bloom = smoothstep(.48, .80, skin.g) * (.38 + .62 * exposure) * (1.0 - .52 * grip);
  rind += vec3(.074,.071,.070) * bloom;
  rind *= 1.0 + .26 * bundles + .12 * strands;
  rind *= 1.0 - .48 * skin.b - .29 * groove - .10 * collar + .12 * shoulder;
  col = lin(max(rind, vec3(0.025)));
  trRough = clamp(.69 + .12 * age - .32 * grip + .10 * bloom
    - .20 * bundles + .15 * skin.b + .11 * groove, .37, .96);

  float relief = (0.00070 * bundles + 0.00014 * strands) * (1.0 - 0.55 * grip)
    + 0.0018 * collar - 0.00060 * groove - 0.00060 * skin.b;
  vec3 dx = dFdx(P), dy = dFdy(P), rx = cross(dy, N), ry = cross(N, dx);
  float det = dot(dx, rx);
  vec3 slope = (dFdx(relief) * rx + dFdy(relief) * ry) / max(abs(det), 1e-10);
  trNormal = normalize(N - sign(det) * slope * min(1.0, .52 / max(length(slope), 1e-5)));

  // The saw leaves a dull fibrous annulus round a hollow culm. A view ray
  // through the opening reaches the far inner wall sooner at a grazing angle.
  if (abs(vLocalN.y) > .97) {
    float innerRadius = radius * mix(.68, .79, age);
    float ringR = length(radial), edge = min(.2 * radius, max(fwidth(ringR), .0002));
    float lumen = 1.0 - smoothstep(innerRadius - edge, innerRadius + edge, ringR);
    vec3 V = normalize(cameraPosition - P);
    vec2 ray = -vec2(dot(V, vRot[0]), dot(V, vRot[2]));
    float ray2 = max(dot(ray, ray), 1e-6), b = dot(radial, ray);
    float travel = (sqrt(max(0.0, b*b + ray2*(innerRadius*innerRadius-dot(radial,radial)))) - b) / ray2;
    float depth = max(0.0, travel) * abs(dot(V, vRot[1])) / radius;
    vec2 wallXZ = radial + ray * max(travel, 0.0);
    vec3 nWall = -(vRot[0] * wallXZ.x + vRot[2] * wallXZ.y) / max(length(wallXZ), .0001);
    float shade = exp(-1.75 * depth);
    vec3 cut = mix(vec3(.535,.405,.272), vec3(.735,.640,.455), .48 + .42 * age);
    cut *= 1.0 + .32 * bundles - .30 * skin.b;
    col = mix(lin(cut), lin(mix(vec3(.115,.082,.054), vec3(.42,.33,.223), shade)), lumen);
    trNormal = normalize(mix(N, nWall + N * .35, lumen * shade * .85));
    trAO = 1.0 - lumen * (.47 + .25 * (1.0 - shade));
    trRough = .85 + .08 * lumen;
  }
`;
