// Close-range strand deposits, lit by the scene's sun and sky. The ground
// silhouette, bathymetry, rockfall and collision meshes remain independent.
import * as THREE from 'three';
import { AERIAL_VERT_PACKED, AERIAL_FRAG_PACKED } from '../sky/atmosphere-glsl.js';
import { layoutStrandline } from './strandline-layout.js';
import { makeBeachFragments } from './strandline-shapes.js';

const sunPars = /* glsl */ `
uniform highp sampler2DShadow uCliffDepth;
uniform mat4 uCliffShadowMatrix;
uniform vec3 uSunDir;
float strandSun(vec3 p) {
  vec3 biased = p + vec3(0.0,0.043,0.0) + uSunDir*0.043;
  vec3 uvz = (uCliffShadowMatrix * vec4(biased,1.0)).xyz*0.5+0.5;
  if (any(lessThanEqual(uvz,vec3(0.0))) || any(greaterThanEqual(uvz,vec3(1.0)))) return 1.0;
  return texture(uCliffDepth,uvz);
}
`;

export function createStrandline(light, grade, cliff) {
  const group=new THREE.Group(), chunks=[];
  const uniforms={...light,...grade,
    uCliffDepth:{value:cliff.depth},uCliffShadowMatrix:{value:cliff.matrix}};
  const pieces=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.83,metalness:0,side:THREE.DoubleSide});
  pieces.onBeforeCompile = shader => {
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nvarying float vStrandSun;\n'+sunPars+AERIAL_VERT_PACKED)
      .replace('#include <project_vertex>','#include <project_vertex>\nvec3 pStrand=(modelMatrix*vec4(transformed,1.0)).xyz;\nvStrandSun=strandSun(pStrand);\naerialVertex(pStrand);');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nuniform float uLabel;\nvarying float vStrandSun;\n'+AERIAL_FRAG_PACKED)
      .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (uLabel > 0.5) discard;')
      .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace(
        'getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight );\ndirectLight.color*=vStrandSun;'))
      .replace('#include <tonemapping_fragment>','gl_FragColor.rgb=gl_FragColor.rgb*vAp.a+vAp.rgb;\n#include <tonemapping_fragment>');
  };
  const contact = new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:THREE.FrontSide,toneMapped:false,
    vertexShader: `
      attribute vec4 aShade;
      varying float vStrength;
      `+sunPars+`
      void main() {
        vec3 p=(modelMatrix*vec4(position,1.0)).xyz;
        vec3 ground=normalize(vec3(-aShade.z,1.0,aShade.w));
        float cosine=dot(ground,uSunDir);
        float light=strandSun(p);
        // Drop the shadow onto the local incline. Suppress the directional
        // part when the incident ray grazes or falls beneath the receiving bed.
        float direct=light*smoothstep(0.02,0.15,cosine);
        vec3 delta=-uSunDir*aShade.y/max(0.13,cosine/ground.y);
        p.xz+=delta.xz*direct;
        p.y+=dot(vec2(aShade.z,-aShade.w),delta.xz)*direct;
        p.y+=0.00025;
        vStrength=aShade.x*(0.32+0.68*direct);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
      }`,
    fragmentShader: `
      varying float vStrength;
      uniform float uLabel;
      void main() {if(uLabel>0.5)discard;gl_FragColor=vec4(0.13,0.105,0.08,vStrength);}`,
  });
  // Width contributes more than length for very thin reeds. Projecting this
  // extent lets the GPU skip shell hash once the deposit is subpixel.
  const extent = item => .65*Math.sqrt(item.length*item.width)+.35*item.length;
  function surviving(sizes, minimum) {
    let low=0, high=sizes.length;
    while(low<high) {
      const mid=(low+high)>>>1;
      if(sizes[mid]>=minimum)low=mid+1;
      else high=mid;
    }
    return low;
  }
  function update(hf,beach,runup) {
    for(const c of chunks){for(const mesh of c.node.children)mesh.geometry.dispose();group.remove(c.node);}
    chunks.length=0;
    const {items,floor}=layoutStrandline(hf,beach,runup);
    const parts=new Map();
    for(const p of items){const row=Math.floor(p.y/24);if(!parts.has(row))parts.set(row,[]);parts.get(row).push(p);}
    for(const list of parts.values()){
      list.sort((a,b)=>extent(b)-extent(a));
      const data=makeBeachFragments(list,floor);
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.BufferAttribute(data.position,3));
      g.setAttribute('color',new THREE.BufferAttribute(data.colour,3,true));
      g.setIndex(new THREE.BufferAttribute(data.index,1));g.computeVertexNormals();
      g.computeBoundingBox();
      const s=new THREE.BufferGeometry();
      s.setAttribute('position',new THREE.BufferAttribute(data.shadePosition,3));
      s.setAttribute('aShade',new THREE.BufferAttribute(data.shadeProfile,4));
      s.setIndex(new THREE.BufferAttribute(data.shadeIndex,1));s.computeBoundingSphere();
      s.boundingSphere.radius+=1;
      const mesh=new THREE.Mesh(g,pieces), shade=new THREE.Mesh(s,contact);
      shade.renderOrder=-1;
      mesh.raycast=shade.raycast=()=>{};
      const node=new THREE.Group();node.add(mesh,shade);group.add(node);
      chunks.push({node,mesh,shade,bounds:g.boundingBox.clone(),sizes:list.map(extent),
        pieceEnds:data.pieceEnds,shadeEnds:data.shadeEnds});
    }
  }
  // Beyond this distance the small pieces cover less than a screen pixel in
  // width. Coarser limestone in the parent rockfall remains visible above.
  function cull(camera, height=788) {
    const focalPixels=.5*height/Math.tan(camera.fov*Math.PI/360);
    for(const c of chunks) {
      const metersPerPixel=c.bounds.distanceToPoint(camera.position)/focalPixels;
      c.node.visible=metersPerPixel<.112;
      if(!c.node.visible)continue;
      const pieceCount=surviving(c.sizes,.62*metersPerPixel);
      const shadeCount=surviving(c.sizes,1.15*metersPerPixel);
      const pieceIndices=c.pieceEnds[pieceCount-1]??0;
      const shadeIndices=c.shadeEnds[shadeCount-1]??0;
      c.mesh.geometry.setDrawRange(0,pieceIndices);
      c.shade.geometry.setDrawRange(0,shadeIndices);
      c.mesh.visible=pieceIndices>0;
      c.shade.visible=shadeIndices>0;
    }
  }
  return {group,update,cull};
}
