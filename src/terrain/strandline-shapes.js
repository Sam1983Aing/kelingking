// Shapes use metres around a supported footprint. All colour swatches are
// diffuse sRGB samples converted to linear values for the renderer.
const linear = n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
const swatches = colours => colours.map(rgb => rgb.map(x => linear(x / 255)));
const shell = swatches([[191,178,151],[209,202,173],[165,153,135],[178,148,126],[192,176,161],[155,139,125]]);
const mineral = swatches([[140,135,123],[127,125,114],[149,138,120],[101,100,92],[167,161,138]]);
const wrack = swatches([[96,75,42],[107,88,52],[91,85,48],[130,111,70],[110,95,62]]);
const cane = swatches([[160,137,94],[147,123,81],[167,149,113]]);
const tau = 2*Math.PI;

// Build the projected outline of an exposed convex object. The hull uses the
// actual generated shell lip or pebble edge, including its orientation, break
// and height above the supporting bed.
function exposedOutline(vertices) {
  const points=vertices.filter(p=>p.lift>=0).sort((a,b)=>a.u-b.u||a.v-b.v);
  const turn=(a,b,c)=>(b.u-a.u)*(c.v-a.v)-(b.v-a.v)*(c.u-a.u);
  const half=arr=>{
    const result=[];
    for(const p of arr){
      while(result.length>=2&&turn(result[result.length-2],result[result.length-1],p)<=1e-9)result.pop();
      result.push(p);
    }
    return result;
  };
  return half(points).slice(0,-1).concat(half(points.reverse()).slice(0,-1));
}

export function makeBeachFragments(items, floor) {
  const position=[], colour=[], index=[], shadePosition=[], shadeProfile=[], shadeIndex=[];
  const pieceEnds=[], shadeEnds=[];
  for(const item of items) {
    const {x,y,length,width,height,angle,kind} = item;
    const ca=Math.cos(angle), sa=Math.sin(angle);
    let state=item.seed;
    const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
    const pick=a=>a[Math.floor(rand()*a.length)];
    const palette=kind==='pebble'?mineral:kind==='stalk'?cane:kind==='ribbon'||kind==='frond'?wrack:shell;
    const pigment=pick(palette);
    const grade=.88+.20*rand();
    function local(u,v) {
      const dx=ca*length*u-sa*width*v, dy=sa*length*u+ca*width*v;
      const estimate=item.floor+item.sx*dx+item.sy*dy;
      const surface=floor(x+dx,y+dy,estimate);
      return [x+dx,surface?.h??estimate,-y-dy];
    }
    const vertices=[], firstVertex=position.length/3, firstIndex=index.length;
    function vertex(u,v,lift,tint=1) {
      vertices.push({u,v,lift});
      const p=local(u,v);
      const i=position.length/3;position.push(p[0],p[1]+height*lift,p[2]);
      for(const c of pigment)colour.push(Math.round(Math.min(1,c*tint*grade)*255));
      return i;
    }
    function belt(lower,upper,closed=true) {
      const n=lower.length;
      for(let i=0;i<(closed?n:n-1);i++){
        const j=(i+1)%n;
        index.push(lower[i],lower[j],upper[j],lower[i],upper[j],upper[i]);
      }
    }
    if(kind==='hash') {
      // A screened shell fragment is a broken flake sitting in the sand.
      // Its real profile survives a low camera, while the faint scattered
      // area of the whole deposit survives an individual flake's pixel size.
      const n=4+Math.floor(2*rand()),ring=[];
      for(let i=0;i<n;i++){
        const a=tau*(i+(rand()-.5)*.44)/n;
        ring.push(vertex(.5*Math.cos(a),.47*Math.sin(a),-.22+.18*rand(),.80+.17*rand()));
      }
      const cap=vertex((rand()-.5)*.33,(rand()-.5)*.33,.52+.45*rand(),1.09);
      for(let i=0;i<n;i++)index.push(ring[i],ring[(i+1)%n],cap);
    } else if(kind==='frond') {
      const n=11+Math.floor(4*rand()),bow=(rand()-.5)*.42;
      const yAt=t=>bow*Math.sin(Math.PI*t)+.07*Math.sin(5*t);
      const hAt=t=>.59*Math.sin(Math.PI*t)-.16+.15*Math.sin(7*t);
      let prev=[];
      for(let i=0;i<=n;i++){
        const t=i/n,u=t-.5,y0=yAt(t),h0=hAt(t);
        const rib=(.02+.026*(1-t));
        const r=[vertex(u,y0-rib,h0,.90),vertex(u,y0,h0+.1,1.20),vertex(u,y0+rib,h0,.99)];
        if(i)for(let j=0;j<2;j++)index.push(prev[j],r[j],r[j+1],prev[j],r[j+1],prev[j+1]);
        if(i&&i<n)for(const side of [-1,1]){
          if(rand()<.18)continue;
          const extent=.22+.31*Math.sin(Math.PI*t),a=.55+.55*rand();
          const flank=side*extent*a, sweep=.05+.06*rand();
          const p0=vertex(u-.05,y0+side*rib,h0,.88);
          const p1=vertex(u,y0+side*rib,h0+.04,.90);
          const p2=vertex(u+sweep*.4,y0+flank*.55,h0*.65+.18*rand(),.96);
          const p3=vertex(u+sweep+.013,y0+flank,-.09+.26*rand(),.83);
          if(side===1)index.push(p0,p1,p2,p0,p2,p3);
          else index.push(p0,p2,p1,p0,p3,p2);
        }
        prev=r;
      }
    } else if(kind==='valve'||kind==='chip') {
      // A bivalve grows away from its hinge. The uneven outer margin and
      // the shortened radial sectors distinguish broken valves from pebbles.
      const whole=kind==='valve', left=-1.17+(whole?0:rand()*.88), right=1.12-rand()*(whole?.14:.77);
      const ribs=whole?12:7;
      const wing=rand()*.16-.08, cup=rand()<.24;
      const edge=Array.from({length:ribs+1},()=>.91+.13*rand());
      if(!whole)edge[Math.floor(rand()*ribs)]=.53+.14*rand();
      const hinge=vertex(-.47,0,-.09,.85);
      let previous=[];
      for(let k=1;k<=3;k++) {
        const ring=[];
        for(let i=0;i<=ribs;i++) {
          const a=left+(right-left)*i/ribs,t=edge[i]*k/3;
          const u=-.47+t*Math.cos(a)*.97, v=t*Math.sin(a)*.51+wing*t*t;
          const ridge=.5+.5*Math.cos(i*Math.PI);
          const bulge=Math.sin(Math.PI*t)*(.63+.3*Math.cos(a))+.12*ridge*t;
          // The hinge is seated. The concave bowl rests just above the
          // supporting grain bed, with a thin raised lip around the fan.
          const bowl=.026+.49*(2*t-1)**2+.040*t*ridge;
          const h=cup?bowl:-.12+bulge;
          ring.push(vertex(u,v,h,.88+.12*ridge+.07*Math.sin(8*t)));
        }
        if(k===1){for(let i=0;i<ribs;i++)index.push(hinge,ring[i],ring[i+1]);}
        else belt(ring,previous,false);
        previous=ring;
      }
      // The broken shell wall has a pale chipped edge and finite thickness.
      const under=[];
      for(let i=0;i<=ribs;i++){
        const a=left+(right-left)*i/ribs,t=edge[i];
        under.push(vertex(-.47+t*Math.cos(a)*.97,t*Math.sin(a)*.51+wing*t*t,(cup?(.026+.49*(2*t-1)**2)-.08:-.19),.77));
      }
      belt(under,previous,false);
    } else if(kind==='pebble') {
      const n=7+Math.floor(3*rand()), phase=rand()*tau, lean=(rand()-.5)*.24;
      const radial=Array.from({length:n},()=>.83+.23*rand());let prev=[];
      for(let k=0;k<3;k++){
        const rad=[.66,1,.72][k], h=[-.22,.23,.74][k],ring=[];
        for(let i=0;i<n;i++){
          const a=phase+tau*i/n;
          ring.push(vertex(rad*.5*radial[i]*Math.cos(a)+k*lean*.23,rad*.50*radial[i]*Math.sin(a),
            h+(rand()-.5)*(k===0?.09:.23),.82+.055*k+.09*rand()));
        }
        if(k)belt(prev,ring);
        prev=ring;
      }
      const cap=vertex(lean,.04,1.02,1.0);
      for(let i=0;i<n;i++)index.push(prev[i],prev[(i+1)%n],cap);
    } else {
      const n=kind==='stalk'?5:8;
      const bend=(rand()-.5)*.40,curl=(rand()-.5)*.96,phase=rand()*tau;
      const split=rand()<.60;
      let prev=[];
      for(let i=0;i<=n;i++) {
        const t=i/n,u=t-.5;
        const mid=bend*(t*t-t)+.08*Math.sin(phase+t*4);
        const w=(.05+.94*Math.sin(Math.PI*(.02+.95*t))**.58)*(.84+.2*rand());
        const arch=.62*Math.sin(Math.PI*(.02+.94*t))**1.1-.12
          +.18*Math.cos(phase+6*t)+curl*Math.max(t-.55,0);
        const ring=[];
        for(let j=0;j<3;j++) {
          const side=j-1;
          const torn=split&&i===n&&j===1?.13:0;
          const settled=(i===0||i===n)?Math.min(arch,-.10):arch;
          const rise=kind==='stalk'?(.20*(1-Math.abs(side))):(.22*side*Math.sin(phase+3.7*t));
          ring.push(vertex(u-torn,mid+.5*side*w,settled+rise,.82+(j===1?.16:0)+.07*t));
        }
        if(i) {
          for(let j=0;j<2;j++)index.push(prev[j],ring[j],ring[j+1],prev[j],ring[j+1],prev[j+1]);
        }
        prev=ring;
      }
    }
    // Soft contact and solar shade occupy the supporting sand. Lift and plane
    // gradient are carried per vertex, so a changing sun lays the penumbra
    // against this footprint without allocating another shadow texture.
    // Millimetre flakes still shade themselves, but their ground shadows are
    // much smaller than a pixel at walking height.
    pieceEnds.push(index.length);
    if(kind==='hash') {shadeEnds.push(shadeIndex.length);continue;}
    const start=shadePosition.length/3;
    function shadeVertex(u,v,alpha,lift){
      const p=local(u,v);shadePosition.push(...p);
      shadeProfile.push(alpha,height*Math.max(0,lift),item.sx,item.sy);
    }
    if(kind==='ribbon'||kind==='stalk'||kind==='frond') {
      // Project the actual torn edges and gaps between the dried leaflets.
      // These open sheets have a single upper surface, so their projected
      // faces retain the outline of every separated blade.
      for(const p of vertices)shadeVertex(p.u,p.v,.22,p.lift);
      for(let i=firstIndex;i<index.length;i+=3) {
        const a=index[i]-firstVertex,b=index[i+1]-firstVertex,c=index[i+2]-firstVertex;
        if(Math.max(vertices[a].lift,vertices[b].lift,vertices[c].lift)>0)shadeIndex.push(start+a,start+b,start+c);
      }
    } else {
      const hull=exposedOutline(vertices), count=hull.length;
      if(count>=3){
        const u=hull.reduce((sum,p)=>sum+p.u,0)/count, v=hull.reduce((sum,p)=>sum+p.v,0)/count;
        const top=vertices.reduce((peak,p)=>Math.max(peak,p.lift),0);
        const opacity=kind==='pebble'?.30:.23;
        shadeVertex(u,v,opacity,top*.42);
        for(const p of hull)shadeVertex(u+(p.u-u)*.87,v+(p.v-v)*.87,opacity*.82,p.lift*.92);
        for(const p of hull)shadeVertex(u+(p.u-u)*1.09,v+(p.v-v)*1.09,0,p.lift);
        for(let i=0;i<count;i++){
          const j=(i+1)%count,a=start+1+i,b=start+1+j;
          shadeIndex.push(start,a,b,a,a+count,b+count,a,b+count,b);
        }
      }
    }
    shadeEnds.push(shadeIndex.length);
  }
  const packIndex=(arr,count)=>count<65536?Uint16Array.from(arr):Uint32Array.from(arr);
  return {pieceEnds,shadeEnds,position:Float32Array.from(position), colour:Uint8Array.from(colour), index:packIndex(index,position.length/3),
    shadePosition:Float32Array.from(shadePosition), shadeProfile:Float32Array.from(shadeProfile),
    shadeIndex:packIndex(shadeIndex,shadePosition.length/3)};
}
