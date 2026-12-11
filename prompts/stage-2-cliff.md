# Kelingking V35, stage 2 of 9: Cliff rock and cliff foot

**To start:** open the working folder in Codex (it holds this repo as `scene/` and an empty `v35/` for the pictures), pick GPT-6.2 Astra, and paste:

```text
Read scene/codex/stage-2-cliff.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 2-cliff succeeds.
```

**The job in one line:** Make the cliff and its foot read as limestone that the sea has been hitting for a very long time.

Stages 1 to 1 are already in the code (tag `polish-v35-s1`). If that tag is missing, stop and ask Sam.

## 0. When you may stop

Not before **both** of these are true. `node tools/v35/stage-clock.mjs done 2-cliff` checks them and refuses otherwise.

1. **Time: at least 2 hours of real work and at least 7 rounds.** The clock counts the time between your logged steps. A gap longer than 25 minutes counts as 25, and a round only counts if it rendered something new. Waiting or sleeping adds nothing.
2. **Quality:** A blind judge, who sees pairs of pictures without knowing which is V34, gives **every one of the 8 views 8 out of 10 or more** and picks yours over V34 in every one. No console errors. No hero view more than 10% slower than V34.

Reaching the bar early does not end the stage. Look closer (zoom in to 400%, check evening light, step through the clip frame by frame), find the next weakest thing and fix it.

If something still misses the bar after twice the minimum time, run `done 2-cliff --not-at-bar` and say plainly what is short. Never raise a score to get out.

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
| Your before pictures, your rounds and your report | `v35/2-cliff/` |

Commands below run from inside `scene/`.

## 3. The skill to follow

Read each one in full before you touch code. Their paths are inside `scene/`.

| Skill | Read | What it's for here |
|---|---|---|
| **3d-high-resolution-textures** (the one for the video) | `codex/skills/3d-high-resolution-textures/SKILL.md` and `REFERENCES.md` | Enough detail at the closest view, broad, mid and fine scales together, clean sampling at grazing angles |
| **light-photorealistic-threejs-sets** | `codex/skills/light-photorealistic-threejs-sets/SKILL.md` | The order of work: silhouette and support first, material second, signs of wear third |

For how to run the loop: `codex/skills/iterate-until-verified/SKILL.md` and `codex/skills/workflow-score-to-target/SKILL.md`.

## 4. What is wrong in V34

Open these in `../v35/2-cliff/v34/`:

1. `foot-wall.jpg`, `beach.jpg`, `swash.jpg`: the foot of the cliff is a brown band with swirls. It reads as polished wood.
2. `contact.jpg` and `beach.jpg`: a dark blue-grey strip runs where sand meets rock, like a moat.
3. `swash.jpg`: a dark soft blob sits on the cliff foot with nothing casting it. `contact.jpg` and `foot-north.jpg` have thin dark squiggles on the rock, like pen lines.
4. `sideFromSea.jpg` and `viewpoint.jpg`: one even brown ring at the waterline all the way round, like a bathtub.
5. `viewpoint.jpg`: the islet's stripes are even and parallel, so it looks printed.

## 5. What to change

1. **Shape first.** Ledges, undercuts, vertical cracks, blocks that have broken away, fallen boulders at the foot. Shadows should have an edge you can point to.
2. **Rock, not wood.** Beds of uneven thickness, broken by joints. Pitted limestone surface up close. No smooth flowing lines.
3. **The tide zone.** Replace the brown band with an uneven one: dark wet rock just above the water, patches of algae, a pale crust higher up, a height that changes along the coast.
4. **The contact with the sand.** Sand banked against the rock, rubble and small stones on top, a soft contact shadow. No moat.
5. **Wear.** Water streaks under ledges, stains where it drips, cleaner rock where it breaks off.
6. **Close up.** The rock still holds up in `contact` and `foot-wall`: no blur, no visible repeat, no stretching on steep faces.

## 6. Where in the code

- `src/terrain/terrain-shader.js` (triplanar). Roughly: sand banked at the rock foot 383, sand under the overhang 409, the dark waterline band 453, the north beach wall 461, limestone 468, bedding 514, streaks 547.
- `src/terrain/surfaces.js` (textures: `marble_cliff_05`, `cliff_side`, `seaside_rock`), `strata.js`, `mesh-builder.js`, `heightfield.js`, `layout.js`.
- If you change geometry, run `node tools/bake-terrain.mjs` afterwards, or the page loads 8 seconds slower and the console warns.
- `node tools/cliff-foot-review.mjs` and `node tools/cliff-contact-review.mjs` have more cameras on the foot.

## 7. Don't break, and how to check

**Keep:**

- The outline of the headland and the islet from `viewpoint` and `overview`. Add detail inside the shape. Compare the edges with the V34 pictures every time you touch geometry.
- The path down and the places the camera walks.
- The water work from stage 1.

**Check:**

- **The gate:** the blind judge, asked what material `foot-wall` and `contact` show, answers rock or limestone. If it says wood, plastic or clay, the stage is not done whatever the score.
- No visible tiling from `viewpoint`.

## 8. Set up, once

```bash
git status
```
If `codex/`, `tools/v35/`, `tools/chrome-guard.mjs` or changes to `tools/cdp.mjs`, `tools/capture.mjs` and `.gitignore` are not committed yet, commit them first with the message `v35 setup: briefs and tools`.
```bash
node tools/v35/stage-clock.mjs start 2-cliff
```
```bash
node tools/v35/shots.mjs 2-cliff v34
```
```bash
node tools/v35/shots.mjs 2-cliff start
```
`v34` is rendered from the git tag, `start` is the code as it is right now. If `v35/2-cliff/v34/` already holds every picture and clip listed here, skip that line. Pictures: `foot-wall`, `foot-south`, `foot-north`, `contact`, `beach`, `swash`, `viewpoint`, `sideFromSea`. Clips: `to-the-sand.mp4` (9 s).

Open every picture. Then, **before** reading the skill, write the five worst things you see into `v35/2-cliff/notes.md`. Then read the skill and note which of the five it helps with.

## 9. The loop

Every round:

1. Pick the one weakest thing.
2. Change it.
3. Render: `node tools/v35/shots.mjs 2-cliff round-N` (N is 1, 2, 3 and so on).
4. Open every picture next to the same one in `v34/` and in the last round. Crop in. If something else got worse, fix it or undo it, and render again.
5. Commit: `git add -A && git commit -m "v35 s2 round N: what changed"`
6. Log it: `node tools/v35/stage-clock.mjs round 2-cliff "what changed, in plain words"`

If a round looks worse or just odd, keep it. Copy the picture into `v35/2-cliff/fails/` with one line in `fails/README.md` saying what went wrong. The video needs the failures.

At least every third round, and always on your last one, do these two:

**Judge it blind**
```bash
node tools/v35/shots.mjs 2-cliff blind round-N
```
Start a fresh sub-agent. Give it only `scene/codex/JUDGE.md`, the folder `v35/2-cliff/judge/` and this line: "You are judging the rock: the cliff faces, the foot of the cliff and where it meets the sand and the sea. First say what material each view looks like." It must not see your code, your notes or `judge-key.json`. Have it write `v35/2-cliff/judge-round-N.json`, then:
```bash
node tools/v35/stage-clock.mjs judge 2-cliff ../v35/2-cliff/judge-round-N.json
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
node tools/v35/stage-clock.mjs speed 2-cliff 4.2
```
Timings on this Mac swing, even between two runs of the same code. If a view comes out more than 10% slower, run it again with `--rounds=24` before you believe it. The 10% is shared by all nine stages, counted from V34, so stage 2 of 9 should not spend it all.

`node tools/v35/stage-clock.mjs status 2-cliff` tells you what is still missing.

## 10. When the clock says everything is met

1. `node tools/v35/shots.mjs 2-cliff after`
2. `node tools/v35/shots.mjs 2-cliff pairs` (V34 on the left, V35 on the right, stills and clips)
3. Write `v35/2-cliff/REPORT.md` with these headings:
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
5. `node tools/v35/stage-clock.mjs done 2-cliff`
6. `git add -A && git commit -m "v35 stage 2: cliff rock and cliff foot" && git tag polish-v35-s2`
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
