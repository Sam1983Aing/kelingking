// The stage's clock. A stage is finished only when it has had its minimum working time AND
// passed its bar, and the files this writes are the proof.
//
//   node tools/v35/stage-clock.mjs start 1-water
//   node tools/v35/stage-clock.mjs round 1-water "what changed in this round"
//   node tools/v35/stage-clock.mjs judge 1-water path/to/judge.json
//   node tools/v35/stage-clock.mjs speed 1-water 4.2        worst hero frame against V34, percent slower
//   node tools/v35/stage-clock.mjs status 1-water
//   node tools/v35/stage-clock.mjs done 1-water             fails until everything is met
//   node tools/v35/stage-clock.mjs done 1-water --not-at-bar    only after twice the minimum time
//
// Working time is the time between logged steps, and a gap longer than 25 minutes counts as 25,
// so waiting does not add up. A round counts only if ../v35/<stage>/round-N/ holds new output.
// Writes ../v35/<stage>/clock.json and TIMESHEET.md.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STAGES, BAR, SPEED_LIMIT, GAP_CAP } from './stages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const [cmd, stageId, arg] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const stage = STAGES[stageId];
const fail = (msg) => { console.error(msg); process.exit(1); };
if (!cmd || !stage) fail(`usage: node tools/v35/stage-clock.mjs <start|round|judge|speed|status|done> <${Object.keys(STAGES).join('|')}>`);

const OUT = join(root, '../v35', stageId);
const FILE = join(OUT, 'clock.json');
const judged = stage.judged ?? stage.views.map((v) => v.id);
const compare = stage.ab !== false;
const now = () => new Date().toISOString();
const local = (iso) => new Date(iso).toLocaleString('sv-SE').slice(0, 16);
const commit = () => spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root }).stdout.toString().trim();
const hm = (min) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`;

const clock = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : null;
if (cmd !== 'start' && !clock) fail(`not started yet: node tools/v35/stage-clock.mjs start ${stageId}`);

function worked(c, until = c.finished ?? now()) {
  const stamps = [c.started, ...c.rounds.map((r) => r.at), ...c.judges.map((j) => j.at), ...c.speeds.map((s) => s.at), until]
    .map(Date.parse).sort((a, b) => a - b);
  let ms = 0;
  for (let i = 1; i < stamps.length; i++) ms += Math.min(stamps[i] - stamps[i - 1], GAP_CAP * 60000);
  return ms / 60000;
}

// What still stands between this stage and done.
function missing(c) {
  const out = [];
  const w = worked(c), n = c.rounds.length;
  if (w < stage.minutes) out.push(`time: ${hm(w)} worked, the minimum is ${hm(stage.minutes)}`);
  if (n < stage.rounds) out.push(`rounds: ${n} done, the minimum is ${stage.rounds}`);
  const j = c.judges.at(-1);
  if (!j || j.round !== n) out.push('judge: the last round has not been judged');
  else for (const id of judged) {
    const s = j.results[id];
    if (!s) out.push(`judge: no score for ${id}`);
    else if (s.score < BAR) out.push(`judge: ${id} scored ${s.score}, the bar is ${BAR}`);
    else if (compare && !s.beatsV34) out.push(`judge: ${id} did not beat V34 blind`);
  }
  const s = c.speeds.at(-1);
  if (!s || s.round !== n) out.push('speed: not measured since the last round');
  else if (s.percent > SPEED_LIMIT) out.push(`speed: ${s.percent}% slower than V34, the limit is ${SPEED_LIMIT}%`);
  return out;
}

function save(c) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(FILE, JSON.stringify(c, null, 2) + '\n');
  const rows = c.rounds.map((r, i) => {
    const before = i ? c.rounds[i - 1].at : c.started;
    const j = c.judges.filter((x) => x.round === r.n).at(-1);
    const low = j ? Math.min(...Object.values(j.results).map((x) => x.score)) : '';
    return `| ${r.n} | ${local(r.at)} | ${Math.round((Date.parse(r.at) - Date.parse(before)) / 60000)} | ${r.commit} | ${r.note.replaceAll('|', '/')} | ${low} |`;
  });
  writeFileSync(join(OUT, 'TIMESHEET.md'), [
    `# ${stage.title}: time sheet`,
    '',
    `- Started: ${local(c.started)}`,
    `- Finished: ${c.finished ? local(c.finished) : 'not yet'}`,
    `- Worked: ${hm(worked(c))} (minimum ${hm(stage.minutes)})`,
    `- Rounds: ${c.rounds.length} (minimum ${stage.rounds})`,
    `- Result: ${c.result ?? 'in progress'}`,
    '',
    '| Round | Time | Minutes | Commit | What changed | Lowest score |',
    '|---|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n'));
}

function status(c) {
  console.log(`${stage.title}: ${hm(worked(c))} of ${hm(stage.minutes)} minimum, round ${c.rounds.length} of ${stage.rounds} minimum.`);
  const m = missing(c);
  console.log(m.length ? 'Not done yet:\n  ' + m.join('\n  ') : 'Everything is met. Write REPORT.md, then run done.');
}

if (cmd === 'start') {
  if (clock) { console.log('already started, carrying on'); status(clock); process.exit(0); }
  const c = { stage: stageId, started: now(), startCommit: commit(), rounds: [], judges: [], speeds: [], finished: null, result: null };
  save(c);
  console.log(`started ${local(c.started)}. Minimum ${hm(stage.minutes)} and ${stage.rounds} rounds.`);
} else if (cmd === 'round') {
  if (clock.finished) fail('this stage is already closed');
  if (!arg) fail('say what changed: round ' + stageId + ' "the sun glitter path"');
  const n = clock.rounds.length + 1;
  const dir = join(OUT, `round-${n}`);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f !== 'console.txt' && statSync(join(dir, f)).isFile()).sort() : [];
  if (!files.length) fail(`nothing in ${dir}. Render it first: node tools/v35/shots.mjs ${stageId} round-${n}`);
  const h = createHash('sha256');
  for (const f of files) h.update(readFileSync(join(dir, f)));
  const hash = h.digest('hex').slice(0, 16);
  if (clock.rounds.some((r) => r.hash === hash)) fail('these pictures are identical to an earlier round, so it does not count');
  clock.rounds.push({ n, at: now(), note: arg, commit: commit(), hash });
  save(clock);
  status(clock);
} else if (cmd === 'judge') {
  const file = arg && existsSync(arg) ? JSON.parse(readFileSync(arg, 'utf8')) : null;
  if (!file?.judge || !file?.views) fail('give a judge file: { "judge": "who", "views": { "<view>": { "X": 7, "Y": 8, "better": "Y", "notes": "..." } } }');
  const keyFile = join(OUT, 'judge-key.json');
  const key = compare ? (existsSync(keyFile) ? JSON.parse(readFileSync(keyFile, 'utf8')) : fail(`run first: node tools/v35/shots.mjs ${stageId} blind round-N`)) : null;
  const results = {};
  for (const id of judged) {
    const v = file.views[id];
    if (!v) fail(`the judge file has nothing for ${id}`);
    if (compare) {
      const side = key[id]?.new;
      if (!side || typeof v[side] !== 'number' || !['X', 'Y'].includes(v.better)) fail(`${id}: need numbers for X and Y and "better": "X" or "Y"`);
      results[id] = { score: v[side], v34: v[side === 'X' ? 'Y' : 'X'], beatsV34: v.better === side, notes: v.notes ?? '' };
    } else {
      if (typeof v.score !== 'number') fail(`${id}: need a "score"`);
      results[id] = { score: v.score, notes: v.notes ?? '' };
    }
  }
  clock.judges.push({ at: now(), round: clock.rounds.length, judge: file.judge, results });
  save(clock);
  console.log('view'.padEnd(22), 'V35', compare ? '  V34  beats V34' : '');
  for (const [id, r] of Object.entries(results)) console.log(id.padEnd(22), String(r.score).padEnd(5), compare ? `${String(r.v34).padEnd(5)}${r.beatsV34 ? 'yes' : 'NO'}` : '');
  status(clock);
} else if (cmd === 'speed') {
  const percent = Number(arg);
  if (!Number.isFinite(percent)) fail('give the worst slowdown in percent, from node tools/ab.mjs --hero --a=v34');
  clock.speeds.push({ at: now(), round: clock.rounds.length, percent });
  save(clock);
  status(clock);
} else if (cmd === 'status') {
  save(clock);
  status(clock);
} else if (cmd === 'done') {
  if (clock.finished) fail(`already closed: ${clock.result}`);
  const m = missing(clock);
  const giveUp = process.argv.includes('--not-at-bar');
  if (m.length && !giveUp) fail('Not done yet:\n  ' + m.join('\n  '));
  if (giveUp && (worked(clock, now()) < 2 * stage.minutes || clock.rounds.length < stage.rounds))
    fail(`--not-at-bar is only allowed after ${hm(2 * stage.minutes)} and ${stage.rounds} rounds. Keep going.`);
  const after = join(OUT, 'after');
  if (!existsSync(after) || !readdirSync(after).length) fail(`render the final pictures first: node tools/v35/shots.mjs ${stageId} after`);
  if (!existsSync(join(OUT, 'REPORT.md'))) fail(`write ${join(OUT, 'REPORT.md')} first`);
  clock.finished = now();
  clock.result = m.length ? `NOT AT BAR: ${m.join('; ')}` : 'AT BAR';
  save(clock);
  console.log(`closed ${local(clock.finished)}: ${clock.result}. Worked ${hm(worked(clock))}, ${clock.rounds.length} rounds.`);
} else fail('unknown command ' + cmd);
