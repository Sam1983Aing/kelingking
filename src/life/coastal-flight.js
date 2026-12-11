import * as THREE from 'three';
import { createSeaEagle } from './sea-eagle.js';
import { featherMaterial } from './feather-material.js';

// East, north and height above sea level in metres. The three territories sit off the
// promontory, between the clifftop visitor and the head, above the beach, and out to sea.
const lanes = [
  { east:180, north:182, height:141, rx:34, rn:27, period:26.8, phase:.57, perch:[137,172] },
  { east:101, north:127, height:105, rx:53, rn:29, period:36.2, phase:2.46, perch:[135,124] },
  { east:13, north:94, height:107, rx:56, rn:38, period:40.1, phase:-.68, perch:[13,86] },
];
const tau = 2*Math.PI;

function positionAtAngle(lane,a,p) {
  const east=lane.east+lane.rx*Math.cos(a)+3.3*Math.cos(2*a+.37);
  const north=lane.north+lane.rn*Math.sin(a)+2.4*Math.sin(2*a+.77);
  return p.set(east,lane.height+3.6*Math.sin(a+.33)+1.1*Math.sin(2*a+.2),-north);
}

// A table of distances around each lap keeps the wings travelling through the air at
// a steady speed even where the oval tightens. The small wind term changes groundspeed.
function flightTrack(lane) {
  const n=256, distances=new Float64Array(n+1);
  const prev=new THREE.Vector3(),next=new THREE.Vector3();
  positionAtAngle(lane,lane.phase,prev);
  for(let i=1;i<=n;i++) {
    positionAtAngle(lane,lane.phase+tau*i/n,next);
    distances[i]=distances[i-1]+prev.distanceTo(next);
    prev.copy(next);
  }
  return function sampleTime(t,result) {
    const clock=(t-17)/lane.period;
    const progress=clock+.012*Math.sin(tau*clock);
    const distance=(progress-Math.floor(progress))*distances[n];
    let lo=0,hi=n;
    while(hi-lo>1) {
      const m=(lo+hi)>>1;
      if(distances[m]>distance)hi=m;else lo=m;
    }
    const u=(distance-distances[lo])/(distances[hi]-distances[lo]);
    return positionAtAngle(lane,lane.phase+tau*(lo+u)/n,result);
  };
}

// In reduced motion use upward faces of the actual rendered rock mesh. Choose the
// flattest nearby shelf and orient the folded bird to its triangle.
function shelf(mesh, target) {
  const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  const e=new THREE.Vector3(),f=new THREE.Vector3(),normal=new THREE.Vector3();
  const i=mesh.index, p=mesh.positions;
  let best=Infinity;
  const site={point:new THREE.Vector3(),normal:new THREE.Vector3(0,1,0)};
  for(let k=3*mesh.gridTris;k<i.length;k+=3){
    a.fromArray(p,3*i[k]);
    if(Math.abs(a.x-target[0])>30 || Math.abs(-a.z-target[1])>30 || a.y<6) continue;
    b.fromArray(p,3*i[k+1]); c.fromArray(p,3*i[k+2]);
    normal.crossVectors(e.subVectors(b,a),f.subVectors(c,a)).normalize();
    if(normal.y<.74) continue;
    const x=(a.x+b.x+c.x)/3,z=(a.z+b.z+c.z)/3;
    const score=(x-target[0])**2+(z+target[1])**2+38*(1-normal.y);
    if(score<best){
      best=score;
      site.point.set(x,(a.y+b.y+c.y)/3,z);
      site.normal.copy(normal);
    }
  }
  return Number.isFinite(best)?site:null;
}

export function createCoastalFlight(light) {
  const material=featherMaterial(light);
  const group=new THREE.Group();
  group.name='Cliff flight';
  const birds=lanes.map((lane,i)=>{
    const rig=createSeaEagle(i===2,material);
    rig.group.name=i===2?'Immature sea eagle':'Adult sea eagle '+(i+1);
    rig.group.scale.setScalar([1,.93,.91][i]);
    rig.group.rotation.order='YXZ';
    group.add(rig.group);
    return {lane,rig,track:flightTrack(lane),site:null};
  });
  const before=new THREE.Vector3(),after=new THREE.Vector3(),v=new THREE.Vector3();
  const up=new THREE.Vector3(0,1,0);
  let terrain=null;
  function setTerrain(hf) {
    terrain=hf;
    for(const b of birds)b.site=null;
  }
  function update(t,reduced){
    for(let i=0;i<birds.length;i++){
      const b=birds[i], root=b.rig.group;
      if(reduced){
        if(!b.site && terrain) b.site=shelf(terrain.mesh,b.lane.perch);
        root.visible=!!b.site;
        if(!b.site) continue;
        root.quaternion.setFromUnitVectors(up,b.site.normal);
        root.rotateY(1.84+i*.71);
        root.position.copy(b.site.point).addScaledVector(b.site.normal,.119*root.scale.y);
        b.rig.pose(.04,-.1,0,1);
        continue;
      }
      root.visible=true;
      b.track(t,root.position);
      b.track(t-.10,before);
      b.track(t+.10,after);
      // Curvature in the horizontal plane determines which wing falls inside a turn.
      // Banking in proportion to velocity squared also makes a broad glide almost level.
      const vx=(after.x-before.x)*5, vz=(after.z-before.z)*5;
      const ax=(after.x-2*root.position.x+before.x)*100;
      const az=(after.z-2*root.position.z+before.z)*100;
      const speed=Math.hypot(vx,vz);
      const lateral=(vz*ax-vx*az)/speed;
      const roll=-Math.atan2(lateral,9.81);
      v.subVectors(after,before).normalize();
      const cycle=10.3+i*1.47;
      const phase=THREE.MathUtils.euclideanModulo(t+i*4.1,cycle);
      const burst=(1-THREE.MathUtils.smoothstep(phase,1.25,1.79))*THREE.MathUtils.smoothstep(phase,0,.30);
      const angle=t*tau*(2.45-i*.12)+i*2.17;
      const downstroke=Math.sin(angle+.16*Math.sin(angle));
      const wrist=Math.sin(angle-.78);
      const trim=.015*Math.sin(t*.91+i)+.023*burst*Math.cos(angle);
      root.position.y+=.037*burst*Math.cos(angle-.43);
      root.rotation.set(-Math.asin(v.y)+trim,Math.atan2(v.x,v.z),roll,'YXZ');
      b.rig.pose(.18+.024*Math.cos(t*.7+i)+burst*.64*downstroke,
        -.075+burst*.36*wrist,burst*(.055+.09*(1-wrist)),0,roll,trim+.018*Math.sin(t*.56+i));
    }
  }
  return {group,birds,update,setTerrain};
}

