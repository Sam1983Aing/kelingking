# The prompts behind 2.0

These are the briefs I gave the AI to turn V34 into 2.0. One brief per part of the beach, run one at
a time, each in its own chat. Codex (GPT-6.2 Astra) ran stages 1 to 7, Claude Code ran stage 8.

They're copied as they were used, apart from the folder paths on my Mac, which I took out. When
they ran, this repo sat in a folder called `scene/` and the briefs were in `scene/codex/`. The
pictures for each stage went to a `v35/` folder next to it. The skills they point at
(`codex/skills/...`) are in the public repos, linked from [SKILLS.md](../SKILLS.md).

Want to build your own beach first? That's the starter prompt, in
[teach/03-starter-prompt.md](../teach/03-starter-prompt.md). These briefs are for the step after:
polishing one element at a time.

| File | What it is |
|---|---|
| [START-HERE.md](START-HERE.md) | The plan: the stages in order, the minimum time and rounds for each, and the one line to paste to start a stage |
| [JUDGE.md](JUDGE.md) | The brief for the blind judge. A fresh agent that sees two pictures, doesn't know which is old, and scores them out of 10 |
| [stage-1-water.md](stage-1-water.md) | The sea, the breaking wave, the foam and the wet edge |
| [stage-2-cliff.md](stage-2-cliff.md) | The cliff rock and where it meets the sand |
| [stage-3-sand.md](stage-3-sand.md) | The sand and the shoreline |
| [stage-4-sky.md](stage-4-sky.md) | The sky, the clouds and the far edge of the island |
| [stage-5-trail.md](stage-5-trail.md) | The trail rails and the bare ground |
| [stage-6-life.md](stage-6-life.md) | The birds and the butterflies |
| [stage-7-walk-back.md](stage-7-walk-back.md) | Turning round and walking back up |
| [stage-8-sound.md](stage-8-sound.md) | The sound |
| [stage-9-final.md](stage-9-final.md) | Not run. The landing page's opening and a speed pass (V36) took its place |

Every brief has the same parts: when the AI may stop (a minimum time on a clock, a number of rounds,
and a blind judge's score), what I want in my own words, the skill to follow, what looks wrong in
V34, what to change, where in the code, what not to break, and the loop. The clock is
`tools/v35/stage-clock.mjs`, and it refuses to close a stage early.

In the end I approved every stage by eye. The detail sheet ([detail-sheet/](../detail-sheet/))
shows what each stage changed, how many rounds it took and how long.
