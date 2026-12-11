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
    joints.push(joint);
    if (Math.abs(joint)===1 || Math.abs(joint)===2) wingData.push(wx,wz,radius);
    else wingData.push(point.x*.1,point.y*.1,point.z*.1);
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
  const fore=[[.55,1.45],[4.2,6.1],[11.65,12.9],[18.1,16.35],[21.45,16.75],[22.26,14.52],
    [21.62,10.85],[20.2,7.05],[18.35,3.35],[15.15,-.80],[12.1,-3.47],[6.2,-2.56],[.55,-1.25]];
  const hind=[[.55,.1],[5.4,2.1],[12.2,2.7],[16.2,.40],[17.25,-3.1],[15.9,-7.1],[13.5,-10.2],
    [10.25,-12.8],[6.60,-14.05],[3.70,-13.1],[2.17,-10.5],[.55,-3.6]];
  function camber(x,z,front) {
    const span=THREE.MathUtils.clamp(x/23,0,1);
    const sail=Math.sin(Math.PI*span);
    const chord=(z-(front?6.0:-5.0))/14;
    return sail*((front?1.42:1.13)-.86*chord*chord)+.036*z-.52*span*span;
  }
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
        const crown=camber(p.x,p.z,isFore);
        const dx=(camber(p.x+.05,p.z,isFore)-camber(p.x-.05,p.z,isFore))*10;
        const dz=(camber(p.x,p.z+.05,isFore)-camber(p.x,p.z-.05,isFore))*10;
        const n=v(-s*dx,1,-dz).normalize();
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
uniform float uIndividual, uContact;
${SUN_SHADOW_GLSL}
varying vec3 vWing,vWorld,vNormal,vColor;
varying float vKind;
float vein(vec2 p,vec2 a,vec2 b){
  vec2 v=b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
}
vec3 pigment(vec2 p,float r,bool fore,bool dorsal){
  float aa=max(length(fwidth(p)),.0025);
  float detail=1.-smoothstep(.012,.04,aa);
  vec2 cells=p*vec2(74.,61.);
  cells.x+=.5*mod(floor(cells.y),2.);
  float scale=fract(sin(dot(floor(cells),vec2(17.53,61.27)))*19284.7);
  float dust=(scale-.5)*.048*detail;
  float bloom=.5+.5*sin(12.2*p.x+3.8*p.y+uIndividual)*sin(5.1*p.x-13.4*p.y);
  vec3 yellow=dorsal?mix(vec3(.584,.478,.052),vec3(.651,.564,.099),uIndividual):
                     mix(vec3(.574,.530,.157),vec3(.652,.594,.218),uIndividual);
  yellow+=vec3(.033,.026,.007)*(bloom-.5)+dust;
  yellow*=.89+.11*smoothstep(.015,.37,length(p));
  if(dorsal) {
    // Melanin reaches the margin between the veins in the forewing's apical patch.
    float scallops=.026*sin(24.*p.y+.6)+.017*sin(49.*p.y+.4);
    float edge=fore?p.x+.23*p.y-.87+.038*uIndividual+scallops:r-.972+.009*sin(26.*p.y);
    float soot=smoothstep(-.014-aa,.011+aa,edge+dust*.12);
    vec3 charcoal=mix(vec3(.024,.022,.018),vec3(.066,.052,.035),.42*bloom+.38*smoothstep(.78,.99,r));
    yellow=mix(yellow,charcoal,soot);
    // A fine cream fringe catches light past the dark apical scales.
    yellow=mix(yellow,vec3(.545,.489,.249),.60*smoothstep(.976-aa*.3,1.+aa*.3,r));
  } else {
    // The two russet discal marks on the underside have pale centres.
    vec2 s1=(p-vec2(.426+.01*uIndividual,fore?.195:-.213))*vec2(1.,1.50);
    vec2 s2=(p-vec2(.523,fore?.242:-.264))*vec2(1.60,.96);
    float rings=min(abs(length(s1)-.016),abs(length(s2)-.010));
    yellow=mix(yellow,vec3(.242,.149,.055),.62*(1.-smoothstep(.003,.006+aa,rings))*(1.-smoothstep(.018,.06,aa)));
    float hem=fore?smoothstep(.81,1.05,p.x+.19*p.y):smoothstep(.84,1.,r);
    yellow*=1.-.09*hem;
  }
  vec2 cellA=fore?vec2(.43,.256):vec2(.337,-.084);
  vec2 cellB=fore?vec2(.42,.093):vec2(.283,-.249);
  float d=min(vein(p,vec2(.038,.018),cellA),vein(p,vec2(.065,-.026),cellB));
  d=min(d,vein(p,cellA,cellB));
  for(int j=0;j<4;j++){
    float f=float(j)/3.;
    vec2 origin=mix(cellB,cellA,f);
    vec2 end=fore?vec2(.585+.34*f,-.105+.76*f):vec2(.235+.48*f,-.572+.46*f);
    vec2 elbow=mix(origin,end,.49)+vec2(.012,.013);
    d=min(d,min(vein(p,origin,elbow),vein(p,elbow,end)));
  }
  float veinShade=(1.-smoothstep(.0013,.003+aa,d))*(1.-smoothstep(.018,.065,aa));
  yellow*=1.-(dorsal?.085:.115)*veinShade;
  return yellow;
}
void main(){
  bool front=gl_FrontFacing, wing=vKind>.5;
  vec3 n=normalize(front?vNormal:-vNormal);
  vec3 albedo=wing?pigment(vWing.xy,vWing.z,vKind<1.5,front):vColor;
  float nl=dot(uSunDir,n),shadow=bakedShadow(vWorld,0.0);
  vec3 irr=skyIrradiance(n)+uSunIrr*shadow*max(nl,0.);
  if(wing) {
    float translucent=.25+.18*smoothstep(.15,.82,vWing.x);
    irr+=translucent*(skyIrradiance(-n)+uSunIrr*shadow*max(-nl,0.));
  } else {
    float abdomen=1.-smoothstep(-.16,-.04,vWing.z);
    albedo*=1.-abdomen*.10*pow(.5+.5*cos(47.*vWing.z),6.);
    // The lower feet and belly take less skylight when the animal is resting against the leaf.
    float contact=uContact*(1.-smoothstep(0.,.31,vWing.y));
    irr*=1.-.33*contact;
    vec3 halfDir=normalize(uSunDir+normalize(cameraPosition-vWorld));
    albedo+=vec3(.044,.039,.026)*pow(max(0.,dot(n,halfDir)),22.)*shadow;
  }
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
    const uniforms={...plants.uniforms,...anchor.uniforms,uContact:{value:1},uAngles:{value:new THREE.Vector2()},
      uIndividual:{value:i}};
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

