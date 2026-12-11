// Compare a sand round to its untouched cliff-stage starting scene.
// Each digest covers all four channels of the actual GPU swash texture at one instant.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch } from '../cdp.mjs';
import { STAGES } from './stages.mjs';

const [label, base] = process.argv.slice(2);
if (!/^(start|after|round-\d+)$/.test(label) || !base) throw Error('Pass start, round-N or after and the local scene URL.');
const url = new URL('?shot=beach&capture=1&q=1024&pr=1&t=17', base);
if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw Error('Use the local scene server.');
const root = fileURLToPath(new URL('../../../v35/3-sand/checks/', import.meta.url));
mkdirSync(root, { recursive: true });

async function swashRead(time) {
  const a = window.__app, r = a.renderer, gl = r.getContext();
  a.setTime(time);
  a.advance(0);
  const tex = a.terrain.uniforms.uSwashMap.value;
  const { width, height } = tex.image;
  const old = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  const fb = gl.createFramebuffer();
  const rgba = new Float32Array(width * height * 4);
  try {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, r.properties.get(tex).__webglTexture, 0);
    if (gl.checkFramebufferStatus(gl.READ_FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error('Cannot read the swash texture');
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, rgba);
  } finally {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, old);
    gl.deleteFramebuffer(fb);
  }
  let covered = 0, drying = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i] > 0) covered++;
    if (rgba[i + 2] < 0 && rgba[i + 2] > -59) drying++;
  }
  if (covered < 100 || drying < 100) throw Error('The swash readback was empty');
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', rgba.buffer));
  const sha256 = Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
  return { time, width, height, covered, drying, sha256 };
}

function sampleSand(view) {
  const a = window.__app, T = a.THREE;
  const v = view.cam?.split(',').map(Number);
  const shot = a.SHOTS[view.shot || view.id];
  if (v) a.setPose(v.slice(0,3), v[3], v[4], 0, v[5]);
  else a.setPose(shot.pos, shot.yaw, shot.pitch, shot.roll, shot.fov);
  a.camera.updateMatrixWorld();
  const cast = new T.Raycaster();
  function hit(x,y) {
    cast.setFromCamera(new T.Vector2(x / 1400 * 2 - 1, 1 - y / 788 * 2), a.camera);
    return cast.intersectObject(a.terrain.mesh, false)[0]?.point;
  }
  const samples = [];
  for (const [x,y] of [[655,700],[415,610],[860,495],[800,615]]) {
    const p = hit(x,y), px = hit(x+1,y), py = hit(x,y+1);
    if (p && px && py && p.y > -0.25 && p.y < 4.6) samples.push({ pixel:[x,y], map:[p.x,-p.z], elevation:p.y, metresPerPixel:[px.distanceTo(p),py.distanceTo(p)] });
  }
  return samples;
}

const report = { swash:[], screenFootprints:{}, changedSamples:[], errors:[] };
const b = await launch({ timeout: 6 * 60 * 1000 });
try {
  const page = await b.open(url.href, { width:1400, height:788 });
  await page.waitFor('window.__ready === true', 180000);
  await page.eval('__app.renderer.setAnimationLoop(null); 0');
  for (const t of [11,13.5,15,17,18.5,20,22.5,25,28]) report.swash.push(await page.eval('('+swashRead+')('+t+')'));
  for (const v of STAGES['3-sand'].views) report.screenFootprints[v.id] = await page.eval('('+sampleSand+')('+JSON.stringify(v)+')');
  report.errors = page.log.filter(x => /^(error|exception)/i.test(x) && !/favicon|references\//.test(x));
  await page.close();
} finally {
  b.close();
}
if (label !== 'start') {
  const prior = JSON.parse(readFileSync(root+'start.json', 'utf8'));
  report.changedSamples = report.swash.filter((s,i) => s.sha256 !== prior.swash[i].sha256).map(s=>s.time);
}
writeFileSync(root+label+'.json', JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({ label, times:report.swash.length, changedSamples:report.changedSamples, samples:Object.values(report.screenFootprints).flat().length, errors:report.errors }));
if (report.errors.length || report.changedSamples.length) process.exitCode = 1;

