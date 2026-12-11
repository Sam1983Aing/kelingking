# Which skill went on which part of the beach

2.0 is V34 polished one part at a time, with skills aimed at each part. Here's the list, with
links. Most are from [Meng To's skills repo](https://github.com/MengTo/Skills), linked at the
commit I used (`05c9baf`) so the links show exactly what the AI read. Two are my own.

The [detail sheet](https://sam1983aing.github.io/kelingking/detail-sheet/) has the before and
after for each part, what the skill changed and the words to ask your AI. The briefs that told
the AI which skill to follow are in [prompts/](prompts/).

| Stage | Part of the beach | Skills |
|---|---|---|
| 1 | Water | [3d-ultra-realistic-water](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/3d-ultra-realistic-water) |
| 2 | Cliff rock and cliff foot | [3d-high-resolution-textures](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/3d-high-resolution-textures), [light-photorealistic-threejs-sets](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/procedural-film/light-photorealistic-threejs-sets) |
| 3 | Sand and shoreline | [texture-3d-game-landscapes](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/game-development/texture-3d-game-landscapes), [3d-high-resolution-textures](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/3d-high-resolution-textures) |
| 4 | Sky, clouds and the far land | [3d-sky-background](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/3d-sky-background), [3d-sky-rays](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/3d-sky-rays), [ride-particles-and-clouds](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/ride-particles-and-clouds) (step 4 only, there's no skill just for clouds) |
| 5 | Trail rails and bare ground | [3d-wood-material](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/3d-wood-material), [texture-3d-game-landscapes](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/game-development/texture-3d-game-landscapes) |
| 6 | Birds and butterflies | [animate-procedural-birds](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/animate-procedural-birds), [perching-butterfly](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/perching-butterfly) |
| 7 | The walk back up | [3d-virtual-tour](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/3d/3d-virtual-tour), [block-first-person-camera-motion](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/procedural-film/block-first-person-camera-motion) |
| 8 | Sound | [scroll-soundtrack](https://github.com/Sam1983Aing/agent-skills/tree/main/agent-skills/sound/scroll-soundtrack) (mine, the engine), [author-game-foley](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/game-development/author-game-foley), [build-game-audio-feedback](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/game-development/build-game-audio-feedback) |
| Every stage | The loop | [workflow-score-to-target](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/workflow/workflow-score-to-target) (mine, the blind judge and the scores, published in Meng's repo), [iterate-until-verified](https://github.com/MengTo/Skills/tree/05c9baf/agent-skills/codex/iterate-until-verified) (the loop behind the stage clock) |

The speed pass after the stages (V36, textures 24 MB to 15 MB, the whole page 41 MB to 32 MB)
used no skill. It was a measure, change, measure again job.

## How to use one

Give your AI the link and one part of your scene, for example: "Read this skill and follow it
on my water only. Don't touch anything else." One part per chat. Then let it work, and have a
second, fresh AI judge the before and after without knowing which is which.
