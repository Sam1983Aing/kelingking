import * as THREE from 'three';
import { AERIAL_FRAG_PACKED, AERIAL_VERT_PACKED } from '../sky/atmosphere-glsl.js';

// Each texel holds a low canopy normal, its occlusion and a clearing mask.
// World-space filtering resolves individual crowns above the plateau and
// naturally averages them into the colour of distant ridges.
function canopyTexture() {
  const n = 256, metres = 160, data = new Uint8Array(n * n * 4);
  const height = new Float32Array(n * n), leaf = new Float32Array(n * n), ground = new Float32Array(n * n);
  let state = 71261;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const valueField = (side) => {
    const v = Float32Array.from({ length: side * side }, random);
    const at = (x, y) => v[(y % side) * side + (x % side)];
    return (x, y) => {
      x = x / n * side;
      y = y / n * side;
      const i = Math.floor(x), j = Math.floor(y);
      let u = x - i, w = y - j;
      u = u * u * (3 - 2 * u);
      w = w * w * (3 - 2 * w);
      const a = at(i, j) * (1 - u) + at(i + 1, j) * u, b = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
      return a * (1 - w) + b * w;
    };
  };
  const woods = valueField(8), thickets = valueField(27);
  const wrapping = (v) => ((v % n) + n) % n;
  const index = (x, y) => wrapping(y) * n + wrapping(x);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const k = y * n + x;
      ground[k] = .69 * woods(x, y) + .31 * thickets(x, y);
      height[k] = .2 + random() * .45;
      leaf[k] = .06 + .22 * random();
    }
  }
  const cells = 40, step = n / cells;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const x = (i + random()) * step, y = (j + random()) * step;
      const density = ground[index(Math.floor(x), Math.floor(y))];
      if (random() > .43 + density * .9) continue;
      const r = (1.68 + random() * 1.85) * (n / metres), breadth = .74 + random() * .54;
      const tallest = (1.7 + 2.8 * random()) * (.65 + density * .65);
      const tint = .4 + random() * .52;
      for (let py = Math.floor(y - r * breadth); py <= Math.ceil(y + r * breadth); py++) {
        for (let px = Math.floor(x - r); px <= Math.ceil(x + r); px++) {
          const d = ((px - x) / r) ** 2 + ((py - y) / (r * breadth)) ** 2;
          if (d >= 1) continue;
          const k = index(px, py), h = tallest * Math.sqrt(1 - d) * (.87 + random() * .21);
          if (h > height[k]) {
            height[k] = h;
            leaf[k] = tint + random() * .15;
          }
        }
      }
    }
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const k = y * n + x, gx = (height[index(x - 1, y)] - height[index(x + 1, y)]) * n / (2 * metres);
      const gy = (height[index(x, y - 1)] - height[index(x, y + 1)]) * n / (2 * metres);
      const norm = Math.hypot(gx, 1, gy);
      data[k * 4] = Math.round((.5 + .5 * gx / norm) * 255);
      data[k * 4 + 1] = Math.round((.5 + .5 * gy / norm) * 255);
      data[k * 4 + 2] = Math.min(255, Math.round(255 * leaf[k]));
      data[k * 4 + 3] = Math.min(255, Math.max(0, Math.round(255 * ground[k])));
    }
  }
  const texture = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function createFarLandMaterial(atmosphere, grade, terrainUniforms, coverUniforms) {
  const material = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  const canopy = canopyTexture();
  const hasSurface = { value: 0 };
  material.onBeforeRender = () => {
    hasSurface.value = terrainUniforms.uSurfColor.value ? 1 : 0;
  };
  material.addEventListener('dispose', () => canopy.dispose());
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmosphere, grade, coverUniforms, {
      uFarCanopy: { value: canopy },
      uFarHasSurface: hasSurface,
      uFarSurfaces: terrainUniforms.uSurfColor,
      uFarRockGain: { value: terrainUniforms.uGain.value[0] },
      uFarGrassGain: { value: terrainUniforms.uGain.value[4] },
    });
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vFarPos; varying vec3 vFarNormal;\n' + AERIAL_VERT_PACKED,
    )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFarPos=(modelMatrix*vec4(transformed,1.0)).xyz; vFarNormal=normalize(mat3(modelMatrix)*normal);',
      )
      .replace('#include <project_vertex>', '#include <project_vertex>\naerialVertex(vFarPos);');
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vFarPos; varying vec3 vFarNormal; uniform sampler2D uFarCanopy; uniform float uFarHasSurface; uniform highp sampler2DArray uFarSurfaces; uniform vec3 uFarRockGain; uniform vec3 uFarGrassGain; uniform vec4 uFarBelt; uniform sampler2D uFarShade; uniform vec3 uSunDir; uniform float uLabel;\n' +
        AERIAL_FRAG_PACKED,
    )
      .replace(
        '#include <color_fragment>',
        `
        vec2 g=vec2(vFarPos.x,-vFarPos.z);
        vec2 twist=vec2(sin(g.y*.009+g.x*.005),sin(g.x*.012-g.y*.004))*5.;
        vec4 crown=texture2D(uFarCanopy,(g+twist)/160.);
        float macro=texture2D(uFarCanopy,vec2(.82*g.x+.57*g.y,-.57*g.x+.82*g.y)/367.).a;
        vec3 N=normalize(vFarNormal);
        float vegetation=smoothstep(.64,.88,N.y)*smoothstep(4.,16.,vFarPos.y);
        vec3 meadow=mix(vec3(.065,.081,.029),vec3(.12,.145,.062),macro);
        vec3 forest=mix(vec3(.020,.041,.037),vec3(.092,.118,.081),crown.b);
        float cover=smoothstep(.2,.63,crown.b+.18*(macro-.5));
        vec3 green=mix(meadow,forest,cover);
        vec3 rock=vec3(.16,.15,.13);
        if(vegetation<.995 && uFarHasSurface>.5){
          // Blend two vertical projections. No face direction stretches a
          // strip of horizontal texels down the entire eroded limestone wall.
          vec2 wallX=vec2(g.x,vFarPos.y), wallY=vec2(g.y,vFarPos.y);
          float faceMix=abs(N.x)/(abs(N.x)+abs(N.z)+.0001);
          vec3 scanX=texture(uFarSurfaces,vec3(wallX/24.,0.)).rgb;
          vec3 scanY=texture(uFarSurfaces,vec3(wallY/24.+.31,0.)).rgb;
          vec3 stone=mix(scanX,scanY,faceMix)*uFarRockGain;
          vec2 broad=vec2(g.x*.73+g.y*.68,vFarPos.y);
          vec3 mottling=texture(uFarSurfaces,vec3(broad*vec2(.014,.022)+.31,0.)).rgb*uFarRockGain;
          float beds=sin(vFarPos.y*.28+g.y*.012+g.x*.009+4.*mottling.g);
          rock=mix(stone,mottling,.24)*(.87+.055*beds);
        }
        float crownLight=smoothstep(.17,.68,.52*crown.b+.34*crown.a+.26*(macro-.5));
        float outside=max(abs(g.x-uFarBelt.x),abs(g.y-uFarBelt.y))-uFarBelt.z;
        float belt=uFarBelt.w>0.?1.-smoothstep(65.,uFarBelt.w,outside):0.;
        float nativeShade=0.;
        if(belt*vegetation>.001){
          vec2 shadeUV=(g-uFarBelt.xy)/(2.*(uFarBelt.z+uFarBelt.w))+.5;
          nativeShade=texture2D(uFarShade,shadeUV).r;
          vec3 grass=meadow;
          if(uFarHasSurface>.5)grass=texture(uFarSurfaces,vec3(g/12.,4.)).rgb*uFarGrassGain;
          float value=dot(grass,vec3(.30,.55,.15));
          grass=mix(grass,vec3(.98,1.04,.80)*value,.5);
          grass=mix(grass,vec3(.72,.70,.60)*value,nativeShade);
          green=mix(green,grass,belt);
        }
        diffuseColor.rgb=mix(rock,green,vegetation);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 bend=(crown.rg*2.-1.)*vegetation*cover*.86*(1.-belt);
        vec3 perturbed=normalize(N+vec3(bend.x,-.25*dot(bend,bend),-bend.y));
        normal=normalize(mat3(viewMatrix)*perturbed);`,
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        reflectedLight.directDiffuse *= mix(1.,mix(mix(.13,1.06,crownLight),1.-.8*nativeShade,belt),vegetation);
        reflectedLight.indirectDiffuse *= mix(1.,mix(mix(.78,1.,crownLight),1.-.2*nativeShade,belt),vegetation);`,
      )
      .replace(
        '#include <tonemapping_fragment>',
        'gl_FragColor.rgb=gl_FragColor.rgb*vAp.a+vAp.rgb;\n#include <tonemapping_fragment>',
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        if(uLabel>.5){
          float lit=step(.3,max(dot(perturbed,uSunDir),0.)*mix(1.,crownLight,vegetation));
          gl_FragColor=vec4((vegetation>.5?5.:4.)/255.,log2(max(distance(vFarPos,cameraPosition),1.))/20.,lit,1.);
        }`,
      );
  };
  return material;
}
