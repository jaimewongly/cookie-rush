# Cookie Rush

Play it: https://jaimewongly.github.io/cookie-rush/

A cosy cookie-bakery rush game for the browser. Mix the dough, fill the shaped tins, bake them (take them out in the green before they burn), decorate on the icing plate, then pack every order box before its customer runs out of patience.

- One endless shift. A first-play tutorial (one guided order, about 30 seconds, skippable, replay from "How to play") leads straight into it. It opens with two ovens, hearts and wavy rounds and pink lace icing; levels 2 to 6 each open something new (teddies, sprinkles + a third oven, daisies, chocolate dip, chocolate stripe), then the ovens speed up and customers get less patient, while upgrades keep coming: a big 5-scoop bowl (level 7), a second icing plate (9), better ovens that stay in the green longer (11) and quick icing (13). One tap on a tin fills it and pops it in a free oven, and the bowl can be topped up any time. Miss 3 boxes and the shop closes; the best level, score and box count are saved.
- Scoring: boxes ×200, decorated cookies ×100, plain cookies ×50, wasted ×−40.
- Works with mouse and touch (one tap sends a tin to an oven or a cookie to its box; dragging works too), with a pause button, a music toggle and a sound toggle.
- All art is drawn in code (`js/art.js`, with Cubby, the bear cub baker, in `js/bakers.js`); music and sound are synthesized live (`js/audio.js`). No image or audio files in the game itself.

Open `index.html` through any static server. The art style sheet is at `art/style-sheet.html`.
Cubby, the bear cub baker, gives each hint once, the first time you need it, then only helps after a mistake (at most once a game).
