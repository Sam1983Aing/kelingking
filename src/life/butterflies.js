import * as THREE from 'three';
import { findPerch, LEAF_FRAME_GLSL } from './leaf-anchors.js';
import { SUN_SHADOW_GLSL } from '../terrain/sun-shadow.js';
import { SKY_PARS } from '../sky/atmosphere-glsl.js';

const v = (x=0, y=0, z=0) => new THREE.Vector3(x,y,z);
const up = v(0,1,0);
const smooth = THREE.MathUtils.smoothstep;
const feet = [-1,1].flatMap(sign => [-1,0,1].map(i => v(sign*(3.15+0.40*Math.abs(i)), 0, 3.05*i+0.3).multiplyScalar(0.001)));

// One mesh and one draw per insect. Coordinates used to form the anatomy below are millimetres.
// The joint attribute assigns each wing to its own hinge through the thorax.
function buildGrassYellow() {
  const positions = [], normals = [], colors = [], joints = [], wingData = [], index = [];
  function vertex(point, n, col, joint=0, wx=0, wz=0, radius=0) {
    positions.push(point.x*0.001,point.y*0.001,point.z*0.001);
    normals.push(n.x,n.y,n.z); colors.push(col.r,col.g,col.b);
    joints.push(joint); wingData.push(wx,wz,radius);
    return joints.length-1;
  }
  function lobe(c, radius, color, segments=12, rings=7) {
    const start=joints.length, col=new THREE.Color(color);
    for(let i=0; i<=rings; i++) {
      const lat=Math.PI*i/rings, cy=Math.cos(lat), h=Math.sin(lat);
      for(let j=0; j<=segments; j++) {
        const angle=2*Math.PI*j/segments;
        const unit=v(h*Math.cos(angle),cy,h*Math.sin(angle));
        vertex(unit.clone().multiply(radius).add(c),unit.clone().divide(radius).normalize(),col);
        if(i && j) {
          const a=start+(i-1)*(segments+1)+j-1, b=a+segments+1;
          index.push(a,a+1,b,a+1,b+1,b);
        }
      }
    }
  }
  function twig(points, radii, color, joint=0) {
    const sides=5, col=new THREE.Color(color), start=joints.length;
    for(let i=0;i<points.length;i++){
      const t=v().subVectors(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]).normalize();
      const x=v().crossVectors(Math.abs(t.y)<.92 ? up : v(0,0,1),t).normalize();
      const y=v().crossVectors(t,x);
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides, n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a));
        vertex(points[i].clone().addScaledVector(n,radii[i]),n,col,joint);
        if(i){
          const p=start+(i-1)*sides+j, q=start+(i-1)*sides+(j+1)%sides;
          index.push(p,q,p+sides,q,q+sides,p+sides);
        }
      }
    }
  }
  lobe(v(0,2.93,-3.6),v(.95,1.12,4.52),0x777649);
  lobe(v(0,3.68,.75),v(1.43,1.37,2.46),0x4e4a27);
  lobe(v(0,3.73,3.44),v(1.29,1.17,1.22),0x55502c);
  for(const s of [-1,1]){
    lobe(v(s*.98,3.85,3.72),v(.54,.76,.56),0x383b2b,10,6);
    const tip=v(s*3.12,8.59,9.0);
    twig([v(s*.47,4.45,3.93),v(s*1.1,6.05,5.64),v(s*2.2,7.83,7.62),tip],[.15,.11,.12,.17],0x48432b);
    lobe(tip,v(.21,.31,.34),0x695f38,7,4);
    for(let i=-1;i<=1;i++){
      const toe=feet[(s<0?0:3)+i+1].clone().multiplyScalar(1000);
      twig([v(s*.63,2.88,.55+i*.72),v(s*1.82,2.84,1.22+i*1.12),
        v(s*2.71,.49,toe.z-.48), toe.clone().add(v(0,.13,-.18)),toe],
        [.18,.16,.11,.10,.03],0x6a6442,3);
    }
  }

  // The outlines meet at the wing root. The hindwing sits behind and below the forewing.
  const fore=[[.55,1.45],[3.9,5.8],[11.4,12.2],[18.3,16.4],[21.4,16.65],[22.3,14.2],
    [21.5,10.2],[19.2,4.4],[15.9,-.7],[12.4,-3.9],[6.8,-2.8],[.55,-1.25]];
  const hind=[[.55,.1],[5.4,2.1],[12.2,2.7],[16.6,.45],[17.3,-3.3],[15.0,-8.5],
    [10.2,-12.6],[5.94,-14.1],[3.08,-12.9],[1.85,-9.6],[.55,-3.6]];
  for(const s of [-1,1]) for(const isFore of [true,false]){
    const outline=isFore?fore:hind;
    const shape=new THREE.CatmullRomCurve3(outline.map(([x,z])=>v(x,0,z)),true);
    const center=isFore?v(10.1,0,4.2):v(8.5,0,-5.2);
    const ringCount=5, sides=42, joint=s*(isFore?1:2), col=new THREE.Color(1,1,1);
    const topo=joints.length, baseY=isFore?4.28:3.98;
    for(let layer=0;layer<=ringCount;layer++){
      const r=layer/ringCount;
      for(let k=0;k<sides;k++){
        const p=center.clone().lerp(shape.getPoint(k/sides),r);
        const crown=1.05*Math.sin(Math.PI*p.x/23)*(1-.46*r)-.030*p.z;
        const n=v(-s*.11*Math.cos(Math.PI*p.x/23),1,.03).normalize();
        vertex(v(s*p.x,baseY+crown,p.z),n,col,joint,p.x/23,p.z/23,r);
        if(layer){
          const a=topo+(layer-1)*sides+k,b=topo+(layer-1)*sides+(k+1)%sides;
          if(s>0)index.push(a,a+sides,b,b,a+sides,b+sides);
          else index.push(a,b,a+sides,b,b+sides,a+sides);
        }
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  for(const [key,values,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],['aJoint',joints,1],['aWing',wingData,3]])
    geometry.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
  geometry.setIndex(index);
  // Allow for the movement of the living leaf outside the resting mesh.
  geometry.boundingSphere=new THREE.Sphere(v(),.20);
  return geometry;
}

const vertexShader=/* glsl */ `
${LEAF_FRAME_GLSL}
attribute float aJoint;
attribute vec3 aWing;
uniform vec2 uAngles;
varying vec3 vWing, vWorld, vNormal, vColor;
varying float vKind;
void main() {
  vec3 p=position, n=normal;
  bool leg=aJoint>2.5;
  if(leg){
    // The distal joints draw in under the abdomen as contact releases.
    float tuck=(1.0-uContact)*clamp((0.003-p.y)/0.003,0.,1.);
    p+=vec3(-p.x*.46,0.0022,-0.00065-p.z*.24)*tuck;
  } else if(abs(aJoint)>.5) {
    float fore=1.0-step(1.5,abs(aJoint));
    float a=sign(aJoint)*mix(uAngles.y,uAngles.x,fore);
    vec3 root=vec3(sign(aJoint)*0.00055,mix(0.00398,0.00428,fore),0.);
    vec2 axis=p.xy-root.xy;
    mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
    p.xy=root.xy+turn*axis;
    n.xy=turn*n.xy;
  }
  vec3 world=(modelMatrix*vec4(p,1.)).xyz, nw=normalize(mat3(modelMatrix)*n);
  followLeaf(world,nw);
  vWorld=world;vNormal=nw;vColor=color;vKind=leg?0.:abs(aJoint);vWing=aWing;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;
const fragmentShader=/* glsl */ `
${SKY_PARS}
uniform vec3 uExtent;
${SUN_SHADOW_GLSL}
varying vec3 vWing,vWorld,vNormal,vColor;
varying float vKind;
float vein(vec2 p,vec2 a,vec2 b){
  vec2 v=b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
}
vec3 pigment(vec2 p,float r,bool fore,bool dorsal){
  float aa=max(length(fwidth(p)),.0025);
  float speck=fract(sin(dot(floor(p*173.),vec2(17.53,61.27)))*19284.7);
  float grain=(speck-.5)*.035*(1.-smoothstep(.003,.012,aa));
  vec3 yellow=dorsal?vec3(.63,.51,.046):vec3(.60,.54,.135);
  yellow+=vec3(.03,.027,.023)*(sin(7.*p.x+1.2)*.5+.5)+grain;
  if(dorsal) {
    // Two scallops in the inner margin of the common grass yellow's dark forewing apex.
    float edge=fore?p.x+.26*p.y-.90+.041*sin(23.*p.y+1.1)+.019*sin(43.*p.y):r-.962;
    if(fore)edge=max(edge,r-.989);
    yellow=mix(yellow,vec3(.031,.027,.019),smoothstep(-aa,aa,edge));
  } else {
    float spot=length((p-vec2(.44,fore?.17:-.22))*vec2(1.,1.5));
    float small=length((p-vec2(.62,fore?.22:-.28))*vec2(1.6,1.));
    yellow=mix(yellow,vec3(.20,.163,.065),.63*(1.-smoothstep(.008-aa,.011+aa,min(spot,small))));
    yellow*=1.-.19*smoothstep(.91,1.,r);
  }
  vec2 fork=fore?vec2(.41,.20):vec2(.32,-.21);
  float d=vein(p,vec2(.038,.018),fork);
  for(int j=0;j<5;j++){
    float f=float(j)*.25;
    vec2 end=fore?vec2(.61+.35*f,-.105+.82*f):vec2(.23+.50*f,-.562+.46*f);
    d=min(d,vein(p,mix(fork,vec2(.1,0.),.48*abs(2.*f-1.)),end));
  }
  yellow*=1.-.16*(1.-smoothstep(.002,.004+aa,d))*(1.-smoothstep(.025,.09,aa));
  return yellow;
}
void main(){
  bool front=gl_FrontFacing, wing=vKind>.5;
  vec3 n=normalize(front?vNormal:-vNormal);
  vec3 albedo=wing?pigment(vWing.xy,vWing.z,vKind<1.5,front):vColor;
  float nl=dot(uSunDir,n),shadow=bakedShadow(vWorld,0.0);
  vec3 irr=skyIrradiance(n)+uSunIrr*shadow*max(nl,0.);
  if(wing)irr+=.23*(skyIrradiance(-n)+uSunIrr*shadow*max(-nl,0.));
  gl_FragColor=vec4(albedo*irr*.31831,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const sites=[
  {target:v(218.1,92,-178.2), yaw:-.60, rest:5.7, flight:4.1, shift:.35},
  {target:v(178,93.4,-132), yaw:1.67, rest:6.1, flight:4.45, shift:1.2}
];

// A short, asymmetric loop above the sun-facing leaves. Departure and approach share
// a tangent at the perch. Easing the first and last instants settles the feet without a cut.
function makeFlight(yaw,index) {
  const pts=[[0,0,0],[.018,.12,.07],[.07,.24,.20],[.03,.39,.37],
    [-.12,.47,.54],[-.27,.58,.58],[-.43,.44,.43],[-.46,.40,.22],
    [-.34,.32,.04],[-.18,.17,-.07],[-.045,.044,-.032],[0,0,0]];
  return new THREE.CatmullRomCurve3(pts.map(([x,y,z])=>v(x*(index?.85:1),y,z).applyAxisAngle(up,yaw)));
}

export function createButterflies(hf,plants) {
  const group=new THREE.Group();
  group.name='Trail grass yellows';
  const insects=[],geometry=buildGrassYellow();
  for(let i=0;i<sites.length;i++){
    const site=sites[i], anchor=findPerch(hf,plants,site.target);
    if(!anchor)continue;
    const uniforms={...plants.uniforms,...anchor.uniforms,uContact:{value:1},uAngles:{value:new THREE.Vector2()}};
    const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,vertexColors:true,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name='Common grass yellow '+(i+1);
    group.add(mesh);
    const forward=v(Math.sin(site.yaw),0,Math.cos(site.yaw)).projectOnPlane(anchor.normal).normalize();
    const right=v().crossVectors(anchor.normal,forward).normalize();
    const restQuat=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,anchor.normal,forward));
    insects.push({mesh,anchor,site,uniforms,restQuat,flight:makeFlight(site.yaw,i),index:i,state:'perched'});
  }
  const p=v(),tangent=v(),next=v(),right=v(),orthogonal=v(),matrix=new THREE.Matrix4(),q=new THREE.Quaternion();
  function update(time,camera,reducedMotion=false){
    for(const b of insects){
      const {site,mesh,uniforms}=b;
      const period=site.rest+site.flight;
      const clock=reducedMotion?0:THREE.MathUtils.euclideanModulo(time+site.shift,period);
      const flight=THREE.MathUtils.clamp((clock-site.rest)/site.flight,0,1);
      const air=smooth(flight,0,.115)*(1-smooth(flight,.82,1));
      const u=flight*flight*(3-2*flight);
      b.state=flight===0?'perched':flight<.14?'takeoff':flight<.74?'cruise':'approach';
      b.flight.getPointAt(u,p);
      mesh.position.copy(b.anchor.position).add(p);
      mesh.quaternion.copy(b.restQuat);
      if(air>0){
        b.flight.getTangentAt(u,tangent);
        b.flight.getTangentAt(Math.min(1,u+.006),next);
        // Tilt into turns. Keep the body closer to level than the climbing flight path.
        const turn=tangent.z*next.x-tangent.x*next.z;
        tangent.y*=.33;tangent.normalize();
        right.crossVectors(up,tangent).normalize();orthogonal.crossVectors(tangent,right);
        q.setFromRotationMatrix(matrix.makeBasis(right,orthogonal,tangent));
        mesh.quaternion.slerp(q,air);
        mesh.rotateZ(-THREE.MathUtils.clamp(turn*4,-.40,.40)*air);
      }
      const phase=2*Math.PI*(time*(8.25+.87*b.index)+.15*Math.sin(2.1*time+b.index));
      const bask=Math.pow(.5+.5*Math.sin(1.08*time+b.index*1.7),5);
      const rest=reducedMotion?.63:1.30-.66*bask+.025*Math.sin(time*1.9);
      const fore=.54+.68*Math.sin(phase), hind=.56+.58*Math.sin(phase-.34);
      uniforms.uAngles.value.set(THREE.MathUtils.lerp(rest,fore,air),THREE.MathUtils.lerp(rest*.96,hind,air));
      uniforms.uContact.value=1-air;
      // A 45 mm wingspan falls below a tenth of a pixel before this cutoff at a normal lens.
      mesh.visible=!camera || camera.position.distanceToSquared(mesh.position) <
        (280/Math.max(.07,Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))))**2;
    }
  }
  update(0,null,false);
  return {group,insects,update,footContacts:feet,dispose(){
    geometry.dispose();
    for(const b of insects)b.mesh.material.dispose();
  }};
}

