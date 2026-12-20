# Cookie Rush

Play it: https://jaimewongly.github.io/cookie-rush/

A cosy cookie-bakery rush game for the browser. Mix the dough, fill the shaped tins, bake them (take them out in the green before they burn), decorate on the icing plate, then pack the order boxes before closing time.

- 5 days that ramp up gently: new shapes, icing, a third oven and faster ovens.
- Scoring: boxes ×200, decorated cookies ×100, plain cookies ×50, wasted ×−40.
- Works with mouse and touch (tap-tap or drag), with a pause button, a music toggle and a sound toggle.
- All art is drawn in code (`js/art.js`, with the Bear cub baker in `js/bakers.js`); music and sound are synthesized live (`js/audio.js`). No image or audio files in the game itself.

Open `index.html` through any static server. The art style sheet is at `art/style-sheet.html`.
The Bear cub baker gives each hint once, the first time you need it, then only helps after a mistake (at most once a day).
