# Kelingking V35, stage 6 of 9: Birds and butterflies

**To start:** open the working folder in Codex (it holds this repo as `scene/` and an empty `v35/` for the pictures), pick GPT-6.2 Astra, and paste:

```text
Read scene/codex/stage-6-life.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 6-life succeeds.
```

**The job in one line:** Put something alive in it: birds riding the cliff and a few butterflies on the trail.

Stages 1 to 5 are already in the code (tag `polish-v35-s5`). If that tag is missing, stop and ask Sam.

## 0. When you may stop

Not before **both** of these are true. `node tools/v35/stage-clock.mjs done 6-life` checks them and refuses otherwise.

1. **Time: at least 1 hour 15 minutes of real work and at least 5 rounds.** The clock counts the time between your logged steps. A gap longer than 25 minutes counts as 25, and a round only counts if it rendered something new. Waiting or sleeping adds nothing.
2. **Quality:** Every one of these checks scores **8 out of 10 or more**: `birds-look-like-birds`, `birds-move-naturally`, `butterflies-look-real`, `no-glitches` (what each means is in section 7, under Check). No console errors. No hero view more than 10% slower than V34.

Reaching the bar early does not end the stage. Look closer (zoom in to 400%, check evening light, step through the clip frame by frame), find the next weakest thing and fix it.

If something still misses the bar after twice the minimum time, run `done 6-life --not-at-bar` and say plainly what is short. Never raise a score to get out.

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
| Your before pictures, your rounds and your report | `v35/6-life/` |

Commands below run from inside `scene/`.

## 3. The skill to follow

Read each one in full before you touch code. Their paths are inside `scene/`.

| Skill | Read | What it's for here |
|---|---|---|
| **animate-procedural-birds** (the one for the video) | `codex/skills/animate-procedural-birds/SKILL.md`, then `demo/index.html` and `demo/assets/wagtail.js` | A bird rig with folding wings, head and tail that move on their own, feet that really touch |
| **perching-butterfly** | `codex/skills/perching-butterfly/SKILL.md` and `demo/index.html` | Cruise, approach, land, take off |

For how to run the loop: `codex/skills/iterate-until-verified/SKILL.md` and `codex/skills/workflow-score-to-target/SKILL.md`.

## 4. What is wrong in V34

Open `../v35/6-life/v34/` and watch `birds.mp4`: the water and the leaves move. Nothing else does. No bird anywhere, from the air to the sand.

## 5. What to change

1. **Soaring birds**, three to seven, riding the wind along the cliff: long glides, a few flaps, banking into turns. Pick a real bird of that coast (a white-bellied sea eagle, or swiftlets low by the rock) and make the silhouette read as that bird.
2. **One bird perched** on a rail post near the viewpoint, which takes off as the camera comes close.
3. **Two or three butterflies** on the trail that fly, land on real leaves and take off again.
4. Keep it quiet. If you notice the birds before the beach, there are too many.

## 6. Where in the code

- New code in a new folder, for example `src/life/`. Hook it into `src/app.js`.
- All movement runs on the app's own clock, so `?t=` freezes it and the same time gives the same picture.
- The camera path: `src/scroll/path.js` tells you where the visitor will be.
- With reduced motion, everything is perched and still.

## 7. Don't break, and how to check

**Keep:**

- Nothing flies through rock, rails or the camera.
- All earlier stages.

**Check:**

Judged on frames, not on single stills. Pull frames from `birds.mp4` and `on-the-trail.mp4` and add close-ups with `cam=`:

- `birds-look-like-birds`: far and near, they read as a bird of a real species.
- `birds-move-naturally`: gliding, flapping and banking, never sliding or all in step.
- `butterflies-look-real`: wings hinge at the body, feet touch the leaf.
- `no-glitches`: nothing pops in, clips or floats.

## 8. Set up, once

```bash
git status
```
If `codex/`, `tools/v35/`, `tools/chrome-guard.mjs` or changes to `tools/cdp.mjs`, `tools/capture.mjs` and `.gitignore` are not committed yet, commit them first with the message `v35 setup: briefs and tools`.
```bash
node tools/v35/stage-clock.mjs start 6-life
```
```bash
node tools/v35/shots.mjs 6-life v34
```
```bash
node tools/v35/shots.mjs 6-life start
```
`v34` is rendered from the git tag, `start` is the code as it is right now. If `v35/6-life/v34/` already holds every picture and clip listed here, skip that line. Pictures: `viewpoint`, `stairs`, `trailTop`, `sideFromSea`. Clips: `birds.mp4` (10 s), `on-the-trail.mp4` (8 s).

Open every picture. Then, **before** reading the skill, write the five worst things you see into `v35/6-life/notes.md`. Then read the skill and note which of the five it helps with.

## 9. The loop

Every round:

1. Pick the one weakest thing.
2. Change it.
3. Render: `node tools/v35/shots.mjs 6-life round-N` (N is 1, 2, 3 and so on).
4. Open every picture next to the same one in `v34/` and in the last round. Crop in. If something else got worse, fix it or undo it, and render again.
5. Commit: `git add -A && git commit -m "v35 s6 round N: what changed"`
6. Log it: `node tools/v35/stage-clock.mjs round 6-life "what changed, in plain words"`

If a round looks worse or just odd, keep it. Copy the picture into `v35/6-life/fails/` with one line in `fails/README.md` saying what went wrong. The video needs the failures.

At least every third round, and always on your last one, do these two:

**Judge it**
Start a fresh sub-agent with section 7 of this brief and this round's output. Have it write `v35/6-life/judge-round-N.json` like this:
```json
{ "judge": "fresh sub-agent", "views": { "birds-look-like-birds": { "score": 7.5, "notes": "what is still wrong" } } }
```
with one entry for each check, then:
```bash
node tools/v35/stage-clock.mjs judge 6-life ../v35/6-life/judge-round-N.json
```
If you cannot start a fresh agent, score it yourself as harshly as you can and put `"judge": "SELF"`.

**Check the speed** (close any browser tab showing the page first)
```bash
python3 tools/serve.py > /dev/null 2>&1 &
SERVER=$!
node tools/ab.mjs --hero --a=v34
kill $SERVER
```
Then log the worst view, in percent slower than V34 (use 0 if all are faster):
```bash
node tools/v35/stage-clock.mjs speed 6-life 4.2
```
Timings on this Mac swing, even between two runs of the same code. If a view comes out more than 10% slower, run it again with `--rounds=24` before you believe it. The 10% is shared by all nine stages, counted from V34, so stage 6 of 9 should not spend it all.

`node tools/v35/stage-clock.mjs status 6-life` tells you what is still missing.

## 10. When the clock says everything is met

1. `node tools/v35/shots.mjs 6-life after`
2. `node tools/v35/shots.mjs 6-life pairs` (V34 on the left, V35 on the right, stills and clips)
3. Write `v35/6-life/REPORT.md` with these headings:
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
5. `node tools/v35/stage-clock.mjs done 6-life`
6. `git add -A && git commit -m "v35 stage 6: birds and butterflies" && git tag polish-v35-s6`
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
