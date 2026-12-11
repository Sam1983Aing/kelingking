import * as THREE from 'three';
import { STRIDE } from '../veg/scatter.js';
import { WIND_GLSL } from '../veg/foliage-glsl.js';

const vec = () => new THREE.Vector3();

// Choose the exposed part of an existing naupaka crown nearest the desired trail site.
export function findPerch(hf, plants, target) {
  const speciesId = plants.species.findIndex(s => s?.id === 'scaevola');
  if (speciesId < 0 || !hf?.plants?.count) return null;
  const instances = hf.plants.data;
  const species = plants.species[speciesId];
  let closest = -1, bestDistance = 64;
  for (let k = 0; k < instances.length; k += STRIDE) {
    if (instances[k + 5] !== speciesId) continue;
    const height = species.variants[instances[k + 6]].info.height * instances[k + 3];
    const distance = (instances[k] - target.x) ** 2 + (instances[k + 2] - target.z) ** 2
      + 0.22 * (instances[k + 1] + height - target.y) ** 2;
    if (distance < bestDistance) { closest = k; bestDistance = distance; }
  }
  if (closest < 0) return null;

  const k = closest, variant = species.variants[instances[k + 6]];
  const scale = instances[k + 3], yaw = instances[k + 4];
  const origin = vec().fromArray(instances, k);
  const rotation = new THREE.Matrix4().makeRotationY(yaw);
  const { position, aLeaf, aWind, normal } = variant.geometry.attributes;
  const index = variant.geometry.index.array;
  const a = vec(), b = vec(), c = vec(), edge = vec(), normalFace = vec(), center = vec();
  let bestScore = -Infinity, winner;
  for (let i = 0; i < index.length; i += 3) {
    // The plant stores upper-surface shading normals opposite its double-sided index winding.
    const ia = index[i], ib = index[i + 2], ic = index[i + 1];
    if (Math.round(aLeaf.getX(ia) * 255) !== 3) continue; // The leaf is cut to its outline.
    a.fromBufferAttribute(position, ia); b.fromBufferAttribute(position, ib); c.fromBufferAttribute(position, ic);
    normalFace.crossVectors(edge.subVectors(b, a), center.subVectors(c, a));
    const twiceArea = normalFace.length();
    if (twiceArea < 1e-6 || normalFace.y / twiceArea < 0.42) continue;
    const lengths = [b.distanceTo(c), a.distanceTo(c), a.distanceTo(b)];
    const perimeter = lengths[0] + lengths[1] + lengths[2];
    const radius = twiceArea / perimeter * scale;
    if (radius < 0.008) continue; // All six tarsi fit inside this one triangle.
    center.copy(a).multiplyScalar(lengths[0]).addScaledVector(b, lengths[1])
      .addScaledVector(c, lengths[2]).divideScalar(perimeter);
    const score = center.y / variant.info.height + radius * 4 + aLeaf.getY(ia) * 0.07;
    if (score > bestScore) {
      bestScore = score;
      winner = { ids: [ia, ib, ic], weights: lengths.map(l => l / perimeter), radius };
    }
  }
  if (!winner) return null;
  const positions = winner.ids.map(i => vec().fromBufferAttribute(position, i));
  const normals = winner.ids.map(i => vec().fromBufferAttribute(normal, i));
  const flutter = winner.ids.map(i => new THREE.Vector4().fromBufferAttribute(aWind, i));
  const corners = positions.map(p => p.clone().applyMatrix4(rotation).multiplyScalar(scale).add(origin));
  const across = vec().subVectors(corners[1], corners[0]).normalize();
  const up = vec().crossVectors(across, edge.subVectors(corners[2], corners[0])).normalize();
  const along = vec().crossVectors(across, up);
  const basis = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeBasis(across, up, along));
  const positionWorld = vec();
  corners.forEach((p, i) => positionWorld.addScaledVector(p, winner.weights[i]));
  const wind = variant.info.wind;
  return {
    position: positionWorld, normal: up, corners, radius: winner.radius, instance: k / STRIDE,
    triangle: winner.ids, weights: winner.weights,
    uniforms: {
      uLeafPosition: { value: positions }, uLeafNormal: { value: normals }, uFlutter: { value: flutter },
      uLeafRoot: { value: new THREE.Vector4(origin.x, origin.y, origin.z, scale) },
      uLeafYaw: { value: yaw }, uPlantHeight: { value: variant.info.height },
      uWindShape: { value: new THREE.Vector4(wind.freq, wind.stiff, wind.branchAmp, wind.branchFreq) },
      uLeafFreqAmp: { value: new THREE.Vector2(wind.leafFreq, wind.leafAmp) },
      uLeafWeights: { value: vec().fromArray(winner.weights) },
      uRestInverse: { value: basis.transpose() }, uAnchor: { value: positionWorld }
    }
  };
}

// Evaluate the same three vertices as the visible leaf on the same GPU. Its barycentric
// incenter fixes the six feet inside the face as the wind rotates and translates it.
export const LEAF_FRAME_GLSL = /* glsl */ `
${WIND_GLSL}
uniform vec3 uLeafPosition[3], uLeafNormal[3], uLeafWeights, uAnchor;
uniform vec4 uFlutter[3], uLeafRoot, uWindShape;
uniform vec2 uLeafFreqAmp;
uniform float uLeafYaw, uPlantHeight, uContact;
uniform mat3 uRestInverse;
vec3 leafRotation(vec3 v) {
  float c=cos(uLeafYaw), s=sin(uLeafYaw);
  return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);
}
vec3 leafVertex(int i,float seed,float push,float bend) {
  float s=uLeafRoot.w, H=uPlantHeight*s, t=uWindTime;
  vec3 P=leafRotation(uLeafPosition[i]*s);
  vec4 w=uFlutter[i];
  float hf=clamp(P.y/max(H,0.05),0.0,1.6);
  vec2 lean=uWind.xy*bend*hf*hf*H;
  P.xz+=lean; P.y-=dot(lean,lean)/max(H,0.05)*0.5;
  float bp=w.y*6.2832+seed*3.0;
  float bs=sin(t*uWindShape.w*(0.85+0.3*w.y)+bp)*(0.25+push);
  vec3 bdir=normalize(vec3(uWind.x+0.6*cos(bp),0.35*sin(bp*1.7),uWind.y+0.6*sin(bp)));
  P+=bdir*w.x*bs*uWindShape.z*s;
  float lf=sin(t*uLeafFreqAmp.x*(0.8+0.4*w.w)+w.w*6.2832+bp);
  return uLeafRoot.xyz+P+leafRotation(uLeafNormal[i])*w.z*lf*uLeafFreqAmp.y*(0.2+push*1.3)*s;
}
void followLeaf(inout vec3 world, inout vec3 normalWorld) {
  if(uContact<0.0001) return;
  float seed=fract(sin(dot(uLeafRoot.xz,vec2(12.9898,78.233)))*43758.5453);
  float push=windPush(uLeafRoot.xz), t=uWindTime;
  float sway=sin(t*uWindShape.x+seed*6.2832)*0.6+sin(t*uWindShape.x*2.13+seed*17.0)*0.25;
  float bend=push*uWindShape.y*(0.7+0.5*sway);
  vec3 a=leafVertex(0,seed,push,bend),b=leafVertex(1,seed,push,bend),c=leafVertex(2,seed,push,bend);
  vec3 across=normalize(b-a), up=normalize(cross(across,c-a));
  mat3 rotation=mat3(across,up,cross(across,up))*uRestInverse;
  vec3 landed=a*uLeafWeights.x+b*uLeafWeights.y+c*uLeafWeights.z;
  world=mix(world,landed+rotation*(world-uAnchor),uContact);
  normalWorld=normalize(mix(normalWorld,rotation*normalWorld,uContact));
}
`;

