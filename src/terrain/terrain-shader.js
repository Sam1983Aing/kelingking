// GLSL for the ground: scanned limestone, sand and scrub ground (Poly Haven, CC0), mapped
// from three directions so steep faces do not smear, with a little procedural variation on
// top to break up the tiling. Also reads the data texture shared with the sea
// (R = ground height, G = metres offshore, B = beach weight).
// World coordinates: x = east, y = up, z = south. Map coordinates g = (x, -z) = (east, north).

import { SAND_STEPS_GLSL } from './sand-footprints.js';
import { SUN_SHADOW_GLSL } from './sun-shadow.js';
import { STRATA, SHADOW_ROWS } from './strata.js';
import { SURFACES } from './surfaces.js';
import { SWASH_GLSL } from '../water/swash.js';

const NS = SURFACES.length;

export const TERRAIN_PARS = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2D uData;
uniform vec3 uExtent;
uniform vec3 uSunDirW;
uniform float uContours;
uniform float uClay;
uniform float uBeachTop;
uniform sampler2DArray uSurfColor;
uniform sampler2DArray uSurfNormal;
uniform vec3 uGain[${NS}];
uniform float uTile[${NS}];
uniform vec3 uSandAlb;     // the beach's dry sand, linear (surfaces.js)
uniform vec3 uWetTint;     // what water in the pores does to it (WET_SAND)
uniform float uTime;       // for the swash (the sea's clock)
uniform float uPeriod;
uniform sampler2D uStrataA;
uniform sampler2D uStrataB;
uniform sampler2D uStrataC;
varying vec3 vWorldPos;
varying vec4 vWorldNormal;   // w is the exposed trail bank fraction
// From the mesh builder: sand under an overhang, share of the sky not hidden by rock
// overhead, how far the face is carved in (/ 32 m), and whether it stands on sand.
varying vec4 vRock;
varying vec3 vHorizon;    // elevation (/ pi, from straight out) above which rock overhead hides
                          // the sky, and the outward direction (world x, z) of the face
varying float vFoot;      // metres out from the foot of a wall on the beach (0 to 8)

#define L_LIMESTONE 0
#define L_BEDS 1
#define L_WET 2
#define L_SAND 3
#define L_GROUND 4
#define L_SAND_DRY 5
#define L_SAND_FIRM 6

${SUN_SHADOW_GLSL}
${SWASH_GLSL}

// Filled in while working out the surface, used later by the lighting.
float tBanked = 0.0;
float tShadow = 1.0;
float tAO = 1.0;
float tRough = 0.9;
vec3 tNormalW = vec3(0.0, 1.0, 0.0);
float tSandW = 0.0;   // how much of this pixel is sand, and ground cover (for the labels)
float tVegW = 0.0;
float tFineShadow = 1.0;   // shadow of the ledges above, on a bedded face
float tLedgeSky = 1.0;     // share of the sky the ledges above leave
float tWet = 0.0;          // sand wet from the swash (0..1)
float tGloss = 0.0;        // a film of water on it, mirror-like (0..1)
float tCanopy = 0.0;       // plants' crowns over this ground (0..1, v7), in shade under them

// ---------------------------------------------------------------- bedding (strata.js)
// Same formulas as strata.js, sines only, so the beds here are the beds in the mesh.
float strataWarp(vec2 g) {
  return 0.016 * g.x - 0.009 * g.y + 2.2 * sin(g.x / 190.0 + 0.7) * sin(g.y / 240.0 + 1.9) + 1.1 * sin((g.x + g.y) / 97.0);
}
float strataStrength(vec2 g) {
  float a = sin(g.x / 23.7 + 1.3 * sin(g.y / 31.1)) * sin(g.y / 19.3 + 0.9 * sin(g.x / 27.9));
  float b = sin(g.x / 71.3 + g.y / 53.9 + 0.4);
  return clamp(0.62 + 0.28 * a + 0.22 * b, 0.2, 1.0);
}
#define STRATA_Z0 ${STRATA.z0.toFixed(1)}
#define STRATA_SPAN ${STRATA.span.toFixed(1)}
#define SHADOW_ROWS ${SHADOW_ROWS.toFixed(1)}



// Hash from Dave Hoskins, "Hash without Sine" (MIT).
float th12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float tn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(th12(i), th12(i + vec2(1.0, 0.0)), u.x), mix(th12(i + vec2(0.0, 1.0)), th12(i + vec2(1.0, 1.0)), u.x), u.y);
}
// fbm whose octaves stop once they are smaller than a couple of pixels.
float tfbm(vec2 p, float scale, float fp) {
  float s = 0.0, a = 0.5, f = 1.0;
  for (int i = 0; i < 5; i++) {
    float keep = smoothstep(4.0 * fp, 8.0 * fp, scale / f);
    if (keep <= 0.0) break;
    s += a * keep * (tn(p * f + float(i) * 17.3) - 0.5);
    a *= 0.5; f *= 2.03;
  }
  return 0.5 + s / 0.96875;
}

// ---------------------------------------------------------------- sand relief
// The dry scan carries small texture; the broader lumps and their slopes come from this noise.
// Individual prints are placed in world space below so they do not tile across the beach.

// Value noise and its slope.
vec3 tnd(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
  float a = th12(i), b = th12(i + vec2(1.0, 0.0)), c = th12(i + vec2(0.0, 1.0)), d = th12(i + vec2(1.0, 1.0));
  float k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y, du * vec2(k1 + k4 * u.y, k2 + k4 * u.x));
}
// The grid anchors each deposit in map metres. At its centre, measure the
// average bearing of the beach over eight metres of the real shore field.
// A change in the heightmap resolution cannot translate the centre.
const vec2 rippleAlong = vec2(0.28, 0.96);
const vec2 rippleAcross = vec2(0.96, -0.28);
float rippleShoreShear(vec2 center) {
  vec2 uv = (rippleAlong * center.x + rippleAcross * center.y - uExtent.xy) / uExtent.z;
  vec2 offset = rippleAlong * (4.0 / uExtent.z);
  float inland = (textureLod(uData, uv - offset, 0.0).g - textureLod(uData, uv + offset, 0.0).g) / 8.0;
  inland = clamp(inland, -0.63, 0.63);
  return inland * inversesqrt(1.0 - inland * inland);
}

// A finite, smoothly tapered packet of ripples in metres. Ridges end,
// curve and change spacing within a single deposit.
// Returns height and its two derivatives in these coordinates.
vec3 sandRipplePacket(vec2 p, vec2 screenX, vec2 screenY, vec2 origin) {
  const vec2 cell = vec2(3.85, 1.43);
  vec2 grid = (p + origin) / cell;
  vec2 id = floor(grid);
  vec2 seed = vec2(th12(id + origin), th12(id - origin + 6.7));
  vec2 center = 0.50 + 0.12 * (seed - 0.5);
  vec2 a = (fract(grid) - center) * cell;
  vec2 radii = cell * mix(vec2(0.29, 0.32), vec2(0.425, 0.42), seed.yx);
  vec2 n = a / radii;
  float window = 1.0 - dot(n, n);
  if (window <= 0.0) return vec3(0.0);
  float envelope = window * window;
  vec2 dEnvelope = -4.0 * window * n / radii;

  float k = 6.2831853 / mix(0.145, 0.245, seed.x);
  float shear = rippleShoreShear((id + center) * cell - origin) + mix(-0.19, 0.19, seed.y);
  float curve = mix(-0.081, 0.081, th12(id + 19.8));
  float sweep = a.y + shear * a.x + curve * a.x * a.x;
  float chirp = 0.25 * (seed.x - 0.5);
  float phase = k * sweep * (1.0 + chirp * sweep) + 6.2831853 * seed.y;
  vec2 phaseGrad = k * (1.0 + 2.0 * chirp * sweep) * vec2(shear + 2.0 * curve * a.x, 1.0);
  float phaseWidth = abs(dot(phaseGrad, screenX)) + abs(dot(phaseGrad, screenY));
  float fundamental = exp(-0.30 * phaseWidth * phaseWidth);
  float harmonic = 0.12 * fundamental * fundamental * fundamental;
  float shape = sin(phase) + harmonic * sin(2.0 * phase + 0.7);
  float tangent = cos(phase) + 2.0 * harmonic * cos(2.0 * phase + 0.7);
  float height = mix(0.0048, 0.0092, seed.y) * fundamental;
  return height * vec3(envelope * shape, dEnvelope * shape + envelope * tangent * phaseGrad);
}

// Wind scours a hollow and accumulates the removed material a short distance
// downwind. The paired profiles give each scoop a lee lip on just one side.
vec3 sandScoop(vec2 at) {
  vec3 v = tnd(at);
  float z = clamp((v.x - 0.31) / 0.47, 0.0, 1.0);
  return vec3(z * z * (3.0 - 2.0 * z), (6.0 / 0.47) * z * (1.0 - z) * v.yz);
}

// Sand retains only the maximum runup above 0.30 m at still-water height.
// A contributing wave clears its front lobes (at most 0.0625 m), so its
// velocity, thickness, drainage and lobe shape cannot change this deposit.
float sandPriorReach(vec2 p) {
  float clock = waveClock(uTime - uPeriod) / uPeriod;
  float jag = shoreJag(p);
  float i0 = floor(clock + jag);
  float reach = 0.30;
  for (int k = -3; k <= 1; k++) {
    float idx = i0 + float(k);
    float arrival = idx - jag;
    // Only evaluate the nonlinear timing wobble at a possible leading edge.
    if (clock < arrival - 0.06) continue;
    if (clock < arrival + 0.06) {
      float wob = swNoise(p * 0.03 + idx * 5.13) - 0.5;
      if (clock < arrival - 0.12 * wob) continue;
    }
    float big = setSize(idx) * mix(0.6, 1.2, swNoise(p * 0.04 + idx * 7.31));
    float runup = uRunup * (0.45 + 0.55 * big) * (0.78 + 0.44 * swNoise(p * 0.09 + idx * 3.7));
    reach = max(reach, runup);
  }
  return reach;
}

// Water stores seconds since the sheet left each texel. Absorption is
// exponential: convert each center to retained pore water and surface
// film before interpolating the mixture on the sandy bed.
vec2 sandPoreResponse(vec2 g, float retention, float drainage) {
  ivec2 size = textureSize(uSwashMap, 0);
  vec2 uv = (g - uSwashRect.xy) / uSwashRect.z;
  vec2 cell = clamp(uv * vec2(size) - 0.5, vec2(0.0), vec2(size) - 1.0001);
  float rim = smoothstep(0.0, 0.02, min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)));
  ivec2 p = clamp(ivec2(floor(cell)), ivec2(0), size - 2);
  vec2 t = fract(cell);
  vec4 weights = vec4((1.0 - t.x) * (1.0 - t.y), t.x * (1.0 - t.y),
                      (1.0 - t.x) * t.y, t.x * t.y);
  vec4 age = max(-vec4(texelFetch(uSwashMap, p, 0).b,
                       texelFetch(uSwashMap, p + ivec2(1, 0), 0).b,
                       texelFetch(uSwashMap, p + ivec2(0, 1), 0).b,
                       texelFetch(uSwashMap, p + ivec2(1, 1), 0).b), 0.0);
  age = mix(vec4(60.0), age, rim);
  vec4 pores = (1.0 - smoothstep(46.0, 60.0, age)) * exp(-age / retention);
  vec4 film = exp(-age / drainage) * smoothstep(0.12, 0.78, pores);
  return vec2(dot(weights, pores), dot(weights, film));
}

vec4 tData(vec2 g) {
  vec2 uv = (g - uExtent.xy) / uExtent.z;
  vec4 d = texture2D(uData, clamp(uv, 0.0, 1.0));
  float e = min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y));
  return mix(vec4(-45.0, 900.0, 0.0, 0.0), d, smoothstep(0.0, 0.02, e));
}

float groundShadow(vec3 P, vec3 N) {
  if (dot(N, uSunDirW) < -0.05) return 0.0;   // facing away, the lighting is dark anyway
  float ol = length(vHorizon.yz);
  if (ol < 0.1) return bakedShadow(P + N * (0.6 + 3.0 * (1.0 - abs(N.y))), 0.3);
  // A face strip is carved, so it does not lie on the heightfield the shadow was baked from.
  // The rock of its own face that sticks out above it (the mesh builder's horizon, in the
  // face's vertical plane: ledges, bulges, the lip of an overhang), and the baked shadow
  // just out from its uncarved place, for everything further off.
  vec2 o = vHorizon.yz / ol;
  float eSun = atan(uSunDirW.y, dot(uSunDirW.xz, o)) / PI;
  float over = 1.0 - smoothstep(vHorizon.x - 0.012, vHorizon.x + 0.012, eSun);
  vec3 Q = P + vec3(o.x, 0.0, o.y) * (vRock.z * 32.0 + 0.6 + 3.0 * (1.0 - abs(N.y)));
  return over * bakedShadow(Q, 0.3);
}

uniform highp sampler2DShadow uCliffDepth;
uniform mat4 uCliffShadowMatrix;
uniform highp sampler2DShadow uRockfallDepth;
uniform mat4 uRockfallMatrix;

// Smaller than a pixel in the cliff atlas, a sliver of shadow can still cover
// several centimetres of sand. The stones have their own fitted projection.
float looseStoneSun(vec3 p, vec3 n) {
  if (tSandW < 0.02 || p.y < 1.2 || p.y > uBeachTop + 5.0 || uSunDirW.y < 0.02) return 1.0;
  vec4 q = uRockfallMatrix * vec4(p + n * 0.009 + uSunDirW * 0.008, 1.0);
  vec3 uvz = q.xyz * 0.5 + 0.5;
  if (q.w < 0.5 || any(lessThanEqual(uvz, vec3(0.0))) || any(greaterThanEqual(uvz, vec3(1.0)))) return 1.0;
  return texture(uRockfallDepth, uvz);
}

// Sample the sun-facing depth of the real undercuts and fallen blocks. The
// light's camera covers the beach. Keep the wider terrain horizon beyond it.
float cliffMeshSun(vec3 p, vec3 n) {
  float receiving = max(1.0 - smoothstep(6.0, 8.0, vFoot),
                        smoothstep(0.2, 0.85, length(vHorizon.yz)) * (1.0 - tVegW));
  if (receiving < 0.001 || p.y > 47.0 || uSunDirW.y < 0.02) return groundShadow(p, n);
  vec3 biased = p + n * 0.065 + uSunDirW * 0.045;
  vec3 uvz = (uCliffShadowMatrix * vec4(biased, 1.0)).xyz * 0.5 + 0.5;
  float edge = min(min(uvz.x, uvz.y), min(1.0 - uvz.x, 1.0 - uvz.y));
  if (edge <= 0.008 || uvz.z <= 0.0 || uvz.z >= 1.0) return groundShadow(p, n);
  float coverage = receiving * smoothstep(0.008, 0.024, edge) * (1.0 - smoothstep(32.0, 47.0, p.y));
  float visible = texture(uCliffDepth, uvz);
  if (coverage >= 0.999) return visible;
  return mix(groundShadow(p, n), visible, coverage);
}

uniform vec3 uBounceAlb[4];   // what the ground below sends back: sea, sand, land (albedo), and rock

// Light bounced up from the ground below and in front of a surface: the sand under the
// overhang lights its ceiling warm, the sea lights the cliff foot blue-grey. It looks down
// and out along the normal, reads what is there from the data texture, whether the sun
// reaches it, and treats it as a flat ground filling the lower half of the surface's view.
vec3 groundBounce(vec3 P, vec3 N) {
#ifdef SKIP_BOUNCE
  return vec3(0.0);
#endif
  // Under an overhang the map below is rock all the way up, so it cannot say what the
  // light comes up from. The mesh builder worked out how much of the ground out past the
  // drip line the point can see (vRock.w); look there for what it is and whether the sun
  // reaches it.
  if (vRock.w < 0.99) {
    // Which way is out: the face's own direction from the mesh builder (a floor's normal
    // cannot say, and the bumped normal would flick the lookup between sand and sea). Two
    // places, near and far, averaged.
    vec2 dir = vec2(vHorizon.y, -vHorizon.z) / max(length(vHorizon.yz), 1e-3);
    float reach = clamp(P.y * 0.8 + 2.0, 3.0, 60.0);
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      vec2 q = vec2(P.x, -P.z) + dir * (vRock.z * 32.0 + reach * (i == 0 ? 0.5 : 1.3));
      vec4 D = tData(q);
      float sea = smoothstep(-0.5, 1.0, D.g);
      // The raw heightfield still contains the ramp carved out of this wall.
      // Near the toe, its beach zone identifies the exposed sand below; using
      // that raw ramp height misclassified the warm bounce as dark land light.
      float toeFloor = smoothstep(0.5, 0.9, D.b) * (1.0 - sea)
                     * (1.0 - smoothstep(uBeachTop + 2.0, uBeachTop + 8.0, P.y));
      float floorH = mix(D.r, min(D.r, uBeachTop), toeFloor);
      float sandW = smoothstep(0.4, 0.75, D.b) * (1.0 - smoothstep(uBeachTop, uBeachTop + 3.0, floorH));
      vec3 alb = mix(mix(uBounceAlb[2], uBounceAlb[1], sandW), uBounceAlb[0], sea);
      float lit = bakedShadow(vec3(q.x, max(floorH, 0.0) + 0.3, -q.y), 0.3);
      sum += alb * (uSunIrr * max(uSunDirW.y, 0.0) * lit + uSkyUp);
    }
    // And a second bounce: the rock overhead (the part of the view the sky share leaves) is
    // itself lit by that same ground, about half of it in view, and sends a share back down.
    // This is what fills the floor and the back of a cave with warm light instead of sky blue.
    return 0.5 * sum * (vRock.w + (1.0 - vRock.y) * 0.5 * uBounceAlb[3]);
  }
  // Only steep faces and overhangs, and only near the camera. A gentle slope sees little of
  // the ground below, and from a kilometre off the light is too subtle to see; the ground
  // shader is the most expensive thing on screen.
  float down = 0.5 * (1.0 - N.y);
  down *= smoothstep(0.12, 0.25, down) * (1.0 - smoothstep(500.0, 800.0, distance(P, cameraPosition)));
  if (down < 0.02) return vec3(0.0);
  vec2 g = vec2(P.x, -P.z);
  vec2 hz = vec2(N.x, -N.z);
  float lh = length(hz);
  // How far out to look: further the higher up the surface is (height above the sea stands
  // in for height above the ground below, which saves a texture read).
  vec2 q = g + (lh > 1e-3 ? hz / lh : vec2(0.0)) * clamp(P.y * 0.5 + 2.0, 2.0, 60.0);
  vec4 D = tData(q);
  float sea = smoothstep(-0.5, 1.0, D.g);
  float sandW = smoothstep(0.4, 0.75, D.b) * (1.0 - smoothstep(uBeachTop, uBeachTop + 3.0, D.r));
  vec3 alb = mix(mix(uBounceAlb[2], uBounceAlb[1], sandW), uBounceAlb[0], sea);
  float lit = bakedShadow(vec3(q.x, max(D.r, 0.0) + 0.3, -q.y), 0.3);
  vec3 E = uSunIrr * max(uSunDirW.y, 0.0) * lit + uSkyUp;
  return alb * E * down;
}

// ---------------------------------------------------------------- texture sampling

// Triplanar frame for one pixel: projection weights, and the screen derivatives of world
// position, taken once outside any branch so sampling inside branches stays correct.
vec3 triW; vec3 triP; vec3 triDx; vec3 triDy;

struct Surf { vec3 color; vec3 dn; float rough; float ao; };

// One projection. uv and its derivatives are in tiles. dn gets the tangent-space normal
// turned into a world-space perturbation (UDN blend): axisU and axisV are the world
// directions of increasing u and of the map's "up" (green).
void sampleProj(int layer, vec2 uv, vec2 gx, vec2 gy, vec3 axisU, vec3 axisV, float w, inout Surf s) {
  vec3 c = textureGrad(uSurfColor, vec3(uv, float(layer)), gx, gy).rgb;
  vec4 pbr = textureGrad(uSurfNormal, vec3(uv, float(layer)), gx, gy);
  vec2 n = pbr.xy * 2.0 - 1.0;
  vec2 m = pbr.ba;
  s.color += c * w;
  s.dn += (axisU * n.x + axisV * n.y) * w;
  s.rough += m.r * w;
  s.ao += m.g * w;
}

// Sample a layer from up to three directions. The texture is stored top row first, so a
// world-up v runs down the rows: v = -height, and the map's green then points world-up.
// offset shifts the tiles, so two samplings of one layer do not line up.
Surf triplanar(int layer, float tile, vec2 offset) {
  Surf s = Surf(vec3(0.0), vec3(0.0), 0.0, 0.0);
  float k = 1.0 / tile;
  if (triW.x > 0.0) sampleProj(layer, vec2(triP.z, -triP.y) * k + offset, vec2(triDx.z, -triDx.y) * k, vec2(triDy.z, -triDy.y) * k, vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), triW.x, s);
  if (triW.y > 0.0) sampleProj(layer, triP.xz * k + offset, triDx.xz * k, triDy.xz * k, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, -1.0), triW.y, s);
  if (triW.z > 0.0) sampleProj(layer, vec2(triP.x, -triP.y) * k + offset, vec2(triDx.x, -triDx.y) * k, vec2(triDy.x, -triDy.y) * k, vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), triW.z, s);
  s.color *= uGain[layer];
  return s;
}

// On a wall the scan's horizontal axis runs along the rock; the vertical one
// follows gravity. Four fixed compass planes put the nearest plane within
// 22.5 degrees of any wall. The narrow overlap has no UV seam at a change of
// plane. Each plane has a fixed metric and explicit screen gradients.
vec2 cliffCardinal, cliffDiagonal;
vec3 cliffW;
void setCliffFrame(vec3 normal) {
  vec2 horizontal = abs(normal.xz);
  float ratio = min(horizontal.x, horizontal.y) / max(max(horizontal.x, horizontal.y), 0.0001);
  float diagonal = smoothstep(0.28, 0.56, ratio);
  cliffCardinal = horizontal.x > horizontal.y ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
  cliffDiagonal = vec2(1.0, normal.x * normal.z >= 0.0 ? -1.0 : 1.0) * 0.70710678;
  cliffW = vec3((1.0 - triW.y) * (1.0 - diagonal), triW.y, (1.0 - triW.y) * diagonal);
}
// Adjacent patches use rigid translations of the complete scan. The three
// vertices of a triangular lattice share their placements across the edges.
// Fading the smallest weights to zero keeps intact rock between transitions.
void cliffPatch(int layer, vec2 uv, vec2 cell, vec2 dx, vec2 dy, vec3 U, float weight, inout Surf s) {
  vec2 shift = vec2(th12(cell + 7.3), th12(cell + vec2(61.2, 12.8)));
  sampleProj(layer, uv + shift, dx, dy, U, vec3(0.0, 1.0, 0.0), weight, s);
}
void cliffPlane(int layer, vec2 U, float k, vec2 offset, float weight, inout Surf s) {
  vec2 uv = vec2(dot(triP.xz, U), -triP.y) * k + offset;
  vec2 dx = vec2(dot(triDx.xz, U), -triDx.y) * k;
  vec2 dy = vec2(dot(triDy.xz, U), -triDy.y) * k;
  vec2 grid = mat2(1.0, 0.0, -0.5773503, 1.1547005) * uv;
  vec2 cell = floor(grid), f = fract(grid);
  float dir = 1.0;
  if (f.x + f.y > 1.0) { cell += 1.0; f = 1.0 - f; dir = -1.0; }
  vec3 weights = max(vec3(1.0 - f.x - f.y, f) - 0.19, 0.0);
  weights *= weights;
  weights *= weight / (weights.x + weights.y + weights.z);
  vec3 axis = vec3(U.x, 0.0, U.y);
  if (weights.x > 0.0) cliffPatch(layer, uv, cell, dx, dy, axis, weights.x, s);
  if (weights.y > 0.0) cliffPatch(layer, uv, cell + vec2(dir, 0.0), dx, dy, axis, weights.y, s);
  if (weights.z > 0.0) cliffPatch(layer, uv, cell + vec2(0.0, dir), dx, dy, axis, weights.z, s);
}
Surf cliffScan(int layer, float tile, vec2 offset) {
  Surf s = Surf(vec3(0.0), vec3(0.0), 0.0, 0.0);
  float k = 1.0 / tile;
  if (cliffW.x > 0.0) cliffPlane(layer, cliffCardinal, k, offset, cliffW.x, s);
  if (cliffW.y > 0.0) sampleProj(layer, triP.xz * k + offset, triDx.xz * k, triDy.xz * k,
    vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, -1.0), cliffW.y, s);
  if (cliffW.z > 0.0) cliffPlane(layer, cliffDiagonal, k, offset + vec2(0.29, 0.43), cliffW.z, s);
  s.color *= uGain[layer];
  return s;
}

// Blend b into a with weight t.
void mixSurf(inout Surf a, Surf b, float t) {
  a.color = mix(a.color, b.color, t);
  a.dn = mix(a.dn, b.dn, t);
  a.rough = mix(a.rough, b.rough, t);
  a.ao = mix(a.ao, b.ao, t);
}

// A layer seen from above, for the beach, which is nearly flat: one projection instead of
// three, turned by rot (cos, sin) and shifted, so two samplings of one tile do not line up.
// The map's x and green (up) are turned the same way into world directions.
Surf topLayer(int layer, float tile, vec2 rot, vec2 off, bool withColor) {
  mat2 R = mat2(rot.x, rot.y, -rot.y, rot.x);
  vec2 q = R * triP.xz / tile + off;
  vec2 gx = R * triDx.xz / tile, gy = R * triDy.xz / tile;
  Surf s = Surf(vec3(0.0), vec3(0.0), 0.9, 1.0);
  vec4 pbr = textureGrad(uSurfNormal, vec3(q, float(layer)), gx, gy);
  vec2 n = pbr.xy * 2.0 - 1.0;
  s.dn = vec3(rot.x, 0.0, -rot.y) * n.x + vec3(-rot.y, 0.0, -rot.x) * n.y;
  if (withColor) {
    s.color = textureGrad(uSurfColor, vec3(q, float(layer)), gx, gy).rgb * uGain[layer];
    vec2 m = pbr.ba;
    s.rough = m.r; s.ao = m.g;
  }
  return s;
}

${SAND_STEPS_GLSL}

vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec3 terrainSurface(vec3 P, vec3 N, float fp) {
  vec2 g = vec2(P.x, -P.z);
  float h = P.y;
  float up = N.y;
  // Under an overhang the map is rock all the way up; what the face stands on (sand or sea)
  // is out past the drip line, so read the map there.
  float carveM = vRock.z * 32.0;                              // metres carved in
  vec2 nh0 = vec2(N.x, -N.z);
  vec4 D = tData(carveM > 0.3 && length(nh0) > 0.2 ? g + normalize(nh0) * (carveM + 2.0) : g);
  float n1 = tfbm(g * 0.07, 14.0, fp);
  float n2 = tfbm(g * 0.021 + 9.1, 48.0, fp);

  // Triplanar frame.
  triP = P; triDx = dFdx(P); triDy = dFdy(P);
  vec3 Ng = normalize(cross(triDx, triDy));   // the triangle's own normal
  // Where the low sand grid meets the submerged grid, neighboring vertices
  // can turn the smooth normal underneath an otherwise upward-facing floor.
  // The triangle's own slope is reliable on this exposed sandy foreshore.
  if (abs(h) < 0.48 && carveM < 0.01 && vFoot >= 0.0 && D.b > 0.94 && Ng.y > 0.90) {
    float agreement = smoothstep(0.72, 0.95, dot(N, Ng));
    N = normalize(mix(Ng, N, agreement));
    up = N.y;
  }
  // A fixed strike in map metres keeps joints and runoff from following the
  // interpolated normal around every bump in a concave wall.
  float along = dot(g, vec2(0.81, 0.59));
  // Where this point sits in the stack of beds, and how that changes across the pixel (for
  // explicit texture gradients: the reads below sit inside branches). The beds wander up
  // and down a little along the face, which the mesh (whose beds are a metre across) never
  // notices.
  float bc = h + strataWarp(g) + 0.35 * (tn(vec2(along * 0.07, h * 0.05)) - 0.5);
  float su = (bc - STRATA_Z0) / STRATA_SPAN;
  vec2 sdx = vec2(dFdx(su), 0.0), sdy = vec2(dFdy(su), 0.0);
  float fpz = max(abs(sdx.x), abs(sdy.x)) * STRATA_SPAN;   // pixel footprint up the stack (m)
  bool fallenBlock = vFoot < 0.0;
  float wallF = fallenBlock ? 0.0 : 1.0 - smoothstep(0.35, 0.72, abs(up));       // how much this is a face (not a floor or a ceiling)
  vec4 SA = vec4(0.0, 0.0, 1.0, 0.5), SB = vec4(0.0, 0.5, 0.0, 0.0);
#ifndef SKIP_STRATA
  if (wallF > 0.01) {
    SA = textureGrad(uStrataA, vec2(su, 0.5), sdx, sdy);
    SB = textureGrad(uStrataB, vec2(su, 0.5), sdx, sdy);
  }
#endif
  // (v10) Where the smoothed normal and the triangle's own disagree a lot (the cut banks beside
  // the path, the corners where a wall meets the beach), the triangle's decides which way the
  // texture is projected: from the smoothed one, a vertical bank got the view from above and
  // its texture ran down it in streaks.
  Ng *= sign(dot(Ng, N) + 1e-4);
  // (Half way, and the projections blended more gently there, so neighbouring facets do not
  // each get their own projection and show as a patchwork.)
  float disagree = smoothstep(0.9, 0.6, dot(Ng, N));
#ifdef SKIP_NG
  disagree = 0.0;
#endif
  vec3 Nt = normalize(mix(N, Ng, 0.5 * disagree));
  // (Squares and fourth powers by multiplying: a pow with a varying exponent is dear.)
  vec3 a2 = Nt * Nt;
  vec3 w = mix(a2 * a2, a2, disagree);
  w /= w.x + w.y + w.z;
  w = max(w - 0.03, 0.0);
  triW = w / (w.x + w.y + w.z);

  // ---------------------------------------------------------------- where is what
  float sandZone = smoothstep(0.4, 0.75, D.b);
  // Under an overhang, dry ground out past the drip line means the rock stands on a beach,
  // whatever the zones say.
  if (carveM > 0.3) sandZone = max(sandZone, smoothstep(1.0, 2.0, D.r));
  // (v10) By the slope of the triangle itself as much as the smoothed normal: across the
  // corner where a wall meets the beach the smoothed normal turns over a metre or two, and the
  // sand came out as a white fade up the foot of the rock. Sand lies where the ground is flat
  // enough to hold it, and the rock starts where it steepens, with a ragged contact.
  // (Less of the triangle's own than at first, v10: at 0.75 the sand's edge followed the
  // facets of the rock and drew them.)
  float upG = abs(Ng.y);
  float upC = mix(up, upG, 0.4) + (tn(g * 1.9 + 4.0) - 0.5) * 0.1;
  // Near a cliff foot the interpolated vertex normal can point upward on a wall triangle.
  // The triangle's own slope keeps a thin sand veneer from climbing that wall.
  // A tagged beach deposit is continuous ground. Let its smooth slope carry
  // the sand transition; applying a triangle-slope cutoff painted straight
  // white bands across the small bank beside the final stairs.
  float bankDeposit = smoothstep(0.98, 1.0, vRock.w)
                    * (1.0 - smoothstep(0.0, 0.02, vRock.z)) * step(0.005, vRock.x);
  float sandSlope = mix(min(upC, upG + 0.08), up, bankDeposit);
  float toeNear = 1.0 - smoothstep(0.2, 2.4, vFoot);
  float slopeMin = mix(0.65, 0.9, toeNear) + (n1 - 0.5) * 0.035;
  float sand = sandZone * smoothstep(slopeMin - 0.05, slopeMin + 0.08, sandSlope) * (1.0 - smoothstep(uBeachTop + 0.8, uBeachTop + 3.5, h + (n1 - 0.5) * 2.0));
  // Sand banked against the foot of the rock: up to a metre and more above the beach just in
  // front of the wall, in drifts along it, its top edge ragged. It covers the line where the
  // rock's strips cross the sand (which the triangles drew as a jagged line), and reads as sand
  // piled against the cliff. The beach level is read 3 m out from the wall.
  float banked = 0.0;
  vec2 nhB = vec2(N.x, -N.z);
  // (Not under an overhang, where the sand runs in on the mesh builder's own mask.) On a slope
  // short of a sheer wall the sand runs further up, as it drifts up the foot of a hillside.
#ifdef SKIP_BANK
  if (false) {
#else
  if (sandZone > 0.05 && up < 0.72 && h < uBeachTop + 6.0 && h > -0.3 && length(nhB) > 0.3 && carveM < 0.3) {
#endif
    float front = tData(g + normalize(nhB) * 3.0).r;
    float bankTop = 0.12 + 0.5 * tn(vec2(along * 0.12, 2.3))
                  + (tn(g * 0.7 + h * 0.3) - 0.5) * 0.24
                  + 0.75 * smoothstep(0.25, 0.6, up) * (0.6 + 0.4 * tn(vec2(along * 0.1, 8.8)));
    banked = sandZone * smoothstep(0.42, 0.74, mix(upG, up, bankDeposit))
           * (1.0 - smoothstep(bankTop - 0.18, bankTop + 0.3, h - front))
           * smoothstep(-2.0, 0.0, h - front + 2.0);
    sand = max(sand, banked);
  }
  tBanked = banked;
  // Just steeper than that, the foot of the rock: sand blown and splashed into its hollows.
  float footDust = sandZone * smoothstep(0.3, 0.62, upC) * (1.0 - sand) * (1.0 - smoothstep(uBeachTop, uBeachTop + 2.5, h));
  sand = max(sand, smoothstep(0.2, -0.4, h) * sandZone);
  // The floor running in under an overhang (the mesh builder's mask, per vertex: v10, its
  // edge taken at a noisy level so it does not follow the columns' triangles, and only where
  // the ground is no steeper than sand can lie; the ramp at the side of the cave mouth came
  // out as a white pyramid with a sawtooth top).
  // (Only where there is any: this ran on every pixel of the island.)
  if (vRock.x > 0.005) {
    // Deposits on the supporting bank follow its smooth slope, while carved
    // wall skirts retain the triangle-slope guard. This prevents a drawn line
    // along every small triangle at a gently sloping sand-to-rock transition.
    float depositSlope = mix(min(upC, upG + 0.08), up, bankDeposit);
    // The authored deposit mask ends on the rounded supporting bank, before the
    // vertical wall. Its thin sand cover must survive the bank's curved shoulder.
    float underSand = smoothstep(0.16, 0.76, vRock.x + (tn(g * 1.1 + h * 0.3) - 0.5) * 0.22)
                    * mix(smoothstep(0.78, 0.90, depositSlope), 1.0, bankDeposit);
    sand = max(sand, underSand);
  }

  // Ground cover on anything short of a sheer face, and in clumps along the ledges.
  // (v10: from 0.3..0.46: on the steep faces of the head it painted olive smears over the rock,
  // where the photos show white rock and the plants on it.)
  // (A narrow band: where it is part rock and part cover both are worked out, the dearest
  // thing this shader does.)
  float veg = smoothstep(0.41, 0.47, up + (n1 - 0.5) * 0.25);
  // On Batu Satu the wooded shoulder carries a thin, patchy understory down between
  // the rooted face shrubs. Fade it into the beds before the pale north-west wall and
  // leave the wave-cut foot as limestone.
  if (g.x > 35.0 && g.x < 125.0 && g.y > -155.0 && g.y < -50.0 && h < 68.0) {
    vec2 delta = g - vec2(80.0, -100.0);
    float island = 1.0 - smoothstep(0.77, 1.03, length(delta / vec2(48.0, 57.0)));
    float flank = smoothstep(-18.0, 18.0, delta.x - 0.2 * delta.y);
    float lower = smoothstep(16.0, 28.0, h) * (1.0 - smoothstep(55.0, 68.0, h));
    float coverPatch = 0.3 + 0.7 * smoothstep(0.38, 0.65, n1 * 0.65 + n2 * 0.35);
    veg = max(veg, 0.72 * island * flank * lower * coverPatch);
  }
  // (v7: no longer painted. The plants on the ledges are real now, src/veg/scatter.js.)
  veg *= 1.0 - smoothstep(0.6, 2.5, carveM);   // nothing grows under an overhang
  veg *= smoothstep(5.0, 11.0, h + (n1 - 0.5) * 6.0);   // salt spray keeps the foot bare
  // Spray and falling rock keep newly exposed lower ledges bare. The face
  // strip's outward axis identifies rock even when a shelf points straight up.
  float lowLedge = smoothstep(0.5, 0.9, length(vHorizon.yz)) * (1.0 - smoothstep(16.0, 32.0, h));
  veg *= 1.0 - max(lowLedge, 0.85 * sandZone * wallF * (1.0 - smoothstep(uBeachTop + 5.0, uBeachTop + 12.0, h)));
  veg *= 1.0 - sand;
  // A detached slab exposes the limestone even on its upward-facing fracture.
  if (fallenBlock) {
    sand = 0.0;
    veg = 0.0;
    tBanked = 0.0;
    footDust *= 0.2;
  }
  tSandW = sand;
  tVegW = veg;

  float sea = 1.0 - sandZone;
  // The notch receives a range of long-term wave wash and salt spray.
  float notch = sea * (1.0 - smoothstep(6.5, 11.0, h));
  float ochre = sandZone * smoothstep(uBeachTop, uBeachTop + 3.0, h) * (1.0 - smoothstep(uBeachTop + 9.0, uBeachTop + 16.0, h));
  float wet = smoothstep(1.1, 0.35, h) * sandZone;
  float detail = smoothstep(0.6, 0.15, fp);               // close-range layers fade out by here

  Surf s = Surf(vec3(0.5), vec3(0.0), 0.85, 1.0);

  // ---------------------------------------------------------------- limestone
  if (veg < 0.999 && sand < 0.999) {
    setCliffFrame(Nt);
    // Shift the carbonate scan between neighbouring outcrops. The matrix has
    // less colour and normal contrast than polished, deeply veined marble.
    Surf a = cliffScan(L_LIMESTONE, uTile[L_LIMESTONE], vec2(0.0));
    vec3 matrixColor = uGain[L_LIMESTONE] * lin(vec3(0.578, 0.550, 0.513));
    a.color = mix(matrixColor, a.color, 0.56);
    a.dn *= 0.58;

    // The two-metre pore scan remains legible until several centimetres of rock
    // fit inside a pixel. The same footprint applies on both sides of the cove.
    float nearRock = fallenBlock ? 1.0 : max(wallF, footDust);
    float closeR = nearRock * (1.0 - smoothstep(0.035, 0.14, fp));
#ifdef SKIP_CLOSER
    closeR = 0.0;
#endif
    // One bedding scan at its measured 1.83 m scale. The broader beds and
    // ledges come from the authored strata and the mesh. The coarse 5.5 m
    // version of this same scan used to cast a second set of enlarged folds.
    float bedLight = 1.0;
    if (detail > 0.0) {
      Surf beds = cliffScan(L_BEDS, uTile[L_BEDS], vec2(0.23, 0.57));
      bedLight = luma(beds.color) / luma(uGain[L_BEDS] * lin(vec3(0.482, 0.322, 0.194)));
      a.color *= mix(1.0, clamp(bedLight, 0.65, 1.30), 0.48 * detail);
      a.dn += beds.dn * (0.53 + 0.19 * closeR) * detail;
      a.ao *= mix(1.0, beds.ao, 0.57 * detail);
      a.color *= mix(vec3(1.0), vec3(1.025, 0.985, 0.925), ochre * detail);
    }

    if (closeR > 0.01) {
      // The pore scan spans two metres throughout the wall. Varying tile
      // width with position used to fold its coordinates across the north toe.
      Surf grain = cliffScan(L_WET, uTile[L_WET], vec2(0.61, 0.19));
      float grainLight = luma(grain.color) / luma(uGain[L_WET] * lin(vec3(0.271, 0.251, 0.215)));
      a.color *= mix(1.0, clamp(grainLight, 0.70, 1.25), 0.62 * closeR);
      a.dn += grain.dn * (1.02 * closeR);
      a.ao *= mix(1.0, grain.ao, 0.61 * closeR);
      a.rough = mix(a.rough, grain.rough, 0.40 * closeR);
      float hollow = 1.0 - smoothstep(0.55, 1.0, bedLight * grainLight);
      a.color = mix(a.color, uSandAlb * 0.9, footDust * max(hollow, 0.35) * 0.8);
    }

    // The bedding: each bed its own shade, grey or creamy, the seams between them darker
    // and cut back, and the fine relief of the beds tilting the surface up and down.
    // How strongly the beds stand out: by stretches of the island, and coming and going
    // along a face over tens of metres, so the ledges are not ruled lines.
    float m = strataStrength(g) * wallF * (0.35 + 1.1 * tn(vec2(along * 0.045 + 3.0, bc * 0.09)));
    // And each parting comes and goes along the face (the noise changes about once a bed),
    // so the lines are not ruled right across it.
    m *= 0.25 + 0.75 * smoothstep(0.3, 0.7, tn(vec2(along * 0.06 + 11.0, bc * 1.2)));
    tLedgeSky = mix(1.0, SB.a, min(m * 1.2, 1.0));
    a.color *= mix(1.0, SA.b, 0.9 * wallF);
    a.color *= mix(vec3(1.0), mix(vec3(0.95, 0.985, 1.03), vec3(1.05, 1.0, 0.9), SA.a), 0.85 * wallF);
    a.color *= 1.0 - 0.28 * SB.b * m;
    a.dn += vec3(0.0, -clamp(SA.g, -1.5, 1.5) * m * 0.5, 0.0);
    // The ledges above shade the beds below them. How steeply the sun comes down past a
    // ledge depends on how the face is turned to it; the table (strata.js) holds, for each
    // steepness, how far the highest ledge within 6 m above cuts into the sunlight.
    vec2 nh = N.xz;
    float nhl = length(nh);
    if (m > 0.02 && nhl > 0.3) {
      float toward = dot(uSunDirW.xz, nh / nhl);
      if (toward > 0.0) {
        float K = m * uSunDirW.y / max(toward, 1e-3);
        float row = clamp(log2(K / 0.25) / 0.62, 0.0, SHADOW_ROWS - 1.0);
        float margin = textureGrad(uStrataC, vec2(su, (row + 0.5) / SHADOW_ROWS), sdx, sdy).r;
        float soft = max(0.03, 1.5 * fpz);
        // The table is in unscaled relief metres. K accounts for the local strength when
        // finding the occluder; its margin still needs that same strength to be in world
        // metres, like the bias and pixel footprint. Otherwise millimetre ledges on smooth
        // rock cast full black seams. Zero margin is tangent to the sun and remains lit.
        tFineShadow = mix(1.0, 1.0 - smoothstep(0.01, 0.01 + 2.0 * soft, margin * m), wallF);
      }
    }

    // Runoff streaks down the faces: narrow dark grey-brown stains below the ledges, in
    // some stretches of face and not others.
    float streak = tfbm(vec2(along * 0.55, h * 0.02), 3.0, fp);
    float streaky = smoothstep(0.45, 0.7, tn(vec2(along * 0.03 + 7.0, h * 0.01)));
    a.color = mix(a.color, a.color * vec3(0.62, 0.6, 0.57), smoothstep(0.55, 0.8, streak) * 0.6 * streaky * wallF);
#ifndef SKIP_WEATHER
    // Weathering at the scale of the whole face: dark grey zones where water runs and
    // lichen grows, and creamy ochre ones where rock fell away more recently. Tens of metres
    // across and running down the face (built from noise already worked out above: the map
    // noise is constant down a vertical face, the streak noise changes slowly with height).
    float dirt = n2 * 0.65 + streaky * 0.35;
    a.color = mix(a.color, a.color * vec3(0.56, 0.57, 0.58), smoothstep(0.55, 0.72, dirt) * 0.7 * wallF);
    a.color = mix(a.color, a.color * vec3(1.1, 1.0, 0.8), smoothstep(0.6, 0.74, n1 * 0.7 + (1.0 - streaky) * 0.3) * 0.8 * wallF);
    // Small joints intersect the beds on a fixed geological plane. Their shaded
    // inner face is paired with a lit lip and vanishes below the pixel footprint.
    if (detail > 0.01 && wallF > 0.05) {
      vec2 strike = vec2(0.81, 0.59);
      float plane = dot(g, strike) + h * 0.19;
      float u = plane / 7.8;
      float cell = floor(u);
      float offset = 0.24 + 0.49 * th12(vec2(cell, 5.1));
      float chip = tn(vec2(plane * 0.65, h * 1.25)) - 0.5;
      float gap = (fract(u) - offset) * 7.8 + 0.18 * chip;
      float portion = smoothstep(0.46, 0.70, tn(vec2(cell * 4.1, bc * 0.26)));
      float width = 0.032 + 0.12 * portion;
      float fade = portion * wallF * (1.0 - smoothstep(0.08, 0.32, fp));
      float core = 1.0 - smoothstep(0.0, width + fp, abs(gap));
      float edge = smoothstep(0.0, width, abs(gap)) * (1.0 - smoothstep(width, 3.0 * width + fp, abs(gap)));
      vec3 axis = vec3(strike.x, 0.19, -strike.y);
      a.dn -= (axis - N * dot(N, axis)) * sign(gap) * edge * fade * 0.45;
      a.color *= 1.0 - 0.19 * core * fade;
      a.ao *= 1.0 - 0.23 * core * fade;
    }
#endif
    // Salt-worn limestone retains a light carbonate matrix below the cliff.
    // Iron follows isolated channels in sheltered rock and collects in recesses.
    float beachWall = sandZone * (1.0 - smoothstep(19.0, 37.0, h));
    float seep = smoothstep(0.54, 0.72, streaky * 0.38 + n2 * 0.42 + SA.a * 0.20);
    float recess = smoothstep(0.4, 4.8, carveM);
    vec3 chalk = vec3(1.045, 1.010, 0.918);
    float mineralLight = luma(a.color);
    a.color = mix(a.color, mineralLight * chalk * 1.13, 0.87 * beachWall);
    a.color *= mix(vec3(1.0), vec3(0.86, 0.81, 0.72), seep * recess * beachWall);
    // The prevailing swell comes from the southwest. Seaward ledges receive
    // splash higher than sheltered faces, while fractured beds drain unevenly.
    if (notch > 0.001) {
      vec2 outMap = vec2(vHorizon.y, -vHorizon.z);
      if (dot(outMap, outMap) < 0.25) outMap = vec2(N.x, -N.z);
      float exposure = clamp(0.45 - 0.55 * dot(outMap, vec2(0.643, 0.766)), 0.0, 1.0);
      float shelter = tn(g * 0.054 + vec2(6.2, 1.8));
      float pockets = tn(vec2(along * 0.36, bc * 0.61) + 11.2);
      float washTop = 0.65 + 2.65 * exposure + 1.45 * (shelter - 0.35);
      float washH = h + 0.92 * (pockets - 0.5) + 0.28 * (SA.a - 0.5);
      float damp = notch * (1.0 - smoothstep(washTop - 0.85, washTop + 1.2, washH));
      float algae = damp * smoothstep(0.35, 0.68, 0.62 * pockets + 0.38 * n2)
                  * (0.42 + 0.55 * (1.0 - exposure));
      Surf wr = cliffScan(L_WET, uTile[L_WET], vec2(0.0));
      a.dn = mix(a.dn, a.dn * 0.7 + wr.dn * 0.65, damp);
      a.color *= mix(vec3(1.0), vec3(0.40, 0.49, 0.50), damp);
      a.color = mix(a.color, wr.color * vec3(0.70, 0.98, 0.73), algae);
      a.rough = mix(a.rough, mix(0.56, 0.38, pockets), damp);
      float salt = smoothstep(washTop + 0.25, washTop + 1.35, washH)
                 * (1.0 - smoothstep(washTop + 2.4, washTop + 4.6, washH));
      salt *= notch * smoothstep(0.41, 0.70, 0.60 * shelter + 0.40 * pockets);
      a.color = mix(a.color, vec3(0.52, 0.50, 0.44), salt * 0.53);
      a.rough = mix(a.rough, 0.94, salt * 0.50);
    }
    s = a;
  }

  // ---------------------------------------------------------------- ground under the plants
  if (veg > 0.001) {
    Surf gr = triplanar(L_GROUND, uTile[L_GROUND], vec2(0.0));
    Surf g2 = triplanar(L_GROUND, uTile[L_GROUND] * 3.1, vec2(0.61, 0.13));
    mixSurf(gr, g2, smoothstep(0.35, 0.65, n2));
    // Field-scale cover: greener patches, paler grass, straw where it has dried.
    float cover = tfbm(g * 0.009 + 3.7, 110.0, fp);
    gr.color *= mix(vec3(1.0), vec3(0.8, 0.88, 0.78), smoothstep(0.52, 0.68, cover));
    gr.color *= mix(vec3(1.0), vec3(1.15, 1.12, 1.08), smoothstep(0.42, 0.3, cover));
    gr.color = mix(gr.color, gr.color * vec3(1.9, 1.5, 1.35), smoothstep(0.6, 0.78, n2) * 0.6);
    // (v10) Up on the headland the ground between the scrub is drier, olive and straw with
    // bare earth, where it was a lime lawn; greener down the gullies.
    float headland = 1.0 - smoothstep(180.0, 320.0, length(g - vec2(60.0, 60.0)));
    // (From the noise already worked out: another fbm here cost 5% of the overview.)
    float dryG = headland * smoothstep(0.4, 0.62, n2 * 0.7 + n1 * 0.3) * smoothstep(0.85, 0.6, up);
    gr.color = mix(gr.color, vec3(luma(gr.color)) * vec3(1.5, 1.2, 0.62), clamp(headland * 0.15 + dryG * 0.3, 0.0, 0.5));
    // And from a way off the cover is greyer, as the plants are (impostors.js).
    float farG = smoothstep(50.0, 220.0, distance(P, cameraPosition));
    gr.color = mix(gr.color, vec3(luma(gr.color)) * vec3(0.98, 1.04, 0.8), 0.5 * farG);
    // Under the crowns (v7, the worker's canopy cover in the data's alpha on land): leaf
    // litter and bare earth, and shade, which the lighting takes from tCanopy.
    float canopy = clamp(-D.a, 0.0, 1.0);
    gr.color = mix(gr.color, vec3(luma(gr.color)) * vec3(0.72, 0.7, 0.6), canopy);
    // Near the camera the grass is real (the tussocks, src/veg/, up to 15 m): the ground under
    // it is straw and earth. Further off the ground carries the grass's colour itself.
    float litter = 1.0 - smoothstep(10.0, 15.0, distance(P, cameraPosition));
    vec3 straw = vec3(0.15, 0.12, 0.062) * (0.55 + 0.9 * luma(gr.color) / 0.1) * (0.85 + 0.3 * n1);
    gr.color = mix(gr.color, straw, litter * 0.85);
    tCanopy = canopy * veg;
    mixSurf(s, gr, veg);
  }

  // ---------------------------------------------------------------- sand
  if (sand > 0.001) {
    // Below the swash's reach the sand is packed firm and smooth, and wet; above it people
    // have trampled it, more in some places than others. Both from close-range scans; further
    // off, where a footprint is smaller than a pixel, patches of tone and the sand's own
    // colour. (v1 used the aerial scan here at two scales: its wind ripples came out half a
    // metre apart, and the photos show trampled sand, not ripples.)
    // The swash (swash.js, the same sheets the sea draws): the sand it covers is soaked, just
    // after the backwash has left it is a mirror of water for a couple of seconds, then it
    // drains to dark wet sand that dries out over a minute or so. Above the highest recent
    // swash it is damp for a while (the big waves of a set wet it) and then dry, with a
    // ragged line between.
    // Drainage is slower in fine carbonate deposits and faster on coarse shell sand.
    // The mapped edge, film thickness and drying age come from the actual running sheets.
    float hs = h + (n1 - 0.5) * 0.15;
    float top = uRunup * (1.20 + 0.24 * (n2 - 0.5));
    float firm = 1.0 - smoothstep(top - 0.16, top + 0.43, hs);
    float wetS = 0.0;
#ifdef SKIP_SWASH
    if (false) {
#else
    if (h < uRunup * 1.85 + 0.4 && h > SW_RUNDOWN - 0.15 && sandZone > 0.0) {
#endif
      vec4 sheet = swashMap(g);
      float covered = smoothstep(-0.002, 0.004, sheet.x);
      if (covered >= 1.0) {
        wetS = 1.0;
      } else {
        float fines = 0.64 * tn(g * 0.092 + vec2(7.1, 4.2)) + 0.36 * tn(g * 0.43 - 5.8);
        float pores = tn(g * 3.1 + vec2(11.2, 1.6));
        float drains = mix(0.9, 4.8, clamp(0.7 * fines + 0.3 * pores, 0.0, 1.0));
        vec2 deposit = vec2(0.0);
        if (sheet.z >= 0.0) deposit = vec2(1.0);
        else if (sheet.z > -60.0) deposit = sandPoreResponse(g, mix(19.0, 43.0, fines), drains);
        wetS = max(max(covered, 1.0 - smoothstep(0.08, 0.58, h)), deposit.x);
        // The neighbouring sheet contributes at most 0.55 to this maximum.
        if (wetS < 0.55) {
          vec2 downhill = vec2(N.x, -N.z);
          downhill /= max(0.055, length(downhill));
          vec4 below = swashMap(g + downhill * mix(0.38, 1.4, fines));
          float belowAge = max(-below.z, 0.0);
          float fringe = (1.0 - smoothstep(36.0, 60.0, belowAge)) * exp(-belowAge / 32.0);
          wetS = max(wetS, 0.55 * fringe);
        }
        if (wetS < 0.64) {
          // setSize <= 1.35. The largest prior runup is below 1.64 times
          // uRunup, even with the strongest local wave and shore variations.
          float sorting = fines - 0.5;
          float lowest = 0.30 + 0.075 + sorting * 0.23;
          float highest = max(0.30, 1.64 * uRunup) + 0.075 + sorting * 0.23;
          if (h <= lowest - 0.15) wetS = 0.64;
          else if (h < highest + 0.17) {
            float upper = sandPriorReach(g) + 0.075 + sorting * 0.23;
            float oldDamp = 1.0 - smoothstep(upper - 0.15, upper + 0.17, h);
            wetS = max(wetS, 0.64 * oldDamp);
          }
        }
        if (deposit.y > 0.0) {
          float poreBreak = mix(0.42, 1.0, smoothstep(-0.06, 0.17, fines - 0.44 + (pores - 0.5) * 0.76));
          tGloss = (1.0 - covered) * deposit.y * poreBreak;
        }
      }
    } else if (h < 0.0) wetS = 1.0;
    // (Single octaves of noise here: the sand covers most of the frame on the beach, and at
    // these scales the eye cannot tell them from fbm.)
    // Wind, weather and a few visitors disturb the dry surface without covering it in prints.
    float trample = 0.0;
    if (firm < 1.0)
      trample = (1.0 - firm) * (0.38 + 0.27 * smoothstep(0.25, 0.7, 0.65 * tn(g * 0.07 + 5.3) + 0.35 * tn(g * 0.19 + 1.1)));
    Surf sd = Surf(uSandAlb, vec3(0.0), 0.92, 1.0);
    // A raised backshore retains pale blown carbonate. Denser grains are left
    // in swash-sorted lenses. Their long axis follows the surveyed shore.
    float inlandM = max(-D.g, 0.0);
    vec2 beachAxes = vec2(g.y + 0.18 * g.x, inlandM);
    float longDeposit = tn(beachAxes * vec2(0.044, 0.115) + vec2(3.7, 15.2));
    float channels = tn(beachAxes * vec2(0.16, 0.38) + vec2(7.4, 2.9) + longDeposit * 1.7);
    float shellFraction = smoothstep(0.28, 0.76, 0.60 * longDeposit + 0.23 * n2 + 0.17 * channels);
    float lag = smoothstep(0.37, 0.78, 0.63 * channels + 0.37 * (1.0 - longDeposit));
    float backshore = smoothstep(5.0, 25.0, inlandM);
    float mineral = lag * mix(0.84, 0.55, backshore);
    float openBeach = smoothstep(2.5, 7.5, vFoot);
    vec3 baseDeposit = mix(vec3(0.81, 0.77, 0.69), vec3(1.06, 1.055, 1.025), shellFraction);
    baseDeposit *= mix(vec3(1.0), vec3(0.70, 0.66, 0.60), mineral);
    sd.color *= mix(vec3(1.0), baseDeposit, openBeach);
    float grainW = 1.0 - smoothstep(0.008, 0.04, fp);
    float grain = tn(g * 8.5 + 11.7);
    sd.color *= 1.0 + (grain - 0.5) * 0.09 * grainW;
    // From further off, the aerial scan's variation in colour (its ripples are too small to
    // see from there; up close they came out half a metre apart, which the photos do not show).
    float farW = smoothstep(0.03, 0.12, fp);
    if (farW > 0.0) {
      mat2 Ra = mat2(0.8, 0.6, -0.6, 0.8);
      vec2 qa = Ra * triP.xz / uTile[L_SAND];
      vec3 ac = textureGrad(uSurfColor, vec3(qa, float(L_SAND)), Ra * triDx.xz / uTile[L_SAND], Ra * triDy.xz / uTile[L_SAND]).rgb * uGain[L_SAND];
      sd.color *= mix(vec3(1.0), ac / uSandAlb, farW * 0.7);
    }
    float nearW = 1.0 - smoothstep(0.1, 0.4, fp);
#ifdef SKIP_SANDNEAR
    nearW = 0.0;
#endif
    if (nearW > 0.0) {
      // Trampled: the scan twice, turned and scaled against each other so its 2 m tile does
      // not repeat, handing over through a noise.
      // (The second sampling and the firm sand only where a pixel is small enough to tell:
      // from the trail above, one sampling of the trampled scan is all the eye gets.)
      float close = 1.0 - smoothstep(0.015, 0.03, fp);
      Surf a = Surf(uSandAlb, vec3(0.0), 0.9, 1.0);
      // On fully packed close sand the firm scan supplies all four values.
      if (firm < 1.0 || close <= 0.0) {
        a = topLayer(L_SAND_DRY, uTile[L_SAND_DRY], vec2(1.0, 0.0), vec2(0.0), true);
#ifdef SKIP_SANDB
        if (false) {
#else
        if (close > 0.0) {
#endif
          Surf b = topLayer(L_SAND_DRY, uTile[L_SAND_DRY] * 1.37, vec2(0.8, 0.6), vec2(0.31, 0.77), true);
          mixSurf(a, b, smoothstep(0.3, 0.7, tn(g * 0.33 + 2.0)) * close);
        }
        a.dn *= mix(0.50, 0.90, trample);
      }
      if (firm > 0.001) {
        if (close > 0.0) {
          Surf fs = topLayer(L_SAND_FIRM, uTile[L_SAND_FIRM], vec2(0.6, -0.8), vec2(0.13, 0.4), true);
          fs.color = mix(uSandAlb, fs.color, close);
          fs.dn *= close;
          mixSurf(a, fs, firm);
        } else {
          // Further off, packed sand is the same colour, smoother.
          a.color = mix(a.color, uSandAlb, firm * 0.6);
          a.dn *= 1.0 - firm * 0.7;
        }
      }
      // Preserve the contrast of the physical grain scan in linear light.
      // Coarser dark fragments survive in sheltered deposits between the pale grains.
      vec3 scanRatio = max(vec3(0.04), a.color / uSandAlb);
      float scannedDark = 1.0 - smoothstep(0.57, 0.98, dot(scanRatio, vec3(0.22, 0.70, 0.08)));
      float minerals = openBeach * grainW * scannedDark * mix(0.22, 0.48, lag);
      scanRatio *= mix(vec3(1.0), vec3(0.62, 0.55, 0.49), minerals);
      sd.color *= mix(vec3(1.0), scanRatio, nearW * 0.96);
      sd.dn = a.dn * nearW;
      sd.rough = mix(sd.rough, a.rough, nearW);
      sd.ao = mix(1.0, a.ao, nearW * 0.7);
    }
    // The relief: lumps and hollows, and footprints up close. The footprints lie on the dry
    // sand; below the swash's reach only a few fresh ones, shallow.
    // (Only above the water: the seabed of the whole bay counts as sand, and from the air this
    // ran over all of it, under water where none of it shows.)
    float reliefW = (1.0 - smoothstep(0.15, 0.5, fp)) * smoothstep(-0.6, -0.2, h);
#ifdef SKIP_SANDRELIEF
    reliefW = 0.0;
#endif
    if (reliefW > 0.0) {
      // Metre-scale loose deposits are soft on the upper beach. Their
      // physical relief already comes from the shared floor heightfield.
      // The scan and these shallow hollows add the scale below that mesh.
      mat2 wind = mat2(0.83, -0.56, 0.56, 0.83);
      vec2 q = wind * g;
      vec3 l1 = tnd(q * vec2(0.65, 1.1) + vec2(2.1, 9.7));
      vec3 drift = tnd(q * vec2(0.23, 0.37) + vec2(7.3, 3.1));
      float loose = (1.0 - 0.85 * firm) * (1.0 - 0.36 * trample);
      float hollow = max(0.0, 0.68 - l1.x);
      float lumpH = loose * ((drift.x - 0.5) * 0.075 - 0.103 * hollow * hollow);
      vec2 slope = loose * transpose(wind) * (l1.yz * vec2(0.65, 1.1) * (0.206 * hollow)
                                     + drift.yz * vec2(0.23, 0.37) * 0.075);
      float exposed = smoothstep(-0.08, 0.42, h) * (1.0 - smoothstep(2.3, 3.2, h));
      if (exposed > 0.0) {
        vec2 mapX = vec2(triDx.x, -triDx.z);
        vec2 mapY = vec2(triDy.x, -triDy.z);
        mat2 bedFrame = mat2(rippleAlong.x, rippleAcross.x, rippleAlong.y, rippleAcross.y);
        vec2 bed = bedFrame * g;
        vec2 bedX = bedFrame * mapX;
        vec2 bedY = bedFrame * mapY;
        vec3 waves = sandRipplePacket(bed, bedX, bedY, vec2(18.19, 31.73))
                   + sandRipplePacket(bed, bedX, bedY, vec2(71.36, 52.40)) * 0.64;
        float packetW = exposed * (0.43 + 0.57 * firm) * (1.0 - 0.39 * trample);
        slope += packetW * (waves.y * rippleAlong + waves.z * rippleAcross);
        lumpH += packetW * waves.x;
        sd.color *= 1.0 + (drift.x - 0.5) * 0.16 * (1.0 - firm);
        // A slightly finer, darker fraction settles in a trough. Its colour
        // follows deposition while the actual normal supplies directional light.
        sd.color *= 1.0 - min(0.055, max(0.0, -waves.x) * packetW * 6.0);
      } else {
        sd.color *= 1.0 + (drift.x - 0.5) * 0.16 * (1.0 - firm);
      }
      // Loose hollows and displaced lips are tens of centimetres across.
      // Warping both by the *same* coarse deposits keeps their mass paired.
      float contourW = loose * (1.0 - smoothstep(0.07, 0.24, fp));
      if (contourW > 0.001) {
        const vec2 scales = vec2(1.8, 3.05);
        const vec2 warpA = vec2(0.93, -0.71);
        const vec2 warpB = vec2(-0.68, 0.55);
        vec2 grainBed = q * scales + warpA * l1.x + warpB * drift.x;
        vec3 hollowCut = sandScoop(grainBed + vec2(3.71, 8.19));
        vec3 leeFill = sandScoop(grainBed + vec2(3.30, 8.04));
        float mass = 0.81 * leeFill.x - hollowCut.x;
        vec2 dMass = 0.81 * leeFill.yz - hollowCut.yz;
        vec2 dQ = dMass * scales
                + dot(dMass, warpA) * l1.yz * vec2(0.65, 1.1)
                + dot(dMass, warpB) * drift.yz * vec2(0.23, 0.37);
        float cutDepth = contourW * 0.055;
        slope += cutDepth * (transpose(wind) * dQ);
        lumpH += cutDepth * mass;
        float cavity = max(0.0, -mass);
        // The sheltered pocket sees less sky. Its radius is about 14 cm.
        // Integrating cosine-weighted sky above the lip gives r²/(r²+h²).
        float wall = cutDepth * cavity / 0.14;
        sd.ao /= 1.0 + wall * wall;

        // Lighter carbonate is blown onto the lip. Coarser red-brown shell
        // grit and dense mineral grains concentrate on the deflated floor.
        // The dark grains follow the resolved scan, while unresolved grains
        // average to the same areal fraction in the middle distance.
        float scanGrain = luma(sd.color) / max(0.001, luma(uSandAlb));
        float resolved = 1.0 - smoothstep(0.007, 0.03, fp);
        float coarseGrain = 1.0 - smoothstep(0.65, 1.13, scanGrain);
        float shelter = smoothstep(-0.09, 0.72, -mass);
        float gritShare = contourW * shelter * (0.095 + 0.32 * mix(0.29, coarseGrain, resolved));
        sd.color = mix(sd.color, uSandAlb * vec3(0.29, 0.16, 0.115), gritShare);
        sd.rough = mix(sd.rough, 0.86, gritShare);
      }
      // Small irregular clods and pores interrupt the ripple crests. They fade
      // before becoming subpixel speckles; millimetre grain comes from the scans.
      float microW = (1.0 - smoothstep(0.035, 0.10, fp)) * (1.0 - firm);
      vec3 grains = tnd(q * vec2(2.7, 4.6) + vec2(3.8, 7.1));
      slope += transpose(wind) * (grains.yz * vec2(2.7, 4.6)) * (0.012 * microW);
      lumpH += (grains.x - 0.5) * 0.012 * microW;
      sd.color *= 1.0 + (grains.x - 0.5) * 0.20 * microW;
      sd.ao *= 1.0 - 0.17 * (1.0 - grains.x) * microW;
      // Irregular centimetre hollows survive in the middle-distance material as
      // accumulated darker pores. Filter the tiny granules, not this deposited pattern.
      float deposits = (1.0 - firm) * (0.5 + 0.5 * smoothstep(0.25, 0.75, drift.x));
      float pore = smoothstep(0.52, 0.84, 1.0 - grains.x) * (1.0 - smoothstep(0.06, 0.18, fp));
      sd.color *= 1.0 - 0.10 * pore * deposits * reliefW;
      sd.ao *= 1.0 - 0.15 * pore * deposits * reliefW;
      sd.rough = clamp(sd.rough + 0.045 * deposits * (grains.x - 0.5), 0.75, 1.0);
      // A few coral/shell chips among fine grains. Their 1–3 cm size is filtered,
      // and their density follows deposits rather than filling the whole beach.
      float fragmentW = (1.0 - smoothstep(0.012, 0.035, fp)) * (1.0 - firm);
      if (fragmentW > 0.01) {
        vec2 cell = floor(g * 9.0), f = fract(g * 9.0);
        float seed = th12(cell + 13.7);
        vec2 centre = 0.25 + 0.5 * vec2(th12(cell + 2.8), th12(cell + 8.3));
        vec2 d = (f - centre) * vec2(0.8, 1.3);
        float radius = mix(0.065, 0.14, th12(cell + 4.1));
        float aa = max(0.015, fp * 9.0);
        float chip = (1.0 - smoothstep(radius - aa, radius + aa, length(d)))
                   * step(0.965 - 0.018 * drift.x, seed) * fragmentW;
        sd.color *= mix(vec3(1.0), vec3(1.12, 1.09, 1.025), chip);
        sd.ao *= 1.0 - 0.16 * chip;
        slope += d * (0.30 * chip);
      }
      float stepWeight=(1.0-smoothstep(.031,.096,fp))*smoothstep(.015,.12,h)*sand;
      float depthW=mix(1.0,.60,firm)*(1.0-smoothstep(.67,1.0,wetS));
      vec4 tr=beachPrints(g,P,fp,depthW);
      float cav=smoothstep(.0004,.022,-tr.z)*stepWeight;
      float pressed=smoothstep(.0008,.011,-tr.z)*stepWeight;
      float rim=smoothstep(.001,.009,tr.z)*stepWeight;
      slope*=reliefW*(1.0-.65*cav);
      sd.dn+=vec3(-slope.x,0.0,slope.y)+vec3(tr.x,0.0,tr.y)*stepWeight;
      sd.color*=(1.0-.21*cav-.22*pressed+.045*rim)*(1.0+lumpH*1.5*reliefW);
      sd.rough=mix(sd.rough,.63,pressed*.42);
      sd.ao*=1.0-.23*cav;
      tFineShadow*=mix(1.0,tr.w,stepWeight);
      // The pits shade the sun too: grains and the pit's own rim throw tiny shadows the
      // relief is too coarse to cast. And trodden sand seen at a low angle shows more of the
      // shaded sides of its lumps than it does from above (from the clifftop, looking down at
      // 25 degrees and more, this is 1: the viewpoint's sand stays as measured).
      // (Into the occlusion, which the lighting already takes for the sun too: another value
      // kept alive to the lighting costs this shader a lot, whatever it does.)
      vec3 Vs = normalize(cameraPosition - P);
      sd.ao *= (1.0 - 0.3 * cav) * mix(1.0, 0.62 + 0.38 * smoothstep(0.06, 0.4, Vs.y), trample * reliefW);
    }
    // Millimetre-scale grains and the broken shell fraction, attached to map
    // coordinates. The normal, pale flake and mineral colour share one bed.
    float grainRead = (1.0 - smoothstep(0.005, 0.020, fp)) * (1.0 - 0.63 * firm);
    float grainTextureSize = float(textureSize(uSurfColor, 0).x);
    if (grainRead > 0.005 && grainTextureSize >= 1024.0) {
      const mat2 bearing = mat2(0.8, -0.6, 0.6, 0.8);
      vec2 grainSite = bearing * g / 0.36 + vec2(0.37 * n1, 0.49 * n2);
      vec2 grainUV = (vec2(16.0) + 480.0 * fract(grainSite)) / grainTextureSize;
      float k = 480.0 / (0.36 * grainTextureSize);
      vec2 dx = k * bearing * vec2(triDx.x, -triDx.z);
      vec2 dy = k * bearing * vec2(triDy.x, -triDy.z);
      vec2 tile = vec2(512.0, 0.0) / grainTextureSize;
      float grainTone = textureGrad(uSurfColor, vec3(grainUV, 4.0), dx, dy).a * 2.0 - 1.0;
      vec2 slopes = vec2(textureGrad(uSurfColor, vec3(grainUV + tile, 4.0), dx, dy).a,
                         textureGrad(uSurfColor, vec3(grainUV + tile.yx, 4.0), dx, dy).a) * 2.0 - 1.0;
      float mineralType = textureGrad(uSurfColor, vec3(grainUV + tile + tile.yx, 4.0), dx, dy).a * 2.0 - 1.0;
      float heavy = max(-mineralType, 0.0), flake = max(mineralType, 0.0);
      float localShare = grainRead * mix(0.65, 1.0, lag);
      sd.color *= 1.0 + localShare * (grainTone * 1.05 - vec3(0.10, 0.24, 0.30) * heavy + vec3(0.00, 0.04, 0.12) * flake);
      vec2 grainSlope = transpose(bearing) * slopes;
      sd.dn += vec3(-grainSlope.x, 0.0, grainSlope.y) * localShare * 0.70;
      sd.rough = clamp(sd.rough + localShare * (0.045 * heavy - 0.12 * flake), 0.58, 1.0);
    }
    // Further off, where a print is smaller than a few pixels: trodden sand as a mottle of
    // slightly darker and lighter patches, so the beach still has a grain going into the distance.
    float farMottle = smoothstep(0.03, 0.09, fp) * (1.0 - firm) * step(0.0, h);
#ifdef SKIP_FARMOTTLE
    farMottle = 0.0;
#endif
    if (farMottle > 0.0) sd.color *= 1.0 + farMottle * ((tn(g * 3.1) - 0.5) * 0.3 + (n1 - 0.5) * 0.2 - 0.08 * trample);
    // Along the foot of the walls (vFoot: metres out from it).
    // Where the swash reaches the rock it leaves a narrow maroon band (the red grains of
    // foraminifera and coralline algae it sorts out there, beach-white-sand-surf.jpg); all
    // along the foot grit and pebbles fallen from the wall, thinning out over a few metres;
    // and in under the overhangs the sand is greyer with rock dust.
#ifndef SKIP_FOOT
    if (vFoot < 5.0) {
#else
    if (false) {
#endif
      float fd = vFoot + (tn(g * 0.7) - 0.5) * 0.7 + (tn(g * 3.1) - 0.5) * 0.25;
      float reachFoot = 1.0 - smoothstep(top - 0.1, top + 0.5, h);
      float band = (1.0 - smoothstep(0.1, 0.75, fd)) * reachFoot;
      sd.color = mix(sd.color, sd.color * vec3(0.55, 0.3, 0.27), band * 0.75);
      float grit = 1.0 - smoothstep(-0.5, 3.2, fd);
      if (grit > 0.01 && fp < 0.08) {
        // Sparse chips and small fragments of the actual limestone, in short pockets at
        // the toe rather than a uniform carpet of bright grains.
        vec2 gc = g * 4.5;
        vec2 ci = floor(gc);
        float r = th12(ci);
        vec2 off = vec2(th12(ci + 17.1), th12(ci + 3.7)) * 0.6 + 0.2;
        float dist = length(fract(gc) - off);
        float size = 0.12 + 0.22 * th12(ci + 9.3);
        float pocket = 0.55 + 0.45 * tn(g * 0.16);
        float stone = (1.0 - smoothstep(size * 0.65, size, dist)) * step(1.0 - grit * pocket * 0.36, r) * smoothstep(0.08, 0.025, fp);
        vec3 stoneCol = sd.color * mix(vec3(0.5, 0.54, 0.56), vec3(0.72, 0.7, 0.67), th12(ci + 5.5));
        sd.color = mix(sd.color, stoneCol, stone);
        sd.dn += vec3(fract(gc) - off, 0.0).xzy * vec3(1.0, 0.0, -1.0) * stone * 2.5;
        sd.ao *= 1.0 - 0.3 * (1.0 - smoothstep(size, size * 1.6, dist)) * step(1.0 - grit * pocket * 0.36, r) * (1.0 - stone);
      }
      sd.color *= mix(vec3(1.0), vec3(0.97, 0.94, 0.9), grit * 0.6);
      sd.color *= mix(vec3(1.0), vec3(0.87, 0.88, 0.86), grit * (0.4 + 0.3 * tn(g * 0.45)));
      sd.color *= mix(vec3(1.0), vec3(0.82, 0.8, 0.78), vRock.x);
      sd.ao *= 1.0 - 0.16 * grit * (1.0 - smoothstep(0.1, 1.3, max(fd, 0.0)));
    }
    // Wet sand: water in the pores, darker and a little more saturated.
    tWet = wetS * sand;
    // Pore water suppresses diffuse scattering before a continuous reflective skin forms.
    vec3 wetTransmission = uWetTint * vec3(0.79, 0.77, 0.73);
    sd.color *= mix(vec3(1.0), wetTransmission, wetS);
    sd.rough = mix(sd.rough, mix(0.54, 0.27, tGloss), wetS);
    sd.dn *= 1.0 - wetS * (0.25 + 0.48 * tGloss);
    mixSurf(s, sd, sand);
  }

  // Decimetre pockets of dark topsoil stay under roots. On the exposed cut,
  // the smaller soil crumbs give way to a pale, broken limestone subsoil.
  // World-vertical bedding crosses the face, while runoff cuts across it.
  float verge = vWorldNormal.w * (1.0 - sand) * (1.0 - smoothstep(35.0, 65.0, distance(P,cameraPosition)));
  if (verge > 0.006) {
    vec2 fall = normalize(vec2(N.x, -N.z) + vec2(0.00001));
    vec2 alongContour = vec2(-fall.y, fall.x);
    float pocket = tn(g * 0.85 + 9.2) * 0.66 + tn(g * 2.40 + 16.7) * 0.34;
    float broken = tn(g * 3.8 + vec2(5.6, 13.2));
    float elevation = h + dot(g, vec2(0.06, -0.09)) + 0.32 * pocket;
    float bedding = tn(vec2(dot(g,vec2(0.55,0.31)),elevation * 3.8)) * 0.64
                  + tn(vec2(dot(g,vec2(-0.32,0.51)),elevation * 9.5)) * 0.36;
    float stone = smoothstep(0.51, 0.72, bedding + 0.18 * (broken - 0.5) - 0.15 * (pocket - 0.5));
    // The cut projects onto the same metric planes as the limestone. Retain
    // albedo, shadow and normal detail coherently down to a walking pixel.
    Surf mineral = triplanar(L_BEDS, 1.45, vec2(0.23,0.61));
    float textureValue = clamp(luma(mineral.color) / 0.21, 0.30, 2.1);
    vec3 earth = mix(vec3(0.115,0.064,0.031),vec3(0.225,0.155,0.083),pocket);
    float ledge = smoothstep(0.35,0.68,stone) * (0.6 + 0.4 * broken);
    vec3 ochre = mix(earth, vec3(0.33,0.265,0.177), ledge);
    mineral.color = ochre * (0.56 + 0.68 * textureValue);
    mineral.dn *= 0.64 + 0.30 * ledge;
    mineral.rough = mix(0.93,0.79,stone);
    mineral.ao = mix(0.86,1.0,mineral.ao);
    mixSurf(s,mineral,verge);
  }

  tNormalW = normalize(N + s.dn * 0.9);
  // Banked sand lies at its angle of repose (about 33 degrees), whatever the rock under it does.
  if (tBanked > 0.0) {
    vec2 oh = vec2(N.x, N.z);
    vec3 repose = normalize(vec3(oh / max(length(oh), 1e-3) * 0.65, 1.0).xzy);
    tNormalW = normalize(mix(tNormalW, normalize(repose + s.dn * 0.9), tBanked));
  }
  tRough = clamp(s.rough, 0.2, 1.0);
  tAO = s.ao * (1.0 - 0.4 * tCanopy);
  vec3 col = s.color;

  if (uClay > 0.5) { col = lin(vec3(0.74, 0.72, 0.68)); tNormalW = N; tAO = 1.0; tRough = 0.93; }
  // clay=2: the triangles' own normals, to see the mesh itself.
  if (uClay > 1.5) { tNormalW = normalize(cross(triDx, triDy)); tNormalW *= sign(dot(tNormalW, cameraPosition - P)); }

  // Contour lines every 10 m, stronger every 50 m.
  float q = h / 10.0;
  float line = 1.0 - min(abs(fract(q - 0.5) - 0.5) / max(fwidth(q), 1e-4), 1.0);
  float major = step(abs(mod(floor(q + 0.5), 5.0)), 0.5);
  col *= 1.0 - uContours * line * mix(0.35, 0.7, major) * step(0.5, h);
  return col;
}
`;

// Replaces the colour chunk: work out the surface, keep the numbers for later chunks.
export const TERRAIN_COLOR = /* glsl */ `
  vec3 tN = normalize(vWorldNormal.xyz);
  float tFp = max(length(fwidth(vWorldPos)), 0.005);
  diffuseColor.rgb = terrainSurface(vWorldPos, tN, tFp);
  // Under the crowns: the sun gets through the gaps, and green through the leaves.
  tShadow = min(cliffMeshSun(vWorldPos, tN), looseStoneSun(vWorldPos, tN)) * tFineShadow * (1.0 - 0.8 * tCanopy);
  // Cloud shadows only reach the island when the clear sky over it is small (main.js sets
  // this); by default the island sits in sun, as on the photo day.
#ifdef TERRAIN_CLOUDS
  tShadow *= cloudShadow(vWorldPos, uSunDirW);
#endif
`;

// Light bounced up from below, added where three.js gathers the indirect light. Worked out
// here, late, from the final normal, so nothing has to be carried through the shader.
export const TERRAIN_BOUNCE = /* glsl */ `
  reflectedLight.indirectDiffuse += groundBounce(vWorldPos, normalize((vec4(normal, 0.0) * viewMatrix).xyz)) * BRDF_Lambert(material.diffuseColor) * tAO;
  // The shaded sand at a cliff foot sees limestone across part of its upper
  // hemisphere. Sun on the open beach lights the recess, then the recess
  // returns some of that light to the floor. Use the measured toe distance.
  if (tSandW > 0.5 && vFoot < 7.99 && vWorldPos.y > 1.6) {
    float d = max(vFoot, 0.0);
    float wallView = 0.5 * (1.0 - d * inversesqrt(d * d + 36.0));
    wallView *= 1.0 - smoothstep(5.5, 8.0, d);
    vec3 openBeach = uSunIrr * max(uSunDirW.y, 0.0) * uBounceAlb[1];
    vec3 wallExit = uBounceAlb[3] * (openBeach * 0.54 + uSkyUp * 0.85);
    reflectedLight.indirectDiffuse += wallView * wallExit * BRDF_Lambert(material.diffuseColor) * tAO * tSandW;
  }
  // Wet sand reflects the sky: a blurred sheen when damp, and a mirror when a film of water
  // still lies on it after the backwash (on the smooth surface: the water fills the dimples).
#ifdef SKIP_GLOSS
  if (false) {
#else
  if ((tWet > 0.01 || tGloss > 0.01) && vWorldPos.y > -0.3) {
#endif
    vec3 Vw = normalize(cameraPosition - vWorldPos);
    vec3 Ns = normalize(vWorldNormal.xyz);
    vec3 Nw = normalize(mix(tNormalW, Ns, tGloss));
    float NoVw = max(dot(Nw, Vw), 1e-3);
    float Fw = 0.02 + 0.98 * pow(1.0 - NoVw, 5.0);
    vec3 Rw = reflect(-Vw, Nw);
    Rw.y = abs(Rw.y) + 0.01;
    vec3 sky = mix(skyIrradiance(Rw) / PI, skyRadiance(Rw), tGloss);
    reflectedLight.indirectSpecular += sky * Fw * max(tGloss, 0.35 * tWet) * vRock.y * tAO;
    // The sun in the film.
    if (tGloss > 0.01) {
      vec3 Hw = normalize(Vw + uSunDirW);
      float a2w = 0.0025;
      float NoH = max(dot(Nw, Hw), 0.0), NoL = max(dot(Nw, uSunDirW), 0.0);
      float Dw = a2w / (PI * pow(NoH * NoH * (a2w - 1.0) + 1.0, 2.0));
      float FsW = 0.02 + 0.98 * pow(1.0 - max(dot(Hw, Vw), 0.0), 5.0);
      reflectedLight.directSpecular += uSunIrr * tShadow * Dw * FsW * NoL / (4.0 * NoVw * max(NoL, 1e-3) + 1e-3) * tGloss;
    }
    reflectedLight.indirectDiffuse *= 1.0 - Fw * tGloss;
    reflectedLight.directDiffuse *= 1.0 - Fw * tGloss;
  }
`;

// Labels for the measuring tool: class (sand 3, rock 4, ground cover 5) and whether the sun
// reaches it.
export const TERRAIN_LABEL = /* glsl */ `
#ifdef TERRAIN_DEBUG
  // Debug views (terrainDebug= on the page): 1 sun shadow, 2 sky share, 3 overhang horizon,
  // 4 lit ground share, 5 carved depth / 32 m.
  {
    float d = TERRAIN_DEBUG == 1 ? tShadow : TERRAIN_DEBUG == 2 ? vRock.y : TERRAIN_DEBUG == 3 ? vHorizon.x : TERRAIN_DEBUG == 4 ? vRock.w : vRock.z;
    gl_FragColor = vec4(vec3(d), 1.0);
  }
#endif
#ifdef LABELS
  {
    float cls = tSandW > 0.5 ? 3.0 : (tVegW > 0.5 ? 5.0 : 4.0);
    float lit = tShadow * max(dot(tNormalW, uSunDirW), 0.0) > 0.3 ? 1.0 : 0.0;
    float dist = log2(max(distance(vWorldPos, cameraPosition), 1.0)) / 20.0;
    gl_FragColor = vec4(cls / 255.0, dist, lit, 1.0);
  }
#endif
`;

// The normal comes from the scanned maps, already in world space.
export const TERRAIN_NORMAL = /* glsl */ `
  normal = normalize((viewMatrix * vec4(tNormalW, 0.0)).xyz);
`;
