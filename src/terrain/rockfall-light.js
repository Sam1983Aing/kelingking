// Static, short-range light lost behind the fallen limestone and its supporting
// bank. Each direction represents equal diffuse irradiance. Only indirect light
// changes. The sand and bright broken rock return part of the light they receive.
const RANGE = 3.8;
const RAYS = 48;
const directions = Array.from({length: RAYS}, (_, i) => {
  const r = Math.sqrt((i + 0.5) / RAYS), a = (i + 0.5) * 2.399963229728653;
  return [r*Math.cos(a), r*Math.sin(a), Math.sqrt(1-r*r)];
});
const emptyBox = () => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
function expand(box, other) {
  for (let d=0; d<3; d++) {
    box[d] = Math.min(box[d],other[d]);
    box[d+3] = Math.max(box[d+3],other[d+3]);
  }
}
function boundsDistance(box, x, y, z) {
  const dx = Math.max(0,box[0]-x,x-box[3]);
  const dy = Math.max(0,box[1]-y,y-box[4]);
  const dz = Math.max(0,box[2]-z,z-box[5]);
  return dx*dx + dy*dy + dz*dz;
}

// The tree contains only the few falls and the local triangles holding them.
// Ground never occludes other ground here; the cliff already carries its horizon.
function treeOf(items) {
  const box = emptyBox();
  let groundOnly = true;
  for (const t of items) {
    expand(box,t.box);
    if (t.id >= 0) groundOnly = false;
  }
  if (items.length <= 9) return {box,groundOnly,items};
  let axis = 0;
  for (let d=1; d<3; d++) if (box[d+3]-box[d] > box[axis+3]-box[axis]) axis=d;
  items.sort((a,b) => a.box[axis]+a.box[axis+3]-b.box[axis]-b.box[axis+3]);
  const mid = items.length>>1;
  return {box,groundOnly,lo:treeOf(items.slice(0,mid)),hi:treeOf(items.slice(mid))};
}

function rayHit(node, ox, oy, oz, dx, dy, dz, ix, iy, iz, source, nearest) {
  if (source < 0 && node.groundOnly) return nearest;
  const b=node.box, x0=(b[0]-ox)*ix, x1=(b[3]-ox)*ix;
  const y0=(b[1]-oy)*iy, y1=(b[4]-oy)*iy, z0=(b[2]-oz)*iz, z1=(b[5]-oz)*iz;
  const near=Math.max(0, Math.min(x0,x1), Math.min(y0,y1), Math.min(z0,z1));
  const far=Math.min(nearest, Math.max(x0,x1), Math.max(y0,y1), Math.max(z0,z1));
  if (near>far) return nearest;
  if (!node.items) {
    nearest=rayHit(node.lo,ox,oy,oz,dx,dy,dz,ix,iy,iz,source,nearest);
    return rayHit(node.hi,ox,oy,oz,dx,dy,dz,ix,iy,iz,source,nearest);
  }
  for (const t of node.items) {
    if (t.id===source) continue;
    const px=dy*t.vz-dz*t.vy, py=dz*t.vx-dx*t.vz, pz=dx*t.vy-dy*t.vx;
    const det=t.ux*px+t.uy*py+t.uz*pz;
    if (Math.abs(det)<1e-10) continue;
    const rx=ox-t.ax, ry=oy-t.ay, rz=oz-t.az;
    const u=(rx*px+ry*py+rz*pz)/det;
    if (u<0 || u>1) continue;
    const qx=ry*t.uz-rz*t.uy, qy=rz*t.ux-rx*t.uz, qz=rx*t.uy-ry*t.ux;
    const v=(dx*qx+dy*qy+dz*qz)/det;
    if (v<0 || u+v>1) continue;
    const d=(t.vx*qx+t.vy*qy+t.vz*qz)/det;
    if (d>0.016 && d<nearest) nearest=d;
  }
  return nearest;
}

function skyLoss(tree, p, n, source) {
  const [nx,ny,nz] = n;
  // Build a stable tangent basis, including the horizontal and underside cases.
  const horizontal = Math.hypot(nx,nz);
  const tx = horizontal>1e-6 ? -nz/horizontal : 1, tz = horizontal>1e-6 ? nx/horizontal : 0;
  const bx=ny*tz, by=nz*tx-nx*tz, bz=-ny*tx;
  const ox=p[0]+0.018*nx, oy=p[1]+0.018*ny, oz=p[2]+0.018*nz;
  let sky=0, covered=0;
  for (const [u,v,w] of directions) {
    const dy=v*by+w*ny;
    if (dy<=0) continue;
    sky++;
    const dx=u*tx+v*bx+w*nx, dz=u*tz+v*bz+w*nz;
    const ix=1/(dx || 1e-12), iy=1/(dy || 1e-12), iz=1/(dz || 1e-12);
    const hit=rayHit(tree,ox,oy,oz,dx,dy,dz,ix,iy,iz,source,RANGE);
    const a=Math.max(0,Math.min(1,(RANGE-hit)/(RANGE-0.35)));
    covered+=a*a*(3-2*a);
  }
  // The original sky share is already very small on a down-facing receiver.
  // Avoid amplifying the few positive-y directions left in that case.
  return 0.60 * covered / Math.max(sky, 8);
}

export function bakeRockfallLight(positions, normals, indices, rock, gridTris, base, falls) {
  if (!falls.runs.length) return;
  const first = base + falls.runs[0].first;
  const ids = new Int16Array(positions.length/3-first);
  const groups = new Map(), items=[];
  for (let j=0; j<falls.runs.length; j++) {
    const run=falls.runs[j], a=base+run.first, b=base+run.end, box=emptyBox();
    ids.fill(j,a-first,b-first);
    for (let i=a*3; i<b*3; i+=3) {
      for (let d=0; d<3; d++) {box[d]=Math.min(box[d],positions[i+d]);box[d+3]=Math.max(box[d+3],positions[i+d]);}
    }
    const key=falls.placed[j].source.join(',');
    if (!groups.has(key)) groups.set(key,{box:emptyBox(),stones:[]});
    const group=groups.get(key);
    expand(group.box,box);group.stones.push(box);
  }
  const patches=[...groups.values()];
  const top = Math.max(...patches.map(p => p.box[4])) + RANGE;
  function appendTriangle(a,b,c,id) {
    const ax=positions[a], ay=positions[a+1], az=positions[a+2];
    const bx=positions[b], by=positions[b+1], bz=positions[b+2];
    const cx=positions[c], cy=positions[c+1], cz=positions[c+2];
    const box=[Math.min(ax,bx,cx),Math.min(ay,by,cy),Math.min(az,bz,cz),Math.max(ax,bx,cx),Math.max(ay,by,cy),Math.max(az,bz,cz)];
    if (id<0 && !patches.some(({box:q})=>box[3]>=q[0]-RANGE && box[0]<=q[3]+RANGE &&
      box[5]>=q[2]-RANGE && box[2]<=q[5]+RANGE && box[4]>=q[1]-RANGE && box[1]<=q[4]+RANGE)) return;
    items.push({id,box,ax,ay,az,ux:bx-ax,uy:by-ay,uz:bz-az,vx:cx-ax,vy:cy-ay,vz:cz-az});
  }
  for (let i=0; i<indices.length; i+=3) {
    const a=indices[i], b=indices[i+1], c=indices[i+2];
    if (a>=first) appendTriangle(3*a,3*b,3*c,ids[a-first]);
    else if (i<3*gridTris) appendTriangle(3*a,3*b,3*c,-1);
  }
  const tree=treeOf(items), r2=RANGE*RANGE;
  for (let v=0; v<positions.length/3; v++) {
    const i=3*v, x=positions[i], y=positions[i+1], z=positions[i+2];
    if (y<0 || y>top) continue;
    const group=patches.find(q=>boundsDistance(q.box,x,y,z)<r2);
    if (!group || !group.stones.some(b=>boundsDistance(b,x,y,z)<r2)) continue;
    const p=[x,y,z], n=[normals[i],normals[i+1],normals[i+2]];
    const source=v>=first ? ids[v-first] : -1;
    const loss=skyLoss(tree,p,n,source);
    rock[4*v+1]=Math.round(rock[4*v+1]*(1-loss));
  }
}
