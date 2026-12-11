// The surveyed sandy cove. Positions are east and north in metres. A cell stores
// only upward-facing final floor triangles. The shore model locates the strand,
// while these triangles support each fragment at the mesh resolution on screen.
const grain = x => x - Math.floor(x);
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));

function stream(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function floorSampler(mesh, bounds) {
  const p = mesh.positions, index = mesh.index;
  const cell = 2, nx = Math.ceil((bounds.x1 - bounds.x0) / cell);
  const ny = Math.ceil((bounds.y1 - bounds.y0) / cell), bins = new Array(nx * ny);
  const bx = x => Math.floor((x - bounds.x0) / cell);
  const by = y => Math.floor((y - bounds.y0) / cell);
  for (let k = 0; k < mesh.gridTris * 3; k += 3) {
    const a = index[k] * 3, b = index[k + 1] * 3, c = index[k + 2] * 3;
    const ax = p[a], ay = -p[a + 2];
    // The cove is inside the mesh's high-detail focus. Pad by two cells to
    // include triangles straddling the capture rectangle.
    if (ax < bounds.x0 - 4 || ax > bounds.x1 + 4 || ay < bounds.y0 - 4 || ay > bounds.y1 + 4) continue;
    if (p[a + 1] < -1 || p[a + 1] > 6) continue;
    const ux = p[b] - ax, uy = -p[b + 2] - ay, vx = p[c] - ax, vy = -p[c + 2] - ay;
    const det = ux * vy - uy * vx;
    if (det < 1e-7) continue;
    const dh1 = p[b + 1] - p[a + 1], dh2 = p[c + 1] - p[a + 1];
    const sx = (dh1 * vy - dh2 * uy) / det, sy = (dh2 * ux - dh1 * vx) / det;
    if (sx * sx + sy * sy > 0.56 * 0.56) continue;
    const t = {ax, ay, ux, uy, vx, vy, inv: 1 / det, h: p[a + 1], sx, sy};
    const x0 = Math.max(0, bx(ax + Math.min(0,ux,vx))), x1 = Math.min(nx-1, bx(ax + Math.max(0,ux,vx)));
    const y0 = Math.max(0, by(ay + Math.min(0,uy,vy))), y1 = Math.min(ny-1, by(ay + Math.max(0,uy,vy)));
    for (let j=y0;j<=y1;j++) for (let i=x0;i<=x1;i++) (bins[j*nx+i] ??= []).push(t);
  }
  return (x,y,expected) => {
    let best = null, err = Infinity;
    const i=bx(x), j=by(y);
    if (i<0 || j<0 || i>=nx || j>=ny) return null;
    for(const t of bins[j*nx+i] ?? []) {
      const dx=x-t.ax, dy=y-t.ay;
      const u=(dx*t.vy-dy*t.vx)*t.inv, v=(t.ux*dy-t.uy*dx)*t.inv;
      if (u < -1e-6 || v < -1e-6 || u+v > 1.000001) continue;
      const h=t.h+dx*t.sx+dy*t.sy, delta=Math.abs(h-expected);
      if(delta<err) {best={h,sx:t.sx,sy:t.sy};err=delta;}
    }
    return best;
  };
}

// Reject the projection of the existing detached limestone, including stones
// the tessellator moved when seating the runouts at a different resolution.
function rockClearance(mesh) {
  const {positions:p,index,horizon}=mesh, cells=new Map();
  const key=(i,j)=>i*2048+j;
  for(let k=mesh.gridTris*3;k<index.length;k+=3) {
    const a=index[k], hx=horizon[4*a+1]/127.5-1, hz=horizon[4*a+2]/127.5-1;
    const length=hx*hx+hz*hz;
    if(length<=.16 || length>=.36)continue;
    const b=index[k+1],c=index[k+2];
    const x0=Math.min(p[3*a],p[3*b],p[3*c]),x1=Math.max(p[3*a],p[3*b],p[3*c]);
    const y0=-Math.max(p[3*a+2],p[3*b+2],p[3*c+2]),y1=-Math.min(p[3*a+2],p[3*b+2],p[3*c+2]);
    const box=[x0,y0,x1,y1];
    for(let j=Math.floor(y0-.25);j<=Math.floor(y1+.25);j++)for(let i=Math.floor(x0-.25);i<=Math.floor(x1+.25);i++){
      const n=key(i,j);if(!cells.has(n))cells.set(n,[]);cells.get(n).push(box);
    }
  }
  return (x,y,r)=>!(cells.get(key(Math.floor(x),Math.floor(y)))??[]).some(([x0,y0,x1,y1])=>
    Math.hypot(Math.max(x0-x,0,x-x1),Math.max(y0-y,0,y-y1))<=r);
}

// Peak elevations of historic uprushes use the swash model's set-size and
// shoreline lobes (src/water/swash.js). The deposits stay put while new waves
// arrive. No sea simulation pass or movement-history buffer is needed.
function swHash(x,y) {
  const f=Math.fround;
  let a=grain(f(x*0.1031)), b=grain(f(y*0.1031)), c=a;
  const d=f(f(f(a*f(b+33.33))+f(b*f(c+33.33)))+f(c*f(a+33.33)));
  a=f(a+d); b=f(b+d); c=f(c+d);
  return grain(f(f(a+b)*c));
}
function swNoise(x,y) {
  const i=Math.floor(x), j=Math.floor(y), a=x-i, b=y-j;
  const u=a*a*(3-2*a), v=b*b*(3-2*b);
  return mix(mix(swHash(i,j),swHash(i+1,j),u),mix(swHash(i,j+1),swHash(i+1,j+1),u),v);
}
function crest(x,y,idx,runup) {
  const size=(0.78+0.3*Math.sin(idx*0.861+0.7))*mix(0.75,1.25,swHash(idx,3.1));
  const big=size*mix(0.6,1.2,swNoise(x*0.04+idx*7.31,y*0.04+idx*7.31));
  return runup*(0.45+0.55*big)*(0.78+0.44*swNoise(x*0.09+idx*3.7,y*0.09+idx*3.7))
    +(swNoise(x*0.45+idx*11.3,y*0.45+idx*11.3)-0.5)*0.09
    +(swNoise(x*1.3+idx*5.9,y*1.3+idx*5.9)-0.5)*0.035;
}

function elevation(hf,x,y) {
  const fx=clamp((x-hf.extent.x0)/hf.cell-0.5,0,hf.N-1.00001);
  const fy=clamp((y-hf.extent.y0)/hf.cell-0.5,0,hf.N-1.00001);
  const i=Math.floor(fx), j=Math.floor(fy), a=fx-i,b=fy-j,k=j*hf.N+i;
  return mix(mix(hf.heights[k],hf.heights[k+1],a),mix(hf.heights[k+hf.N],hf.heights[k+hf.N+1],a),b);
}

export function layoutStrandline(hf,beach,runup) {
  const back=beach.back;
  const points=back.map(p=>p[1]);
  const bounds={x0:25,x1:Math.max(...back.map(p=>p[0]))+6,y0:Math.min(...points)+4,y1:Math.max(...points)-10};
  const floor=floorSampler(hf.mesh,bounds), clearOfRock=rockClearance(hf.mesh);
  let rand=stream(776819);
  const items=[];
  // Solve the landward end of the biggest recent set along east-west
  // transects across this west-facing bay. Varying offshore slope, bays and
  // the wave lobes all change the measured line.
  const shore=[];
  for(let y=bounds.y0+1;y<bounds.y1-1;y+=1) {
    let start=null;
    for(let x=bounds.x0+1;x<bounds.x1;x+=1) {
      const z=elevation(hf,x,y);
      if (z<0) {start=x;continue;}
      if(start===null || z>2.4) continue;
      if(z<runup*.59) continue;
      const threshold=(px)=>{let h=-Infinity;for(let w=-20;w<0;w++)h=Math.max(h,crest(px,y,w,runup));return h;};
      if(z<threshold(x)) continue;
      let lo=x-1, hi=x; for(let k=0;k<7;k++){
        const mid=(lo+hi)*0.5;
        if(elevation(hf,mid,y)<threshold(mid))lo=mid;else hi=mid;
      }
      const sx=(lo+hi)/2, h=elevation(hf,sx,y);
      if (!floor(sx,y,h)) break;
      shore.push({x:sx,y,h});break;
    }
  }
  const occupied=new Map(), key=(x,y)=>Math.floor(x)*1024+Math.floor(y);
  function place(x,y,kind,length,width,height,angle,origin) {
    const seed=Math.floor(rand()*0xffffffff);
    const expected=elevation(hf,x,y), f=floor(x,y,expected);
    if(!f || Math.abs(expected-f.h)>0.48 || f.h<0.18 || f.h>4.35) return;
    const radius=.51*Math.hypot(length,width);
    if(!clearOfRock(x,y,radius))return;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      for(const other of occupied.get(key(x+i,y+j))??[])if(Math.hypot(x-other.x,y-other.y)<radius+other.r)return;
    }
    const item={x,y,kind,length,width,height,angle,origin,floor:f.h,sx:f.sx,sy:f.sy,seed};
    items.push(item);
    const k=key(x,y);if(!occupied.has(k))occupied.set(k,[]);occupied.get(k).push({x,y,r:radius});
  }
  function shell(x,y,source,scale=1) {
    const length=(.014+.056*rand()**2)*scale;
    place(x,y,rand()<.62?'valve':'chip',length,length*(.43+.47*rand()),length*(.10+.15*rand()),rand()*6.283,source);
  }
  function stone(x,y,source,length) {
    place(x,y,'pebble',length,length*(.45+.43*rand()),length*(.24+.19*rand()),rand()*6.283,source);
  }
  function wrack(x,y,direction) {
    const length=.065+.32*rand()**2;
    place(x,y,rand()<.75?'ribbon':'stalk',length,.006+length*(.018+.063*rand()),length*(.025+.056*rand()),direction+(rand()-.5)*1.85,'swash');
  }
  function shellPocket(x,y,along,density) {
    const span=.35+.95*rand(), cross=.055+.19*rand();
    for(let n=0;n<density;n++) {
      const a=(rand()+rand()-1)*span,b=(rand()+rand()-1)*cross;
      const offX=Math.cos(along)*a-Math.sin(along)*b,offY=Math.sin(along)*a+Math.cos(along)*b;
      const length=.007+.032*rand()**2;
      place(x+offX,y+offY,'hash',length,length*(.43+.41*rand()),length*(.12+.16*rand()),rand()*6.283,'shell pocket');
    }
  }
  function drift(x,y,along,length) {
    // A dried detached blade or palm-frond tip has a curved midrib with
    // torn vanes. It can be longer than a single shell and give its scale.
    place(x,y,'frond',length,length*(.22+.18*rand()),length*(.035+.065*rand()),along+(rand()-.5)*1.4,'wrack pocket');
  }
  for(let i=4;i<shore.length-4;) {
    const q=shore[i], next=shore[i+1], along=Math.atan2(next.y-q.y,next.x-q.x);
    rand=stream(776819+q.y*701);
    const plume=1.4+rand()*4.2, pieces=7+Math.floor(rand()*20);
    for(let n=0;n<pieces;n++) {
      const t=(rand()+rand()-1)*plume, s=(rand()+rand()-1)*(.17+.35*Math.abs(t)/plume);
      const x=q.x+Math.cos(along)*t-Math.sin(along)*s, y=q.y+Math.sin(along)*t+Math.cos(along)*s;
      const v=rand();
      if(v<.64)shell(x,y,'swash');
      else if(v<.81)stone(x,y,'swash',.019+.053*rand()**2);
      else wrack(x,y,along);
    }
    // Washed shell hash lodges behind a piece of wrack. Short deposits taper
    // into clean sand and alternate with several metres of exposed bed.
    const patchRand=rand;
    rand=stream(861933+q.y*367);
    if(rand()<.58) {
      const x=q.x-.50-1.05*rand(),y=q.y+(rand()-.5)*.9;
      drift(x,y,along,.26+.49*rand());
      for(let n=0;n<7;n++)wrack(x+(rand()-.5)*.35,y+(rand()-.5)*1.2,along+(rand()-.5));
      if(rand()<.5)drift(x-.4-rand()*.75,y+(rand()-.5)*.9,along,.17+.27*rand());
    }
    shellPocket(q.x,q.y,along,32+Math.floor(36*rand()));
    rand=patchRand;
    i+=3+Math.floor(rand()*5);
  }
  // Older mixed shell hash and cream carbonate fragments remain sparsely in
  // the upper beach, exposed between deposits of mobile finer sand.
  for(const q of shore) {
    rand=stream(667991+q.y*541);
    for(let n=0;n<4;n++) {
      const x=q.x+1+rand()*18,y=q.y+(rand()-.5)*1.6;
      if(rand()<.81)shell(x,y,'upper beach',.66+rand()*.6);
      else stone(x,y,'upper beach',.018+.052*rand()**2);
    }
  }
  // The former berm still holds small pockets of winnowed shell and worn
  // coral. Trace its shoulder in the actual bed. It is exposed on the upper
  // beach, physically separate from the fresh line laid by recent waves.
  let nextPocket=bounds.y0+3;
  for(const q of shore) {
    if(q.y<nextPocket)continue;
    rand=stream(17219+q.y*897);
    const target=beach.berm+.15+.34*swNoise(q.x*.02,q.y*.07);
    let x=q.x;
    for(;x<q.x+25&&elevation(hf,x,q.y)<target;x+=.20){}
    nextPocket=q.y+3.3+6.7*rand();
    if(x>=q.x+25)continue;
    shellPocket(x,q.y,Math.PI/2+.16*(rand()-.5),10+Math.floor(15*rand()));
    for(let n=0;n<4;n++)shell(x+(rand()-.5)*.5,q.y+(rand()-.5)*1.6,'former berm',1.05+.46*rand());
    if(rand()<.53)stone(x+(rand()-.5)*.6,q.y+(rand()-.5)*.8,'former berm',.045+.075*rand());
  }
  // A few fist-sized, water-worn pieces at the distal edges of the existing
  // rockfalls. Use the actual lower beach beyond the approved fallen slabs.
  for(const [x0,y0] of [[149.8,252.1],[122.2,213.0],[127.5,165.4]]) {
    rand=stream(Math.floor(19733*x0));
    for(let n=0;n<22;n++) {
      const x=x0+(rand()+rand()-1)*2.8,y=y0+(rand()+rand()-1)*3;
      stone(x,y,'rockfall',.035+.205*rand()**2);
    }
  }
  return {items,shore,floor};
}
