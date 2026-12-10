// Fractured beds which have fallen onto the beach. Coordinates are east, north, up in
// the source table. The fall follows the *carved* foot if the mesh resolution changes.
// Each block entry is metres along and out from the foot, length, width, height and turn (deg).
const FALLS = [
  { at: [159, 258], seed: 261, chips: 15, blocks: [
    [0, 2.1, 2.8, 1.58, 1.29, 18], [-2.0, 2.5, 1.03, 0.75, 0.43, -36], [1.8, 1.0, 0.89, 0.64, 0.60, 40]] },
  { at: [145, 278], seed: 39, chips: 6, blocks: [[0, 1.9, 1.9, 1.01, 0.55, -28]] },
  { at: [130, 209], seed: 451, chips: 11, blocks: [
    [0, 1.65, 1.79, 1.10, 0.80, -31], [1.25, 2.55, 0.86, 0.49, 0.29, 14]] },
  { at: [131, 170], seed: 819, chips: 8, blocks: [
    [0, 2.2, 2.23, 1.33, 0.65, 12], [-1.4, 3.15, 0.92, 0.53, 0.50, -44]] },
  { at: [39, 78], seed: 522, chips: 8, blocks: [
    [0, 2.85, 3.4, 1.86, 1.29, -19], [2.3, 2.6, 1.38, 0.87, 0.59, 31]] },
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

function smoothstep(lo, hi, x) {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A block is the intersection of its bedding and joint planes. Cut back a few
// corners with oblique fractures and bevel two chipped edges. Keep the planar
// faces separate right out to their edges, so moving light picks up each break.
function splitBlock(rand, large) {
  const signed = () => rand() * 2 - 1;
  const planes = [
    [1, signed()*.2, signed()*.15, 1], [-1, signed()*.22, signed()*.11, 1],
    [signed()*.14, signed()*.23, 1, 1], [signed()*.12, signed()*.2, -1, 1],
    [signed()*.32, 1, signed()*.37, .94], [0, -1, 0, 1],
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (large || rand() < .7) planes.push([sx, signed()*.17, sz*(.76 + .3*rand()), 1.05 + .67*rand()]);
  }
  const side = rand() < .5 ? -1 : 1;
  planes.push([side*(.6+.35*rand()), .75+rand()*.2, signed()*.8, 1.03+.21*rand()]);
  if (large) {
    planes.push([-side*.60, .9, signed()*.31, 1.28], [signed()*.2, .77, 1, 1.40]);
  }
  const points = [], faces = planes.map(() => []);
  for (let i = 0; i < planes.length; i++) for (let j = i+1; j < planes.length; j++) {
    for (let k = j+1; k < planes.length; k++) {
      const a = planes[i], b = planes[j], c = planes[k];
      const bc = cross(b,c), ca = cross(c,a), ab = cross(a,b), det = dot(a,bc);
      if (Math.abs(det) < 1e-6) continue;
      const p = bc.map((v,d) => (v*a[3] + ca[d]*b[3] + ab[d]*c[3])/det);
      if (planes.some(n => dot(n,p) > n[3]+1e-7)) continue;
      const index = points.push(p)-1;
      faces[i].push(index); faces[j].push(index); faces[k].push(index);
    }
  }
  for (let i=0; i<faces.length; i++) {
    const face = faces[i];
    if (face.length<3) continue;
    const n = planes[i];
    const ref = Math.abs(n[1]) > .8 ? [1,0,0] : [0,1,0];
    const u = cross(ref,n), v = cross(n,u);
    const center = face.reduce((s,id)=>s.map((x,d)=>x+points[id][d]/face.length),[0,0,0]);
    const angle = id => {
      const p=points[id].map((x,d)=>x-center[d]);
      return Math.atan2(dot(v,p)/Math.hypot(...v), dot(u,p)/Math.hypot(...u));
    };
    face.sort((a,b)=>angle(a)-angle(b));
  }
  return {points, faces:faces.filter(f=>f.length>=3)};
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
      const angle=Math.atan2(ty,tx)+turn*Math.PI/180, ca=Math.cos(angle), sa=Math.sin(angle);
      const shape=splitBlock(rand,!chip);
      const points=shape.points.map(([a,h,b])=>[x+.5*(ca*a*length+sa*b*width),.5*(h+1)*height,-y-.5*(sa*a*length-ca*b*width)]);
      const floors=points.map(p=>groundAt(p[0],-p[2]));
      if(floors.some(v=>!Number.isFinite(v)||v<.46)) return;
      const e=Math.max(.12,.25*width);
      const sx=clamp((groundAt(x+e,y)-groundAt(x-e,y))/(2*e),-.48,.48);
      const sy=clamp((groundAt(x,y+e)-groundAt(x,y-e))/(2*e),-.48,.48);
      if(!Number.isFinite(sx+sy)) return;
      let seat=Infinity;
      for(let k=0;k<points.length;k++) {
        const p=points[k];
        const plane=sx*(p[0]-x)+sy*(-p[2]-y);
        if(shape.points[k][1]<-.999) seat=Math.min(seat,floors[k]-plane);
        p[1]+=plane;
      }
      const burial=Math.min(.20,.16*height)+.014;
      for(const p of points) p[1]+=seat-burial;
      if(points.some(p=>p[1]<.24) || Math.max(...points.map((p,i)=>p[1]-floors[i]))<.08) return;
      const first=bands.pos.length/3;
      const snapped=points.map(quantize);
      for(const face of shape.faces) {
        const a=points[face[0]], b=points[face[1]], d=points[face[2]];
        const raw=cross(b.map((v,i)=>v-a[i]),d.map((v,i)=>v-a[i]));
        const norm=raw.map(v=>v/(Math.hypot(...raw)||1));
        const triangles=stableFan(face,snapped,norm);
        if (!triangles.length) continue;
        const vertex=new Map();
        for(const id of new Set(triangles.flat())) {
          vertex.set(id,bands.pos.length/3);
          const p=snapped[id], light=lightingAt(p,norm,to.col,bands.pos,floor);
          bands.pos.push(...p); bands.nrm.push(...norm);
          bands.rock.push(0,light.sky,0);
          bands.lit.push(light.bounce); bands.hor.push(light.horizon); bands.tuck.push(1);
        }
        for(const tri of triangles) bands.idx.push(...tri.map(id=>vertex.get(id)));
      }
      runs.push({first,end:bands.pos.length/3,gx:to.col.gx,gy:to.col.gy});
      placed.push({x,y,avoid:width*.42,r,length,width,height,chip,floor,source:fall.at});
    };
    for(const block of fall.blocks) add(...block,false);
    // Scree collects in two small fans at the broken ends of the main slab.
    // Most chips sit together, a few rolled further onto the level beach.
    const span=fall.blocks[0][2], side=rand()<.5?-1:1;
    for(let k=0;k<fall.chips;k++) {
      const end=rand()<.78?side:-side, u=rand(), v=rand();
      const along=end*span*(.35+.53*u)+(v-.5)*1.35;
      const out=fall.blocks[0][1]+.35+(1-u)*(.45+2.05*rand())+(rand()-.5)*1.05;
      const l=.21+.55*rand()**2, w=l*(.45+.4*rand()), h=w*(.45+.67*rand());
      add(along,out,l,w,h,rand()*145-72,true);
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
