# Kelingking V35, stage 3 of 9: Sand and shoreline

**To start:** open the working folder in Codex (it holds this repo as `scene/` and an empty `v35/` for the pictures), pick GPT-6.2 Astra, and paste:

```text
Read scene/codex/stage-3-sand.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 3-sand succeeds.
```

**The job in one line:** Make the beach feel like sand you could walk on: wet near the water, loose and marked higher up.

Stages 1 to 2 are already in the code (tag `polish-v35-s2`). If that tag is missing, stop and ask Sam.

## 0. When you may stop

Not before **both** of these are true. `node tools/v35/stage-clock.mjs done 3-sand` checks them and refuses otherwise.

1. **Time: at least 1 hour 30 minutes of real work and at least 6 rounds.** The clock counts the time between your logged steps. A gap longer than 25 minutes counts as 25, and a round only counts if it rendered something new. Waiting or sleeping adds nothing.
2. **Quality:** A blind judge, who sees pairs of pictures without knowing which is V34, gives **every one of the 7 views 8 out of 10 or more** and picks yours over V34 in every one. No console errors. No hero view more than 10% slower than V34.

Reaching the bar early does not end the stage. Look closer (zoom in to 400%, check evening light, step through the clip frame by frame), find the next weakest thing and fix it.

If something still misses the bar after twice the minimum time, run `done 3-sand --not-at-bar` and say plainly what is short. Never raise a score to get out.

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
| Your before pictures, your rounds and your report | `v35/3-sand/` |

Commands below run from inside `scene/`.

## 3. The skill to follow

Read each one in full before you touch code. Their paths are inside `scene/`.

| Skill | Read | What it's for here |
|---|---|---|
| **texture-3d-game-landscapes** (the one for the video) | `codex/skills/texture-3d-game-landscapes/SKILL.md` | Three scales of detail, and shoreline bands tied to the real waterline |
| **3d-high-resolution-textures** | `codex/skills/3d-high-resolution-textures/SKILL.md` | Clean sampling at grazing angles, no shimmer far away |

For how to run the loop: `codex/skills/iterate-until-verified/SKILL.md` and `codex/skills/workflow-score-to-target/SKILL.md`.

## 4. What is wrong in V34

Open these in `../v35/3-sand/v34/`:

1. `beach.jpg`, `sand-grazing.jpg`: one flat beige, like a painted floor. No grain, no shape.
2. `sand-wide.jpg`: nothing tells you where the water was a minute ago.
3. `swash.jpg`: the wet edge is a flat grey ribbon.
4. `sand-close.jpg`: at foot level there is nothing to look at.

## 5. What to change

1. **Bands from the water up:** glossy wet sand that mirrors the sky, darker damp sand, pale dry sand. Edges broken by noise and following the real reach of the swash.
2. **Shape:** low ripples near the water, soft hollows higher up, footprints with a rim and a shadow, in believable lines from the foot of the stairs.
3. **Things on it:** a thin tide line of shell bits and debris, a few pebbles, some bigger stones near the rock.
4. **Grain:** visible at `sand-close`, filtered away cleanly with distance.
5. **Colour:** warm and bright like the target, with variation across tens of metres.

## 6. Where in the code

- `src/terrain/terrain-shader.js`: footprints near line 263, sand sections further down.
- `src/terrain/sand-relief.js`, `src/terrain/surfaces.js` (`aerial_beach_01`, `sand_02`, `damp_beach_sand`, `WET_SAND`).
- `src/water/swash-map.js`: where the water has just been. Drive wetness from it.
- `node tools/sand-review.mjs` has more cameras.

## 7. Don't break, and how to check

**Keep:**

- The shape of the beach and how far the swash runs.
- The water (stage 1) and the rock contact (stage 2).

**Check:**

- From `from-the-stairs` and `viewpoint`: no tile outlines, no sparkling grit.
- In the walk clip, the sand stays put under the camera (nothing swims).

## 8. Set up, once

```bash
git status
```
If `codex/`, `tools/v35/`, `tools/chrome-guard.mjs` or changes to `tools/cdp.mjs`, `tools/capture.mjs` and `.gitignore` are not committed yet, commit them first with the message `v35 setup: briefs and tools`.
```bash
node tools/v35/stage-clock.mjs start 3-sand
```
```bash
node tools/v35/shots.mjs 3-sand v34
```
```bash
node tools/v35/shots.mjs 3-sand start
```
`v34` is rendered from the git tag, `start` is the code as it is right now. If `v35/3-sand/v34/` already holds every picture and clip listed here, skip that line. Pictures: `sand-wide`, `sand-grazing`, `sand-close`, `from-the-stairs`, `beach`, `swash`, `viewpoint`. Clips: `across-the-sand.mp4` (10 s).

Open every picture. Then, **before** reading the skill, write the five worst things you see into `v35/3-sand/notes.md`. Then read the skill and note which of the five it helps with.

## 9. The loop

Every round:

1. Pick the one weakest thing.
2. Change it.
3. Render: `node tools/v35/shots.mjs 3-sand round-N` (N is 1, 2, 3 and so on).
4. Open every picture next to the same one in `v34/` and in the last round. Crop in. If something else got worse, fix it or undo it, and render again.
5. Commit: `git add -A && git commit -m "v35 s3 round N: what changed"`
6. Log it: `node tools/v35/stage-clock.mjs round 3-sand "what changed, in plain words"`

If a round looks worse or just odd, keep it. Copy the picture into `v35/3-sand/fails/` with one line in `fails/README.md` saying what went wrong. The video needs the failures.

At least every third round, and always on your last one, do these two:

**Judge it blind**
```bash
node tools/v35/shots.mjs 3-sand blind round-N
```
Start a fresh sub-agent. Give it only `scene/codex/JUDGE.md`, the folder `v35/3-sand/judge/` and this line: "You are judging the sand and the shoreline: dry sand, damp sand, wet sand, footprints, ripples and the edge of the water." It must not see your code, your notes or `judge-key.json`. Have it write `v35/3-sand/judge-round-N.json`, then:
```bash
node tools/v35/stage-clock.mjs judge 3-sand ../v35/3-sand/judge-round-N.json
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
node tools/v35/stage-clock.mjs speed 3-sand 4.2
```
Timings on this Mac swing, even between two runs of the same code. If a view comes out more than 10% slower, run it again with `--rounds=24` before you believe it. The 10% is shared by all nine stages, counted from V34, so stage 3 of 9 should not spend it all.

`node tools/v35/stage-clock.mjs status 3-sand` tells you what is still missing.

## 10. When the clock says everything is met

1. `node tools/v35/shots.mjs 3-sand after`
2. `node tools/v35/shots.mjs 3-sand pairs` (V34 on the left, V35 on the right, stills and clips)
3. Write `v35/3-sand/REPORT.md` with these headings:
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
5. `node tools/v35/stage-clock.mjs done 3-sand`
6. `git add -A && git commit -m "v35 stage 3: sand and shoreline" && git tag polish-v35-s3`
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
