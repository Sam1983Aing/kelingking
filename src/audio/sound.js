// The beach's sound (v35 stage 8): off until the visitor presses Sound.
//
// Every sound reads something the picture already has, so it cannot drift from what you see:
//   the crashes    each breaker column's own impact (breaker.js, stage 0.76), louder where closer
//   the sea        the same wave clock (swash.js), breathing with each wave
//   wind, leaves   the island's one wind and its gusts (foliage-glsl.js), at the camera
//   footsteps      metres walked down the path (path.js, wAt), one step per stride
//   birds          the swallow's take-off and the sea eagles' flight (src/life)
//
// The page side here builds one state per frame (levels and events) and costume.js turns it
// into sound. The same stream plays live on an AudioContext or renders offline: with
// ?soundlog the recorder's take is logged and __sound.render() turns it into a WAV for the
// video, sample for sample in step with the frames. (Sam's scroll-soundtrack skill, with
// Meng's author-game-foley for the timing: a hit plays on the frame its thing happens.)

import { createCostume } from './costume.js';

const KEY = 'kelingking-sound';
const STRIDE = 0.75;           // metres per footstep
const STEP_GAP = 0.42;         // seconds: a brisk walk at most, however fast the scroll (0.3 ran)
const AHEAD = 0.18;            // seconds: how far ahead a crash is scheduled from its column's rate

// Levels along the walk (tau: 0 over the bay, 1 the viewpoint, 4 the foot of the cliff, 5 the water).
const KEYS = {
  sea: [[0, 0.3], [1, 0.34], [2, 0.36], [3, 0.42], [3.8, 0.62], [4.3, 0.95], [5, 1]],
  bright: [[0, 0], [1, 0.1], [2, 0.15], [3, 0.25], [3.8, 0.5], [4.3, 0.85], [5, 1]],
  wind: [[0, 0.95], [0.9, 0.85], [1.2, 0.75], [2, 0.6], [2.6, 0.42], [3.5, 0.35], [4.2, 0.22], [5, 0.28]],
  exposed: [[0, 1], [1, 1], [2, 0.6], [2.6, 0.2], [4, 0.1], [5, 0.4]],
  leaves: [[0, 0], [1, 0.25], [1.5, 0.5], [2.2, 0.8], [3.6, 0.7], [4.05, 0.15], [4.4, 0], [5, 0]],
  wash: [[0, 0], [3.7, 0], [4.2, 0.8], [4.5, 1], [5, 0.85]],
};
const at = (k, tau) => {
  const a = KEYS[k];
  if (tau <= a[0][0]) return a[0][1];
  for (let i = 1; i < a.length; i++) if (tau <= a[i][0]) { const [t0, v0] = a[i - 1], [t1, v1] = a[i]; return v0 + (v1 - v0) * (tau - t0) / (t1 - t0); }
  return a[a.length - 1][1];
};
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
// What's underfoot (tau): the viewpoint's pad and the concrete steps, then earth and log treads
// down the switchbacks, then the sand.
const surfaceAt = (tau) => (tau < 0.98 || tau > 4.88 ? null : tau < 1.95 ? 'concrete' : tau < 4.0 ? 'earth' : 'sand');

// The wind's gusts, as foliage-glsl.js has them (windGust), at a world position.
const WIND = { dir: [-0.894, -0.447] };
const fract = (x) => x - Math.floor(x);
function hash(x, y) {
  let a = fract(x * 0.1031), b = fract(y * 0.1031), c = fract(x * 0.1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d; b += d; c += d;
  return fract((a + b) * c);
}
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
}
function windGust(x, z, time) {
  const [dx, dz] = WIND.dir;
  const qx = x - dx * time * 5.5, qz = z - dz * time * 5.5;
  const ax = qx * dx + qz * dz, ay = -qx * dz + qz * dx;
  const n = 0.65 * vnoise(ax / 16, ay / 38) + 0.35 * (vnoise(ax / 6 + 7.3, ay / 13 + 7.3));
  return smooth(0.38, 0.82, n);
}
// The wave clock (swash.js) and where in its cycle the cove's waves land (measured: the
// impact is at 0.13 of a 9 s cycle, give or take, as each wave peels along the beach).
const waveClock = (t) => { t += 0.3; return t + 1.6 * Math.sin(t * 0.0937) + 0.9 * Math.sin(t * 0.2167 + 1.3); };
const breath = (simT) => { const f = fract(waveClock(simT) / 9 - 0.1324); return 0.75 + 0.5 * Math.exp(-(((f - 0.1) / 0.16) ** 2)); };

export function createSound({ app, params, button }) {
  const LOG = params.has('soundlog');
  const log = [];
  let logT = 0;
  let ctx = null, costume = null, on = false, offTimer = 0;
  let wanted = false;
  try { wanted = localStorage.getItem(KEY) === 'on'; } catch {}

  // ------------------------------------------------------------ the page side: one state per frame
  const prevSt = new Float32Array(4096).fill(-1), prevT = new Float64Array(4096), armed = new Uint8Array(4096).fill(1);
  let lastW = null, strideAcc = 0, lastStep = -1e9, stepN = 0, lastWash = -1e9, lastEagle = -1e9, lastLaunch = null, lastPos = null;
  const right = new app.THREE.Vector3(), tmp = new app.THREE.Vector3();

  // Crash grains from the breaker's columns, read at sim time simT. `out` maps a sim time onto
  // the output clock (the audio clock live, the take's clock when logging).
  function crashes(data, simT, cam, out, events) {
    const { crest, stage } = data, n = Math.min(stage.length / 4, prevSt.length);
    const buckets = new Map();
    let rise = 0;
    for (let i = 0; i < n; i++) {
      const st = stage[4 * i], live = stage[4 * i + 1], h = stage[4 * i + 3];
      const p = prevSt[i], pt = prevT[i];
      prevSt[i] = st; prevT[i] = simT;
      // The wave rising before it lands: columns closing on their break, weighted like the crash.
      if (live > 0.5 && st > 0.45 && st < 0.76 && st > p) {
        const dx = crest[4 * i] - cam.position.x, dz = -crest[4 * i + 1] - cam.position.z;
        const d = Math.hypot(dx, dz, cam.position.y);
        rise += (Math.min(Math.max(h, 0), 3) / 1.5 / (1 + (d / 18) ** 1.8)) * ((st - 0.45) / 0.31) ** 2;
      }
      if (st < 0.4) { armed[i] = 1; continue; }
      if (!armed[i] || live < 0.5 || p < 0 || simT <= pt) continue;
      const rate = (st - p) / (simT - pt);
      if (rate <= 0.02 || rate > 3) continue;
      // When this column's lip lands: already passed since the last read, or coming up.
      const tc = st >= 0.76 ? pt + (0.76 - p) / rate : simT + (0.76 - st) / rate;
      if (tc - simT > AHEAD) continue;
      armed[i] = 0;
      const x = crest[4 * i], y = crest[4 * i + 1];
      const dx = x - cam.position.x, dz = -y - cam.position.z;
      const dist = Math.hypot(dx, dz, cam.position.y);
      const w = Math.min(Math.max(h, 0), 3) / 1.5 / (1 + (dist / 18) ** 1.8);
      const key = Math.round(tc / 0.03);
      const b = buckets.get(key) ?? { tc: 0, w: 0, w2: 0, dist: 1e9, pan: 0 };
      b.tc += tc * w; b.pan += w * Math.max(-1, Math.min(1, (dx * right.x + dz * right.z) / Math.max(Math.hypot(dx, dz), 1)));
      b.w += w; b.w2 += w * w; b.dist = Math.min(b.dist, dist);
      buckets.set(key, b);
    }
    for (const b of buckets.values()) {
      if (b.w2 < 1e-4) continue;
      const tc = b.tc / b.w;
      // (Columns landing together add up as energy, not amplitude: a hundred far ones are not one near one.)
      events.push({ type: 'crash', at: out(tc), level: Math.min(1.3, Math.sqrt(b.w2) * 1.15), dist: b.dist, pan: 0.6 * b.pan / b.w, simAt: tc });
    }
    return rise;
  }

  function build(dt, cam, descent, tOut, snap) {
    const camera = app.camera, simT = app.simTime, speed = app.timeCtl?.speed || 1;
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    const out = (simAt) => tOut + (simAt - simT) / speed;
    const tau = cam.tau, pos = camera.position;
    const gust = windGust(pos.x, pos.z, simT);
    let rush = 0;
    if (lastPos && dt > 0 && !snap) rush = Math.min(1, tmp.copy(pos).sub(lastPos).length() / dt / 60) * (1 - smooth(0.85, 1.05, tau));
    lastPos = (lastPos ?? new app.THREE.Vector3()).copy(pos);
    const levels = {
      sea: at('sea', tau), bright: at('bright', tau), breath: breath(simT), wind: at('wind', tau), gust,
      exposed: at('exposed', tau), leaves: at('leaves', tau), rush,
    };
    const events = [];

    // Footsteps, by metres walked.
    const surface = surfaceAt(tau);
    const W = descent && tau > 1 ? descent.wAt(tau) : null;
    if (surface && W !== null && lastW !== null && !snap && dt > 0) {
      const dW = W - lastW;
      if (Math.abs(dW) > 6) strideAcc = 0;            // a jump, not a walk
      else {
        strideAcc += Math.abs(dW);
        if (strideAcc >= STRIDE && tOut - lastStep >= STEP_GAP) {
          strideAcc = Math.min(strideAcc - STRIDE, STRIDE);
          lastStep = tOut; stepN++;
          events.push({ type: 'step', at: tOut, surface, level: surface === 'sand' ? 0.8 : 1, up: dW < 0, knock: surface === 'earth' && stepN % 2 === 0, foot: stepN % 2 });
        }
      }
    } else strideAcc = 0;
    lastW = W;

    // The swallow leaving the rail.
    const launch = app.railSwallow?.launchTime ?? null;
    if (launch !== null && launch !== lastLaunch && !snap) {
      const perch = app.railSwallow.perch?.point;
      const p = perch ? Math.max(-1, Math.min(1, tmp.copy(perch).sub(pos).normalize().dot(right))) : 0;
      events.push({ type: 'swallow', at: tOut, pan: 0.7 * p });
    }
    lastLaunch = launch;

    // A sea eagle calling when one glides by, now and then.
    if (app.flight?.group.visible && tOut - lastEagle > 11 && tau > 0.6 && tau < 4.2 && !snap) {
      for (const b of app.flight.group.children) {
        b.getWorldPosition(tmp);
        const d = tmp.distanceTo(pos);
        if (d < 70) {
          lastEagle = tOut;
          const p = Math.max(-1, Math.min(1, tmp.sub(pos).normalize().dot(right)));
          events.push({ type: 'eagle', at: tOut + 0.2, level: 1 / (1 + d / 30), pan: 0.8 * p });
          break;
        }
      }
    }
    return { levels, events, out, simT };
  }

  // The wash follows the biggest nearby crash of each wave.
  function washes(events, tau) {
    const near = at('wash', tau);
    if (near <= 0) return;
    for (const e of events) {
      if (e.type !== 'crash' || e.level < 0.12 || e.at - lastWash < 3) continue;
      lastWash = e.at;
      events.push({ type: 'wash', at: e.at + 0.6, level: near * Math.min(1, 0.5 + e.level), pan: e.pan * 0.5 });
      break;
    }
  }

  // ------------------------------------------------------------ per frame, from scroll.js
  let pending = false, frameN = 0, liveSince = 0, liveRise = 0;
  function frame(dt, cam, descent, snap = false) {
    if (LOG) {
      logT += dt;
      const s = build(dt, cam, descent, logT, snap);
      const data = app.water.breaker?.mesh.visible ? app.water.breaker.readColumns() : null;
      s.levels.rise = data ? crashes(data, s.simT, app.camera, s.out, s.events) : 0;
      washes(s.events, cam.tau);
      log.push({ t: logT, levels: s.levels, events: s.events });
      return;
    }
    if (!(ctx && on)) return;
    const tOut = ctx.currentTime + 0.04;
    const s = build(dt, cam, descent, tOut, snap);
    // The breaker read back a frame or two late, without stalling the GPU.
    const br = app.water.breaker;
    if (br?.mesh.visible && !pending && (frameN++ & 1) === 0) {
      pending = true;
      const simT = s.simT;
      br.readColumnsAsync().then((d) => {
        pending = false;
        if (!d || !(ctx && on)) return;
        const ev = [];
        const now = ctx.currentTime + 0.04, simNow = app.simTime, speed = app.timeCtl?.speed || 1;
        liveRise = crashes(d, simT, app.camera, (x) => Math.max(now, now + (x - simNow) / speed), ev);
        washes(ev, cam.tau);
        if (now > liveSince + 0.5) for (const e of ev) costume.play({ ...e, t: e.at });
      }).catch(() => { pending = false; });
    }
    washes(s.events, cam.tau);
    s.levels.rise = br?.mesh.visible ? liveRise : 0;
    costume.follow(s.levels, tOut);
    if (tOut > liveSince + 0.5) for (const e of s.events) costume.play({ ...e, t: Math.max(e.at, ctx.currentTime) });
  }

  // ------------------------------------------------------------ the switch
  function setOn(next) {
    on = next;
    if (on && !ctx) {
      ctx = new AudioContext({ latencyHint: 'playback' });
      costume = createCostume(ctx);
    }
    clearTimeout(offTimer);
    if (on) { ctx.resume(); costume.setOn(true, ctx.currentTime); liveSince = ctx.currentTime; }
    else if (ctx) { costume.setOn(false, ctx.currentTime); offTimer = setTimeout(() => { if (!on) ctx.suspend(); }, 1200); }
    if (button) button.setAttribute('aria-pressed', String(on));
    document.documentElement.classList.toggle('sound-on', on);
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
  }
  if (button) button.addEventListener('click', (e) => { e.stopPropagation(); disarm(); setOn(!on); });
  // Chosen last time: it comes back on with the first click or key (browsers allow nothing sooner).
  const wake = () => { disarm(); if (!on) setOn(true); };
  const disarm = () => { for (const t of ['pointerdown', 'keydown']) removeEventListener(t, wake, true); };
  if (wanted && !LOG) for (const t of ['pointerdown', 'keydown']) addEventListener(t, wake, true);
  document.addEventListener('visibilitychange', () => {
    if (!ctx || !on) return;
    if (document.hidden) { costume.setOn(false, ctx.currentTime); setTimeout(() => { if (document.hidden) ctx.suspend(); }, 600); }
    else { ctx.resume().then(() => { costume.setOn(true, ctx.currentTime); liveSince = ctx.currentTime; }); }
  });

  // ------------------------------------------------------------ offline, for the video
  // Renders the logged take (from `from`, for `seconds`) to a 16-bit stereo WAV, as base64.
  // `only` renders some groups alone (['crash'], ['steps']) for measuring.
  const render = (opts) => renderLog(log, opts);

  return {
    frame, render, setOn,
    get on() { return on; }, get ctx() { return ctx; }, get log() { return log; },
    clearLog() { log.length = 0; logT = 0; },
  };
}

// A logged take to a WAV (base64). Exported so a saved log can be mixed again without the scene.
export async function renderLog(log, { from = 0, seconds, only = null, rate = 48000 } = {}) {
  const end = seconds ?? (log.length ? log[log.length - 1].t - from + 4 : 1);
  const oc = new OfflineAudioContext(2, Math.ceil(end * rate), rate);
  const c = createCostume(oc, { only });
  c.setOn(true, 0, true);
  for (const s of log) {
    const t = s.t - from;
    if (t < -0.5) continue;
    if (t >= end) break;
    if (t >= 0) c.follow(s.levels, t);
    for (const e of s.events) { const et = e.at - from; if (et >= 0 && et < end) c.play({ ...e, t: et }); }
  }
  return toWav(await oc.startRendering());
}

function toWav(buf) {
  const ch = buf.numberOfChannels, n = buf.length, rate = buf.sampleRate;
  const bytes = new ArrayBuffer(44 + n * ch * 2), v = new DataView(bytes);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, n * ch * 2, true);
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const x = Math.max(-1, Math.min(1, data[c][i])); v.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true); o += 2; }
  let s = '';
  const u8 = new Uint8Array(bytes);
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
