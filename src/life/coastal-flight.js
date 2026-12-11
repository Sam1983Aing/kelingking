import * as THREE from 'three';
import { createSeaEagle } from './sea-eagle.js';

// East, north and height above sea level in metres. The three territories sit off the
// promontory, between the clifftop visitor and the head, above the beach, and out to sea.
const lanes = [
  { east:172, north:192, height:129, rx:34, rn:27, period:26.8, phase:.57, perch:[137,172] },
  { east:101, north:127, height:105, rx:53, rn:29, period:36.2, phase:2.46, perch:[135,124] },
  { east:13, north:94, height:107, rx:56, rn:38, period:40.1, phase:-.68, perch:[13,86] },
];
const tau = 2*Math.PI;

function positionAt(lane,t,p) {
  const a=(t-17)*tau/lane.period+lane.phase;
  const east=lane.east+lane.rx*Math.cos(a)+3.3*Math.cos(2*a+.37);
  const north=lane.north+lane.rn*Math.sin(a)+2.4*Math.sin(2*a+.77);
  return p.set(east,lane.height+3.6*Math.sin(a+.33)+1.1*Math.sin(2*a+.2),-north);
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

export function createCoastalFlight() {
  const group=new THREE.Group();
  group.name='Cliff flight';
  const birds=lanes.map((lane,i)=>{
    const rig=createSeaEagle(i===2);
    rig.group.name=i===2?'Immature sea eagle':'Adult sea eagle '+(i+1);
    rig.group.scale.setScalar([1,.93,.91][i]);
    rig.group.rotation.order='YXZ';
    group.add(rig.group);
    return {lane,rig,site:null};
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
        root.position.copy(b.site.point).addScaledVector(b.site.normal,.119);
        b.rig.pose(.04,-.1,0,1);
        continue;
      }
      root.visible=true;
      positionAt(b.lane,t,root.position);
      positionAt(b.lane,t-.03,before);
      positionAt(b.lane,t+.03,after);
      v.subVectors(after,before).normalize();
      root.rotation.set(-Math.asin(v.y),Math.atan2(v.x,v.z),.06*Math.sin(t*.28+i),'YXZ');
      const beat=Math.sin(t*tau*(2.12-.14*i)+i*1.7);
      const pulse=Math.max(0,Math.sin(t*tau/(9+i*1.3)+i*2.2))**12;
      b.rig.pose(.14+pulse*beat*.49,-.04+pulse*.16*Math.sin(t*tau*(2.12-.14*i)-.65+i*1.7));
    }
  }
  return {group,birds,update,setTerrain};
}

