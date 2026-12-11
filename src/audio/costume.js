// The beach's sounds (v35 stage 8), all made with Web Audio while the page runs: no files.
// The costume knows nothing about the page. sound.js turns the walk into a stream of levels
// (follow) and events (play), and this turns those into sound on any AudioContext, the live
// one or an OfflineAudioContext that renders a take for the video. Built on the engine in
// Sam's scroll-soundtrack skill (Chronos): one state per frame in, notes on the audio clock out.
//
//   follow(levels, t)   the continuous layers: the sea, the wind, the leaves, the rush of the flight
//   play(event)         one-shots: a crash grain, the wash, a footstep, the swallow, an eagle

export function createCostume(ctx, { seed = 7, only = null } = {}) {
  // One seeded generator, so an offline render is the same file every time.
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const sr = ctx.sampleRate;

  const noise = ctx.createBuffer(2, Math.round(sr * 4), sr);
  for (let c = 0; c < 2; c++) { const d = noise.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }

  // ---------------------------------------------------------------- master, space, groups
  const master = ctx.createGain(), hp = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor(), trim = ctx.createGain();
  hp.type = 'highpass'; hp.frequency.value = 28;
  comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.3; comp.knee.value = 8;
  master.gain.value = 0;
  trim.gain.value = 0.42;
  master.connect(hp).connect(comp).connect(trim).connect(ctx.destination);

  // Open air: a short, dark space, so the crash and the birds have somewhere to go.
  const space = ctx.createConvolver(), spaceRet = ctx.createGain();
  {
    const len = Math.round(sr * 1.8), ir = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) { lp += 0.25 * ((rnd() * 2 - 1) - lp); d[i] = lp * Math.exp(-2.4 * i / sr) * (i < sr * 0.015 ? 0 : 1); }
    }
    space.buffer = ir;
  }
  spaceRet.gain.value = 0.35;
  space.connect(spaceRet).connect(master);

  const group = (name, v = 1) => { const g = ctx.createGain(); g.gain.value = !only || only.includes(name) ? v : 0; g.connect(master); return g; };
  const G = { sea: group('sea'), crash: group('crash', 1.5), wash: group('wash'), wind: group('wind'), leaves: group('leaves'), steps: group('steps'), birds: group('birds') };
  const send = (name) => { const g = ctx.createGain(); g.gain.value = !only || only.includes(name) ? 1 : 0; g.connect(space); return g; };
  const S = { crash: send('crash'), birds: send('birds'), steps: send('steps') };

  // ---------------------------------------------------------------- helpers
  const loop = (offset) => { const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; n.start(0, offset); return n; };
  const filter = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const env = (g, t, peak, attack, decay) => {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(Math.max(peak * 1e-4, 1e-6), t + attack + decay);
  };
  // (Looped, so a long one starting near the end of the noise wraps round instead of stopping.)
  const burst = (t, dur, out) => { const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(out); n.start(t, rnd() * 3.9, dur + 0.05); return n; };
  const osc = (type, f, t0, t1, out) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(out); o.start(t0); o.stop(t1); return o; };
  const pan = (v) => { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, v)); return p; };
  const set = (param, v, t, tc = 0.12) => param.setTargetAtTime(v, t, tc);

  // ---------------------------------------------------------------- the continuous layers
  // The sea, under everything: a low rumble and a surf hiss that gets brighter as you come
  // down to it and breathes with each wave.
  const seaSrc = loop(0.3);
  const seaLow = filter('lowpass', 220, 0.5), seaLowG = gain();
  const seaBand = filter('bandpass', 900, 0.55), seaLp = filter('lowpass', 1200, 0.5), seaHissG = gain();
  seaSrc.connect(seaLow).connect(seaLowG).connect(G.sea);
  seaSrc.connect(seaBand).connect(seaLp).connect(seaHissG).connect(G.sea);

  // The wind: a broad body that opens up in a gust, a thin whistle on the exposed clifftop,
  // and the rush of air in the flight.
  const windSrc = loop(1.7);
  const windBand = filter('bandpass', 380, 0.9), windG = gain();
  const whistle = filter('bandpass', 1350, 14), whistleG = gain(), whistlePan = pan(0.35);
  const rushLp = filter('lowpass', 650, 0.6), rushG = gain();
  windSrc.connect(windBand).connect(windG).connect(G.wind);
  windSrc.connect(whistle).connect(whistleG).connect(whistlePan).connect(G.wind);
  windSrc.connect(rushLp).connect(rushG).connect(G.wind);

  // Leaves: high, papery, and only as loud as the gust going through them.
  const leafSrc = loop(2.9);
  const leafHp = filter('highpass', 2600, 0.6), leafBp = filter('bandpass', 5200, 0.45), leafG = gain();
  leafSrc.connect(leafHp).connect(leafBp).connect(leafG).connect(G.leaves);

  function follow(L, t) {
    set(seaLowG.gain, 0.5 * L.sea, t, 0.25);
    set(seaHissG.gain, 0.32 * L.sea * L.breath, t, 0.3);
    set(seaLp.frequency, 900 + 3600 * L.bright, t, 0.3);
    set(windG.gain, 0.42 * L.wind * (0.4 + 0.8 * L.gust), t, 0.18);
    set(windBand.frequency, 300 + 520 * L.gust, t, 0.25);
    set(whistleG.gain, 0.05 * L.wind * L.exposed * Math.max(0, L.gust - 0.45) * 2, t, 0.3);
    set(whistle.frequency, 1250 + 320 * L.gust, t, 0.4);
    set(rushG.gain, 0.55 * L.rush, t, 0.15);
    set(leafG.gain, 0.2 * L.leaves * L.gust ** 1.5 * (0.65 + 0.35 * rnd()), t, 0.05);
  }

  // ---------------------------------------------------------------- one-shots
  // A crash grain: one stretch of a breaking wave landing. A wave peels along the cove over
  // two or three seconds, so it arrives as a run of these, louder where it is closer.
  function crash(t, level, dist, p) {
    const out = pan(p); out.connect(G.crash); out.connect(S.crash);
    const near = 1 / (1 + dist / 25);
    const lp = filter('lowpass', 700 + 5200 * near, 0.5), g = gain();
    burst(t, 0.4 + 0.9 * level, lp); lp.connect(g).connect(out);
    env(g, t, 0.8 * level, 0.012, 0.35 + 0.55 * level);
    if (level > 0.22 && near > 0.25) {
      // The weight of it: a low thump as the lip hits the water.
      const tg = gain(), o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(78, t); o.frequency.exponentialRampToValueAtTime(36, t + 0.35);
      o.connect(tg).connect(out); o.start(t); o.stop(t + 0.7);
      env(tg, t, 0.55 * level * near, 0.008, 0.45);
      // And the white water hissing on after it.
      const hp = filter('highpass', 2300, 0.5), hg = gain();
      burst(t, 2.6, hp); hp.connect(hg).connect(out);
      env(hg, t, 0.16 * level * near, 0.25, 2.2);
    }
  }

  // The water running up the sand after a wave, and the pebbly pull back down.
  function wash(t, level, p) {
    // (Each swell has its own short sources, so nothing stays connected after it has gone.)
    const o = pan(p); o.connect(G.wash);
    const bp = filter('bandpass', 1700, 0.5), up = gain(); burst(t, 2.5, bp); bp.connect(up).connect(o);
    env(up, t, 0.38 * level, 0.9, 1.5);
    const hp = filter('highpass', 3200, 0.6), back = gain(); burst(t + 2.3, 2.2, hp); hp.connect(back).connect(o);
    env(back, t + 2.3, 0.16 * level, 0.35, 1.8);
    for (let i = 0; i < 34; i++) {
      const at = t + 2.4 + rnd() * 1.9, bp = filter('bandpass', 2800 + 3600 * rnd(), 2.5), g = gain();
      burst(at, 0.01, bp); bp.connect(g).connect(o);
      env(g, at, (0.05 + 0.09 * rnd()) * level, 0.001, 0.006 + 0.01 * rnd());
    }
  }

  // Footsteps. Concrete: a hard heel and a scuff. Earth and logs: a soft thud and a crunch,
  // and every other step on the logs a hollow knock. Sand: a hush.
  function step(t, surface, level, up, knock) {
    const v = level * (0.85 + 0.3 * rnd()) * (up ? 0.9 : 1), k = (0.93 + 0.14 * rnd()) * (up ? 0.92 : 1);
    const out = gain(0.32); out.connect(G.steps); out.connect(S.steps);
    if (surface === 'concrete') {
      const tg = gain(); osc('sine', 125 * k, t, t + 0.1, tg); tg.connect(out); env(tg, t, 0.5 * v, 0.008, 0.05);
      const bp = filter('bandpass', 1700 * k, 1.0), sg = gain(); burst(t, 0.06, bp); bp.connect(sg).connect(out); env(sg, t, 0.3 * v, 0.005, 0.05);
      const hp = filter('highpass', 4200, 0.7), gg = gain(); burst(t + 0.02, 0.05, hp); hp.connect(gg).connect(out); env(gg, t + 0.02, 0.14 * v, 0.003, 0.03);
    } else if (surface === 'earth') {
      const tg = gain(); osc('sine', 88 * k, t, t + 0.14, tg); tg.connect(out); env(tg, t, 0.6 * v, 0.006, 0.08);
      for (let i = 0; i < 7; i++) {
        const at = t + 0.005 + rnd() * 0.06, bp = filter('bandpass', 1900 + 1800 * rnd(), 1.6), g = gain();
        burst(at, 0.02, bp); bp.connect(g).connect(out); env(g, at, (0.1 + 0.16 * rnd()) * v, 0.001, 0.012 + 0.015 * rnd());
      }
      if (knock) {
        const kg = gain(); osc('sine', 235 * k, t, t + 0.15, kg); osc('sine', 520 * k, t, t + 0.1, kg);
        kg.connect(out); env(kg, t, 0.22 * v, 0.002, 0.09);
      }
    } else {
      const lp = filter('lowpass', 950 * k, 0.6), g = gain(); burst(t, 0.2, lp); lp.connect(g).connect(out); env(g, t, 0.5 * v, 0.025, 0.13);
      const hp = filter('highpass', 3000, 0.6), h = gain(); burst(t + 0.01, 0.15, hp); hp.connect(h).connect(out); env(h, t + 0.01, 0.07 * v, 0.03, 0.1);
    }
  }

  // The swallow leaving the rail: a flutter of wingbeats and two little chirps.
  function swallow(t, p) {
    const out = pan(p); out.connect(G.birds); out.connect(S.birds);
    const bp = filter('bandpass', 1450, 0.8); bp.connect(out);
    for (let i = 0; i < 11; i++) {
      const at = t + i * 0.052, g = gain(); burst(at, 0.04, g); g.connect(bp);
      env(g, at, 0.32 * (1 - i / 13), 0.004, 0.032);
    }
    for (const at of [t + 0.1, t + 0.31]) {
      const g = gain(), o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(3900, at); o.frequency.exponentialRampToValueAtTime(5700, at + 0.05);
      o.connect(g).connect(out); o.start(at); o.stop(at + 0.09); env(g, at, 0.08, 0.004, 0.05);
    }
  }

  // A sea eagle's thin, falling "kee kee kee", far off.
  function eagle(t, level, p) {
    const out = pan(p), lp = filter('lowpass', 5200, 0.5);
    lp.connect(out); out.connect(G.birds); out.connect(S.birds);
    const notes = 3 + (rnd() < 0.5 ? 1 : 0);
    for (let i = 0; i < notes; i++) {
      const at = t + i * (0.27 + 0.04 * rnd()), g = gain();
      const o = ctx.createOscillator(), h = ctx.createOscillator(), hg = gain(0.22);
      const f0 = 2350 - i * 70;
      o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f0 * 0.74, at + 0.22);
      h.frequency.setValueAtTime(f0 * 2, at); h.frequency.exponentialRampToValueAtTime(f0 * 1.48, at + 0.22);
      const lfo = ctx.createOscillator(), lg = gain(35); lfo.frequency.value = 27; lfo.connect(lg); lg.connect(o.frequency);
      o.connect(g); h.connect(hg).connect(g); g.connect(lp);
      for (const x of [o, h, lfo]) { x.start(at); x.stop(at + 0.32); }
      env(g, at, 0.1 * level, 0.02, 0.24);
    }
  }

  function play(e) {
    if (e.type === 'crash') crash(e.t, e.level, e.dist, e.pan);
    else if (e.type === 'wash') wash(e.t, e.level, e.pan);
    else if (e.type === 'step') step(e.t, e.surface, e.level, e.up, e.knock);
    else if (e.type === 'swallow') swallow(e.t, e.pan);
    else if (e.type === 'eagle') eagle(e.t, e.level, e.pan);
  }

  return {
    master, trim, follow, play,
    // The switch: a quarter-second fade (instant for an offline render that starts on).
    setOn(on, t, instant = false) {
      master.gain.cancelScheduledValues(t);
      if (instant) master.gain.setValueAtTime(on ? 1 : 0, t);
      else master.gain.setTargetAtTime(on ? 1 : 0, t, 0.25);
    },
  };
}
