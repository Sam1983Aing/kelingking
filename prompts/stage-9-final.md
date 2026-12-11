> **Not run.** Stage 9 was planned but never run. V36 (the landing page's opening, notes and boat, then the speed pass) took its place. Kept here so you can see the plan.

# Kelingking V35, stage 9 of 9: Final light and realism

**To start:** open the working folder in Codex (it holds this repo as `scene/` and an empty `v35/` for the pictures), pick GPT-6.2 Astra, and paste:

```text
Read scene/codex/stage-9-final.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 9-final succeeds.
```

**The job in one line:** Look at the whole thing as one picture and fix whatever still gives it away.

Stages 1 to 8 are already in the code (tag `polish-v35-s8`). If that tag is missing, stop and ask Sam.

## 0. When you may stop

Not before **both** of these are true. `node tools/v35/stage-clock.mjs done 9-final` checks them and refuses otherwise.

1. **Time: at least 1 hour 30 minutes of real work and at least 6 rounds.** The clock counts the time between your logged steps. A gap longer than 25 minutes counts as 25, and a round only counts if it rendered something new. Waiting or sleeping adds nothing.
2. **Quality:** A blind judge, who sees pairs of pictures without knowing which is V34, gives **every one of the 10 views 8 out of 10 or more** and picks yours over V34 in every one. No console errors. No hero view more than 10% slower than V34.

Reaching the bar early does not end the stage. Look closer (zoom in to 400%, check evening light, step through the clip frame by frame), find the next weakest thing and fix it.

If something still misses the bar after twice the minimum time, run `done 9-final --not-at-bar` and say plainly what is short. Never raise a score to get out.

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
| Your before pictures, your rounds and your report | `v35/9-final/` |

Commands below run from inside `scene/`.

## 3. The skill to follow

Read each one in full before you touch code. Their paths are inside `scene/`.

| Skill | Read | What it's for here |
|---|---|---|
| **3d-realism-with-dream-loop** (the one for the video) | `codex/skills/3d-realism-with-dream-loop/SKILL.md` | A scorecard, fresh blind judges, one part per round, an honest stop. **Use the method only. Do not download Dream Loop.** |
| **light-photorealistic-threejs-sets** | `codex/skills/light-photorealistic-threejs-sets/SKILL.md` | Exposure, contact shadows, wear |
| **3d-retina-resolution** | `codex/skills/3d-retina-resolution/SKILL.md` | Sharp on a Retina screen without paying too much for it |
| **optimize-web-animations** | `codex/skills/optimize-web-animations/SKILL.md` | Win back speed if earlier stages used it up |

For how to run the loop: `codex/skills/iterate-until-verified/SKILL.md` and `codex/skills/workflow-score-to-target/SKILL.md`.

## 4. What is wrong in V34

Run the start pictures and judge them first. Whatever scores lowest is your list. Likely suspects: elements that were polished one at a time and no longer sit in the same light, plants against the new rock, haze strength, exposure at evening.

## 5. What to change

1. Score all ten views. Take the lowest one.
2. Fix the one thing that drags it down most.
3. Score again. Check the others did not drop.
4. Finish with speed and sharpness.

## 6. Where in the code

- `src/post/grade.js` (exposure, tone, colour), `src/sky/time-of-day.js`, then wherever the weak thing lives.
- `node tools/path-bench.mjs` for speed along the whole walk, `node tools/load-time.mjs` for loading.

## 7. Don't break, and how to check

**Keep:**

- Everything the eight earlier stages won. Compare against their `after/` pictures.

**Check:**

- All ten views at 8 or more, blind, and every one beating V34.
- The whole walk clip has no popping or flicker.

## 8. Set up, once

```bash
git status
```
If `codex/`, `tools/v35/`, `tools/chrome-guard.mjs` or changes to `tools/cdp.mjs`, `tools/capture.mjs` and `.gitignore` are not committed yet, commit them first with the message `v35 setup: briefs and tools`.
```bash
node tools/v35/stage-clock.mjs start 9-final
```
```bash
node tools/v35/shots.mjs 9-final v34
```
```bash
node tools/v35/shots.mjs 9-final start
```
`v34` is rendered from the git tag, `start` is the code as it is right now. If `v35/9-final/v34/` already holds every picture and clip listed here, skip that line. Pictures: `overview`, `viewpoint`, `stairs`, `trailTop`, `trailLow`, `beach`, `swash`, `shoreBreak`, `sideFromSea`, `viewpoint-evening`. Clips: `whole-walk.mp4` (40 s).

Open every picture. Then, **before** reading the skill, write the five worst things you see into `v35/9-final/notes.md`. Then read the skill and note which of the five it helps with.

## 9. The loop

Every round:

1. Pick the one weakest thing.
2. Change it.
3. Render: `node tools/v35/shots.mjs 9-final round-N` (N is 1, 2, 3 and so on).
4. Open every picture next to the same one in `v34/` and in the last round. Crop in. If something else got worse, fix it or undo it, and render again.
5. Commit: `git add -A && git commit -m "v35 s9 round N: what changed"`
6. Log it: `node tools/v35/stage-clock.mjs round 9-final "what changed, in plain words"`

If a round looks worse or just odd, keep it. Copy the picture into `v35/9-final/fails/` with one line in `fails/README.md` saying what went wrong. The video needs the failures.

At least every third round, and always on your last one, do these two:

**Judge it blind**
```bash
node tools/v35/shots.mjs 9-final blind round-N
```
Start a fresh sub-agent. Give it only `scene/codex/JUDGE.md`, the folder `v35/9-final/judge/` and this line: "You are judging the whole picture: light, depth, contact and anything that still looks computer made." It must not see your code, your notes or `judge-key.json`. Have it write `v35/9-final/judge-round-N.json`, then:
```bash
node tools/v35/stage-clock.mjs judge 9-final ../v35/9-final/judge-round-N.json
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
node tools/v35/stage-clock.mjs speed 9-final 4.2
```
Timings on this Mac swing, even between two runs of the same code. If a view comes out more than 10% slower, run it again with `--rounds=24` before you believe it. The 10% is shared by all nine stages, counted from V34, so stage 9 of 9 should not spend it all.

`node tools/v35/stage-clock.mjs status 9-final` tells you what is still missing.

## 10. When the clock says everything is met

1. `node tools/v35/shots.mjs 9-final after`
2. `node tools/v35/shots.mjs 9-final pairs` (V34 on the left, V35 on the right, stills and clips)
3. Write `v35/9-final/REPORT.md` with these headings:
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
5. `node tools/v35/stage-clock.mjs done 9-final`
6. `git add -A && git commit -m "v35 stage 9: final light and realism" && git tag polish-v35-s9`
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
