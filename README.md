# Cookie Rush

Play it: https://jaimewongly.github.io/cookie-rush/

A cosy cookie-bakery rush game for the browser. Mix the dough, fill the shaped tins, bake them (take them out in the green before they burn), decorate on the icing plate, then pack every order box. A day ends at closing time, or early when every order is packed, with a bonus for the time left.

- 5 days, all with three ovens: each day adds a new cookie shape or icing (flagged "New!"), more orders and faster ovens. Each day's orders are planned up front, so the star goals stay the same; a steady player who packs every order gets 3 stars.
- Endless mode (pick it on the menu): orders never stop and every 4 boxes the bakery gets busier (faster ovens, bigger and fancier boxes, less patience). Each box has a patience bar; miss 3 boxes and the shop closes. Best level, score and boxes are saved.
- Scoring: boxes ×200, decorated cookies ×100, plain cookies ×50, wasted ×−40.
- Works with mouse and touch (one tap sends a tin to an oven or a cookie to its box; dragging works too), with a pause button, a music toggle and a sound toggle.
- All art is drawn in code (`js/art.js`, with Cubby, the bear cub baker, in `js/bakers.js`); music and sound are synthesized live (`js/audio.js`). No image or audio files in the game itself.

Open `index.html` through any static server. The art style sheet is at `art/style-sheet.html`.
Cubby, the bear cub baker, gives each hint once, the first time you need it, then only helps after a mistake (at most once a day).
