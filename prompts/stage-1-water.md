# Kelingking V35, stage 1 of 9: Water

**To start:** open the working folder in Codex (it holds this repo as `scene/` and an empty `v35/` for the pictures), pick GPT-6.2 Astra, and paste:

```text
Read scene/codex/stage-1-water.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 1-water succeeds.
```

**The job in one line:** Make the sea look like real water: sun on it, light through the wave, foam you could put your finger through.

## 0. When you may stop

Not before **both** of these are true. `node tools/v35/stage-clock.mjs done 1-water` checks them and refuses otherwise.

1. **Time: at least 2 hours 30 minutes of real work and at least 8 rounds.** The clock counts the time between your logged steps. A gap longer than 25 minutes counts as 25, and a round only counts if it rendered something new. Waiting or sleeping adds nothing.
2. **Quality:** A blind judge, who sees pairs of pictures without knowing which is V34, gives **every one of the 9 views 8 out of 10 or more** and picks yours over V34 in every one. No console errors. No hero view more than 10% slower than V34.

Reaching the bar early does not end the stage. Look closer (zoom in to 400%, check evening light, step through the clip frame by frame), find the next weakest thing and fix it.

If something still misses the bar after twice the minimum time, run `done 1-water --not-at-bar` and say plainly what is short. Never raise a score to get out.

## 1. What Sam wants

In his words:

> "The first step is to enhance the 3D scene we created. It stopped on V34. For V35 I will use GPT 6.2 Astra plus the skill repo, and this is important. If we show that free repo to the audience, we can say we used this skill to enhance this element and that skill for that element, and then compare. V34 was polished in a natural way: you say polish the water until it looks good, and when I feel it's good we stop there. This time we have a specific skill that targets that element. Focus on elements, not the whole scene at once, so V35 can be done in stages. And a minimum working time so it doesn't call it done after 5 to 10 minutes."

This goes into a YouTube video as **V34 (built with no skill aimed at any element) against V35 (one chosen skill per element)**. So two things matter equally: the picture gets clearly better, and we can show honestly what the skill did. Follow the skill on purpose, and write down what you took from it.

## 2. Where everything is

All paths are inside the working folder (this repo was `scene/` in it, and these briefs were `scene/codex/`).

| What | Where |
|---|---|
| The scene (git, branch `polish-2.0`, started from tag `v34`) | `scene/` |
| The scene's own rules. **Read first** | `scene/CLAUDE.md` |
| What was tried before | `scene/PROCESS.md`, `scene/docs/versions/` |
| The skills, copied in for you | `scene/codex/skills/` |
| The look to aim for (an AI repaint of the V34 viewpoint, mood only) | `scene/codex/target/visual-target.jpg` |
| Your before pictures, your rounds and your report | `v35/1-water/` |

Commands below run from inside `scene/`.

## 3. The skill to follow

Read each one in full before you touch code. Their paths are inside `scene/`.

| Skill | Read | What it's for here |
|---|---|---|
| **3d-ultra-realistic-water** (the one for the video) | `codex/skills/3d-ultra-realistic-water/SKILL.md`, then `references/ocean.md` and `assets/ocean.mjs`. Open `demo/index.html` and look at it. | Sun glitter, light through crests, lacy foam, detail that fades cleanly with distance |

**Take the ingredients, not the module.** The skill is an open ocean from a ship: no seabed, no shallows, no surf. Our sea already has all three and they took 34 versions. Do not drop `ocean.mjs` in place of `src/water/`. An earlier version (v12, see `PROCESS.md` around "ultra-realistic-water") looked at this skill and left it for that reason. This time we go through it line by line and port what makes it look real.

| From the skill | Do this with it |
|---|---|
| HDR sun glitter in three lobes (`pow 90`, `pow 12`, `pow 1400 × 40`) | The biggest win. Make the sun's path break into thousands of points |
| Fade every wave at its own pixel footprint | Add the detail without the far sea boiling |
| Reflection ray clamped above the horizon (`R.y = abs(R.y) + 0.002`) | Check ours for pale grey smears on wave backs |
| Subsurface light through the crests | The breaking wave should glow green-turquoise where the sun is behind it |
| Worley lace foam thresholded by a mask | Every kind of foam gets holes, edges and bubbles |
| Haze into the sky's own horizon colour | No line where sea meets sky, in any direction |
| Ship, wake, hull foam, buoyancy, planar reflection pass | Leave them out |

Write down in `REPORT.md`, for each row, whether you used it and where.

For how to run the loop: `codex/skills/iterate-until-verified/SKILL.md` and `codex/skills/workflow-score-to-target/SKILL.md`.

## 4. What is wrong in V34

Open these in `../v35/1-water/v34/`:

1. `shoreBreak.jpg`: the wave is smooth gel. It looks like moulded plastic, the foam streaks are painted on, nothing tears at the lip.
2. `viewpoint.jpg`: the open sea is one flat blue. No sun on it, no wind patches, no swell lines you can follow.
3. `viewpoint.jpg`: pale turquoise smears left and right of the headland look airbrushed, not like sand seen through water.
4. `viewpoint.jpg` and `sideFromSea.jpg`: the surf around the rocks is a thin white outline.
5. `swash.jpg` and `beach.jpg`: the water running up the sand is a flat grey film.
6. `viewpoint-evening.jpg`: there is sheen, but it reads as a white sheet more than a glitter path.

## 5. What to change

Work from the top. Each one should be visible in the pictures before you move on.

1. **Sun glitter.** A glitter path toward the sun that breaks into points, bright enough to feel hot, dying into haze at the horizon. It has to read clearly in `viewpoint-evening` and `swash-evening`. The noon sun is almost overhead, so at noon expect sparkle only where the geometry allows it. Do not move or fake the sun.
2. **The breaking wave.** Light through the thin part of the wave, small ripples and drawn-up streaks on its face, a lip that tears into spray, and a white-water pile with depth to it. Keep the timing and the shape of the break.
3. **Foam everywhere.** Lace with holes when zoomed 400 percent. A real collar of broken water around the islet and the headland that breathes with the swell. Foam that drifts and fades instead of switching off.
4. **The open sea from above.** Wind patches, swell lines, darker reef shapes in the shallows. Replace the airbrushed turquoise smears with something that has edges and ripple over it.
5. **The swash.** A thin glassy sheet that mirrors the sky, with a bright foamy front and bubbles left behind. (The sand underneath is stage 3. Leave its texture alone.)
6. **Colour.** Richer turquoise into deep blue, closer to `codex/target/visual-target.jpg`, without clipping the highlights to flat white.

## 6. Where in the code

- `src/water/water-shader.js` (about 1100 lines). Roughly: `surfAt` 127, `rockFoamBand` 286, `FOAM_GLSL` 307 (cells, caustics, `lacePattern`, `swashCover`, `swashLace`), `UNDER_GLSL` and `underLight` 479, `roughReflect` 570, `WATER_VERT` 633, `WATER_FRAG` 747, reflection and sun glint 869 to 883, foam lighting from 995. Debug views are `?debug=1` to `10`.
- `src/water/breaker.js`: the breaking wave ribbon. `stage` runs 0 to 1, impact at 0.76.
- `src/water/ocean.js`: FFT ocean, 4 cascades, Jacobian, whitecaps.
- `src/water/surf-sim.js` (foam memory), `swash.js`, `swash-map.js`, `spray.js`, `water.js` (mesh and optics).
- Handy switches: `?t=17` freezes the sea, `cam=east,north,height,yaw,pitch,fov` puts the camera anywhere, `lighting=evening`, `w.*`, `o.*`, `s.*` are live water settings.

## 7. Don't break, and how to check

**Keep:**

- The timing and shape of the break at the south rock (v26 got it right after many tries).
- The shallow colour and the seabed you can see through it, where it already works.
- How far the swash runs up the sand.
- The same picture for the same `?t=`. Nothing may depend on the real clock or on `Math.random()` at draw time.

**Check:**

- Two frames 1/30 s apart: the far sea does not sparkle or crawl on its own.
- A camera near the water, facing the sun: no pale grey smears on wave backs.
- Looking away from the sun: sea meets sky with no line.
- In the wave clip, foam travels with the water instead of sliding over it.

## 8. Set up, once

```bash
git status
```
If `codex/`, `tools/v35/`, `tools/chrome-guard.mjs` or changes to `tools/cdp.mjs`, `tools/capture.mjs` and `.gitignore` are not committed yet, commit them first with the message `v35 setup: briefs and tools`.
```bash
node tools/v35/stage-clock.mjs start 1-water
```
```bash
node tools/v35/shots.mjs 1-water v34
```
```bash
node tools/v35/shots.mjs 1-water start
```
`v34` is rendered from the git tag, `start` is the code as it is right now. If `v35/1-water/v34/` already holds every picture and clip listed here, skip that line. Pictures: `viewpoint`, `beach`, `swash`, `shoreBreak`, `sideFromSea`, `cove`, `viewpoint-evening`, `shoreBreak-evening`, `swash-evening`. Clips: `wave.mp4` (8 s).

Open every picture. Then, **before** reading the skill, write the five worst things you see into `v35/1-water/notes.md`. Then read the skill and note which of the five it helps with.

## 9. The loop

Every round:

1. Pick the one weakest thing.
2. Change it.
3. Render: `node tools/v35/shots.mjs 1-water round-N` (N is 1, 2, 3 and so on).
4. Open every picture next to the same one in `v34/` and in the last round. Crop in. If something else got worse, fix it or undo it, and render again.
5. Commit: `git add -A && git commit -m "v35 s1 round N: what changed"`
6. Log it: `node tools/v35/stage-clock.mjs round 1-water "what changed, in plain words"`

If a round looks worse or just odd, keep it. Copy the picture into `v35/1-water/fails/` with one line in `fails/README.md` saying what went wrong. The video needs the failures.

At least every third round, and always on your last one, do these two:

**Judge it blind**
```bash
node tools/v35/shots.mjs 1-water blind round-N
```
Start a fresh sub-agent. Give it only `scene/codex/JUDGE.md`, the folder `v35/1-water/judge/` and this line: "You are judging the water: the open sea, the shallows, the breaking wave, the foam and the wet edge on the sand." It must not see your code, your notes or `judge-key.json`. Have it write `v35/1-water/judge-round-N.json`, then:
```bash
node tools/v35/stage-clock.mjs judge 1-water ../v35/1-water/judge-round-N.json
```
If you cannot start a fresh agent, judge it yourself as harshly as you can, put `"judge": "SELF"` in the file and tell Sam, so it can be judged again by someone else.

**Check the speed** (close any browser tab showing the page first)
```bash
python3 tools/serve.py > /dev/null 2>&1 &
SERVER=$!
node tools/ab.mjs --hero --a=v34
kill $SERVER
```
Then log the worst view, in percent slower than V34 (use 0 if all are faster):
```bash
node tools/v35/stage-clock.mjs speed 1-water 4.2
```
Timings on this Mac swing, even between two runs of the same code. If a view comes out more than 10% slower, run it again with `--rounds=24` before you believe it. The 10% is shared by all nine stages, counted from V34, so stage 1 of 9 should not spend it all.

`node tools/v35/stage-clock.mjs status 1-water` tells you what is still missing.

## 10. When the clock says everything is met

1. `node tools/v35/shots.mjs 1-water after`
2. `node tools/v35/shots.mjs 1-water pairs` (V34 on the left, V35 on the right, stills and clips)
3. Write `v35/1-water/REPORT.md` with these headings:
   - **Skill used:** name, repo commit `05c9baf`
   - **What I took from it, what I left, and why**
   - **What changed:** one line each, with the file
   - **The three pairs that show it best**
   - **Time and rounds:** copy from `TIMESHEET.md`
   - **Judge scores and speed**
   - **What still looks wrong**
   - **Seen but not mine:** problems that belong to another stage
   - **One sentence Sam can say on camera**
4. Add a short section to `scene/PROCESS.md`.
5. `node tools/v35/stage-clock.mjs done 1-water`
6. `git add -A && git commit -m "v35 stage 1: water" && git tag polish-v35-s1`
7. Tell Sam in a few plain lines what changed, how long you worked, how many rounds and the scores, and show one before and after.

## Rules that never change

- Work only in `scene/` and `v35/`. Never touch the original V34 project folder.
- Only this element. Anything else goes in the report under "Seen but not mine".
- Make it in code. Ask Sam before downloading anything, with the source and the size. Only CC0 files, listed in `CREDITS.md`.
- Never fetch, commit or upload reference photos.
- Keep the OpenStreetMap credit on the page.
- No push, no publish, no deploy, and don't run `tools/build-standalone.mjs`.
- Never play sound out loud. Sam may be recording.
- Headless Chrome only through the project's tools, which close it. A new script that starts Chrome must use `tools/chrome-guard.mjs`.
- A backtick inside a comment inside a GLSL string ends the JavaScript string. It has cost this project hours.
