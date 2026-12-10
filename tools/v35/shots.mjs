// Frames and clips for one V35 stage, from the same cameras, light and sea clock every time.
//
//   node tools/v35/shots.mjs 1-water v34             the V34 pictures, rendered from the git tag v34
//   node tools/v35/shots.mjs 1-water start           this folder, before the stage starts
//   node tools/v35/shots.mjs 1-water round-1         this folder, during the work (stills only)
//   node tools/v35/shots.mjs 1-water after           this folder, finished
//   node tools/v35/shots.mjs 1-water pairs           side by side, V34 left and V35 right
//   node tools/v35/shots.mjs 1-water blind round-1   shuffled X and Y copies for the judge
//
//   --only=viewpoint,beach     just these views or clips
//   --clips  --no-clips        force clips on or off (on by default except in rounds)
//
// Output goes to ../v35/<stage>/<label>/. It starts its own server and its own headless Chrome
// (muted) and closes both. Needs ffmpeg.

import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../cdp.mjs';
import { STAGES } from './stages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const flag = (name) => {
  const a = args.find((x) => x === `--${name}` || x.startsWith(`--${name}=`));
  if (!a) return undefined;
  return a.includes('=') ? a.slice(a.indexOf('=') + 1) : true;
};
const [stageId, label, from] = args.filter((a) => !a.startsWith('--'));
const stage = STAGES[stageId];
if (!stage || !label) {
  console.log(`usage: node tools/v35/shots.mjs <${Object.keys(STAGES).join('|')}> <v34|start|round-N|after|pairs|blind>`);
  process.exit(1);
}
const OUT = join(root, '../v35', stageId);
const STILL = { width: 1400, height: 788 };
const CLIP = { width: 1280, height: 720 };
const SEA_T = '17'; // the sea clock for stills, the same one the V34 hero frames used
const FPS = 30;

const ffmpeg = (a) => {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + r.stderr);
};

if (label === 'pairs') {
  const newer = from || 'after';
  mkdirSync(join(OUT, 'pairs'), { recursive: true });
  for (const f of readdirSync(join(OUT, newer))) {
    const a = join(OUT, 'v34', f), b = join(OUT, newer, f);
    if (!existsSync(a)) continue;
    const side = '[0:v]pad=iw+10:ih:0:0:white[l];[l][1:v]hstack';
    if (f.endsWith('.jpg')) ffmpeg(['-i', a, '-i', b, '-filter_complex', side, '-q:v', '3', join(OUT, 'pairs', f)]);
    else if (f.endsWith('.mp4')) ffmpeg(['-i', a, '-i', b, '-filter_complex', `${side},scale=1920:-2`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', join(OUT, 'pairs', f)]);
    else continue;
    console.log(`pairs/${f}`);
  }
  process.exit(0);
}

if (label === 'blind') {
  const newer = from || 'after';
  const dir = join(OUT, 'judge');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const key = {};
  for (const v of stage.views) {
    const a = join(OUT, 'v34', `${v.id}.jpg`), b = join(OUT, newer, `${v.id}.jpg`);
    if (!existsSync(a) || !existsSync(b)) { console.log(`missing for ${v.id}, skipped`); continue; }
    const newIsX = Math.random() < 0.5;
    copyFileSync(newIsX ? b : a, join(dir, `${v.id}-X.jpg`));
    copyFileSync(newIsX ? a : b, join(dir, `${v.id}-Y.jpg`));
    key[v.id] = { new: newIsX ? 'X' : 'Y', from: newer };
  }
  writeFileSync(join(OUT, 'judge-key.json'), JSON.stringify(key, null, 2) + '\n');
  console.log(`judge/: ${Object.keys(key).length} pairs. Give the judge that folder only, never judge-key.json.`);
  process.exit(0);
}

if (!/^(v34|start|after|round-\d+)$/.test(label)) throw new Error(`unknown label "${label}"`);

// V34 is rendered from its tag, so it can be made again at any point in the work.
let source = root;
if (label === 'v34') {
  source = join(root, 'captures/v35-v34');
  if (!existsSync(join(source, 'index.html'))) {
    mkdirSync(source, { recursive: true });
    if (spawnSync('sh', ['-c', `git archive v34 | tar -x -C "${source}"`], { cwd: root }).status !== 0) throw new Error('could not check out the v34 tag');
  }
}

const port = await new Promise((resolve) => {
  const s = createServer();
  s.listen(0, () => { const { port: p } = s.address(); s.close(() => resolve(p)); });
});
const server = spawn('python3', [join(source, 'tools/serve.py'), String(port)], { stdio: 'ignore' });
process.on('exit', () => server.kill());
const BASE = `http://localhost:${port}/`;
for (let i = 0; ; i++) {
  try { if ((await fetch(BASE)).ok) break; } catch {}
  if (i > 100) throw new Error('the local server did not start');
  await new Promise((r) => setTimeout(r, 100));
}

const only = flag('only') ? String(flag('only')).split(',') : null;
const wanted = (x) => !only || only.includes(x.id);
const withClips = flag('no-clips') ? false : !!flag('clips') || !label.startsWith('round');
const views = stage.views.filter(wanted);
const clips = withClips ? stage.clips.filter(wanted) : [];
const dir = join(OUT, label);
mkdirSync(dir, { recursive: true });

const errors = [];
const encodes = [];
const b = await launch({ timeout: 40 * 60 * 1000 });
const t0 = Date.now();

async function openShot(v, size, t = SEA_T) {
  const q = new URLSearchParams({ shot: v.shot || 'viewpoint', capture: '1', q: '2048', t });
  if (v.cam) q.set('cam', v.cam);
  if (v.light) q.set('lighting', v.light);
  const page = await b.open(`${BASE}?${q}`, size);
  await page.waitFor('window.__ready === true', 180000);
  return page;
}

async function openWalk(v, size) {
  const q = new URLSearchParams({ record: '1', notext: '1' });
  if (v.light) q.set('lighting', v.light);
  const page = await b.open(`${BASE}?${q}`, size);
  await page.waitFor('window.__scroll && window.__scroll.ready === true', 240000);
  return page;
}

const screensAt = (page, tau) => page.eval(`__scroll.pace.screensAt(${tau})`);
const step = (page, screens) => page.eval(`__scroll.frame(${1 / FPS}, ${screens})`);
const jpeg = (page) => page.screenshot({ format: 'jpeg', quality: 92 });

async function done(page, id) {
  for (const l of page.log) if (/^(error|exception)/i.test(l) && !/favicon|references\//.test(l)) errors.push(`${id}: ${l.slice(0, 600)}`);
  await page.close();
}

try {
  for (const v of views) {
    let page;
    if (v.tau !== undefined) {
      // A spot on the walk, arrived at from above (walking down) or from below (climbing back).
      page = await openWalk(v, STILL);
      const target = await screensAt(page, v.tau);
      const start = await screensAt(page, Math.min(5, Math.max(0, v.tau + (v.back ? 0.35 : -0.35))));
      await page.eval(`__scroll.frame(0, ${start}, true); __scroll.begin(true)`);
      for (let f = 0; f <= 120; f++) await step(page, start + (target - start) * Math.min(f / 90, 1));
    } else page = await openShot(v, STILL);
    writeFileSync(join(dir, `${v.id}.jpg`), await jpeg(page));
    console.log(`${label}/${v.id}.jpg`);
    await done(page, v.id);
  }

  for (const c of clips) {
    const tmp = mkdtempSync(join(tmpdir(), 'kelingking-v35-'));
    process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
    const n = Math.round(c.secs * FPS);
    const frame = async (page, f) => writeFileSync(join(tmp, `f${String(f).padStart(5, '0')}.jpg`), await jpeg(page));
    let page;
    if (c.walk) {
      page = await openWalk(c, CLIP);
      const a = await screensAt(page, c.walk[0]), z = await screensAt(page, c.walk[1]);
      await page.eval(`__scroll.frame(0, ${a}, true); __scroll.begin(true)`);
      for (let f = 0; f < 60; f++) await step(page, a);
      for (let f = 0; f < n; f++) {
        const u = f / (n - 1), ease = 0.7 * u + 0.3 * u * u * (3 - 2 * u);
        await step(page, a + (z - a) * ease);
        await frame(page, f);
      }
    } else {
      page = await openShot(c, CLIP, String(c.from));
      for (let f = 0; f < n; f++) {
        await page.eval(`new Promise(r => { window.__app.setTime(${c.from + f / FPS}); requestAnimationFrame(() => requestAnimationFrame(r)); })`);
        await frame(page, f);
      }
    }
    await done(page, c.id);
    encodes.push([tmp, join(dir, `${c.id}.mp4`), c.id]);
    console.log(`${label}/${c.id}: ${n} frames`);
  }
} finally {
  b.close();
  server.kill();
}

// Chrome is closed before the slow part.
for (const [tmp, out, id] of encodes) {
  ffmpeg(['-framerate', String(FPS), '-i', join(tmp, 'f%05d.jpg'), '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', out]);
  rmSync(tmp, { recursive: true, force: true });
  console.log(`${label}/${id}.mp4`);
}
writeFileSync(join(dir, 'console.txt'), errors.length ? errors.join('\n') + '\n' : 'no console errors\n');
console.log(`${views.length} stills, ${clips.length} clips, ${errors.length} console errors, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(0);
