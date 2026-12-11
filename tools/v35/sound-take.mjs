// v35 stage 8: records the whole walk with its sound, without playing anything out loud.
//
//   node tools/v35/sound-take.mjs <out-dir> [--base=http://localhost:5178/] [--secs=40] [--light=noon]
//
// Walks the page down like tools/v35/shots.mjs records whole-walk (same frames, same ease), with
// ?soundlog: every frame the page logs the levels and the sound events it would play (each
// crash on its own breaker column's impact). Then the page renders that log with an
// OfflineAudioContext, so the sound is in step with the frames sample for sample. Writes
// mix.wav, whole-walk.mp4 and whole-walk-with-sound.mp4 into <out-dir>. Chrome goes through
// tools/cdp.mjs, which guards it, and is closed before the encode.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { launch } from '../cdp.mjs';

const args = process.argv.slice(2);
const flag = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=').slice(1).join('=') : d; };
const OUT = resolve(args.find((a) => !a.startsWith('--')) ?? '.');
const BASE = flag('base', 'http://localhost:5178/');
const SECS = +flag('secs', 40), FPS = 30, N = Math.round(SECS * FPS);
const WALK = [+flag('from', 0), +flag('to', 5)];
const ffmpeg = (a) => { const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]); if (r.status !== 0) throw new Error('ffmpeg failed: ' + r.stderr); };

mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'kelingking-sound-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));
const errors = [];
let wav = '', stats = null;
const b = await launch({ timeout: 30 * 60 * 1000 });
try {
  const q = new URLSearchParams({ record: '1', notext: '1', soundlog: '1' });
  if (flag('light')) q.set('lighting', flag('light'));
  const page = await b.open(`${BASE}?${q}`, { width: 1280, height: 720 });
  await page.waitFor('window.__scroll && window.__scroll.ready === true', 240000);
  // Nothing made before a tap: the page has no AudioContext of its own.
  const ctxBefore = await page.eval('window.__sound.ctx === null');
  const a = await page.eval(`__scroll.pace.screensAt(${WALK[0]})`), z = await page.eval(`__scroll.pace.screensAt(${WALK[1]})`);
  await page.eval(`__scroll.frame(0, ${a}, true); __scroll.begin(true); 0`);
  for (let f = 0; f < 60; f++) await page.eval(`__scroll.frame(${1 / FPS}, ${a})`);
  await page.eval('__sound.clearLog(); 0');
  for (let f = 0; f < N; f++) {
    const u = f / (N - 1), ease = 0.7 * u + 0.3 * u * u * (3 - 2 * u);
    await page.eval(`__scroll.frame(${1 / FPS}, ${a + (z - a) * ease})`);
    writeFileSync(join(tmp, `f${String(f).padStart(5, '0')}.jpg`), await page.screenshot({ format: 'jpeg', quality: 92 }));
  }
  // Frame f was shot after the page's clock reached (f + 1) / 30 s, and is shown at f / 30 s.
  stats = JSON.parse(await page.eval(`(() => {
    const ev = __sound.log.flatMap((s) => s.events);
    const count = (t) => ev.filter((e) => e.type === t).length;
    return JSON.stringify({ crashes: count('crash'), washes: count('wash'), steps: count('step'), swallow: count('swallow'), eagle: count('eagle'),
      crashTimes: ev.filter((e) => e.type === 'crash' && e.level > 0.15).map((e) => +(e.at - ${1 / FPS}).toFixed(3)),
      stepTimes: ev.filter((e) => e.type === 'step').map((e) => [+(e.at - ${1 / FPS}).toFixed(3), e.surface]) });
  })()`));
  stats.noContextBeforeTap = ctxBefore;
  writeFileSync(join(OUT, 'log.json'), await page.eval('JSON.stringify(__sound.log)'));
  const len = await page.eval(`__sound.render({ from: ${1 / FPS}, seconds: ${SECS} }).then((w) => (window.__wav = w).length)`, 900000);
  for (let i = 0; i < len; i += 4e6) wav += await page.eval(`__wav.slice(${i}, ${i + 4e6})`);
  for (const l of page.log) if (/^(error|exception)/i.test(l) && !/favicon|references\//.test(l)) errors.push(l.slice(0, 600));
  await page.close();
} finally {
  b.close();
}

writeFileSync(join(OUT, 'mix.wav'), Buffer.from(wav, 'base64'));
ffmpeg(['-framerate', String(FPS), '-i', join(tmp, 'f%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', join(OUT, 'whole-walk.mp4')]);
ffmpeg(['-i', join(OUT, 'whole-walk.mp4'), '-i', join(OUT, 'mix.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', join(OUT, 'whole-walk-with-sound.mp4')]);
writeFileSync(join(OUT, 'events.json'), JSON.stringify(stats, null, 1));
writeFileSync(join(OUT, 'console.txt'), errors.length ? errors.join('\n') + '\n' : 'no console errors\n');
console.log(JSON.stringify({ crashes: stats.crashes, washes: stats.washes, steps: stats.steps, swallow: stats.swallow, eagle: stats.eagle, noContextBeforeTap: stats.noContextBeforeTap, errors: errors.length }));
process.exit(0);
