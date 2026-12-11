import * as THREE from 'three';

// Only the occupied cut-leaf triangle is relit, using its original material, attributes and wind.
// Equal depth admits covered samples of the actual leaf. No decal offset is necessary.
const VARYINGS = /* glsl */ `
varying highp vec2 vAnimalPlane;
varying mediump vec3 vReceiverBary;
`;
const SHADOW = /* glsl */ `
uniform vec3 uBugOffset;
uniform float uBugContact;
uniform vec2 uBugHinge;
float bodyOcclusion(vec3 origin,vec3 ray,vec3 center,vec3 radii) {
  vec3 o=(origin-center)/radii,d=ray/radii;
  float along=max(0.,-dot(o,d)/dot(d,d));
  return (1.-smoothstep(.76,1.17,length(o+along*d)))*smoothstep(0.,.4,along);
}
float wingOcclusion(vec3 p,vec3 ray,float s,float angle,float height,bool fore) {
  vec3 root=vec3(s*.55,height,0.);
  float a=angle*s,cs=cos(a),sn=sin(a);
  vec3 n=vec3(-sn,cs,0.),delta=root-p;
  float den=dot(n,ray);
  if(abs(den)<.035)return 0.;
  float t=dot(n,delta)/den;
  if(t<=0.)return 0.;
  vec3 hit=p+t*ray-root;
  vec2 wingPoint=vec2(s*(cs*hit.x+sn*hit.y),hit.z);
  // Soft transmitted light below the basal wing. The shadow falls away before the leaf edge.
  vec2 axis=fore?vec2(.812,.584):vec2(.719,-.695);
  vec2 d=wingPoint-(fore?vec2(8.65,4.55):vec2(7.25,-4.7));
  float span=dot(d,axis)/(fore?13.0:10.4);
  float chord=dot(d,vec2(-axis.y,axis.x))/(fore?5.5:6.1);
  return .35*(1.-smoothstep(.76,1.06,length(vec2(span,chord))));
}
vec2 animalOcclusion(vec3 point) {
  // The live Jacobian maps the sun into the bent leaf. The material computes all other lighting.
  vec2 dx=dFdx(vAnimalPlane),dy=dFdy(vAnimalPlane);
  vec3 px=dFdx(point),py=dFdy(point);
  float det=dx.x*dy.y-dx.y*dy.x;
  if(abs(det)<1.e-15)return vec2(0.);
  vec3 across=normalize((px*dy.y-py*dx.y)*sign(det));
  vec3 along=normalize((py*dx.x-px*dy.x)*sign(det));
  vec3 up=normalize(cross(along,across));
  along=cross(across,up);
  vec3 sun=vec3(dot(uSunDir,across),dot(uSunDir,up),dot(uSunDir,along));
  vec3 p=vec3(vAnimalPlane.x,0.,vAnimalPlane.y)-uBugOffset;
  float direct=max(bodyOcclusion(p,sun,vec3(0.,3.1,-3.4),vec3(1.05,1.14,4.55)),
                   bodyOcclusion(p,sun,vec3(0.,3.6,1.25),vec3(1.48,1.39,2.95)));
  for(int k=0;k<2;k++){
    float s=float(k)*2.-1.;
    direct=max(direct,wingOcclusion(p,sun,s,uBugHinge.x,4.28,true));
    direct=max(direct,wingOcclusion(p,sun,s,uBugHinge.y,3.98,false));
  }
  float foot=50.;
  for(int j=-1;j<=1;j++){
    float k=float(j);
    foot=min(foot,length(vec2(abs(p.x)-(3.15+.40*abs(k)),p.z-(3.05*k+.30))));
  }
  float ao=(1.-smoothstep(.14,1.13,foot))*uBugContact;
  float edge=smoothstep(0.,.115,min(vReceiverBary.x,min(vReceiverBary.y,vReceiverBary.z)));
  direct*=smoothstep(.01,.12,sun.y)*edge*uBugContact*(1.-smoothstep(7.,13.,length(p.xz)));
  return vec2(clamp(direct,0.,.94),ao*edge);
}
`;

export function attachPerchShadows(butterflies,hf,plants) {
  if(!plants.near)return butterflies;
  const patches=[];
  const values=hf.plants.data;
  for(const bug of butterflies.insects){
    const {anchor}=bug,k=anchor.instance*8,id=values[k+5],variant=values[k+6];
    const original=plants.species[id].variants[variant].geometry;
    const source=plants.near.meshes[id][variant][0].parts[0].mesh.material;
    const hook='float trans = kind == 0.0 ? 0.0 : vCol.a;';
    if (!source.fragmentShader.includes(hook)) continue;
    const g=new THREE.InstancedBufferGeometry();
    // Same native integer formats, normalized flags, index winding and instance constants.
    const ids=[anchor.triangle[0],anchor.triangle[2],anchor.triangle[1]];
    for(const [key,attr] of Object.entries(original.attributes)){
      const n=attr.itemSize,raw=new attr.array.constructor(3*n);
      ids.forEach((id,i)=>raw.set(attr.array.subarray(id*n,id*n+n),i*n));
      g.setAttribute(key,new THREE.BufferAttribute(raw,n,attr.normalized));
    }
    const local=anchor.corners.map(p=>p.clone().sub(anchor.position).applyQuaternion(bug.restQuat.clone().invert()).multiplyScalar(1000));
    g.setAttribute('aAnimalPlane',new THREE.Float32BufferAttribute([0,2,1].flatMap(i=>[local[i].x,local[i].z]),2));
    g.setAttribute('aReceiverBary',new THREE.Float32BufferAttribute([1,0,0,0,1,0,0,0,1],3));
    g.setAttribute('iPosScale',new THREE.InstancedBufferAttribute(new Float32Array(values.subarray(k,k+4)),4));
    g.setAttribute('iYawTint',new THREE.InstancedBufferAttribute(new Float32Array([values[k+4],values[k+7]*2-1,0,1]),4));
    g.instanceCount=1;
    g.boundingSphere=new THREE.Sphere(anchor.position.clone(),.22);
    const uniforms={...source.uniforms,uBugOffset:{value:new THREE.Vector3()},uBugHinge:bug.uniforms.uAngles,uBugContact:{value:1}};
    const vertexShader='attribute vec2 aAnimalPlane;\nattribute vec3 aReceiverBary;\n'+VARYINGS+source.vertexShader.replace('vUv = uv;','vUv = uv; vAnimalPlane = aAnimalPlane; vReceiverBary = aReceiverBary;');
    const fragmentShader=VARYINGS+source.fragmentShader.replace('void main() {',SHADOW+'\nvoid main() {').replace(hook,`
      vec2 animal=animalOcclusion(P);
      if(max(animal.x,animal.y)<.002)discard;
      sunVis*=1.-animal.x;
      shade*=1.-animal.y*.64;
      ${hook}`);
    const mat=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,defines:{...source.defines},
      side:source.side,depthFunc:THREE.EqualDepth,depthWrite:false});
    const patch=new THREE.Mesh(g,mat);
    patch.name='Grass yellow shadow on naupaka '+(bug.index+1);
    patch.renderOrder=2;
    butterflies.group.add(patch);
    patches.push({bug,patch,uniforms,inverse:bug.restQuat.clone().invert()});
  }
  const advance=butterflies.update,dispose=butterflies.dispose;
  butterflies.update=(time,camera,reduced)=>{
    advance(time,camera,reduced);
    for(const {bug,patch,uniforms,inverse} of patches){
      const offset=uniforms.uBugOffset.value.copy(bug.mesh.position).sub(bug.anchor.position).applyQuaternion(inverse).multiplyScalar(1000);
      const weight=bug.uniforms.uContact.value*(1.-THREE.MathUtils.smoothstep(offset.length(),3.,25.));
      uniforms.uBugContact.value=weight;
      patch.visible=plants.group.visible && weight>.002 && (!camera||camera.position.distanceToSquared(bug.anchor.position)<64);
    }
  };
  butterflies.dispose=()=>{for(const {patch} of patches){patch.geometry.dispose();patch.material.dispose();}dispose();};
  butterflies.update(0,null,false);
  return butterflies;
}

