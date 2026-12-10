// Compare the photometric and geometric checks with a run against captures/v35-v34/.
// Run from scene/ with tools/serve.py already serving the scene.
// node tools/v35/water-check.mjs v34 http://localhost:5178/captures/v35-v34/
// node tools/v35/water-check.mjs round-3 http://localhost:5178/
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch } from '../cdp.mjs';

const [label, base] = process.argv.slice(2);
if (!/^(v34|after|round-\d+)$/.test(label) || !base) {
  throw new Error('Pass v34, round-N or after, then the local scene URL.');
}
const url = new URL('?shot=shoreBreak&capture=1&pr=1&q=2048&t=17&lighting=evening', base);
if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Use the local scene server.');
const dir = fileURLToPath(new URL(`../../../v35/1-water/checks/${label}/`, import.meta.url));
mkdirSync(dir, { recursive: true });
const browser = await launch({ timeout: 10 * 60 * 1000 });
try {
  const page = await browser.open(url.href, { width: 1280, height: 720 });
  await page.waitFor('window.__ready === true', 180000);
  await page.eval('__app.renderer.setAnimationLoop(null); 0');
  const light = await page.eval('window.__light');
  const take = async (id, time) => {
    await page.eval(`__app.setTime(${time}); __app.advance(0); __app.renderFrame(); 0`);
    writeFileSync(dir + id + '.png', await page.screenshot({ format: 'png' }));
  };

  // Isolate the sea/sky join in each direction. Both rays have open ocean ahead.
  for (const [id, yaw] of [['sun', light.sunAz], ['away', (light.sunAz + 180) % 360]]) {
    await page.eval(`__app.setPose([-4500,4000,2.2],${yaw},-3,0,49); 0`);
    await take(id, 17);
    await take(id + '-next', 17 + 1 / 30);
  }
  await page.eval('__app.setPose(__app.SHOTS.viewpoint.pos, __app.SHOTS.viewpoint.yaw, __app.SHOTS.viewpoint.pitch, 0, __app.SHOTS.viewpoint.fov); 0');
  await take('high', 17);
  await take('high-next', 17 + 1 / 30);

  // Read the actual crest solver at quarter-second intervals through the eight-second clip.
  // A digest per sample catches changes at any column without storing megabytes of floats.
  const crest = [];
  for (let i = 0; i <= 32; i++) {
    const time = 13 + i / 4;
    const result = await page.eval(`(() => {
      const { breaker, uniforms } = __app.water;
      uniforms.uTime.value = ${time};
      breaker.update(${time}, true);
      const { crest, stage } = breaker.readColumns();
      return Array.from(new Uint8Array(new Float32Array([...crest,...stage]).buffer));
    })()`);
    crest.push({ time, floatCount: result.length / 4, sha256: createHash('sha256').update(Buffer.from(result)).digest('hex') });
  }
  const errors = page.log.filter(line => /^(error|exception)/i.test(line) && !/favicon|references\//.test(line));
  writeFileSync(dir + 'readback.json', JSON.stringify({ light, crest, errors }, null, 2) + '\n');
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(`${label}: six lossless frames, ${crest.length} crest readbacks, zero console errors`);
} finally {
  browser.close();
}
