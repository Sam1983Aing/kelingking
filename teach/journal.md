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

## V35 stage 5 · Bamboo rail, tread and trail bank

The MengTo catalog refresh returned commit `05c9baf` with 285 skills. We ran the `3d-wood-material` demo and studied its axial grain, linked roughness, cut faces and distance filtering. Timber posts and square boards along the upper flight and ridge became bamboo poles with wrapped joints. A shared, filtered surface follows the axis of each pole and separates the waxy rind from the cut end.

`texture-3d-game-landscapes` guided the cut bank, sheltered grit and compacted walking line. `iterate-until-verified` and `workflow-score-to-target` guided the rendered comparisons and blind reviews. A deep first cut exposed an olive strip along the ridge. Keeping the original centre height and raising the soil beside it restored continuous gravel. Two evening lenses reproduced the correction. The stage report includes the fixed views and the rejected trial.

## V35 stage 6 · Cliff flight and perching

The refreshed MengTo catalog was at `05c9baf`. Animate Procedural Birds supplied the shoulder and wrist phases, foot-space pivot and separately moving head and tail. Perching Butterfly supplied the four flight phases and a wing hinge at the thorax. Its support is the actual animated triangle in the naupaka shrub. Iterate Until Verified and Workflow Score to Target guided the comparison and review.

Run `node tools/v35/shots.mjs 6-life after` for the four fixed cameras and two motion clips. The close views in the stage report examine the sloped bamboo rim and the six-point leaf contact. The first trial of the swallow’s approach crossed the hillside. The corrected path was sampled on the two terrain resolutions before handoff.

## V35 stage 7 · A camera that climbs the stairs

The refreshed MengTo Skills catalog at commit `05c9baf` contained 285 skills. 3D Virtual Tour supplied the shared camera controller and route handoff. Block First-Person Camera Motion supplied the head turn ahead of the pitch adjustment. Iterate Until Verified and Workflow Score to Target guided the matched renders and independent review.

The descent takes a rounded line through switchbacks. From the opposite direction at 40 m this carried the camera over the verge. The uphill eye now follows the same underlying line that locates the treads, and the gaze tracks the next 1.5 m of steps with up to three degrees of anticipation. The head settles onto the viewpoint composition over the last five metres. Test with `node tools/descent.mjs` and `node tools/v35/shots.mjs 7-walk-back after`. [Matched evening frames](../../v35/7-walk-back/checks/round-4/evening-bend/38-40-42m-pairs.jpg)
