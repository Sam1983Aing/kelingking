# Teaching journal

## December 10, 2026 · V35 stage 1 water

Sam approved the ninth water round about 2 hours 3 minutes after the stage began. The MengTo skill catalog was refreshed at commit `05c9baf`. The three skills used were `3d-ultra-realistic-water`, `iterate-until-verified` and `workflow-score-to-target`.

The ocean example supplies a three-lobe sun reflection, a horizon-safe reflection direction, light through a thin crest, and cellular foam with holes. We adapted these to the existing FFT waves, breaker and shallow bed. A crosswind ripple field breaks up the glitter. Foam follows the energy and motion of the water near shore. Baking a repeatable bubble field once made it cheaper to shade each frame.

For the demonstration, play the paired breaker clips through the instant spray clears the skyline. Then show the evening overlook and the low swash pair from the same sea time. All 33 samples of the original breaker solver over the clip match V34. In a low camera facing away from the sun, the horizon brightness step dropped from 34.3 to 8.7 levels on a 255-point scale. The stage report records the blind scores, timings and Sam’s early sign-off.

## December 10, 2026 · V35 stage 2 cliff rock

Sam approved the ninth cliff round after about 1 hour 47 minutes. The refreshed MengTo catalog was at commit `05c9baf`. We followed `3d-high-resolution-textures` for the filmed material demonstration, `light-photorealistic-threejs-sets` for the rock contact, and `iterate-until-verified` and `workflow-score-to-target` for the comparisons.

Use the contact shot for the first demonstration. In V34 the lowest bed meets a blue strip on the sand. Ray tests showed that a real overhang shades that strip. Cutting the face, banking the sand and seating fallen slabs in front of it changed the contact without moving the headland outline. The original rock scans cover three physical scales. Keeping the colour, normal and roughness maps together on those scales removed the repeated dark wedge on the southern wall.

Then show the islet from above. The blind judge identified pale coastal limestone in all eight final views and preferred round 9 in all eight. The south wall scored 4.5 out of 10 because of its sharp triangular foot. Both protected land outlines and all eleven water and route fields matched V34 exactly. The [stage report](../../v35/2-cliff/REPORT.md) includes the nine round commits, recorded time, judge observations and frame times.

## December 10, 2026 · Sand that records the last wave

Sam approved the sixth sand round after about 54 minutes. For the filmed comparison we used MengTo’s `texture-3d-game-landscapes` and `3d-high-resolution-textures` at `05c9baf`. The capture and scoring loop followed `iterate-until-verified` and `workflow-score-to-target`.

Start with the grazing pair. The ground samples the approved swash to distinguish a sheet of water, a brief reflective film, damp sand and dry loose sand. Computing moisture inside each swash cell before interpolating it softened a visible rectangular step. Then cut to the footprint camera and the walk. Show the sand grain up close and how it filters out from the stairs. Shells follow the surveyed high-water reach and sit on actual terrain triangles.

The blind judge chose round 6 in all seven views, scoring 6.5 to 7.5 out of 10. The moving-camera ground sample registered at zero offset. The [stage report](../../v35/3-sand/REPORT.md) contains the recorded times, scores and the remaining rendering costs.

## V35 stage 4 · Sky and distant island

MengTo/Skills commit `05c9baf`, refreshed December 10, 2026. I used `3d-sky-background` for the shared atmosphere and distance falloff, step 4 of `ride-particles-and-clouds` for density and transmittance, and `3d-sky-rays` for evening visibility. The catalog contains no standalone cloud skill. `iterate-until-verified` and `workflow-score-to-target` supplied the comparison process. Sam approved round 5. Reproduce the seven cameras with `node tools/v35/shots.mjs 4-sky after`. The report records the score and frame time against V34.
