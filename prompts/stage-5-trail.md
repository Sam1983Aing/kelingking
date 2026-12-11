# Kelingking V35, stage 5 of 9: Trail rails and bare ground

**To start:** open the working folder in Codex (it holds this repo as `scene/` and an empty `v35/` for the pictures), pick GPT-6.2 Astra, and paste:

```text
Read scene/codex/stage-5-trail.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 5-trail succeeds.
```

**The job in one line:** Make the rails look like weathered bamboo that people hold, and fill the bare slope.

Stages 1 to 4 are already in the code (tag `polish-v35-s4`). If that tag is missing, stop and ask Sam.

## 0. When you may stop

Not before **both** of these are true. `node tools/v35/stage-clock.mjs done 5-trail` checks them and refuses otherwise.

1. **Time: at least 1 hour of real work and at least 5 rounds.** The clock counts the time between your logged steps. A gap longer than 25 minutes counts as 25, and a round only counts if it rendered something new. Waiting or sleeping adds nothing.
2. **Quality:** A blind judge, who sees pairs of pictures without knowing which is V34, gives **every one of the 5 views 8 out of 10 or more** and picks yours over V34 in every one. No console errors. No hero view more than 10% slower than V34.

Reaching the bar early does not end the stage. Look closer (zoom in to 400%, check evening light, step through the clip frame by frame), find the next weakest thing and fix it.

If something still misses the bar after twice the minimum time, run `done 5-trail --not-at-bar` and say plainly what is short. Never raise a score to get out.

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
| Your before pictures, your rounds and your report | `v35/5-trail/` |

Commands below run from inside `scene/`.

## 3. The skill to follow

Read each one in full before you touch code. Their paths are inside `scene/`.

| Skill | Read | What it's for here |
|---|---|---|
| **3d-wood-material** (the one for the video) | `codex/skills/3d-wood-material/SKILL.md` and `PROMPT.md`. Open `demo.html`. | Grain that follows the pole, roughness that follows the grain, worn edges, detail that fades with distance |
| **texture-3d-game-landscapes** | `codex/skills/texture-3d-game-landscapes/SKILL.md` | The bare slope: a reason for every patch of surface |

For how to run the loop: `codex/skills/iterate-until-verified/SKILL.md` and `codex/skills/workflow-score-to-target/SKILL.md`.

## 4. What is wrong in V34

Open these in `../v35/5-trail/v34/`:

1. `stairs.jpg`, `rail-close.jpg`: the rails are flat dark boards. No grain, no nodes, no shine where hands go.
2. `on-the-steps.jpg`: every step looks the same.
3. `trailLow.jpg`: a big blank olive-brown slope with nothing on it.

## 5. What to change

1. **Bamboo:** nodes with a raised ring, fibres along the pole, sun-bleached tops, darker undersides, small splits, no two poles alike.
2. **Joints:** rope lashings that wrap round and cast a shadow.
3. **Steps:** worn centres, grit in the corners, a few broken edges.
4. **The bare slope:** soil layers, stones, roots, dry tufts, tied to how steep it is.

## 6. Where in the code

- `src/trail/trail.js`: materials concrete, dirt, wood, log, bamboo, bambooPost, rope, stone. `tsGrain` near 140, `TR_WOOD` near 295, `TR_BAMBOO` near 318.
- `src/trail/surfaces.js` (`weathered_planks`, `rocky_trail`, `concrete_floor_02`, `bark_brown_02`), `bamboo.js`, `lashing.js`, `geometry.js`.
- The slope: `src/terrain/terrain-shader.js`. Extra tufts or stones: `src/veg/scatter.js`, then rebake.

## 7. Don't break, and how to check

**Keep:**

- Where the path goes and its width. The camera walks it.
- The rails stay out of the camera's way all the way down. Watch the clip.

**Check:**

- Grain runs along every pole, never across it.
- No shimmer on thin rails in the walk clip.

## 8. Set up, once

```bash
git status
```
If `codex/`, `tools/v35/`, `tools/chrome-guard.mjs` or changes to `tools/cdp.mjs`, `tools/capture.mjs` and `.gitignore` are not committed yet, commit them first with the message `v35 setup: briefs and tools`.
```bash
node tools/v35/stage-clock.mjs start 5-trail
```
```bash
node tools/v35/shots.mjs 5-trail v34
```
```bash
node tools/v35/shots.mjs 5-trail start
```
`v34` is rendered from the git tag, `start` is the code as it is right now. If `v35/5-trail/v34/` already holds every picture and clip listed here, skip that line. Pictures: `stairs`, `trailTop`, `trailLow`, `rail-close`, `on-the-steps`. Clips: `down-the-steps.mp4` (10 s).

Open every picture. Then, **before** reading the skill, write the five worst things you see into `v35/5-trail/notes.md`. Then read the skill and note which of the five it helps with.

## 9. The loop

Every round:

1. Pick the one weakest thing.
2. Change it.
3. Render: `node tools/v35/shots.mjs 5-trail round-N` (N is 1, 2, 3 and so on).
4. Open every picture next to the same one in `v34/` and in the last round. Crop in. If something else got worse, fix it or undo it, and render again.
5. Commit: `git add -A && git commit -m "v35 s5 round N: what changed"`
6. Log it: `node tools/v35/stage-clock.mjs round 5-trail "what changed, in plain words"`

If a round looks worse or just odd, keep it. Copy the picture into `v35/5-trail/fails/` with one line in `fails/README.md` saying what went wrong. The video needs the failures.

At least every third round, and always on your last one, do these two:

**Judge it blind**
```bash
node tools/v35/shots.mjs 5-trail blind round-N
```
Start a fresh sub-agent. Give it only `scene/codex/JUDGE.md`, the folder `v35/5-trail/judge/` and this line: "You are judging the trail: rails, posts, steps and the bare ground beside it." It must not see your code, your notes or `judge-key.json`. Have it write `v35/5-trail/judge-round-N.json`, then:
```bash
node tools/v35/stage-clock.mjs judge 5-trail ../v35/5-trail/judge-round-N.json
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
node tools/v35/stage-clock.mjs speed 5-trail 4.2
```
Timings on this Mac swing, even between two runs of the same code. If a view comes out more than 10% slower, run it again with `--rounds=24` before you believe it. The 10% is shared by all nine stages, counted from V34, so stage 5 of 9 should not spend it all.

`node tools/v35/stage-clock.mjs status 5-trail` tells you what is still missing.

## 10. When the clock says everything is met

1. `node tools/v35/shots.mjs 5-trail after`
2. `node tools/v35/shots.mjs 5-trail pairs` (V34 on the left, V35 on the right, stills and clips)
3. Write `v35/5-trail/REPORT.md` with these headings:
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
5. `node tools/v35/stage-clock.mjs done 5-trail`
6. `git add -A && git commit -m "v35 stage 5: trail rails and bare ground" && git tag polish-v35-s5`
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
