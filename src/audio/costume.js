// The beach's sounds (v35 stage 8), all made with Web Audio while the page runs: no files.
// The costume knows nothing about the page. sound.js turns the walk into a stream of levels
// (follow) and events (play), and this turns those into sound on any AudioContext, the live
// one or an OfflineAudioContext that renders a take for the video. Built on the engine in
// Sam's scroll-soundtrack skill (Chronos): one state per frame in, notes on the audio clock out.
//
//   follow(levels, t)   the continuous layers: the sea, the wind, the leaves, the rush of the flight
//   play(event)         a wave landing (it joins the surf), the wash, a footstep, the swallow, an eagle

export function createCostume(ctx, { seed = 7, only = null } = {}) {
  // One seeded generator, so an offline render is the same file every time.
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const sr = ctx.sampleRate;

  // (Eleven seconds, so no loop of it is heard repeating in the surf's roar or its flutter.)
  const noise = ctx.createBuffer(2, Math.round(sr * 11), sr);
  for (let c = 0; c < 2; c++) { const d = noise.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }

  // ---------------------------------------------------------------- master, space, groups
  const master = ctx.createGain(), hp = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor(), trim = ctx.createGain();
  hp.type = 'highpass'; hp.frequency.value = 28;
  comp.threshold.value = -9; comp.ratio.value = 3; comp.attack.value = 0.003; comp.release.value = 0.3; comp.knee.value = 8;
  master.gain.value = 0;
  trim.gain.value = 0.465;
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
  // (Sam, 11 Dec: the waves 25% softer than the first take. The surf's level is set so the sand
  // is as loud as take 5, where that was measured.)
  const G = { sea: group('sea'), crash: group('crash', 0.5), wash: group('wash', 0.75), wind: group('wind'), leaves: group('leaves'), steps: group('steps'), birds: group('birds') };
  const send = (name, v = 1) => { const g = ctx.createGain(); g.gain.value = !only || only.includes(name) ? v : 0; g.connect(space); return g; };
  // (Steps in open air: only a touch of the space, or they sound like a hallway.)
  const S = { crash: send('crash', 0.75), birds: send('birds'), steps: send('steps', 0.12) };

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
  const burst = (t, dur, out) => { const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; n.connect(out); n.start(t, rnd() * 10.5, dur + 0.05); return n; };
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

  // The surf (third version, Sam: "doesn't feel like a real wave"). The first two built a crash
  // from hundreds of short bursts, one per stretch of the wave landing, each with a sharp start:
  // it crackled like static. A breaking wave is one sound that swells: a deep roar that opens
  // up as the lip comes down, a boom on the impact, then white water hissing on and churning
  // (its loudness flutters, turbulence) and fizzing as it settles. So the impacts the page
  // reports now drive one continuous voice, summed into a swell (surfLevel), and each wave
  // gets one boom where it lands nearest you.
  const surfSrc = loop(2.2);   // (stereo noise, so the roar is wide)
  const roarLp1 = filter('lowpass', 500, 0.5), roarLp2 = filter('lowpass', 900, 0.5), roarG = gain(), surfPan = pan(0);
  const rumbleLp = filter('lowpass', 110, 0.7), rumbleG = gain();
  const foamHp = filter('highpass', 1700, 0.5), foamBp = filter('bandpass', 4200, 0.4), foamG = gain();
  surfSrc.connect(roarLp1).connect(roarLp2).connect(roarG).connect(surfPan);
  surfSrc.connect(rumbleLp).connect(rumbleG).connect(surfPan);
  surfSrc.connect(foamHp).connect(foamBp).connect(foamG).connect(surfPan);
  surfPan.connect(G.crash); surfPan.connect(S.crash);
  // Turbulence: slow noise (under 7 Hz) shaking the roar's and the foam's loudness.
  const flutterLp = filter('lowpass', 6.5, 0.6), flutterG = gain(), foamFlutterG = gain();
  loop(3.1).connect(flutterLp);
  flutterLp.connect(flutterG).connect(roarG.gain);
  flutterLp.connect(foamFlutterG).connect(foamG.gain);
  const impacts = [];
  // How one stretch of wave landing adds to the swell (u seconds after it lands): the roar
  // comes up in about a tenth of a second and dies over a second, the foam lags and lasts.
  const roarShape = (u) => (u < 0 ? 0 : (1 - Math.exp(-u / 0.12)) * Math.exp(-u / 1.1));
  const foamShape = (u) => (u < 0 ? 0 : (1 - Math.exp(-u / 0.35)) * Math.exp(-u / 2.4));
  function surf(t, rise = 0) {
    while (impacts.length && impacts[0].t < t - 8) impacts.shift();
    let r = 0, f = 0, near = 0, p = 0;
    const ta = t + 0.05;
    for (const e of impacts) {
      const a = e.level * roarShape(ta - e.t), b = e.level * foamShape(ta - e.t);
      r += a; f += b; near += a * e.near; p += a * e.pan;
    }
    near = r > 1e-4 ? near / r : 0; p = r > 1e-4 ? p / r : 0;
    // (Not squeezed flat: a wave and the lull after it stay apart. The rise is the water drawing
    // up the face before it lands, a brightening rush.)
    const up = 1 - Math.exp(-rise / 3);
    const roar = 1 - Math.exp(-r / 6), foam = (1 - Math.exp(-f / 9)) * (0.35 + 0.65 * near);
    const body = Math.max(roar, 0.55 * up);
    const open = Math.max(roar, up) * (0.35 + 0.65 * near);
    set(roarG.gain, 0.5 * body, t, 0.06);
    set(flutterG.gain, 0.5 * body * 11, t, 0.08);
    set(rumbleG.gain, 0.45 * roar * near, t, 0.06);
    set(roarLp1.frequency, 380 + 3200 * open, t, 0.08);
    set(roarLp2.frequency, 700 + 5600 * open, t, 0.08);
    set(foamG.gain, 0.42 * foam + 0.12 * up * near, t, 0.1);
    set(foamFlutterG.gain, (0.42 * foam + 0.12 * up * near) * 14, t, 0.1);
    set(surfPan.pan, Math.max(-0.7, Math.min(0.7, 0.7 * p)), t, 0.2);
  }

  function follow(L, t) {
    surf(t, L.rise || 0);
    // (Sam, 11 Dec: the water 25% softer by the beach. bright is how close the sea is.)
    const near = 1 - 0.25 * L.bright;
    set(seaLowG.gain, 0.5 * L.sea * near, t, 0.25);
    set(seaHissG.gain, 0.32 * L.sea * L.breath * near, t, 0.3);
    set(seaLp.frequency, 900 + 3600 * L.bright, t, 0.3);
    set(windG.gain, 0.42 * L.wind * (0.4 + 0.8 * L.gust), t, 0.18);
    set(windBand.frequency, 300 + 520 * L.gust, t, 0.25);
    set(whistleG.gain, 0.05 * L.wind * L.exposed * Math.max(0, L.gust - 0.45) * 2, t, 0.3);
    set(whistle.frequency, 1250 + 320 * L.gust, t, 0.4);
    set(rushG.gain, 0.55 * L.rush, t, 0.15);
    set(leafG.gain, 0.2 * L.leaves * L.gust ** 1.5 * (0.65 + 0.35 * rnd()), t, 0.05);
  }

  // ---------------------------------------------------------------- one-shots
  // A short noise hit through a filter, and a scatter of tiny grains (stones, grit, bubbles).
  const hit = (at, dur, type, f, q, peak, attack, decay, out) => {
    const fl = filter(type, f, q), g = gain(); burst(at, dur, fl); fl.connect(g).connect(out);
    env(g, at, peak, attack, decay);
  };
  const grains = (at, spread, n, fLo, fHi, peak, out) => {
    for (let i = 0; i < n; i++) {
      const gt = at + spread * rnd() ** 1.6;
      hit(gt, 0.012, 'bandpass', fLo + (fHi - fLo) * rnd(), 1.5 + 2 * rnd(), peak * (0.35 + 0.65 * rnd()), 0.0008, 0.004 + 0.01 * rnd(), out);
    }
  };
  // One stretch of a wave landing: it joins the swell, and the first strong one near you in each
  // wave is that wave's boom.
  let lastBoom = -1e9;
  function crash(t, level, dist, p) {
    const near = 1 / (1 + dist / 25);
    impacts.push({ t, level, near, pan: p });
    if (impacts.length > 1 && impacts[impacts.length - 2].t > t) impacts.sort((x, y) => x.t - y.t);
    const k = level * near;
    if (k > 0.1 && t - lastBoom > 2.2) { lastBoom = t; boom(t, Math.min(1, k * 2.2), near, p); }
  }
  function boom(t, k, near, p) {
    const out = pan(0.6 * p); out.connect(G.crash); out.connect(S.crash);
    hit(t, 1.3, 'lowpass', 150, 0.9, 0.95 * k, 0.035, 0.9, out);              // the weight
    hit(t, 1.0, 'bandpass', 520, 0.6, 0.5 * k, 0.025, 0.65, out);              // the body
    hit(t - 0.01, 0.3, 'highpass', 2600, 0.5, 0.12 * k * near, 0.006, 0.16, out); // the lip's slap
    // Bubbles fizzing in the white water as it settles, thinning out.
    for (let i = 0; i < 46; i++) {
      const at = t + 0.25 + 2.8 * rnd() ** 1.7;
      hit(at, 0.012, 'bandpass', 3500 + 5000 * rnd(), 3 + 3 * rnd(), (0.02 + 0.05 * rnd()) * k * near, 0.0008, 0.004 + 0.008 * rnd(), out);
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

  // Footsteps (second version, Sam: "too loud, make better footsteps"). A real step is two
  // touches, the heel and then the roll onto the toe 70 to 110 ms later, softer. Everything is
  // shaped noise, no tones (the first version's sine thumps sounded like a synth), each step a
  // little different, the feet a little apart left and right.
  //   concrete  a dull heel, a dry tap and a scuff of grit as the toe rolls
  //   earth     a soft thud and a crunch of small stones that spreads under the foot
  //   logs      a short woody knock (resonant noise) with dirt on it
  //   sand      the foot sinking in, a hush, and the sand sliding off as it lifts
  function step(t, surface, level, up, knock, foot) {
    const v = level * (0.75 + 0.5 * rnd()) * (up ? 0.85 : 1), k = 0.9 + 0.2 * rnd();
    const roll = t + 0.07 + 0.04 * rnd();
    const out = pan(foot ? 0.1 : -0.1), bus = gain(0.64);
    out.connect(bus); bus.connect(G.steps); bus.connect(S.steps);
    if (surface === 'concrete') {
      hit(t, 0.08, 'lowpass', 240 * k, 0.6, 0.55 * v, 0.003, 0.045, out);        // the heel's weight
      hit(t, 0.05, 'bandpass', 1250 * k, 1.1, 0.42 * v, 0.0015, 0.028, out);    // its tap
      hit(roll, 0.05, 'bandpass', 1900 * k, 1.0, 0.2 * v, 0.002, 0.024, out);   // the toe
      hit(roll, 0.09, 'bandpass', 3400 * k, 0.7, 0.07 * v, 0.02, 0.05, out);    // a scuff
      grains(roll, 0.05, 4, 4000, 8000, 0.05 * v, out);                         // grit
    } else if (surface === 'earth') {
      const e = 1.7; // (earth and logs are soft by nature: lifted to sit with the concrete)
      hit(t, 0.1, 'lowpass', 170 * k, 0.6, 0.6 * v * e, 0.006, 0.07, out);
      if (knock) {
        hit(t, 0.06, 'bandpass', 460 * k, 6, 0.5 * v * e, 0.001, 0.05, out);
        hit(t, 0.04, 'bandpass', 1050 * k, 7, 0.18 * v * e, 0.001, 0.03, out);
        grains(t + 0.01, 0.06, 5, 1800, 4500, 0.08 * v * e, out);
      } else {
        grains(t, 0.09, 14, 1200, 4800, 0.16 * v * e, out);
        hit(t + 0.01, 0.09, 'bandpass', 2400 * k, 0.6, 0.05 * v * e, 0.02, 0.05, out);
      }
      grains(roll, 0.06, 6, 1500, 5000, 0.09 * v * e, out);
    } else {
      hit(t, 0.24, 'lowpass', 620 * k, 0.5, 0.42 * v, 0.04, 0.14, out);         // sinking in
      hit(t + 0.02, 0.2, 'bandpass', 2300 * k, 0.6, 0.06 * v, 0.06, 0.1, out);   // the hush
      grains(t + 0.03, 0.12, 8, 3000, 7000, 0.03 * v, out);
      hit(t + 0.17, 0.14, 'lowpass', 1100 * k, 0.5, 0.1 * v, 0.04, 0.08, out);   // lifting out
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
    else if (e.type === 'step') step(e.t, e.surface, e.level, e.up, e.knock, e.foot);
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
