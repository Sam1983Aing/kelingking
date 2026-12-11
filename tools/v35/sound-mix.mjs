// v35 stage 8: mixes a saved take again (after a change to src/audio/costume.js) without
// recording the walk again. Renders <dir>/log.json offline in headless Chrome, writes
// <dir>/mix.wav and, if <dir>/whole-walk.mp4 is there, <dir>/whole-walk-with-sound.mp4.
//
//   node tools/v35/sound-mix.mjs <dir> [--base=http://localhost:5178/] [--out=<dir>] [--only=crash,steps]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launch } from '../cdp.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=').slice(1).join('=') : d; };
const DIR = resolve(args.find((a) => !a.startsWith('--')) ?? '.');
const OUT = resolve(flag('out', DIR));
const BASE = flag('base', 'http://localhost:5178/');
const only = flag('only') ? JSON.stringify(flag('only').split(',')) : 'null';
const log = readFileSync(join(DIR, 'log.json'), 'utf8');
mkdirSync(OUT, { recursive: true });

let wav = '';
const b = await launch({ timeout: 10 * 60 * 1000 });
try {
  const page = await b.open(`${BASE}README.md`, { width: 400, height: 300 });
  await page.eval(`import('/src/audio/sound.js').then((m) => { window.__m = m; return 0; })`);
  await page.eval(`window.__log = ${log}; 0`);
  const len = await page.eval(`__m.renderLog(__log, { from: ${1 / 30}, seconds: ${+flag('secs', 40)}, only: ${only} }).then((w) => (window.__wav = w).length)`, 600000);
  for (let i = 0; i < len; i += 4e6) wav += await page.eval(`__wav.slice(${i}, ${i + 4e6})`);
  await page.close();
} finally {
  b.close();
}
writeFileSync(join(OUT, 'mix.wav'), Buffer.from(wav, 'base64'));
const video = join(DIR, 'whole-walk.mp4');
if (existsSync(video)) {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-i', join(OUT, 'mix.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', join(OUT, 'whole-walk-with-sound.mp4')]);
  if (r.status !== 0) throw new Error('ffmpeg: ' + r.stderr);
}
console.log(`${OUT}/mix.wav`);
process.exit(0);
