// Spray and bursts of white water: points, each one worked out in the vertex shader from the
// time, so there is no state to keep and a frozen capture shows the same spray as a running
// page.
//
// On the beaches every column of the breaker ribbon owns a few particles of three kinds:
//   lip      droplets torn from the lip's edge as it throws, flung forward and falling
//   mist     spray feathering off the crest, blown back out to sea by the offshore wind
//   splash   thrown up where the lip lands in the trough
// Each is born at its own stage of that column's wave (breaker.js finds it) and flies from
// the lip's position at that stage.
//
// At the foot of the rock (sites from worker.js, every 2.5 m of coast) a burst goes up each
// time a swell crest arrives: the ocean's swell cascade gives the height and slope there, and
// from those the phase of the swell (a crest just passed = the burst is young). Bigger on
// the rock that faces the swell.

import * as THREE from 'three';
import { COMMON } from './water-shader.js';
import { BREAK_GLSL } from './breaker.js';
import { SKY_PARS } from '../sky/atmosphere-glsl.js';
import { SUN_SHADOW_GLSL } from '../terrain/sun-shadow.js';

const VERT = /* glsl */ `
${COMMON}
${BREAK_GLSL}
uniform sampler2D uOceanA[4];
uniform sampler2D uOceanB[4];
uniform float uPxPerM;        // pixels per metre at one metre from the camera
uniform vec2 uWindDrift;      // what the wind does to fine spray (m/s, map)
uniform float uSwellPeriod;
uniform int uSprayDebug;
attribute vec4 aSite;         // beach: waterline point, offshore direction. rock: foot, outward direction
attribute vec4 aSeed;         // random numbers
attribute vec2 aKind;         // kind (0 lip, 1 mist, 2 splash, 3 rock), and the breaker column (beach) or exposure (rock)
varying vec4 vColor;          // x brightness, y alpha, z how much it is fine mist, w age share
varying vec3 vWorld;
varying vec3 vDbg;
varying float vPx;

const float G = 9.81;

void kill() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vColor = vec4(0.0); }

void main() {
  float kind = aKind.x;
  vec3 pos;
  float size, alpha, mist, ageShare;
  if (uSprayDebug == 2) {   // every particle 3 m above its site, no search
    pos = vec3(aSite.x, 3.0, -aSite.y);
    vec4 mvd = viewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mvd;
    gl_PointSize = 12.0; vColor = vec4(1.0, 1.0, 0.0, 0.0); vWorld = pos; return;
  }
  if (kind < 2.5) {
    BreakCol bc = readBreak(aKind.y);
    if (uSprayDebug == 1) {   // every beach particle at its column's crest, big
      pos = vec3(bc.pc.x, 2.0 + bc.on * 2.0, -bc.pc.y);
      vec4 mvd = viewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mvd;
      gl_PointSize = 12.0; vColor = vec4(1.0, 1.0, 0.0, bc.tau); vWorld = pos; return;
    }
    if (bc.on < 0.5 || bc.H < 0.4) { kill(); return; }
    bool foamClot = kind > 0.5 && kind < 1.5 && aSeed.w > 0.13;
    if (foamClot) {
      // Air caught at the exposed ridge rises briefly and tumbles down its front.
      // Emit from the water crest itself: later in the throw the folded ribbon is below it.
      if (bc.tau <= 0.10 || bc.tau >= 1.07) { kill(); return; }
      float rate = bc.L / uPeriod * waveRate(uTime);
      float cycles = bc.tau * (4.0 + 2.0 * aSeed.w) + aSeed.y;
      float age = fract(cycles);
      float duration = 8.0 / (rate * (4.0 + 2.0 * aSeed.w));
      float t = age * duration;
      vec2 tangent = vec2(-bc.n.y, bc.n.x);
      float crestLift = smoothstep(0.10, 0.43, bc.tau) * (1.0 - smoothstep(0.81, 1.07, bc.tau));
      vec2 source = bc.pc + tangent * (aSeed.z - 0.5) * 1.06;
      float tuft = vnoise(source * 0.88 + bc.tau * vec2(-0.5, 1.5));
      vec2 parcel = source - bc.n * (0.07 + 0.19 * aSeed.y + (0.12 + 0.33 * aSeed.x) * rate * t);
      float lift = mix(0.35, 1.38, aSeed.x) * t - 2.9 * t * t;
      float top = bc.hC + (0.015 + 0.055 * tuft) * bc.H;
      pos = vec3(parcel.x, top + lift, -parcel.y);
      float broken = smoothstep(0.26, 0.70, tuft);
      size = mix(0.10, 0.29, aSeed.z) * mix(0.78, 1.34, age);
      alpha = crestLift * (0.33 + 0.65 * broken);
      mist = -0.22; ageShare = age;
    } else {
      // When this particle leaves the wave: a stage, and so an age now.
      float tauE = kind < 0.5 ? mix(0.18, 0.72, aSeed.x) : kind < 1.5 ? mix(0.02, 0.45, aSeed.x) : mix(0.74, 0.89, aSeed.x);
      float speed = bc.L / uPeriod * waveRate(uTime); // the same varying clock as the crest
      float age = (bc.tau - tauE) * 8.0 / speed;
      float life = kind < 0.5 ? mix(0.7, 1.5, aSeed.y) : kind < 1.5 ? mix(1.2, 2.6, aSeed.y) : mix(0.85, 1.7, aSeed.y);
      if (age < 0.0 || age > life) { kill(); return; }
      // Where the lip was then: the crest stood further out by what it has travelled since.
      vec2 pcE = bc.pc + bc.n * (bc.tau - tauE) * 8.0;
      float vE = kind < 0.5 ? 0.44 : kind < 1.5 ? 0.25 : 0.45;
      float tauP = kind < 1.5 ? tauE : 0.76;
      vec4 pr = breakerProfile(vE, tauP, bc.H, bc.Lb, bc.Lf, bc.xMax);
      vec2 pm = pcE - bc.n * pr.x;
      float y0 = bc.hC - bc.H + pr.y;
      vec3 fwd = vec3(-bc.n.x, 0.0, bc.n.y);
      vec3 side = vec3(bc.n.y, 0.0, bc.n.x);
      // Scattered along the beach and across the lip, so the columns of the ribbon do not show.
      vec3 p0 = vec3(pm.x, y0, -pm.y) + side * (fract(aSeed.z * 7.13 + aSeed.w * 3.7) - 0.5) * 1.8 + fwd * (fract(aSeed.x * 5.3) - 0.5) * 0.6;
      vec3 vel;
      float g = G;
      if (kind < 0.5) {         // flung off the lip
        // The lip is thrown forward faster than the crest travels.
        vel = fwd * speed * mix(1.0, 1.35, aSeed.w) + vec3(0.0, mix(0.6, 3.2, aSeed.z), 0.0) + side * (aSeed.x - 0.5) * 1.2;
        size = mix(0.3, 0.8, aSeed.w);         // a puff of droplets
        alpha = 0.8; mist = 0.2;
      } else if (kind < 1.5) {  // feathering off the crest: rises with it, the offshore wind holds it back
        vel = fwd * speed * mix(0.45, 0.85, aSeed.w) + vec3(0.0, mix(1.2, 3.5, aSeed.z), 0.0) + side * (aSeed.x - 0.5) * 1.5;
        g = 5.0;               // fine spray: the air holds it up a little
        size = mix(0.15, 0.4, aSeed.w);
        alpha = 0.7; mist = 0.35;
      } else {                  // thrown up where the lip lands
        // Keep the impact spray close to the travelling break. Tall, long-lived puffs
        // looked like separate smoke columns on the left and right of the forming wave.
        float kick = aSeed.z * aSeed.z;
        vel = fwd * speed * mix(0.55, 1.15, aSeed.w) + vec3(0.0, mix(2.5, 6.0, kick) * clamp(bc.H / 1.5, 0.5, 1.5), 0.0) + side * (aSeed.x - 0.5) * 2.8;
        g = mix(G, 6.0, step(0.6, aSeed.y));     // the finer part of it hangs in the air
        size = mix(0.45, 1.15, aSeed.w);
        alpha = 0.65; mist = mix(0.35, 0.7, step(0.6, aSeed.y));
      }
      vec2 wind = uWindDrift * mix(0.3, 1.0, mist);
      pos = p0 + vel * age + vec3(wind.x, 0.0, -wind.y) * age - vec3(0.0, 0.5 * g * age * age, 0.0);
      size *= 1.0 + age * mix(0.3, 1.6, mist);       // spray spreads as it goes
      ageShare = age / life;
      // Below the sea is gone.
      // (Against the sea as drawn: under a breaking crest the heightfield is tucked away.)
      vec2 pq = vec2(pos.x, -pos.z);
      if (pos.y < surfAt(pq, dataAt(pq)).h - 0.15) { kill(); return; }
    }
  } else {
    // Rock: the swell's phase at this foot from its height and how fast it is rising.
    vec2 p = aSite.xy;
    float h = texture(uOceanA[0], p / uOceanL.x).y;
    vec2 sl = texture(uOceanB[0], p / uOceanL.x).xy;
    float w = 6.2831853 / uSwellPeriod;
    float c = G / w;
    float dhdt = -c * dot(sl, uSwellDir);
    float phase = atan(-dhdt / w, h);              // 0 at a crest, growing after it
    if (phase < 0.0) phase += 6.2831853;
    float amp = sqrt(h * h + (dhdt / w) * (dhdt / w));
    float since = phase / w;                        // seconds since the crest
    float delay = aSeed.x * 0.6;
    float life = mix(1.2, 2.8, aSeed.y);
    float age = since - delay;
    float strength = aKind.y * smoothstep(0.15, 0.7, amp);
    if (uSprayDebug == 4) {
      pos = vec3(p.x, 5.0, -p.y);
      vec4 mvd = viewMatrix * vec4(pos, 1.0); gl_Position = projectionMatrix * mvd;
      gl_PointSize = 10.0; vColor = vec4(1.0, 1.0, 0.0, 0.0); vWorld = pos; vDbg = vec3(abs(h) * 2.0, amp * 2.0, length(sl) * 20.0); return;
    }
    if (age < 0.0 || age > life || strength < 0.05) { kill(); return; }
    vec3 out3 = vec3(aSite.z, 0.0, -aSite.w);
    vec3 side = vec3(-out3.z, 0.0, out3.x);
    float up = mix(3.0, 12.0, aSeed.z * aSeed.z) * strength;
    vec3 vel = vec3(0.0, up, 0.0) + out3 * mix(0.5, 3.0, aSeed.w) + side * (aSeed.x - 0.5) * 3.0;
    vec3 p0 = vec3(p.x, 0.2, -p.y) + side * (aSeed.w - 0.5) * 2.0 + out3 * aSeed.z * 1.5;
    float g = mix(G, 3.0, step(0.7, aSeed.y));      // some of it is fine mist
    mist = mix(0.25, 0.9, step(0.7, aSeed.y));
    pos = p0 + vel * age - vec3(0.0, 0.5 * g * age * age, 0.0) + vec3(uWindDrift.x, 0.0, -uWindDrift.y) * age * mist;
    size = mix(0.8, 2.4, aSeed.w) * (1.0 + age * mix(0.4, 1.2, mist));
    alpha = mix(0.95, 0.35, mist) * strength;
    ageShare = age / life;
    if (pos.y < -0.2) { kill(); return; }
  }
  vWorld = pos;
  vDbg = vec3(0.0);
  vec4 mv = viewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.1);
  float px = size * uPxPerM / dist;
  // Smaller than a pixel: keep a pixel and fade it instead, so it does not flicker.
  alpha *= clamp(px / 1.5, 0.0, 1.0);
  // Puffs far away read as fog on the sea; they fade out beyond a couple of hundred metres.
  float distantFade = smoothstep(40.0, 150.0, dist);
  alpha *= 1.0 - distantFade * (mist < 0.0 ? 0.85 : mist);
  gl_PointSize = max(px, 1.5);
  if (uSprayDebug == 3) { gl_PointSize = 8.0; alpha = 1.0; vDbg = vec3(kind < 0.5 ? 1.0 : 0.0, kind > 0.5 && kind < 1.5 ? 1.0 : 0.0, kind > 1.5 ? 1.0 : 0.0); }
  // Fades in quickly, thins out as it goes.
  if (uSprayDebug != 3) alpha *= smoothstep(0.0, 0.08, ageShare) * (1.0 - smoothstep(0.55, 1.0, ageShare));
  vColor = vec4(aSeed.x * 97.0 + aSeed.y * 13.0, alpha, mist, ageShare);
  // Small on screen, the droplets would only be noise: draw it as a soft puff instead, and
  // fainter (a far puff covers less of what is behind it than its disc suggests).
  vPx = px;
}
`;

const FRAG = /* glsl */ `
#include <common>
${COMMON}
${SKY_PARS}
${SUN_SHADOW_GLSL}
uniform vec3 uSkyIrr;
varying vec4 vColor;
varying vec3 vWorld;
varying vec3 vDbg;
varying float vPx;
uniform int uSprayDebug;
void main() {
  if (uSprayDebug == 4 || uSprayDebug == 3) { gl_FragColor = vec4(vDbg, 1.0); return; }
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = dot(q, q);
  if (r > 1.0) discard;
  float mist = max(vColor.z, smoothstep(30.0, 10.0, vPx));
  // (v9) A puff of spray is a ragged cloud, not a disc: its falloff torn by noise, thinning
  // as it ages. The droplets in it are specks about a pixel and a half across, scattered
  // through its denser part (they were discs a few pixels wide, which read as white dots).
  float seed = vColor.x;
  vec2 pc = gl_PointCoord;
  float torn = vnoise(pc * 3.1 + seed) * 0.6 + vnoise(pc * 7.3 - seed * 0.37) * 0.4;
  float body = exp(-r * 2.6) * smoothstep(1.0, 0.55, r) * smoothstep(0.25, 0.75, torn + 0.35 - 0.3 * vColor.w);
  // Drops stay in each moving parcel's coordinates. Their irregular clusters resolve
  // at close range and merge into a small amount of mist when they occupy one pixel.
  float close = smoothstep(10.0, 38.0, vPx);
  float droplets = 0.0;
  if (close > 0.001) {
    mat2 tilt = mat2(0.94, 0.342, -0.342, 0.94);
    vec2 local = tilt * q;
    float filament = 0.6 * vnoise(local * vec2(3.5, 1.8) + seed)
                   + 0.4 * vnoise(local * vec2(7.0, 3.0) - 0.6 * seed);
    float n = mix(15.0, 32.0, fract(seed * 0.618));
    vec2 g = local * n + seed;
    vec2 cell = floor(g);
    vec2 jitter = vec2(hash12(cell + seed), hash12(cell + seed + 13.1));
    vec2 delta = fract(g) - (0.18 + 0.64 * jitter);
    delta.y *= 0.72 + 0.33 * jitter.x;
    float radius = 0.11 + 0.19 * jitter.y * jitter.y;
    float aa = clamp(n / max(vPx, 1.0), 0.025, 0.30);
    float gate = smoothstep(0.39, 0.65, filament) * smoothstep(1.0, 0.14, r);
    droplets = (1.0 - smoothstep(radius - aa, radius + aa, length(delta)))
             * smoothstep(0.78 - 0.30 * gate, 0.86 - 0.27 * gate, jitter.x) * gate;
  }
  float a = vColor.y * (body * mix(0.27, 0.18, close) + close * droplets * (0.95 - 0.42 * mist));
  if (vColor.z < 0.0) {
    float parcel = exp(-r * 2.7) * smoothstep(0.18, 0.67, torn + 0.09 - 0.18 * vColor.w);
    float broken = smoothstep(0.23, 0.76, vnoise(pc * 8.7 + seed) + 0.19 * (1.0 - r));
    vec2 grid = q * (6.8 + 4.6 * fract(seed * 0.67)) + seed;
    vec2 cellId = floor(grid);
    vec2 rnd = vec2(hash12(cellId + seed), hash12(cellId - seed + 9.3));
    vec2 dc = fract(grid) - (0.18 + 0.64 * rnd);
    dc.y *= 0.72;
    float dropRadius = 0.085 + 0.15 * rnd.x * rnd.x;
    float aa = clamp(length(fwidth(grid)), 0.025, 0.52);
    float grains = (1.0 - smoothstep(dropRadius - aa, dropRadius + aa, length(dc)))
                 * smoothstep(0.48, 0.80, rnd.y + 0.18 * torn) * smoothstep(1.0, 0.13, r);
    a = vColor.y * (0.18 * parcel * broken + 1.62 * grains + 0.84 * droplets * close);
  }
  if (a < 0.003) discard;
  vec3 V = normalize(cameraPosition - vWorld);
  float shadow = bakedShadow(vWorld, 0.05);
  // Water droplets scatter strongly forward: bright when the sun is behind them.
  float fwd = pow(max(dot(-V, uSunDir), 0.0), 6.0);
  vec3 lit = (uSunIrr * shadow * (0.35 + 2.5 * fwd) + uSkyIrr) * 0.8 / PI;
  gl_FragColor = vec4(lit, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if (uLabel > 0.5) discard;
}
`;

export function createSpray(waterUniforms) {
  const uniforms = Object.assign({}, waterUniforms, {
    uPxPerM: { value: 1000 },
    uWindDrift: { value: new THREE.Vector2(-1.2, 0.7) },
    uSwellPeriod: { value: 13 },
    uSprayDebug: { value: 0 },
  });
  // The shared uniform objects stay shared (the ocean's textures and the clock change).
  for (const k of Object.keys(waterUniforms)) uniforms[k] = waterUniforms[k];
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, depthWrite: false,
  });
  const points = new THREE.Points(new THREE.BufferGeometry(), material);
  points.frustumCulled = false;
  // The sky dome fills empty depth at order 10. Blend airborne spray over its colour.
  points.renderOrder = 11;
  points.visible = false;

  let beach = null, rock = null;
  const rnd = (() => { let s = 12345; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
  function rebuild() {
    const rows = [];
    // Beach: per column of the breaker (every other one, 1 m apart), a few of each kind.
    if (beach) for (let c = 0; c < beach.length / 4; c += 2) {
      for (const [kind, n] of [[0, 16], [1, 8], [2, 16]]) for (let i = 0; i < n; i++) rows.push([beach[c * 4], beach[c * 4 + 1], beach[c * 4 + 2], beach[c * 4 + 3], kind, c]);
    }
    // Rock: sites every 2.5 m of coast, a dozen particles each.
    if (rock) for (let k = 0; k < rock.length; k += 5) for (let i = 0; i < 14; i++) rows.push([rock[k], rock[k + 1], rock[k + 2], rock[k + 3], 3, rock[k + 4]]);
    const n = rows.length;
    const site = new Float32Array(n * 4), seed = new Float32Array(n * 4), kind = new Float32Array(n * 2);
    rows.forEach((r, i) => {
      site.set(r.slice(0, 4), i * 4);
      seed.set([rnd(), rnd(), rnd(), rnd()], i * 4);
      kind[i * 2] = r[4]; kind[i * 2 + 1] = r[5];
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aSite', new THREE.BufferAttribute(site, 4));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    g.setAttribute('aKind', new THREE.BufferAttribute(kind, 2));
    points.geometry.dispose();
    points.geometry = g;
    points.visible = n > 0;
    return n;
  }
  return {
    points,
    uniforms,
    setBeach(columns) { beach = columns; return rebuild(); },
    setRock(sites) { rock = sites; return rebuild(); },
    update(camera, renderer) {
      const h = renderer.getDrawingBufferSize(new THREE.Vector2()).y;
      uniforms.uPxPerM.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    },
  };
}
