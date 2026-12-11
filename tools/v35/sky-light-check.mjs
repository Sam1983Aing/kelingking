// Check the low-sun light at the real stage cameras and through a free 360-degree turn.
// node tools/v35/sky-light-check.mjs round-4 http://127.0.0.1:5189/
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../cdp.mjs';

const [label, preview] = process.argv.slice(2);
if (!/^(after|round-\d+)$/.test(label) || !preview) throw Error('Supply a round and its local preview URL.');
const url = new URL('?shot=viewpoint&capture=1&t=17&q=1024&pr=1&lighting=evening', preview);
if (!['127.0.0.1', 'localhost'].includes(url.hostname)) throw Error('Use a local preview.');
const out = fileURLToPath(new URL(`../../../v35/4-sky/checks/${label}/shafts/`, import.meta.url));
mkdirSync(out, { recursive: true });

function prepare() {
  const a = window.__app, T = a.THREE;
  a.renderer.setAnimationLoop(null);
  a.setLighting('evening');
  a.advance(0);
  const { uData } = a.water.uniforms;
  const real = a.sunShadow.texture;
  const clear = new T.DataTexture(new Float32Array([-2000, 0, 0, 1]), 1, 1, T.RGBAFormat, T.FloatType);
  clear.needsUpdate = true;
  window.showAir = (shot, mode) => {
    const s = a.SHOTS[shot === 'toward' || shot === 'away' ? 'trailTop' : shot];
    const yaw = shot === 'toward' ? a.state.sunAz : shot === 'away' ? (a.state.sunAz + 180) % 360 : s.yaw;
    const pitch = shot === 'toward' || shot === 'away' ? 2 : s.pitch;
    a.setPose(s.pos, yaw, pitch, s.roll, s.fov);
    const shadow = mode === 'real' ? real : mode === 'clear' ? clear : null;
    a.atmosphere.setCoastShadow(uData.value, shadow, a.hf.extent);
    a.camera.updateMatrixWorld();
    a.atmosphere.update(a.camera);
    a.clouds.render(17, a.camera, true);
    a.renderFrame();
    return a.atmosphere.uniforms.uCoastStrength.value;
  };
  window.disposeClear = () => clear.dispose();
}

function sweep() {
  const a = window.__app, u = a.atmosphere.uniforms, s = a.SHOTS.trailTop, presets = {};
  a.atmosphere.setCoastShadow(a.water.uniforms.uData.value, a.sunShadow.texture, a.hf.extent);
  for (const name of ['morning', 'noon', 'night', 'evening']) {
    a.setLighting(name);
    a.advance(0);
    a.setPose(s.pos, a.state.sunAz, a.state.sunEl, 0, s.fov);
    a.atmosphere.update(a.camera);
    presets[name] = { azimuth: a.state.sunAz, elevation: a.state.sunEl, strength: u.uCoastStrength.value };
  }
  const rt = a.atmosphere.targets.coastLight;
  const pixels = new Uint16Array(rt.width * rt.height * 4);
  const orbit = [];
  let first;
  for (let bearing = 0; bearing <= 360; bearing += 2) {
    a.setPose(s.pos, bearing, 0, 0, s.fov);
    a.atmosphere.update(a.camera);
    const strength = u.uCoastStrength.value;
    if (strength > 0) a.renderer.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, pixels);
    else pixels.fill(0);
    let sum = 0, peak = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      const L = a.THREE.DataUtils.fromHalfFloat(pixels[i]);
      peak = Math.max(peak, L);
      sum += L;
    }
    orbit.push({ bearing, strength, peak, mean: sum / (rt.width * rt.height) });
    if (!bearing) first = pixels.slice();
  }
  window.disposeClear();
  return { presets, orbit, loopEqual: first.every((v, i) => v === pixels[i]) };
}

const browser = await launch({ timeout: 8 * 60000 });
try {
  const page = await browser.open(url.href, { width: 896, height: 504 });
  await page.waitFor('window.__ready === true', 180000);
  await page.eval('(' + prepare + ')()');
  const strengths = {};
  let awayMatched = false;
  for (const name of ['viewpoint', 'trailTop', 'toward', 'away']) {
    let off;
    for (const mode of ['off', 'clear', 'real']) {
      strengths[`${name}-${mode}`] = await page.eval(`showAir(${JSON.stringify(name)}, ${JSON.stringify(mode)})`);
      const image = await page.screenshot({ format: 'png' });
      writeFileSync(join(out, `${name}-${mode}.png`), image);
      if (mode === 'off') off = image;
      if (name === 'away' && mode === 'real') awayMatched = image.equals(off);
    }
  }
  const report = await page.eval('(' + sweep + ')()', 180000);
  report.strengths = strengths;
  report.awayMatched = awayMatched;
  report.errors = page.log.filter(l => /^(error|exception)/i.test(l) && !/favicon|references\//.test(l));
  await page.close();
  writeFileSync(join(out, 'measurements.json'), JSON.stringify(report, null, 2) + '\n');
  const daytimeClear = ['morning', 'noon', 'night'].every(name => report.presets[name].strength === 0);
  console.log(JSON.stringify({ angles: report.orbit.length, loopEqual: report.loopEqual, awayMatched, daytimeClear, errors: report.errors }));
  if (!daytimeClear || !report.loopEqual || !awayMatched || report.errors.length || strengths['toward-real'] <= 0) process.exitCode = 1;
} finally {
  browser.close();
}
