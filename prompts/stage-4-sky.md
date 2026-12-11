# Kelingking V35, stage 4 of 9: Sky, clouds and the far edge

**To start:** open the working folder in Codex (it holds this repo as `scene/` and an empty `v35/` for the pictures), pick GPT-6.2 Astra, and paste:

```text
Read scene/codex/stage-4-sky.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 4-sky succeeds.
```

**The job in one line:** Give the world a believable sky and take away the straight edge where the island stops.

Stages 1 to 3 are already in the code (tag `polish-v35-s3`). If that tag is missing, stop and ask Sam.

## 0. When you may stop

Not before **both** of these are true. `node tools/v35/stage-clock.mjs done 4-sky` checks them and refuses otherwise.

1. **Time: at least 2 hours of real work and at least 6 rounds.** The clock counts the time between your logged steps. A gap longer than 25 minutes counts as 25, and a round only counts if it rendered something new. Waiting or sleeping adds nothing.
2. **Quality:** A blind judge, who sees pairs of pictures without knowing which is V34, gives **every one of the 7 views 8 out of 10 or more** and picks yours over V34 in every one. No console errors. No hero view more than 10% slower than V34.

Reaching the bar early does not end the stage. Look closer (zoom in to 400%, check evening light, step through the clip frame by frame), find the next weakest thing and fix it.

If something still misses the bar after twice the minimum time, run `done 4-sky --not-at-bar` and say plainly what is short. Never raise a score to get out.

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
| Your before pictures, your rounds and your report | `v35/4-sky/` |

Commands below run from inside `scene/`.

## 3. The skill to follow

Read each one in full before you touch code. Their paths are inside `scene/`.

| Skill | Read | What it's for here |
|---|---|---|
| **3d-sky-background** (the one for the video) | `codex/skills/3d-sky-background/SKILL.md` | One coherent sky, haze and sunlight, no hard edge anywhere |
| **3d-sky-rays** | `codex/skills/3d-sky-rays/SKILL.md` | Sun shafts in low light only |
| **ride-particles-and-clouds** | `codex/skills/ride-particles-and-clouds/SKILL.md`, step 4 | How to march through a cloud layer. The repo has no skill just for clouds, so say so in the report |

For how to run the loop: `codex/skills/iterate-until-verified/SKILL.md` and `codex/skills/workflow-score-to-target/SKILL.md`.

## 4. What is wrong in V34

Open these in `../v35/4-sky/v34/`:

1. `overview.jpg`: from the air the island ends in a straight cut line.
2. `viewpoint.jpg`: small white popcorn clouds in one thin row.
3. `sideFromSea.jpg`: a bun-shaped dome of cloud.
4. `shoreBreak.jpg`: cloud edges have stair steps.
5. `viewpoint-evening.jpg`, `trailTop-evening.jpg`: the low sun does nothing in the air.

## 5. What to change

1. **The far edge.** The land carries on, softer and hazier, or dissolves into sea haze. No straight line from any height.
2. **Clouds** with flat bases, ragged edges, different sizes and some depth to them, plus a thin high layer. No stair steps, no repeats.
3. **Horizon haze** that the sea, the land and the sky all share.
4. **Evening:** warmer horizon, clouds lit from the side, soft sun shafts where the cliff or the trees break the light. Subtle.

## 6. Where in the code

- `src/sky/clouds.js` (`CLOUD_DEFAULTS`: coverage .12, base .75, top 3.2, drawn at 3/4 size with 1/16 of the pixels each frame), `atmosphere.js`, `atmosphere-glsl.js`, `sky-dome.js`, `sun.js`, `time-of-day.js`.
- The far edge: `src/terrain/layout.js`, `mesh-builder.js`, `heightfield.js`. Rebake with `node tools/bake-terrain.mjs` if you change them.
- `node tools/cloud-bench.mjs` times the clouds.

## 7. Don't break, and how to check

**Keep:**

- The headland outline from `viewpoint` and `overview`.
- Where the sun is at each time of day. Shadows and glitter depend on it.
- Frame rate. Clouds are the easiest way to blow the speed budget.

**Check:**

- Turn a full circle at `viewpoint`: no seam, no dome edge.
- Turning away from the sun makes the shafts go, with no flash.

## 8. Set up, once

```bash
git status
```
If `codex/`, `tools/v35/`, `tools/chrome-guard.mjs` or changes to `tools/cdp.mjs`, `tools/capture.mjs` and `.gitignore` are not committed yet, commit them first with the message `v35 setup: briefs and tools`.
```bash
node tools/v35/stage-clock.mjs start 4-sky
```
```bash
node tools/v35/shots.mjs 4-sky v34
```
```bash
node tools/v35/shots.mjs 4-sky start
```
`v34` is rendered from the git tag, `start` is the code as it is right now. If `v35/4-sky/v34/` already holds every picture and clip listed here, skip that line. Pictures: `overview`, `viewpoint`, `sideFromSea`, `shoreBreak`, `eastCove`, `viewpoint-evening`, `trailTop-evening`. Clips: `flight-down.mp4` (10 s).

Open every picture. Then, **before** reading the skill, write the five worst things you see into `v35/4-sky/notes.md`. Then read the skill and note which of the five it helps with.

## 9. The loop

Every round:

1. Pick the one weakest thing.
2. Change it.
3. Render: `node tools/v35/shots.mjs 4-sky round-N` (N is 1, 2, 3 and so on).
4. Open every picture next to the same one in `v34/` and in the last round. Crop in. If something else got worse, fix it or undo it, and render again.
5. Commit: `git add -A && git commit -m "v35 s4 round N: what changed"`
6. Log it: `node tools/v35/stage-clock.mjs round 4-sky "what changed, in plain words"`

If a round looks worse or just odd, keep it. Copy the picture into `v35/4-sky/fails/` with one line in `fails/README.md` saying what went wrong. The video needs the failures.

At least every third round, and always on your last one, do these two:

**Judge it blind**
```bash
node tools/v35/shots.mjs 4-sky blind round-N
```
Start a fresh sub-agent. Give it only `scene/codex/JUDGE.md`, the folder `v35/4-sky/judge/` and this line: "You are judging the sky, the clouds, the haze and the far edge of the land." It must not see your code, your notes or `judge-key.json`. Have it write `v35/4-sky/judge-round-N.json`, then:
```bash
node tools/v35/stage-clock.mjs judge 4-sky ../v35/4-sky/judge-round-N.json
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
node tools/v35/stage-clock.mjs speed 4-sky 4.2
```
Timings on this Mac swing, even between two runs of the same code. If a view comes out more than 10% slower, run it again with `--rounds=24` before you believe it. The 10% is shared by all nine stages, counted from V34, so stage 4 of 9 should not spend it all.

`node tools/v35/stage-clock.mjs status 4-sky` tells you what is still missing.

## 10. When the clock says everything is met

1. `node tools/v35/shots.mjs 4-sky after`
2. `node tools/v35/shots.mjs 4-sky pairs` (V34 on the left, V35 on the right, stills and clips)
3. Write `v35/4-sky/REPORT.md` with these headings:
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
5. `node tools/v35/stage-clock.mjs done 4-sky`
6. `git add -A && git commit -m "v35 stage 4: sky, clouds and the far edge" && git tag polish-v35-s4`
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
