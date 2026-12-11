// Bare feet leave short impressions in loose carbonate sand. All distances are metres.
// Routes are relative to the bottom stair in the same east/north plane as the terrain.
const paths = [
  {
    stride: 0.65,
    width: 0.105,
    points: [
      [-0.8, 0.25],
      [-4.5, 1.6],
      [-10.0, 5.6],
      [-15.7, 10.8],
      [-19.1, 15.2],
      [-23.2, 16.1],
      [-27.0, 13.4],
    ],
  },
  {
    stride: 0.74,
    width: 0.082,
    points: [
      [-1.4, -0.8],
      [-5.4, -1.5],
      [-12.8, -2.7],
      [-16.9, -7.9],
      [-21.0, -18.2],
      [-24.5, -29.2],
      [-29.6, -39.0],
    ],
  },
  {
    stride: 0.61,
    width: 0.09,
    points: [
      [-17.0, 51.0],
      [-16.7, 43.6],
      [-13.2, 33.5],
      [-13.9, 26.0],
      [-11.1, 19.8],
      [-7.5, 11.6],
      [-4.3, 4.9],
      [-1.1, 1.2],
    ],
  },
];
const PAGE = { x: -40, y: -44, cell: 0.4, width: 112, height: 248 };
const PROFILE_COUNT = paths.length * 8;
const TILE_W = 128,
  TILE_H = 96,
  TILE_ROW = 80;
const SPAN_U = 0.46,
  SPAN_V = 0.33;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x) => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));

function random(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Arc-length resampling gives the outer and inner feet the same cadence
// through a turn. The lateral offset changes sign on every step.
function walkSamples(points) {
  const samples = [];
  let dist = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[Math.max(0, i - 1)],
      b = points[i],
      c = points[i + 1],
      d = points[Math.min(points.length - 1, i + 2)];
    const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.16);
    for (let k = 0; k <= (i === points.length - 2 ? n : n - 1); k++) {
      const t = k / n,
        t2 = t * t,
        t3 = t2 * t;
      const point = b.map(
        (p, j) =>
          0.5 *
          (2 * p +
            (-a[j] + c[j]) * t +
            (2 * a[j] - 5 * p + 4 * c[j] - d[j]) * t2 +
            (-a[j] + 3 * p - 3 * c[j] + d[j]) * t3),
      );
      if (samples.length) dist += Math.hypot(point[0] - samples.at(-1).x, point[1] - samples.at(-1).y);
      samples.push({ x: point[0], y: point[1], dist });
    }
  }
  return samples;
}
export function makeSandSteps() {
  const steps = [];
  paths.forEach((path, route) => {
    const curve = walkSamples(path.points),
      r = random(28391 + route * 777),
      span = curve.at(-1).dist;
    let at = 0.11,
      i = 1,
      number = 0;
    while (at < span - 0.18) {
      while (curve[i].dist < at) i++;
      const a = curve[i - 1],
        b = curve[i],
        dx = b.x - a.x,
        dy = b.y - a.y,
        len = b.dist - a.dist;
      const w = (at - a.dist) / len,
        side = number % 2 ? -1 : 1;
      const sway = side * (path.width * 0.74 + 0.022 * r());
      const yaw = Math.atan2(dy, dx) + side * (0.055 + 0.15 * r()) + (r() - 0.5) * 0.09;
      const x = a.x + dx * w - (dy * sway) / len,
        y = a.y + dy * w + (dx * sway) / len;
      const turn = Math.round(yaw * (256 / (Math.PI * 2))) & 255;
      const profile = 8 * route + (side < 0 ? 4 : 0) + Math.floor(r() * 4);
      steps.push({ x, y, turn, profile, route, side, at });
      at += path.stride * (0.91 + 0.18 * r()) * (0.89 + 0.11 * smooth(at / 2));
      number++;
    }
  });
  return steps;
}

function ellipse(u, v, cx, cy, ax, ay) {
  return (Math.hypot((u - cx) / ax, (v - cy) / ay) - 1) * Math.min(ax, ay);
}
function join(a, b, k) {
  const h = Math.max(0, 1 - Math.abs(a - b) / k);
  return Math.min(a, b) - 0.25 * k * h * h;
}
function pressure(u, v, x, y, ru, rv) {
  const a = (u - x) / ru,
    b = (v - y) / rv;
  const t = Math.max(0, 1 - a * a - b * b);
  return t * t;
}

// Barefoot anatomy rather than a shoe silhouette: weight on the heel, lateral
// midfoot and ball, a high medial arch, and five toe contacts of unequal size.
// The pushed-up grains collect ahead of the toes and outside the heel.
export function soleHeight(U, V, id) {
  const group = id >> 3,
    variant = id & 3,
    flip = id & 4 ? 1 : -1;
  const length = [0.258, 0.274, 0.231][group],
    breadth = [0.101, 0.106, 0.092][group];
  const u = (U * 0.26) / length,
    v = (V * flip * 0.102) / breadth;
  if (u < -0.196 || u > 0.202 || Math.abs(v) > 0.086) return 0;
  const shear = 0.028 * Math.sin(variant * 2.1 + group);
  const lateral = v + shear * u,
    wear = [0.004, 0.009, 0.006, 0.012][variant];
  const heel = ellipse(u, lateral, -0.075, 0.001, 0.045, 0.033);
  const outside = ellipse(u, lateral, -0.008, -0.02, 0.06, 0.016);
  const ball = ellipse(u + 0.17 * lateral, lateral, 0.041, 0.002, 0.04, 0.05);
  let d = join(join(heel, outside, 0.01), ball, 0.012);
  // Big toe on the medial side. Four smaller toes arc back on the other side.
  for (let toe = 0; toe < 5; toe++) {
    const sizes = [0.0145, 0.0105, 0.0096, 0.0087, 0.0073];
    const yy = [0.029, 0.008, -0.009, -0.024, -0.037][toe];
    const xx = [0.1, 0.099, 0.093, 0.085, 0.077][toe];
    const contact = toe === 0 ? 1 : 0.67 + 0.3 * Math.sin(id * 1.41 + toe * 1.91);
    const radius = sizes[toe] * (0.58 + 0.42 * contact);
    d = join(d, ellipse(u, lateral, xx + (variant - 1.5) * 0.001, yy, radius * 1.4, radius), wear * 0.82);
  }
  // Loose grains settle across the arch and break the lip in centimetre patches.
  d += 0.0032 * Math.sin(108 * u + 49 * lateral + 0.6 * id) * Math.sin(54 * u - 99 * lateral + 0.41 * id);
  const heelLoad = pressure(u, lateral, -0.076, 0.0, 0.052, 0.045);
  const ballLoad = pressure(u, lateral, 0.043, 0.014, 0.059, 0.05);
  const toeLoad = pressure(u, lateral, 0.105, 0.028, 0.03, 0.025);
  const depth = [0.03, 0.021, 0.033, 0.016][variant] * (1 - 0.1 * group);
  const core = smooth(-d / (0.014 + wear));
  const hollow = -depth * core * (0.37 + 0.63 * Math.max(heelLoad, ballLoad * 0.88, toeLoad * 0.68));
  const ripple =
    0.5 + 0.5 * Math.sin(49 * u - 38 * lateral + id * 0.71) * Math.sin(72 * lateral + 27 * u + id);
  const rimWidth = 0.013 + wear * 0.68;
  const lip = Math.max(0, 1 - Math.abs(d - 0.007) / rimWidth);
  const lateralLoad = clamp(0.47 - 3.5 * lateral + 1.8 * u, 0, 1);
  const rim = depth * 0.3 * lip * lip * (0.24 + 0.76 * ripple) * (0.45 + lateralLoad);
  const push = depth * (variant === 2 ? 0.46 : 0.26) * pressure(u, lateral, 0.143, 0.014, 0.033, 0.052);
  const scatter =
    depth * 0.12 * pressure(u, lateral, 0.12 + 0.008 * variant, -0.043, 0.034, 0.026) +
    depth * 0.14 * pressure(u, lateral, -0.081, 0.044, 0.027, 0.023);
  const toeDrag = variant === 2 ? -0.007 * pressure(u, lateral, 0.136, 0.012, 0.039, 0.012) : 0;
  // The outer midfoot also compresses the ground between the pressure pads.
  // This shallow contact joins the heel and ball while leaving the inner arch.
  const compression = -0.006 * pressure(u, lateral, -0.02, -0.012, 0.103, 0.043);
  return hollow + rim + push + scatter + toeDrag + compression;
}

const encodeSlope = (x) => Math.round(clamp(128 + 77 * x, 0, 255));
const encodeHeight = (x) => Math.round(clamp(128 + 3100 * x, 0, 255));

// The colour array already exists on every supported renderer. Its alpha is
// linear even when RGB is sRGB. The lookup and the relief use only alpha in
// the three sand layers. The physical texel size is identical at 1K and 2K.
export async function packSandSteps(texture) {
  const { data, width: size, height, depth } = texture.image;
  if (size !== height || size < 1024 || depth < 7 || !(data instanceof Uint8Array)) return null;
  const area = size * size,
    layers = [3, 5, 6];
  const channel = (i, layer) => 4 * (i + area * layer) + 3;
  const steps = makeSandSteps(),
    bins = new Map();
  if (steps.length >= 255) throw Error('Sand footprint table is full');
  function field(i, plane, value) {
    data[channel(i, layers[plane])] = value;
  }
  const descRow = 64;
  // The empty value is 255, the original opaque alpha. Clear the lookup for
  // callers that reload onto an existing array.
  for (let i = 0; i < PAGE.width * PAGE.height; i++) for (let ch = 0; ch < 3; ch++) field(i, ch, 255);
  for (const [id, p] of steps.entries()) {
    const x16 = Math.round((p.x - PAGE.x) * 512),
      y16 = Math.round((p.y - PAGE.y) * 512);
    const x = PAGE.x + x16 / 512,
      y = PAGE.y + y16 / 512;
    const k = descRow * size + id * 2;
    field(k, 0, x16 >> 8);
    field(k, 1, x16 & 255);
    field(k, 2, y16 >> 8);
    field(k + 1, 0, y16 & 255);
    field(k + 1, 1, p.turn);
    field(k + 1, 2, p.profile);
    const angle = (p.turn * Math.PI) / 128,
      cs = Math.cos(angle),
      sn = Math.sin(angle);
    const ru = 0.219,
      rv = 0.117,
      ex = Math.abs(cs) * ru + Math.abs(sn) * rv,
      ey = Math.abs(sn) * ru + Math.abs(cs) * rv;
    for (
      let j = Math.floor((y - ey - PAGE.y) / PAGE.cell);
      j <= Math.floor((y + ey - PAGE.y) / PAGE.cell);
      j++
    ) {
      for (
        let i = Math.floor((x - ex - PAGE.x) / PAGE.cell);
        i <= Math.floor((x + ex - PAGE.x) / PAGE.cell);
        i++
      ) {
        if (i < 0 || j < 0 || i >= PAGE.width || j >= PAGE.height) continue;
        const dx = PAGE.x + (i + 0.5) * PAGE.cell - x,
          dy = PAGE.y + (j + 0.5) * PAGE.cell - y;
        const halfCellInAxes = 0.5 * PAGE.cell * (Math.abs(cs) + Math.abs(sn));
        if (
          Math.abs(dx * cs + dy * sn) > ru + halfCellInAxes ||
          Math.abs(-dx * sn + dy * cs) > rv + halfCellInAxes
        )
          continue;
        const key = j * PAGE.width + i;
        let bin = bins.get(key);
        if (!bin) {
          bin = [];
          bins.set(key, bin);
        }
        bin.push(id);
      }
    }
  }
  let maxOwners = 0;
  for (const [key, ids] of bins) {
    maxOwners = Math.max(maxOwners, ids.length);
    if (ids.length > 2) throw Error('Sand footprint cell has more than two steps');
    ids.forEach((v, j) => field(key, j, v));
  }
  let sliceStart = performance.now();
  for (let profile = 0; profile < PROFILE_COUNT; profile++) {
    const x0 = (profile % 8) * TILE_W,
      y0 = TILE_ROW + Math.floor(profile / 8) * TILE_H;
    const heights = new Float32Array(TILE_W * TILE_H);
    for (let j = 0; j < TILE_H; j++)
      for (let i = 0; i < TILE_W; i++) {
        heights[j * TILE_W + i] = soleHeight(
          ((i + 0.5) / TILE_W - 0.5) * SPAN_U,
          ((j + 0.5) / TILE_H - 0.5) * SPAN_V,
          profile,
        );
      }
    // Crumbling grains carry the high side of a steep lip down into the hollow.
    // Pairwise transfer conserves volume. Cohesive recent impressions retain
    // somewhat steeper edges than shallow, dry impressions.
    const grade = [0.76, 0.65, 1.02, 0.62][profile & 3];
    const limits = [(grade * SPAN_U) / TILE_W, (grade * SPAN_V) / TILE_H];
    for (let pass = 0; pass < 10; pass++) {
      for (let j = 1; j < TILE_H - 1; j++)
        for (let i = 1; i < TILE_W - 1; i++) {
          const k = j * TILE_W + i;
          for (let axis = 0; axis < 2; axis++) {
            const n = k + (axis === 0 ? 1 : TILE_W);
            const dh = heights[k] - heights[n];
            if (Math.abs(dh) <= limits[axis]) continue;
            const transfer = 0.42 * Math.sign(dh) * (Math.abs(dh) - limits[axis]);
            heights[k] -= transfer;
            heights[n] += transfer;
          }
        }
    }
    for (let j = 0; j < TILE_H; j++)
      for (let i = 0; i < TILE_W; i++) {
        const k = (y0 + j) * size + x0 + i,
          ij = j * TILE_W + i;
        const dx = i && i < TILE_W - 1 ? (heights[ij + 1] - heights[ij - 1]) * ((0.5 * TILE_W) / SPAN_U) : 0;
        const dy =
          j && j < TILE_H - 1 ? (heights[ij + TILE_W] - heights[ij - TILE_W]) * ((0.5 * TILE_H) / SPAN_V) : 0;
        field(k, 0, encodeHeight(heights[ij]));
        field(k, 1, encodeSlope(dx));
        field(k, 2, encodeSlope(dy));
      }
    if (performance.now() - sliceStart >= 7 && profile + 1 < PROFILE_COUNT) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      sliceStart = performance.now();
    }
  }
  texture.needsUpdate = true;
  return { steps: steps.length, populatedCells: bins.size, maxOwners };
}

export const SAND_STEPS_GLSL = /* glsl */ `
uniform vec2 uSandStepOrigin;
int stepByte(ivec2 ij,int layer) {
  return int(floor(255.0*texelFetch(uSurfColor,ivec3(ij,layer),0).a+0.5));
}
float stepElevation(vec2 uv, vec2 dx, vec2 dy) {
  return (255.0*textureGrad(uSurfColor,vec3(uv,3.0),dx,dy).a-128.0)/3100.0;
}
// Slope in world X/Z, signed height in metres, sunlight visibility.
vec4 oneSandStep(int id,vec2 p,vec2 gx,vec2 gy,vec3 view,float fp,float depthW,float size) {
  ivec2 info=ivec2(2*id,64);
  vec2 center=vec2(256*stepByte(info,3)+stepByte(info,5),
                   256*stepByte(info,6)+stepByte(info+ivec2(1,0),3))/512.0;
  float angle=float(stepByte(info+ivec2(1,0),5))*0.024543693;
  int style=stepByte(info+ivec2(1,0),6);
  vec2 forward=vec2(cos(angle),sin(angle)),left=vec2(-forward.y,forward.x);
  vec2 d=p-center;
  vec2 local=vec2(dot(d,forward),dot(d,left));
  if(abs(local.x)>.218||abs(local.y)>.116)return vec4(0.0,0.0,0.0,1.0);
  vec2 tile=vec2(128,96), span=vec2(.46,.33), perMetre=tile/span;
  vec2 corner=vec2(128*(style%8),80+96*(style/8));
  vec2 ddx=perMetre*vec2(dot(gx,forward),dot(gx,left));
  vec2 ddy=perMetre*vec2(dot(gy,forward),dot(gy,left));
  // Discard unresolved depressions by projected size. The widest remaining
  // filter fits the neutral border of this stamp even at a grazing angle.
  ddx*=min(1.0,6.0/max(length(ddx),1e-4))/size;
  ddy*=min(1.0,6.0/max(length(ddy),1e-4))/size;
  vec2 uv=(corner+tile*.5+local*perMetre)/size;
  float h=stepElevation(uv,ddx,ddy)*depthW;
  vec2 lo=(corner+vec2(6))/size,hi=(corner+tile-vec2(6))/size;
  if(abs(h)>.0003 && fp<.045){
    vec2 vc=vec2(view.x,-view.z);
    vec2 ray=vec2(dot(vc,forward),dot(vc,left))*perMetre/(size*max(.31,view.y));
    vec2 shifted=clamp(uv+ray*h,lo,hi);
    float h1=stepElevation(shifted,ddx,ddy)*depthW;
    uv=clamp(uv+ray*(.5*(h+h1)),lo,hi);
    h=stepElevation(uv,ddx,ddy)*depthW;
  }
  vec2 grad=(255.0*vec2(textureGrad(uSurfColor,vec3(uv,5.0),ddx,ddy).a,
                         textureGrad(uSurfColor,vec3(uv,6.0),ddx,ddy).a)-128.0)/77.0;
  vec2 slope=(grad.x*forward+grad.y*left)*depthW;
  float shade=1.0;
  // A shallow rim can intercept the low sun. Trace the actual signed height
  // in the light's direction, including the flat dry ground outside the pit.
  if(h<.007 && uSunDirW.y>0.0 && fp<.06){
    vec2 sun=vec2(uSunDirW.x,-uSunDirW.z);
    float run=max(length(sun),1e-4);
    vec2 unit=vec2(dot(sun,forward),dot(sun,left))/run;
    vec2 ray=perMetre*unit/size;
    float rise=uSunDirW.y/run, block=0.0;
    for(int j=1;j<=3;j++){
      float distance=.007*float(j*j);
      vec2 probe=clamp(uv+ray*distance,lo,hi);
      float excess=stepElevation(probe,ddx,ddy)*depthW-h-rise*distance;
      block=max(block,smoothstep(.0008,.0055,excess));
    }
    shade=1.0-.68*block;
  }
  return vec4(-slope.x,slope.y,h,shade);
}

vec4 beachPrints(vec2 g,vec3 P,float fp,float depthW) {
  vec4 result=vec4(0.0,0.0,0.0,1.0);
  int width=textureSize(uSurfColor,0).x;
  if(width<1024||fp>=.096||depthW<=.018)return result;
  vec2 p=g-uSandStepOrigin-vec2(-40,-44);
  ivec2 cell=ivec2(floor(p/.4));
  if(any(lessThan(cell,ivec2(0)))||any(greaterThanEqual(cell,ivec2(112,248))))return result;
  int k=cell.y*112+cell.x;
  ivec2 ij=ivec2(k%width,k/width);
  int id=stepByte(ij,3);
  if(id==255)return result;
  vec2 gx=vec2(triDx.x,-triDx.z),gy=vec2(triDy.x,-triDy.z);
  vec3 view=normalize(cameraPosition-P);
  result=oneSandStep(id,p,gx,gy,view,fp,depthW,float(width));
  int second=stepByte(ij,5);
  if(second!=255){
    vec4 next=oneSandStep(second,p,gx,gy,view,fp,depthW,float(width));
    float shadow=min(result.w,next.w);
    if(next.z<-.0005||abs(next.z)>abs(result.z))result=next;
    result.w=shadow;
  }
  return result;
}
`;
