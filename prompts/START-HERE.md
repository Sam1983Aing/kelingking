# Kelingking V35: start here

V35 is V34 polished one element at a time, each with a skill picked for it, by Codex (GPT-6.2 Astra).

## How to run a stage

1. In Codex, open the working folder: this repo as `scene/`, next to an empty `v35/` for the pictures.
2. Pick GPT-6.2 Astra. Give it full access, so it can run headless Chrome for the pictures.
3. Paste the stage's line below. One stage per chat.
4. Run them in order. Each one starts from what the last one finished.
5. After a stage, look at `v35/<stage>/pairs/` and `REPORT.md` before starting the next.

## The stages

| # | What | At least | Rounds | Brief |
|---|---|---|---|---|
| 1 | Water | 2 hours 30 minutes | 8 | `stage-1-water.md` |
| 2 | Cliff rock and cliff foot | 2 hours | 7 | `stage-2-cliff.md` |
| 3 | Sand and shoreline | 1 hour 30 minutes | 6 | `stage-3-sand.md` |
| 4 | Sky, clouds and the far edge | 2 hours | 6 | `stage-4-sky.md` |
| 5 | Trail rails and bare ground | 1 hour | 5 | `stage-5-trail.md` |
| 6 | Birds and butterflies | 1 hour 15 minutes | 5 | `stage-6-life.md` |
| 7 | The walk back up | 45 minutes | 4 | `stage-7-walk-back.md` |
| 8 | Sound | 1 hour | 4 | `stage-8-sound.md` |
| 9 | Final light and realism | 1 hour 30 minutes | 6 | `stage-9-final.md` |

At least 13 hours 30 minutes of Codex time in all.

## The lines to paste

**Stage 1: Water**
```text
Read scene/codex/stage-1-water.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 1-water succeeds.
```

**Stage 2: Cliff rock and cliff foot**
```text
Read scene/codex/stage-2-cliff.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 2-cliff succeeds.
```

**Stage 3: Sand and shoreline**
```text
Read scene/codex/stage-3-sand.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 3-sand succeeds.
```

**Stage 4: Sky, clouds and the far edge**
```text
Read scene/codex/stage-4-sky.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 4-sky succeeds.
```

**Stage 5: Trail rails and bare ground**
```text
Read scene/codex/stage-5-trail.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 5-trail succeeds.
```

**Stage 6: Birds and butterflies**
```text
Read scene/codex/stage-6-life.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 6-life succeeds.
```

**Stage 7: The walk back up**
```text
Read scene/codex/stage-7-walk-back.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 7-walk-back succeeds.
```

**Stage 8: Sound**
```text
Read scene/codex/stage-8-sound.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 8-sound succeeds.
```

**Stage 9: Final light and realism**
```text
Read scene/codex/stage-9-final.md and do exactly what it says, from the top. Don't stop until node tools/v35/stage-clock.mjs done 9-final succeeds.
```

## What each stage leaves for the video

In `v35/<stage>/`:

| File | What it is |
|---|---|
| `v34/` and `after/` | The same views, same camera, same light, same sea clock. Stills and clips |
| `start/` | Just before this stage, so you can show what this one skill did |
| `pairs/` | V34 on the left, V35 on the right |
| `round-1/`, `round-2/` and on | Every step on the way |
| `fails/` | The rounds that went wrong, kept raw |
| `TIMESHEET.md` | When it started and finished, minutes per round, what changed each time |
| `REPORT.md` | The skill used, what it changed, scores, and a line to say on camera |
| the brief | `scene/codex/stage-<n>.md` |
