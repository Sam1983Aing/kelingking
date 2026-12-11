import * as THREE from 'three';

// The feather's own coordinates follow it through every articulated pose. Its fine
// barbs average away as soon as the camera is too far away to resolve them.
export function featherMaterial(light = {}) {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.FrontSide, roughness: .92, metalness: 0,
  });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, light);
    shader.uniforms.uBounceSun = light.uSunIrr ?? { value: new THREE.Color() };
    shader.uniforms.uBounceSky = light.uSkyUp ?? { value: new THREE.Vector3() };
    shader.uniforms.uBounceDirection = light.uSunDir ?? { value: new THREE.Vector3(0,1,0) };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `
      #include <common>
      attribute vec4 aPlumage;
      varying vec4 vPlumage;
      varying vec3 vFeatherLocal;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vPlumage = aPlumage;
      vFeatherLocal = position;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec4 vPlumage;
      varying vec3 vFeatherLocal;
      uniform vec3 uBounceSun, uBounceSky, uBounceDirection;
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      float vane = vPlumage.z;
      if (vane > 0.5 && vane < 1.5) {
        float u = vPlumage.x, s = vPlumage.y, id = vPlumage.w;
        float crossWidth = max(fwidth(s), .012);
        float rachis = 1.0-smoothstep(.012, .012+crossWidth, abs(s));
        float phase = u*(113.0+19.0*id)-abs(s)*(6.5+id)+id*10.0;
        float resolved = 1.0-smoothstep(.18,.7,fwidth(phase));
        float barb = cos(phase*6.28318)*resolved;
        float outer = smoothstep(.30,.96,abs(s));
        diffuseColor.rgb *= 1.0+.072*barb-.08*outer+.11*rachis;
        diffuseColor.rgb += vec3(.026,.022,.016)*rachis*(.4+.6*u);
      } else if(vane < .5) {
        // Very short head and mantle contour feathers point aft. Their soft ends overlap.
        vec2 st = vec2(atan(vFeatherLocal.x,vFeatherLocal.y+.001)*6.0, vFeatherLocal.z*92.0);
        float resolved=1.0-smoothstep(.15,.9,max(fwidth(st.x),fwidth(st.y)));
        float arc=cos(st.y*6.28318+.62*cos(st.x*3.14159+floor(st.y)*1.61));
        diffuseColor.rgb *= 1.0+.045*arc*resolved;
      }
    `).replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      // Diffuse light returned by sunlit limestone, scrub and water, as on the
      // existing trail material. The downward-facing coverts receive the largest share.
      vec3 worldN = normalize((vec4(normal,0.0)*viewMatrix).xyz);
      vec3 incident = uBounceSun*max(uBounceDirection.y,0.0)+uBounceSky;
      reflectedLight.indirectDiffuse += diffuseColor.rgb * incident *
        vec3(.105,.112,.096) * .159155*(1.0-worldN.y);
    `);
  };
  return mat;
}

