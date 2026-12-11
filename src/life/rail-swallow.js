import * as THREE from 'three';
import { createSwallow } from './swallow.js';

const UP = new THREE.Vector3(0,1,0);
const PERIOD = 14.5;
const ease = THREE.MathUtils.smoothstep;

// Fit to one actual face of the 20-sided sawn bamboo post. This repeats the top row of
// the trail vertex shader including its lean, taper and sloping cut.
function capPoint(matrix,random,angle) {
  const x=Math.cos(angle), z=Math.sin(angle);
  const radius=Math.hypot(matrix[0],matrix[1],matrix[2]);
  const length=Math.hypot(matrix[4],matrix[5],matrix[6]);
  const cut=.5+.47*radius/length*(Math.cos(random*91)*x+Math.sin(random*91)*z);
  return new THREE.Vector3(.9*x,cut,.9*z).applyMatrix4(new THREE.Matrix4().fromArray(matrix));
}

function choosePerch(posts) {
  if(!posts?.count) return null;
  const target=new THREE.Vector3(232.01,135.05,-221.60);
  let closest=Infinity, instance=0;
  for(let i=0;i<posts.count;i++){
    const m=posts.matrices.subarray(16*i,16*i+16);
    const center=new THREE.Vector3(m[12]+m[4]*.5,m[13]+m[5]*.5,m[14]+m[6]*.5);
    const d=center.distanceToSquared(target);
    if(d<closest){closest=d;instance=i;}
  }
  const mat=posts.matrices.subarray(16*instance,16*instance+16);
  const random=posts.rand[instance];
  const center=new THREE.Vector3(mat[12]+mat[4]*.5,mat[13]+mat[5]*.5,mat[14]+mat[6]*.5);
  const vx=capPoint(mat,random,0).sub(center),vz=capPoint(mat,random,Math.PI/2).sub(center);
  const normal=vz.clone().cross(vx).normalize();
  const airside=new THREE.Vector3(-1,0,.28).projectOnPlane(normal).normalize();
  let best=-Infinity, point, forward;
  for(let k=0;k<20;k++){
    const a=capPoint(mat,random,k*Math.PI/10),b=capPoint(mat,random,(k+1)*Math.PI/10);
    const along=b.clone().sub(a).normalize();
    const out=normal.clone().cross(along).normalize();
    const mid=a.lerp(b,.5);
    if(out.dot(mid.clone().sub(center))<0)out.negate();
    if(out.dot(airside)>best){
      best=out.dot(airside);point=mid.addScaledVector(out,-.00535);forward=out;
    }
  }
  const right=normal.clone().cross(forward).normalize();
  const rotation=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,normal,forward));
  return {instance, point, normal, forward, rotation};
}

function excursion(perch) {
  const f=perch.forward.clone().setY(0).normalize();
  const across=UP.clone().cross(f);
  // Return from the downslope side. The entire loop stays outside the line of the rails.
  const offsets=[[0,0,0],[.20,.20,0],[1.7,.95,.40],[7.2,2.0,1.65],[14,3.8,1.0],
    [19,6.2,-4.0],[16,9.0,-9.8],[9.0,8.2,-10.4],[3.2,7.3,-6.4],[1.1,3.6,-2.2],
    [-.21,1.10,-.74],[-.35,.54,-.22],[-.21,.23,-.045],[-.070,.07,-.008],[0,0,0]];
  return new THREE.CatmullRomCurve3(offsets.map(([along,h,side])=>perch.point.clone().addScaledVector(f,along).addScaledVector(across,side).addScaledVector(UP,h)),false,'centripetal');
}

export function createRailSwallow() {
  const rig=createSwallow(), group=rig.group;
  group.name='Pacific swallow on the upper steps';
  const tangent=new THREE.Vector3(), future=new THREE.Vector3(),right=new THREE.Vector3(),normal=new THREE.Vector3();
  const rotation=new THREE.Quaternion(),basis=new THREE.Matrix4();
  let perch=null,curve=null,previousDistance=Infinity,lastTime=null,launchTime=null,armed=false;
  const history=[];
  function reset(hf){
    perch=choosePerch(hf.trail?.inst.bambooPosts);
    curve=perch?excursion(perch):null;
    history.length=0;launchTime=lastTime=null;previousDistance=Infinity;armed=false;
    group.visible=!!perch;
  }
  function update(t,camera,reduced) {
    if(!perch) return;
    const distance=camera.position.distanceTo(perch.point);
    if(lastTime===null || t<lastTime || reduced){
      launchTime=reduced?null:history.findLast(start=>start<=t && t-start<=PERIOD)??null;
      armed=distance>3.1;
    } else if(t>lastTime) {
      if(launchTime!==null && t-launchTime>PERIOD){launchTime=null;armed=distance>3.1;}
      if(distance>3.1)armed=true;
      if(launchTime===null && armed && distance<=2.65 && previousDistance>2.65){
        launchTime=t;armed=false;history.push(t);
      }
    }
    previousDistance=distance;lastTime=t;
    const elapsed=reduced||launchTime===null?-1:t-launchTime;
    group.position.copy(perch.point);group.quaternion.copy(perch.rotation);
    if(elapsed<=.16 || elapsed>=PERIOD){
      rig.pose(reduced?0:t,0,0,elapsed<0?0:ease(elapsed,0,.16));
      return;
    }
    const u=(elapsed-.16)/(PERIOD-.16);
    // A brief push-off followed by almost constant airspeed, then a flare back to the lip.
    let distanceAlong=u-Math.sin(2*Math.PI*u)*.72/(2*Math.PI);
    // Settle to zero airspeed on touchdown. Inbound, the last arc flares upwind
    // over the rim so the bird faces its direction of travel when the feet extend.
    distanceAlong = 1 - (1-distanceAlong)*ease(1-u,0,.045);
    curve.getPointAt(distanceAlong,group.position);
    curve.getTangentAt(distanceAlong,tangent);
    curve.getTangentAt(Math.min(1,distanceAlong+.009),future);
    right.crossVectors(UP,tangent).normalize();
    normal.crossVectors(tangent,right).normalize();
    rotation.setFromRotationMatrix(basis.makeBasis(right,normal,tangent));
    const turn=right.dot(future);
    const airborne=ease(elapsed,.16,.42)*(1-ease(elapsed,PERIOD-.52,PERIOD));
    group.quaternion.slerp(rotation,airborne);
    group.rotateZ(airborne*THREE.MathUtils.clamp(turn*-2.5,-.62,.62));
    const beat=(1-.80*ease(u,.21,.30)*(1-ease(u,.60,.73)));
    rig.pose(t,airborne,beat,0);
  }
  return {group,rig,reset,update,get perch(){return perch;},get launchTime(){return launchTime;},get curve(){return curve;}};
}

