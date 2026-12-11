# Teaching journal

## December 10, 2026 · V35 stage 1 water

Sam approved the ninth water round about 2 hours 3 minutes after the stage began. The MengTo skill catalog was refreshed at commit `05c9baf`. The three skills used were `3d-ultra-realistic-water`, `iterate-until-verified` and `workflow-score-to-target`.

The ocean example supplies a three-lobe sun reflection, a horizon-safe reflection direction, light through a thin crest, and cellular foam with holes. We adapted these to the existing FFT waves, breaker and shallow bed. A crosswind ripple field breaks up the glitter. Foam follows the energy and motion of the water near shore. Baking a repeatable bubble field once made it cheaper to shade each frame.

For the demonstration, play the paired breaker clips through the instant spray clears the skyline. Then show the evening overlook and the low swash pair from the same sea time. All 33 samples of the original breaker solver over the clip match V34. In a low camera facing away from the sun, the horizon brightness step dropped from 34.3 to 8.7 levels on a 255-point scale. The stage report records the blind scores, timings and Sam’s early sign-off.

## December 10, 2026 · V35 stage 2 cliff rock

Sam approved the ninth cliff round after about 1 hour 47 minutes. The refreshed MengTo catalog was at commit `05c9baf`. We followed `3d-high-resolution-textures` for the filmed material demonstration, `light-photorealistic-threejs-sets` for the rock contact, and `iterate-until-verified` and `workflow-score-to-target` for the comparisons.

Use the contact shot for the first demonstration. In V34 the lowest bed meets a blue strip on the sand. Ray tests showed that a real overhang shades that strip. Cutting the face, banking the sand and seating fallen slabs in front of it changed the contact without moving the headland outline. The original rock scans cover three physical scales. Keeping the colour, normal and roughness maps together on those scales removed the repeated dark wedge on the southern wall.

Then show the islet from above. The blind judge identified pale coastal limestone in all eight final views and preferred round 9 in all eight. The south wall scored 4.5 out of 10 because of its sharp triangular foot. Both protected land outlines and all eleven water and route fields matched V34 exactly. The [stage report](../../v35/2-cliff/REPORT.md) includes the nine round commits, recorded time, judge observations and frame times.
