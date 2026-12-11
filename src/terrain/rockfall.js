// Fractured beds which have fallen onto the beach. Coordinates are east, north, up in
// the source table. The fall follows the *carved* foot if the mesh resolution changes.
// Each block entry is metres along and out from the foot, length, width, height and turn (deg).
const FALLS = [
  { at: [159, 258], seed: 261, chips: 45,
    runout: { seed: 1087, reach: 10.8, drift: -1.55, spread: 3.5, chips: 72, blocks: [
      [-1.4,6.68,3.74,1.80,0.94,48], [1.82,5.42,1.45,0.94,0.60,-49],
      [-3.22,5.76,1.21,0.78,0.48,73], [0.65,9.53,1.31,0.75,0.41,-24]] },
    blocks: [
    [0, 2.25, 2.75, 1.95, 1.62, 41], [-2.1, 1.54, 1.36, 0.96, 0.70, -25],
    [1.65, 1.05, 1.46, 0.93, 0.68, 70], [2.60, 2.65, 1.10, 0.72, 0.39, 16],
    [-1.26, 3.65, 1.02, 0.79, 0.55, -64]] },
  { at: [145, 278], seed: 39, chips: 22, blocks: [
    [0, 1.87, 2.2, 1.18, 0.82, -36], [-1.58, 2.54, 1.18, 0.94, 0.49, 71],
    [1.12, 0.96, 0.96, 0.59, 0.67, 15]] },
  { at: [130, 209], seed: 451, chips: 30,
    runout: { seed: 729, reach: 8.9, drift: 1.65, spread: 3.0, chips: 51, blocks: [
      [0.65,6.48,2.22,1.36,0.85,-54], [-1.85,4.96,1.10,0.72,0.41,27],
      [2.53,7.37,1.4,0.68,0.58,36]] },
    blocks: [
    [0, 1.80, 2.63, 1.45, 0.97, -37], [1.61, 2.88, 1.04, 0.77, 0.53, 48],
    [-1.50, 1.03, 1.28, 0.91, 0.70, 22], [0.82, 3.69, 0.82, 0.54, 0.45, -72]] },
  { at: [131, 170], seed: 819, chips: 28, blocks: [
    [0, 2.2, 2.28, 1.49, 0.98, 21], [-1.64, 3.06, 1.18, 0.75, 0.64, -61],
    [1.65, 1.08, 1.46, 0.86, 0.57, 52]] },
  { at: [39, 78], seed: 522, chips: 34, blocks: [
    [0, 2.85, 3.56, 2.12, 1.68, -29], [2.45, 2.18, 1.65, 1.04, 0.88, 49],
    [-1.72, 1.05, 1.16, 0.83, 0.59, -71], [1.57, 4.49, 1.21, 0.81, 0.59, -17]] },
];

// The coarser debris stays below the five source scars. Sand partly buries
// each fan. The loose deposit slopes out from the actual carved toe.
export function cliffFootBank(x, y, distance) {
  let thickness = 0;
  for (const fall of FALLS) {
    const [cx, cy] = fall.at;
    const parent = fall.blocks[0];
    const radius = 2.5 + parent[2] * 1.18;
    const rr = ((x - cx) ** 2 + (y - cy) ** 2) / (radius * radius);
    if (rr >= 2.25) continue;
    const extent = 1 - smoothstep(0.08, 2.25, rr);
    thickness = Math.max(thickness, extent * (0.22 + 0.43 * parent[4]));
  }
  const seam = 0.5 + 0.5 * Math.sin(x * 0.256 - y * 0.145 + Math.sin(y * 0.23));
  const base = (0.32 + 0.57 * seam) * (1 - smoothstep(0, 1.8 + 1.08 * seam, distance));
  return base + thickness * (1 - smoothstep(0, 3.0 + 2.3 * thickness, distance));
}

const DISTAL_DEPOSITS = [
  // east, north, down-slope axis, length and width, settled thickness
  [152.48, 254.42, -0.91, -0.41, 2.38, 1.47, 0.28],
  [151.14, 255.70, -0.99, -0.14, 2.07, 1.12, 0.14],
  [124.13, 212.31, -0.81, 0.58, 2.30, 1.35, 0.21],
];

// Thin tongues of buried grit accumulate against the distal slabs. Heights are
// metres over the preceding beach, with the toe and outer shoulder feathering
// into the dry sand. They stop before the beach walking line and the swash.
export function runoutDeposit(x, y) {
  let fill = 0;
  for (const [cx,cy,dx,dy,length,width,rise] of DISTAL_DEPOSITS) {
    const xx=x-cx, yy=y-cy;
    if (Math.abs(xx)>3.3 || Math.abs(yy)>3.3) continue;
    const t=(xx*dx+yy*dy)/length;
    const side=(dy*xx-dx*yy)/width-0.24*t*t;
    const d2=t*t+side*side;
    if (d2 < 1) fill = Math.max(fill,rise*(1-d2)*(1-d2));
  }
  return fill;
}

function smoothstep(lo, hi, x) {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Joint planes give the blocks their broad faces. A second, narrower shoulder
// breaks off at different heights along each edge. The irregular top is what
// remains of a worn bed, and some blocks taper to one broken end.
function splitBlock(rand, large) {
  const sides = large ? 6 + Math.floor(rand() * 3) : 5 + Math.floor(rand() * 2);
  const shift = rand() * Math.PI;
  const wedge = (rand() - 0.5) * 0.72;
  const dip = (rand() - 0.5) * 0.44;
  const centre = [0.22 * (rand() - 0.5), 0.3 * (rand() - 0.5)];
  const rings = [[], [], [], []];
  for (let i = 0; i < sides; i++) {
    const angle = (i + (rand() - 0.5) * 0.58) * Math.PI * 2 / sides + shift;
    const radius = 0.9 + 0.18 * rand();
    const x = Math.cos(angle) * radius;
    const z = -Math.sin(angle) * radius * (1 + wedge * x);
    const broken = 0.61 + rand() * 0.25;
    const top = 0.89 + dip * x + (rand() - 0.5) * 0.14;
    // The narrow toe and an occasional undercut leave a broad, slightly
    // raked joint face. The upper arris retreats farther at fractured corners.
    const base = 0.71 + 0.19 * rand();
    const high = 0.92 + 0.1 * rand();
    rings[0].push([x * base, -1, z * base]);
    rings[1].push([x, -0.58 + 0.37 * rand(), z]);
    rings[2].push([x * high + 0.04, top - 0.2 - 0.33 * rand(), z * high]);
    rings[3].push([x * broken + centre[0], top, z * broken + centre[1]]);
  }
  const ringCount = rings.length;
  const points = rings.flat();
  const faces = [Array.from({length: sides}, (_, i) => sides - 1 - i)];
  for (let row = 0; row < ringCount - 1; row++) for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    faces.push([row*sides+i, row*sides+next, (row+1)*sides+next, (row+1)*sides+i]);
  }
  const peak = points.push([centre[0] + (rand() - 0.5)*0.32, 1.02 + rand()*0.17, centre[1]]) - 1;
  const rim = (ringCount - 1) * sides;
  for (let i = 0; i < sides; i++) faces.push([rim+i, rim+(i+1)%sides, peak]);
  return { points, faces, sides };
}

// Round an arris in proportion to its exposure and cut small hollows into the
// upper part of selected faces. Fresh joints keep more of their original plane.
// Each shared edge is split once, including where a facet meets the neighbouring
// side, so the nicks continue over corners with no seam in the silhouette.
function weatherBlock(shape, rand, passes) {
  const mean = points => points.reduce((a,p) => a.map((v,d) => v + p[d]/points.length), [0,0,0]);
  const mix = (a,b,w) => a.map((v,d) => v + (b[d]-v)*w);
  const turn = rand()*Math.PI*2, fx = Math.cos(turn), fz = Math.sin(turn);
  const seed = 2+17*rand();
  const fresh = p => clamp((0.22+p[0]*fx+p[2]*fz)*1.2, 0, 1);
  let { points, faces } = shape;
  for (let pass = 0; pass < passes; pass++) {
    const centres = faces.map(f => mean(f.map(id => points[id])));
    const adjacent = points.map(() => []);
    const edges = new Map();
    const byVertex = points.map(() => []);
    const edge = (a,b) => Math.min(a,b) + ':' + Math.max(a,b);
    faces.forEach((face, fi) => face.forEach((a,i) => {
      const b = face[(i+1)%face.length], key = edge(a,b);
      adjacent[a].push(fi);
      if (!edges.has(key)) {
        edges.set(key,{a,b,faces:[]});
        byVertex[a].push(b); byVertex[b].push(a);
      }
      edges.get(key).faces.push(fi);
    }));
    const refined = points.map((p,i) => {
      if (i < shape.sides) return p;
      const ff = mean(adjacent[i].map(f => centres[f]));
      const nn = mean(byVertex[i].map(v => points[v]));
      const n = byVertex[i].length;
      const smooth = p.map((v,d) => ((n-2)*v+ff[d]+nn[d])/n);
      return mix(p,smooth,0.97 - 0.61*fresh(p));
    });
    for (const e of edges.values()) {
      const mid = mean([points[e.a], points[e.b]]);
      const rounded = mean([mid,mean(e.faces.map(f => centres[f]))]);
      e.id = refined.push(mix(mid,rounded,0.95 - 0.66*fresh(mid))) - 1;
    }
    const ci = centres.map(p => refined.push(p)-1);
    const quads = [];
    faces.forEach((f,fi) => f.forEach((a,i) => {
      const next = f[(i+1)%f.length], prev = f[(i+f.length-1)%f.length];
      quads.push([a,edges.get(edge(a,next)).id,ci[fi],edges.get(edge(a,prev)).id]);
    }));
    points = refined;
    faces = quads;
  }
  for (let i = shape.sides; i < points.length; i++) {
    const p = points[i];
    if (p[1] < -0.78) continue;
    const [x,h,z] = p;
    const exposed = clamp((h+0.78)*2.3,0,1);
    const along = -x*fz + z*fx;
    const bedding = h + 0.16*x - 0.09*z + 0.10*Math.sin(3.3*along+seed);
    const seam = Math.exp(-((bedding+0.04)**2)/0.033) * (0.28+0.72*fresh(p));
    const spall = Math.exp(-((along-0.24)**2)/0.18-((h-0.36)**2)/0.15) * fresh(p);
    const grain = Math.sin(x*5.2+z*2.9+seed) * Math.cos(z*4.1-h*3.6+seed);
    const wear = exposed * (0.055*grain - 0.16*seam - 0.21*spall);
    const n = [x, h*0.7, z], size = Math.hypot(...n);
    points[i] = p.map((v,d) => v + wear*n[d]/Math.max(0.15,size));
  }
  return { points, faces, sides:shape.sides };
}

function poseBlock(shape, x, y, yaw, pitch, roll, length, width, height) {
  const ca = Math.cos(yaw), sa = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  return shape.points.map(([a, b, c]) => {
    const s = a * 0.5 * length, t = b * 0.5 * height, d = c * 0.5 * width;
    const u = cp * s - sp * t;
    const v = cp * t + sp * s;
    const w = cr * d + sr * v;
    return [x + ca * u + sa * w, cr * v - sr * d, -y - sa * u + ca * w];
  });
}

// Lower the tilted basal face until the centre of the stone is over supported
// corners. A protruding lower edge can stay out of the sand on the uphill side.
function supported(pads) {
  if (pads.length < 3) return false;
  const angles = pads.map(p => p.angle).sort((a,b) => a-b);
  const span = angles[0] + Math.PI*2 - angles.at(-1);
  return span < Math.PI - 0.015 &&
    angles.slice(1).every((a,i) => a - angles[i] < Math.PI - 0.015);
}

function basalPads(points, floors, baseCount) {
  const cx = points.reduce((sum,p) => sum+p[0]/points.length, 0);
  const cz = points.reduce((sum,p) => sum+p[2]/points.length, 0);
  return points.slice(0,baseCount).map((p,i) => ({
    height: floors[i] - p[1], angle: Math.atan2(p[2]-cz, p[0]-cx)
  })).sort((a,b) => b.height-a.height);
}

function stableSeat(points, floors, baseCount) {
  const feet = basalPads(points, floors, baseCount);
  const pads = [];
  for (const foot of feet) {
    pads.push(foot);
    if (supported(pads)) return foot.height;
  }
  return NaN;
}

// Keep the solids distinct on the beach. Their irregular footprints may overlap
// in the camera view even when a little sand separates them on the ground.
function planHull(points) {
  const ordered = points.map(p => [p[0], p[2]]).sort((a,b) => a[0]-b[0] || a[1]-b[1]);
  const turn = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
  const half = a => {
    const chain = [];
    for (const p of a) {
      while (chain.length > 1 && turn(chain.at(-2),chain.at(-1),p) <= 0) chain.pop();
      chain.push(p);
    }
    chain.pop();
    return chain;
  };
  return [...half(ordered), ...half(ordered.reverse())];
}

function touches(a, b) {
  function separated(poly, other) {
    return poly.some((p,i) => {
      const next = poly[(i+1)%poly.length];
      const dx = next[0]-p[0], dz=next[1]-p[1];
      return other.every(q => dx*(q[1]-p[1])-dz*(q[0]-p[0]) < 0);
    });
  }
  return !separated(a,b) && !separated(b,a);
}

// Area-weighted polygon normals survive the small amount of non-planarity in
// a worn rim. Shade only shallow transitions through the weathered shoulders.
function faceNormals(shape, points) {
  const adjacent = points.map(() => []);
  const normals = shape.faces.map(face => {
    const start = points[face[0]], sum = [0,0,0];
    for (let i = 1; i+1 < face.length; i++) {
      const v = points[face[i]].map((a,d) => a-start[d]);
      const w = points[face[i+1]].map((a,d) => a-start[d]);
      const n = cross(v,w);
      for (let d = 0; d < 3; d++) sum[d] += n[d];
    }
    const size = Math.hypot(...sum) || 1;
    const unit = sum.map(a => a/size);
    for (const v of face) adjacent[v].push(unit);
    return unit;
  });
  return {normals, adjacent};
}

function wornNormal(face, neighbours) {
  const sum = [...face];
  for (const n of neighbours) {
    const cosine = dot(face, n);
    if (cosine < 0.55 || cosine > 0.99999) continue;
    const weight = 0.66 * (cosine-0.55) / 0.45;
    for (let d = 0; d < 3; d++) sum[d] += weight * n[d];
  }
  const size = Math.hypot(...sum);
  return sum.map(a => a/size);
}

// Only the few sand cells under the falls are indexed. This is the final zipped
// grid, including its caps and refined edges, so a small stone can sit on the same
// triangle the camera sees. The deposited beach height selects the correct sheet.
function localGround(pos, bandPos, indices) {
  const cell = 6, key = (i,j) => i*65536+j, cells = new Map();
  for (const {at} of FALLS) {
    for(let i=Math.floor((at[0]-15)/cell);i<=Math.floor((at[0]+15)/cell);i++) {
      for(let j=Math.floor((at[1]-15)/cell);j<=Math.floor((at[1]+15)/cell);j++) cells.set(key(i,j), []);
    }
  }
  const P = (id,d) => id*3<pos.length ? pos[id*3+d] : bandPos[id*3-pos.length+d];
  for (let q=0;q<indices.length;q+=3) {
    const a=indices[q], ax=P(a,0), ay=-P(a,2);
    if (!cells.has(key(Math.floor(ax/cell),Math.floor(ay/cell))) || P(a,1)>9) continue;
    const b=indices[q+1], c=indices[q+2], bx=P(b,0), by=-P(b,2), cx=P(c,0), cy=-P(c,2);
    const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(det<1e-6) continue;
    const tri={a,b,c,ax,ay,bx:bx-ax,by:by-ay,cx:cx-ax,cy:cy-ay,det};
    for(let i=Math.floor(Math.min(ax,bx,cx)/cell);i<=Math.floor(Math.max(ax,bx,cx)/cell);i++) {
      for(let j=Math.floor(Math.min(ay,by,cy)/cell);j<=Math.floor(Math.max(ay,by,cy)/cell);j++) cells.get(key(i,j))?.push(tri);
    }
  }
  return (x,y,expected) => {
    let best=NaN, error=.85;
    for(const t of cells.get(key(Math.floor(x/cell),Math.floor(y/cell))) ?? []) {
      const xx=x-t.ax, yy=y-t.ay;
      const u=(xx*t.cy-yy*t.cx)/t.det, v=(t.bx*yy-t.by*xx)/t.det;
      if(u<-.0001 || v<-.0001 || u+v>1.0001) continue;
      const h=P(t.a,1)*(1-u-v)+P(t.b,1)*u+P(t.c,1)*v;
      if(Math.abs(expected-h)<error) {error=Math.abs(expected-h);best=h;}
    }
    return best;
  };
}

function lightingAt(p, n, col, positions, floor) {
  const nx=-col.gx, nz=col.gy;
  let horizon=Math.PI, reach=0;
  for(let k=0;k<col.R;k++) {
    const o=(col.first+k)*3, dh=positions[o+1]-p[1];
    if(dh<.04) continue;
    const dist=(positions[o]-p[0])*nx+(positions[o+2]-p[2])*nz;
    horizon=Math.min(horizon,Math.atan2(dh,dist));
    reach=Math.max(reach,dist);
  }
  // Integrate the same cosine-weighted arc as the parent cliff, measured from
  // the block's face and position. Rays above it stop at actual ledges in the strip.
  const nOut=n[0]*nx+n[2]*nz, nu=Math.atan2(n[1],nOut);
  const arc=(lo,hi)=>{
    const a=Math.max(lo,nu-Math.PI/2), b=Math.min(hi,nu+Math.PI/2);
    return b>a?Math.sin(b-nu)-Math.sin(a-nu):0;
  };
  const weight=Math.min(1,Math.hypot(nOut,n[1]));
  const sky=arc(0,horizon)/Math.max(arc(0,Math.PI),.05);
  return {sky:clamp(weight*sky+(1-weight)*horizon/Math.PI,.18,1),
    horizon:horizon/Math.PI, bounce:.5*arc(-Math.atan2(Math.max(.12,p[1]-floor),reach),0)};
}

// The bake snaps each position axis independently to 16 bits over the terrain
// bounds. Two sides of a tiny chip may share a vertex after that snap. Drop any
// collapsed edge and choose a fan which stays outward on the delivered mesh.
function positionQuantizer(grid, strips) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const data of [grid, strips]) for (let v = 0; v < data.length; v += 3) {
    for (let d = 0; d < 3; d++) {
      const value = Math.fround(data[v+d]);
      if (value < lo[d]) lo[d] = value;
      if (value > hi[d]) hi[d] = value;
    }
  }
  return p => p.map((x,d) => {
    const range = hi[d] - lo[d];
    const q = Math.round((Math.fround(x) - lo[d]) * (65535 / range));
    return Math.fround(lo[d] + q * (range / 65535));
  });
}

function stableFan(ids, points, normal) {
  const face = [];
  for (const id of ids) {
    if (!face.some(other => points[id].every((x,d) => x === points[other][d]))) face.push(id);
  }
  if (face.length < 3) return [];
  let best = [], bestArea = -Infinity;
  for (let start = 0; start < face.length; start++) {
    const order = [...face.slice(start), ...face.slice(0,start)];
    const p = points[order[0]], fan = [];
    let minArea = Infinity;
    for (let i = 1; i+1 < order.length; i++) {
      const b = points[order[i]], c = points[order[i+1]];
      const v = b.map((x,d) => x-p[d]), w = c.map((x,d) => x-p[d]);
      const area = dot(cross(v,w),normal);
      if (area > 1e-9) fan.push([order[0],order[i],order[i+1]]);
      minArea = Math.min(minArea,area);
    }
    if (minArea > bestArea) { bestArea=minArea; best=fan; }
    if (minArea > .00004) break;
  }
  return best;
}

function closedFacets(shape, points, normals) {
  const welded = new Map();
  const ids = points.map(p => {
    const key = p.join(',');
    if (!welded.has(key)) welded.set(key, welded.size);
    return welded.get(key);
  });
  const edges = new Map(), stride = welded.size;
  const facets = shape.faces.map((face,i) => stableFan(face,points,normals[i]));
  for (const face of facets) for (const tri of face) {
    for (let i=0; i<3; i++) {
      const a=ids[tri[i]], b=ids[tri[(i+1)%3]];
      const key=Math.min(a,b)*stride + Math.max(a,b);
      edges.set(key,(edges.get(key) ?? 0)+1);
    }
  }
  // If quantization folded a sliver back through an adjacent face, the tiny
  // fragment cannot form a closed solid at this resolution.
  return edges.size && [...edges.values()].every(n => n===2) ? facets : null;
}

// Call immediately after gridIndex and before packing the final mesh buffers.
export function appendRockfall({bands, toes, beachHeightAt, route, pos, gridIdx}) {
  const ground=localGround(pos,bands.pos,gridIdx);
  const groundAt=(x,y)=>ground(x,y,beachHeightAt(x,y));
  const quantize=positionQuantizer(pos,bands.pos);
  const runs=[], placed=[];
  for (const fall of FALLS) {
    const valid=toes.filter(t=> t.col.fade>.75 && t.col.P.feat.onSand>.64 &&
      Math.hypot(t.x-fall.at[0],t.y-fall.at[1])<7);
    const nearest=(x,y)=>valid.reduce((old,t)=>!old || Math.hypot(t.x-x,t.y-y)<Math.hypot(old.x-x,old.y-y)?t:old,null);
    const anchor=nearest(...fall.at);
    if (!anchor) continue;
    const c=anchor.col, tx=-c.gy, ty=c.gx;
    let state=fall.seed;
    const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
    const add=(along,out,length,width,height,turn,chip)=>{
      const x=anchor.x+tx*along-c.gx*out, y=anchor.y+ty*along-c.gy*out;
      const to=nearest(x,y);
      const r=Math.hypot(length,width)*.57;
      const path=route?.nearest(x,y,r+6);
      if(path && path.d<route.lerpAt(route.w,path)/2+r+1.8) return;
      // A fragment must be on the open side of the source face and on dry sand.
      if((x-to.x)*(-to.col.gx)+(y-to.y)*(-to.col.gy)<.30*width) return;
      if(placed.some(s=>Math.hypot(s.x-x,s.y-y)<s.avoid+width*.32)) return;
      const floor=groundAt(x,y);
      if(!Number.isFinite(floor)||floor<.64) return;
      const yaw = Math.atan2(ty,tx) + turn * Math.PI/180;
      const pitch = (rand() - 0.5) * (chip ? 0.65 : 0.42);
      const roll = (rand() - 0.5) * (chip ? 0.94 : 0.78);
      const broken = splitBlock(rand, !chip);
      const shape = chip ? broken : weatherBlock(broken, rand, length > 1.7 ? 2 : 1);
      const points = poseBlock(shape, x, y, yaw, pitch, roll, length, width, height);
      const floors=points.map(p=>groundAt(p[0],-p[2]));
      if(floors.some(v=>!Number.isFinite(v)||v<.46)) return;
      const e=Math.max(.12,.25*width);
      const sx=clamp((groundAt(x+e,y)-groundAt(x-e,y))/(2*e),-.48,.48);
      const sy=clamp((groundAt(x,y+e)-groundAt(x,y-e))/(2*e),-.48,.48);
      if(!Number.isFinite(sx+sy)) return;
      for (const p of points) p[1] += sx * (p[0]-x) + sy * (-p[2]-y);
      const seat = stableSeat(points, floors, shape.sides);
      if (!Number.isFinite(seat)) return;
      const burial = Math.min(0.17, 0.12*height) + 0.018;
      for (const p of points) p[1] += seat-burial;
      if(points.some(p=>p[1]<.24) || Math.max(...points.map((p,i)=>p[1]-floors[i]))<.08) return;
      const first=bands.pos.length/3;
      const snapped=points.map(quantize);
      const actualFloor = snapped.slice(0, shape.sides).map(p => groundAt(p[0], -p[2]));
      if (!supported(basalPads(snapped, actualFloor, shape.sides).filter(f => f.height >= 0))) return;
      const hull = planHull(snapped);
      if (placed.some(s => Math.hypot(x-s.x,y-s.y) <= s.r+r && touches(hull,s.hull))) return;
      const { normals, adjacent } = faceNormals(shape, points);
      const facets = closedFacets(shape,snapped,normals);
      if (!facets) return;
      for (let fi = 0; fi < shape.faces.length; fi++) {
        const norm = normals[fi], triangles = facets[fi];
        if (!triangles.length) continue;
        const vertex = new Map();
        const emit = (id, n) => {
          const p = snapped[id], light = lightingAt(p,n,to.col,bands.pos,floor);
          const index = bands.pos.length/3;
          bands.pos.push(...p); bands.nrm.push(...n);
          bands.rock.push(0,light.sky,0);
          bands.lit.push(light.bounce); bands.hor.push(light.horizon); bands.tuck.push(1);
          return index;
        };
        for (const tri of triangles) {
          const [a,b,c] = tri.map(id => snapped[id]);
          const area = cross(b.map((v,d) => v-a[d]), c.map((v,d) => v-a[d]));
          const geometric = area.map(v => v/Math.hypot(...area));
          for (const id of tri) {
            const n = wornNormal(norm,adjacent[id]);
            // Very skinny chipped facets can change tilt at 16-bit precision.
            // Give just that corner its delivered facet's lighting.
            if (dot(geometric,n) < 0.15) {
              bands.idx.push(emit(id,geometric));
              continue;
            }
            if (!vertex.has(id)) vertex.set(id,emit(id,n));
            bands.idx.push(vertex.get(id));
          }
        }
      }
      runs.push({first,end:bands.pos.length/3,gx:to.col.gx,gy:to.col.gy});
      placed.push({x,y,avoid:width*.51,r,hull,length,width,height,chip,floor,source:fall.at});
    };
    for(const block of fall.blocks) add(...block,false);
    // Two small fans under the scar join fallen slabs to the foot. The flat
    // flakes settle between blocks. A few larger splinters reach farther out.
    const span = fall.blocks[0][2], side = rand() < 0.5 ? -1 : 1;
    for (let k = 0; k < fall.chips; k++) {
      const end = rand() < 0.68 ? side : -side;
      const along = end * span * (0.26 + 1.10*rand()) + (rand()-0.5) * 0.85;
      const out = 0.48 + fall.blocks[0][1] * (rand() + 0.78*rand());
      const length = 0.26 + 0.71*rand()**1.65;
      const width = length * (0.42 + 0.42*rand());
      const height = width * (0.44 + 0.70*rand());
      add(along, out, length, width, height, 165*rand()-82, true);
    }
    // Two scarps shed a longer slide. The widest slabs keep their bed planes
    // after landing. Finer fragments stop on two diverging, gently bending tongues.
    const run = fall.runout;
    if (!run) continue;
    state = run.seed;
    for (const slab of run.blocks) add(...slab,false);
    for (let k=0; k<run.chips; k++) {
      const u = rand(), out = 3.30 + (run.reach-3.30)*u;
      const end = rand()<0.68 ? -1 : 1;
      const branch = end*(0.42+1.19*u) + run.drift*u*u;
      const along = branch + (rand()+rand()-1)*run.spread*(0.45+0.55*u);
      const length = 0.21 + (0.72-0.20*u)*rand()**1.45;
      const width = length*(0.44+0.42*rand());
      const height = width*(0.47+0.69*rand());
      add(along,out,length,width,height,rand()*155-78,true);
    }
  }
  return {runs,placed};
}

// The original unit-length beach directions and zero-length grid directions leave
// a half-length vector available for broken rock. Both light lookups normalize it.
export function packRockfallHorizon(bands, runs, horizon, base) {
  for(const {first,end,gx,gy} of runs) for(let v=first;v<end;v++) {
    const o=(base+v)*4;
    horizon[o]=Math.round(255*bands.hor[v]);
    horizon[o+1]=Math.round(127.5-63.75*gx);
    horizon[o+2]=Math.round(127.5+63.75*gy);
  }
}
