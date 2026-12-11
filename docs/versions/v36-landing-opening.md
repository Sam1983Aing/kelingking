# V36: the landing page's opening, words and boat, inside the 3D scene

Prepared 10 Dec 2026. Not built yet.

## What Sam asked for

1. The same loader as the landing page.
2. After the loader, the postcard falls like it does on the landing page, but lands in the middle of the screen with no text around it. No hero section. You scroll into the postcard to enter the 3D scene.
3. The words along the walk, with the same text, fonts and styling as the final landing page.
4. The boat floating at the end of the walk.

## Source (read only)

`/Users/sam/Projects/005 LANDING PAGES - INTERACTIVE 3D/000 IN COURSE/001 Kelingking Beach/landing-page/`
Live: https://sam1983aing.github.io/turun/

The landing page's source is private until Sam has taught it, so nothing from V36 goes to a public repo without his yes.

## Where to build

Make `v36/scene/` with `git clone` of `scene/` (not a plain folder copy, so later work can be merged in), on a new branch `v36`. Never edit `scene/`.

- If V35 is finished: branch from tag `polish-v35-s9`.
- If Codex is still working: branch from the newest finished stage tag (`polish-v35-s6` on the night of 10 Dec).

## Getting V35's later stages in

1. Each time Codex tags a stage: in `v36/scene/`, `git fetch origin --tags`, then `git merge polish-v35-sN`.
2. Build the loader, postcard and boat as their own files first. They can't conflict.
3. Touch `scroll.js` last, after stage 7 is merged.
4. After the final merge, compare the same camera stills from V35 and V36, scroll down and back up, and check the boat and the six notes.

## What comes over

| Piece | In the landing page | Change for V36 |
|---|---|---|
| Loader | `index.html` `.loader` block, `page.css` `.loader*`, progress code in `scroll.js` from about line 848 | None |
| Sand and palms behind it | `first.js`, `palm.js`, `assets/hero/sand-clean.webp` and `palm-leaf.webp` (Sam's own generated pictures) | None |
| Falling postcard | `drop.js`, `postcard.js`, the `.table` markup and card CSS | Lands centred. No headline, paragraph, button, menu or "Scroll into the postcard". The card keeps its own caption |
| Words on the walk | the six `.note` sections in `index.html`, `.note` styles in `page.css` (about lines 548 to 600), their show and hide code in `scroll.js`. Fonts: Jost, Instrument Serif, Vujahday Script | None, copy the text exactly |
| Boat | `src/boat/` (4 files), its hookup in `app.js` (about lines 255 and 424), the camera turning to it in `scroll.js` (about lines 118 and 482) | None |

The six notes and where they show (tau on the camera path):

| tau | Headline |
|---|---|
| 0.972 to 1.03 | This is where everyone turns back. |
| 1.08 to 1.5 | We leave at first light. |
| 2.17 to 2.235 | Stay until the light turns. |
| 2.44 to 3.02 | Then it gets steep. |
| 3.99 to 4.5 | Nobody else is here. |
| 4.9 to 5.01 | And you don't climb back up. |

## Left behind unless Sam says

The hero section, the two postcards in the middle of the walk (`spreads.js`), the booking card and wave at the end (`tide.js`, `.back`), the Turun name and menu.

## Where it can collide with V35

- `src/scroll/scroll.js` and `src/scroll/path.js`: stage 7 (walk back up) was changing both on the night of 10 Dec. The landing page changed `scroll.js` heavily too. Merge by hand after stage 7 is committed, never copy the landing page's `scroll.js` over it. Check the taus afterwards.
- `src/app.js`, `src/terrain/worker.js`, `src/terrain/surface-textures.js`: changed by both.
- `src/boat/sea.js` copies the wave spectrum from `src/water/ocean.js`, which V35 stage 1 edited. Watch for the console warning "boat: the wave spectrum here no longer matches".
- The landing page moves the light from morning to evening as you walk (`LAPSE` in `scroll.js`). The words name the times (06:10, 17:40), so bring that with them and keep the four lighting buttons working.

## While Codex is still on V35

Codex times the scene's speed, and a second 3D page on this Mac ruins the numbers. Before opening or rendering anything, run `pgrep -fl "tools/ab.mjs|tools/hero.mjs"` and wait if something is listed. Close Chrome right after (use `chrome-guard.mjs`).

## Done when

- Loader and fall match the landing page side by side.
- The card lands in the middle on desktop and phone, with nothing written around it.
- All six notes show in the same places.
- The boat is at the end and sits on the water.
- No console errors.
- Before and after on the review page for Sam.
