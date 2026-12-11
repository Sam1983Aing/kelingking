// Cumulative single scattering in the humid air around the island. The four channels
// carry distances of 40, 160, 360 and 640 m along the same view ray.
export const COASTAL_LIGHT_FRAG = /* glsl */ `
uniform vec3 uCamPos, uCamFwd, uCamRight, uCamUp, uSunDir;
uniform vec3 uCoastExtent;
uniform sampler2D uCoastShadow, uCoastData;
uniform float uCoastStrength;
varying vec2 vUv;
void main() {
  vec3 dir = normalize(uCamFwd + (2.0 * vUv.x - 1.0) * uCamRight + (2.0 * vUv.y - 1.0) * uCamUp);
  float toward = max(dot(dir, uSunDir), 0.0);
  // A broad aerosol lobe widens toward the sun. View gating suppresses an off-camera
  // source smoothly before projection could send it behind the viewer.
  float phase = 0.034 / pow(max(1.36 - 1.2 * toward, 0.16), 1.5);
  phase *= smoothstep(0.10, 0.65, toward) * uCoastStrength;
  float total = 0.0;
  vec4 sums = vec4(0.0);
  float previous = 0.0;
  for (int i = 1; i <= 32; ++i) {
    float t = float(i) * float(i) * 0.625;
    vec3 p = uCamPos + dir * (0.5 * (t + previous));
    vec2 g = vec2(p.x, -p.z);
    vec2 uv = (g - uCoastExtent.xy) / uCoastExtent.z;
    if (all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) {
      vec2 blocker = texture2D(uCoastShadow, uv).rg;
      float soft = 1.8 + 0.018 * blocker.g;
      float visible = smoothstep(blocker.r - soft, blocker.r + soft, p.y);
      // The terrain bake records the crown cover over the topographic blocker.
      // Low broken scrub filters the last metres above its sun-facing crest.
      vec2 sunMap = normalize(vec2(uSunDir.x, -uSunDir.z));
      vec2 blockerUv = uv + sunMap * blocker.g / uCoastExtent.z;
      float cover = clamp(-texture2D(uCoastData, blockerUv).a, 0.0, 1.0);
      visible *= 1.0 - cover * (1.0 - smoothstep(0.0, 4.0 + soft, p.y - blocker.r));
      // A shallow sea-salt layer. Ease out over the extent to prevent a terrain map edge.
      vec2 edge = min(uv, 1.0 - uv) * uCoastExtent.z;
      float density = exp(-max(p.y, 0.0) / 85.0) * smoothstep(0.0, 55.0, min(edge.x, edge.y));
      density *= smoothstep(-2.0, 1.0, p.y);
      total += (t - previous) * 0.001 * density * visible * phase;
    }
    previous = t;
    if (i == 8) sums.r = total;
    if (i == 16) sums.g = total;
    if (i == 24) sums.b = total;
  }
  gl_FragColor = vec4(sums.rgb, total);
}
`;

// The scene's existing aerial-perspective atlas is read at the true surface distance
// by the ground, waves and vegetation. Add just the air in front of that surface.
export const COASTAL_LIGHT_PARS = /* glsl */ `
uniform sampler2D uCoastLight;
vec3 coastLightAt(vec2 uv, float metres) {
  vec4 paths = texture2D(uCoastLight, uv);
  float light = paths.r * clamp(metres / 40.0, 0.0, 1.0)
    + (paths.g - paths.r) * clamp((metres - 40.0) / 120.0, 0.0, 1.0)
    + (paths.b - paths.g) * clamp((metres - 160.0) / 200.0, 0.0, 1.0)
    + (paths.a - paths.b) * clamp((metres - 360.0) / 280.0, 0.0, 1.0);
  return uSunIrr * light;
}
`;
