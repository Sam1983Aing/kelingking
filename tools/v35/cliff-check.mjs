// Compare the two fixed land outlines, the surf inputs and the walking route.
// node tools/v35/cliff-check.mjs round-1 http://127.0.0.1:5189/
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { decodeBake } from '../../src/terrain/bake-format.js';
import { launch } from '../cdp.mjs';

const [label, server] = process.argv.slice(2);
if (!/^(v34|after|round-\d+)$/.test(label) || !server) throw Error('Pass v34, round-N or after, then the local scene URL.');
const url = new URL('?shot=viewpoint&pr=1&q=1024&t=17', server);
if (!['127.0.0.1', 'localhost'].includes(url.hostname)) throw Error('Use the local scene server.');
const dir = fileURLToPath(new URL('../../../v35/2-cliff/checks/', import.meta.url));
const out = join(dir, label);
mkdirSync(out, { recursive: true });

function fields(file) {
  const d = decodeBake(gunzipSync(readFileSync(file)));
  const digest = (a) => createHash('sha256').update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)).digest('hex');
  const result = {};
  for (const name of ['water', 'coast', 'shoreDir', 'breakers', 'rockSites']) result[name] = digest(d[name]);
  for (const [name, values] of Object.entries(d.trail.line)) result['trail.' + name] = digest(values);
  return result;
}

const root = fileURLToPath(new URL('../../', import.meta.url));
const bake = 'assets/terrain/terrain-1024.bin';
const reference = fields(join(root, 'captures/v35-v34', bake));
const actual = label === 'v34' ? reference : fields(join(root, bake));
const changedFields = Object.keys(reference).filter(k => actual[k] !== reference[k]);
const report = { fields: actual, changedFields, views: {}, errors: [] };

function landOutline(id) {
  const a = window.__app, T = a.THREE, r = a.renderer;
  const shot = a.SHOTS[id];
  a.setPose(shot.pos, shot.yaw, shot.pitch, shot.roll, shot.fov);
  a.advance(0);
  a.camera.updateMatrixWorld();
  const scene = new T.Scene();
  scene.background = new T.Color(0);
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: 'varying float level; void main(){level=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying float level; void main(){if(level<0.0)discard;gl_FragColor=vec4(1.0);}',
  });
  const mesh = new T.Mesh(a.terrain.mesh.geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const w = 1400, h = 788;
  const target = new T.WebGLRenderTarget(w, h);
  const previous = r.getRenderTarget();
  const rgba = new Uint8Array(w * h * 4);
  try {
    r.setRenderTarget(target);
    r.render(scene, a.camera);
    r.readRenderTargetPixels(target, 0, 0, w, h, rgba);
  } finally {
    r.setRenderTarget(previous);
    target.dispose();
    material.dispose();
  }
  // A monochrome PBM row is packed left to right. WebGL starts at the bottom.
  const bits = new Uint8Array(w * h / 8);
  let landPixels = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (rgba[((h - 1 - y) * w + x) * 4] < 128) continue;
    const i = y * w + x;
    bits[i >> 3] |= 128 >> (i % 8);
    landPixels++;
  }
  let binary = '';
  for (let i = 0; i < bits.length; i += 8192) binary += String.fromCharCode(...bits.subarray(i, i + 8192));
  return { landPixels, encoded: btoa(binary) };
}

const browser = await launch({ timeout: 5 * 60 * 1000 });
try {
  const page = await browser.open(url.href, { width: 1400, height: 788 });
  await page.waitFor('window.__ready === true', 180000);
  await page.eval('__app.renderer.setAnimationLoop(null); 0');
  for (const id of ['viewpoint', 'overview']) {
    const result = await page.eval('(' + landOutline.toString() + ')(' + JSON.stringify(id) + ')');
    const bitmap = Buffer.concat([Buffer.from('P4\n1400 788\n'), Buffer.from(result.encoded, 'base64')]);
    const name = id + '.pbm';
    writeFileSync(join(out, name), bitmap);
    const baseline = readFileSync(join(dir, 'v34', name));
    if (baseline.length !== bitmap.length) throw Error('Outline size changed in ' + id);
    let changedPixels = 0;
    for (let i = 0; i < bitmap.length; i++) {
      for (let b = bitmap[i] ^ baseline[i]; b; b &= b - 1) changedPixels++;
    }
    report.views[id] = { landPixels: result.landPixels, changedPixels };
  }
  report.errors = page.log.filter(x => /^(error|exception)/i.test(x) && !/favicon|references\//.test(x));
  await page.close();
} finally {
  browser.close();
}
writeFileSync(join(out, 'geometry.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ changedFields, views: report.views, errors: report.errors }));
if (report.errors.length || changedFields.length) process.exitCode = 1;
