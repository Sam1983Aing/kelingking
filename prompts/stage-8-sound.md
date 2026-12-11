# Kelingking V35, stage 8 of 9: Sound

**To start:** open the working folder in Codex (it holds this repo as `scene/` and an empty `v35/` for the pictures), pick GPT-6.2 Astra, and paste:

```text
Read scene/codex/stage-8-sound.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 8-sound succeeds.
```

**The job in one line:** Give it sound made in code: waves that crash when you see them crash, wind up top, footsteps on the way down.

Stages 1 to 7 are already in the code (tag `polish-v35-s7`). If that tag is missing, stop and ask Sam.

## 0. When you may stop

Not before **both** of these are true. `node tools/v35/stage-clock.mjs done 8-sound` checks them and refuses otherwise.

1. **Time: at least 1 hour of real work and at least 4 rounds.** The clock counts the time between your logged steps. A gap longer than 25 minutes counts as 25, and a round only counts if it rendered something new. Waiting or sleeping adds nothing.
2. **Quality:** Every one of these checks scores **8 out of 10 or more**: `waves-in-time`, `mix-levels`, `footsteps-in-step`, `quiet-until-asked` (what each means is in section 7, under Check). No console errors. No hero view more than 10% slower than V34.

Reaching the bar early does not end the stage. Look closer (zoom in to 400%, check evening light, step through the clip frame by frame), find the next weakest thing and fix it.

If something still misses the bar after twice the minimum time, run `done 8-sound --not-at-bar` and say plainly what is short. Never raise a score to get out.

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
| Your before pictures, your rounds and your report | `v35/8-sound/` |

Commands below run from inside `scene/`.

## 3. The skill to follow

Read each one in full before you touch code. Their paths are inside `scene/`.

| Skill | Read | What it's for here |
|---|---|---|
| **author-game-foley** (the one for the video) | `codex/skills/author-game-foley/SKILL.md` | Each sound fires on the frame where the thing happens |
| **build-game-audio-feedback** | `codex/skills/build-game-audio-feedback/SKILL.md` | Browser rules: starts on a tap, mute, tab switching |
| *scroll-soundtrack* (Sam's own, optional) | `codex/skills/scroll-soundtrack/SKILL.md` | How to tie a sound mix to scroll position |

For how to run the loop: `codex/skills/iterate-until-verified/SKILL.md` and `codex/skills/workflow-score-to-target/SKILL.md`.

## 4. What is wrong in V34

It is silent, from the first screen to the last.

## 5. What to change

1. **Surf** that swells with the wave you can see, and a crash on each break (the breaker's impact is at `stage` 0.76).
2. **Wind**, stronger on the clifftop, gone down by the water.
3. **Footsteps** in step with the distance walked: wood on the steps, soft on the sand.
4. **Birds** now and then, if stage 6 is in.
5. Everything synthesised with Web Audio. No sound files, no downloads.
6. **Off until asked.** A small sound button, remembered between visits, fades out when the tab is hidden.

## 6. Where in the code

- New code, for example `src/audio/`. The wave's clock is in `src/water/breaker.js`, the walk in `src/scroll/path.js`.
- Add the button in `index.html`, in the page's own style.
- **Never play it out loud.** Render with `OfflineAudioContext` to a WAV file and measure that. Chrome from the tools is already muted.
- Each round, put the rendered mix in `../v35/8-sound/round-N/mix.wav` (the clock needs it there).

## 7. Don't break, and how to check

**Keep:**

- The page looks and runs the same with sound off.

**Check:**

- `waves-in-time`: the loudest point of each crash lands within 0.1 s of the impact you see.
- `mix-levels`: peaks under -1 dB, overall about -20 to -26 LUFS (`ffmpeg -i mix.wav -af ebur128 -f null -`), nothing harsh, no clicks at joins.
- `footsteps-in-step`: they follow the walk, stop when it stops.
- `quiet-until-asked`: no sound and no audio context before a tap.

Score these four from measurements. For the video, also make the clip with sound:
`ffmpeg -i ../v35/8-sound/after/whole-walk.mp4 -i ../v35/8-sound/after/mix.wav -c:v copy -c:a aac -shortest ../v35/8-sound/after/whole-walk-with-sound.mp4`

## 8. Set up, once

```bash
git status
```
If `codex/`, `tools/v35/`, `tools/chrome-guard.mjs` or changes to `tools/cdp.mjs`, `tools/capture.mjs` and `.gitignore` are not committed yet, commit them first with the message `v35 setup: briefs and tools`.
```bash
node tools/v35/stage-clock.mjs start 8-sound
```
```bash
node tools/v35/shots.mjs 8-sound v34
```
```bash
node tools/v35/shots.mjs 8-sound start
```
`v34` is rendered from the git tag, `start` is the code as it is right now. If `v35/8-sound/v34/` already holds every picture and clip listed here, skip that line. Pictures: none, this stage is sound. Clips: `whole-walk.mp4` (40 s).

For this stage `shots.mjs` makes only the clip. Your own render script puts `mix.wav` into `round-N/` and `after/`.

Open every picture. Then, **before** reading the skill, write the five worst things you see into `v35/8-sound/notes.md`. Then read the skill and note which of the five it helps with.

## 9. The loop

Every round:

1. Pick the one weakest thing.
2. Change it.
3. Render: `node tools/v35/shots.mjs 8-sound round-N` (N is 1, 2, 3 and so on).
4. Open every picture next to the same one in `v34/` and in the last round. Crop in. If something else got worse, fix it or undo it, and render again.
5. Commit: `git add -A && git commit -m "v35 s8 round N: what changed"`
6. Log it: `node tools/v35/stage-clock.mjs round 8-sound "what changed, in plain words"`

If a round looks worse or just odd, keep it. Copy the picture into `v35/8-sound/fails/` with one line in `fails/README.md` saying what went wrong. The video needs the failures.

At least every third round, and always on your last one, do these two:

**Judge it**
Start a fresh sub-agent with section 7 of this brief and this round's output. Have it write `v35/8-sound/judge-round-N.json` like this:
```json
{ "judge": "fresh sub-agent", "views": { "waves-in-time": { "score": 7.5, "notes": "what is still wrong" } } }
```
with one entry for each check, then:
```bash
node tools/v35/stage-clock.mjs judge 8-sound ../v35/8-sound/judge-round-N.json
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
node tools/v35/stage-clock.mjs speed 8-sound 4.2
```
Timings on this Mac swing, even between two runs of the same code. If a view comes out more than 10% slower, run it again with `--rounds=24` before you believe it. The 10% is shared by all nine stages, counted from V34, so stage 8 of 9 should not spend it all.

`node tools/v35/stage-clock.mjs status 8-sound` tells you what is still missing.

## 10. When the clock says everything is met

1. `node tools/v35/shots.mjs 8-sound after`
2. `node tools/v35/shots.mjs 8-sound pairs` (V34 on the left, V35 on the right, stills and clips)
3. Write `v35/8-sound/REPORT.md` with these headings:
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
5. `node tools/v35/stage-clock.mjs done 8-sound`
6. `git add -A && git commit -m "v35 stage 8: sound" && git tag polish-v35-s8`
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
