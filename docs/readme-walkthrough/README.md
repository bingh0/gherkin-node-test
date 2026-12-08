# README walkthrough

The picture in the top README's opening: one example (a waitlist, a second sign-up with the same email) in five moves. Everything here is generated from `walkthrough.json` by `build.mjs`: do not edit the generated files by hand.

| File | What it is |
|---|---|
| `walkthrough.json` | every word shown, and the timing |
| `build.mjs` | the generator (plain Node, no dependency, no network, no date, no random id) |
| `walkthrough.svg` | the one animated loop (80 s), shown by the README |
| `step-1.svg` to `step-5.svg` | one still per move: the end state of that move |
| `readme-picture.html` | the picture and the line under it, as the top README holds them |
| `readme-stills.html` | the fold-out of the five stills, as the top README holds it |

## Change a word, a hold, or add a move

1. Edit `walkthrough.json`, then run `node docs/readme-walkthrough/build.mjs` (from the repository root). Two runs are byte-identical. It prints each move's hold and the loop's length.
2. Then run `node docs/readme-walkthrough/build.mjs --check`. It writes nothing and fails unless `README.md` holds both `readme-*.html` files word for word. To fix a failure, paste each generated file in place of its block in `README.md`: the picture block is at the top of "Why another BDD tool", the fold-out follows the line "Same agent, same slip. Only one was caught."
3. A word: edit its `t`. A hold: edit `hold` (per move) or `at` (per element), in seconds. Movement (fades, travel, the strip's slide) is a `timing` entry of about 0.8 s, and the generator refuses values outside 0.6 to 1.0; `codeFade` (0.3 s) is the quick fade of the step code; `captionGap`, `bindStep` and `bindCaptionGap` are holds.
4. A move: add an entry to `moves` with `id`, `label` (under about 18 characters), `kind` (`stack`, `interview`, `scenario`, `binding`, `lanes`), `hold` and a `stillCaption`. The strip divides itself by the number of moves.
5. The generator stops with a message naming the entry when a line does not fit its panel or lane, a kind is unknown, a type size is under 14 px, a phrase with an `id` reads differently in the interview and the scenario, or an element would appear too late to finish fading in. The file is plain ASCII (checked).

## The data file

`layout` (width 840, height 598, margins, row and lane geometry; `shiftY` centres the short moves in the tall panel), `sizes` (body 17 px, small 14 px, with the character cell width the generator uses for `textLength`), `timing`, `alt` (the picture's alt text), `moves`. A text piece is `{t, k, bold, id, at}`: `k` is the colour role (`given`, `when`, `then`, `pass`, `fail`, `fg`, `muted`, `code`), `at` the second it appears.

## Which phrases travel

Four phrases carry an `id` (`p1` to `p4`) and appear in the interview and again in the scenario, letter for letter: the generator glides them from the one place to the other. They are the same words the README's steps 2 and 3 print. The binding move's four code lines are shortened forms of the README's step 4 definitions (the pattern and the one call or assertion that matters), never different code: when the README's step file changes, change them with it.

## The loop's wrap (round 5)

The strip's underline and the progress line share one opacity track: 0 at time 0, 1 after the fade, 1 until the loop's last fade, 0 at the end. The underline stays on the last label until the loop ends and jumps to the first at the wrap, where it is invisible. Any new animated element must be at opacity 0 at the wrap, or the loop will flash.

## Seeing it

`node docs/readme-walkthrough/build.mjs --preview` also writes `preview.html` (the opening as the README shows it, on a white page and on a dark one); `--scheme=light` and `--scheme=dark` write copies with one colour scheme forced into `preview/`, which the dark half of the page uses. Neither is committed (`.gitignore`). Serve the folder with any static server and open `preview.html`.

## What was not checked

- The animated SVG through `<img>` on either package registry's page, and in Firefox (`transform-box: fill-box`, used by the strip's underline and the progress line, is the one feature to watch; the rest is plain keyframes).
- The reduced-motion rule through `<img>`: the media query is in the file, and the still it falls back to was looked at with the rules forced on; the query itself was not seen firing.
- The picture at phone width: it is scaled, so its type is not readable below about 600 px; the fold-out stills are the second read.
- The README's image addresses are absolute, at the release tag (`README_TAG` in `build.mjs`), so that they show on the registry page and in an installed copy. They answer only once that tag is pushed and the repository is public: not seen answering. A release that changes a picture changes the tag in `build.mjs` and regenerates.
