// House icons: small drawn icons that replace emoji in every game's UI (Jaime, 2026-12-20: no emojis in games).
// Flat fills, the house brown outline (#7a4e32), one shared set copied into each game like mascots.js.
//   HOUSE_ICONS.svg("hint")            -> an inline <svg class="hi hi-hint"> string (1em-ish, sits in text)
//   <i data-hi="hint"></i>             -> filled in automatically (also when the game adds it later)
//   HOUSE_ICONS.url("star", 64)        -> a data URL, for canvas games (Phaser textures, <img>)
// Every game's Hint uses the same bulb with the same small idle wiggle and tap pop (CSS below).
(function () {
  "use strict";
  const O = "#7a4e32", W = 1.6;
  const C = { cream: "#fffaf3", yellow: "#ffd45e", pink: "#ff9fb2", red: "#ff7a6b", blue: "#8fc6f0", green: "#8fdc9a",
    lilac: "#c7a6f0", orange: "#ffad5c", tan: "#e8b77a", grey: "#cfd8e3", white: "#ffffff", teal: "#7fd3c8" };
  const st = (w = W) => `stroke="${O}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const P = (d, fill, w) => `<path d="${d}" fill="${fill}" ${st(w)}/>`;
  // a "tube": a brown-outlined stroke with a coloured core (∞, undo, check, arrows)
  const T = (d, col, core = 2.4) => `<path d="${d}" fill="none" stroke="${O}" stroke-width="${core + 2 * W}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${core}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const L = (d, w = W) => `<path d="${d}" fill="none" ${st(w)}/>`;
  const star5 = (cx, cy, r, ri = r * 0.48) => { let d = ""; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? ri : r; d += (i ? "L" : "M") + (cx + q * Math.cos(a)).toFixed(2) + " " + (cy + q * Math.sin(a)).toFixed(2); } return d + "Z"; };

  const I = {
    // the shared Hint bulb: rays blink and it wiggles now and then
    hint: () => `<g class="hi-rays">${L("M12 1.6v1.6M4.4 4.6l1.2 1.1M19.6 4.6l-1.2 1.1M2.2 10.6h1.6M20.2 10.6h1.6")}</g>` +
      `<g class="hi-bulb">${P("M12 4.6c-3.6 0-5.9 2.6-5.9 5.6 0 2.1 1.1 3.4 2.1 4.4.7.7 1 1.4 1 2.2h5.6c0-.8.3-1.5 1-2.2 1-1 2.1-2.3 2.1-4.4 0-3-2.3-5.6-5.9-5.6Z", C.yellow)}` +
      `<path d="M9.2 9.2c.3-1.4 1.3-2.3 2.6-2.6" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>` +
      `${P("M9.2 16.8h5.6v2.2a1.4 1.4 0 0 1-1.4 1.4h-2.8a1.4 1.4 0 0 1-1.4-1.4Z", C.grey)}${L("M9.6 18.5h4.8")}</g>`,
    sound: () => P("M4 9.2h3.4L12 5.4v13.2l-4.6-3.8H4Z", C.cream) + L("M15.2 9.2c1.2 1.6 1.2 4 0 5.6M17.8 6.8c2.4 2.8 2.4 7.6 0 10.4"),
    "sound-off": () => P("M4 9.2h3.4L12 5.4v13.2l-4.6-3.8H4Z", C.cream) + L("M15.4 9.4l5 5.2M20.4 9.4l-5 5.2"),
    music: () => P("M10 17.4V5.6l8.2-2v11.2", "none") + P("M10 5.6l8.2-2v3.2L10 8.8Z", O) +
      `<ellipse cx="7.6" cy="17.6" rx="2.9" ry="2.3" fill="${C.pink}" ${st()}/><ellipse cx="15.8" cy="15" rx="2.9" ry="2.3" fill="${C.pink}" ${st()}/>`,
    undo: () => T("M9.4 8.6h5a4.6 4.6 0 0 1 0 9.2H9.6", C.cream) + P("M3.6 8.6L9.4 4.4v8.4Z", C.cream),
    endless: () => T("M12 12c-2.2-3-6.6-3.6-6.6 0s4.4 3 6.6 0 6.6-3.6 6.6 0-4.4 3-6.6 0Z", C.lilac, 2.6),
    daily: () => P("M4 6.6h16v13a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 19.6Z", C.cream) + P("M4 6.6h16v3.8H4Z", C.pink) +
      L("M8 4.2v3.6M16 4.2v3.6") + P("M12 18.4c-2.4-1.5-3.4-2.7-3.4-3.9a1.7 1.7 0 0 1 3.4-.5 1.7 1.7 0 0 1 3.4.5c0 1.2-1 2.4-3.4 3.9Z", C.red, 1.3),
    levels: () => P("M4 4h7v7H4Z", C.blue) + P("M13 4h7v7h-7Z", C.yellow) + P("M4 13h7v7H4Z", C.green) + P("M13 13h7v7h-7Z", C.pink),
    timer: () => P("M10 2.6h4v2.6h-4Z", C.yellow) + `<circle cx="12" cy="13.6" r="7.6" fill="${C.cream}" ${st()}/>` + L("M12 13.6V9.4M12 13.6l2.8 1.8") + L("M18.2 6.2l1.4-1.4"),
    star: () => P(star5(12, 12.6, 9.4), C.yellow),
    "star-empty": () => P(star5(12, 12.6, 9.4), "#f1e4d4"),
    check: () => T("M5.4 12.6l4.4 4.4 8.8-9.6", C.green, 2.6),
    close: () => T("M7 7l10 10M17 7L7 17", C.cream, 2.2),
    no: () => T("M7 7l10 10M17 7L7 17", C.red, 2.2),
    arrow: () => T("M4.6 12h10.6", C.cream) + P("M14 6.6l6.2 5.4-6.2 5.4Z", C.cream),
    sparkle: () => P("M12 2.8c.8 4.6 2.2 6.4 7.4 9.2-5.2 2.8-6.6 4.6-7.4 9.2-.8-4.6-2.2-6.4-7.4-9.2 5.2-2.8 6.6-4.6 7.4-9.2Z", C.yellow),
    basket: () => L("M6.4 10.4c0-4.4 2.4-6.6 5.6-6.6s5.6 2.2 5.6 6.6", 1.8) + P("M3 10.2h18l-2.2 9.4a1.6 1.6 0 0 1-1.6 1.2H6.8a1.6 1.6 0 0 1-1.6-1.2Z", C.tan) + L("M4.4 14h15.2M8.6 10.4l.7 10.4M15.4 10.4l-.7 10.4"),
    balloon: () => L("M12 16.6c-1.4 2.2 1.4 3 0 5.6") + P("M12 2.6c-3.8 0-6.2 3-6.2 6.4 0 3.8 3.4 7 6.2 7.6 2.8-.6 6.2-3.8 6.2-7.6 0-3.4-2.4-6.4-6.2-6.4Z", C.pink) + P("M10.8 16.4h2.4l-.6 1.4h-1.2Z", C.pink, 1.2) + `<path d="M9.2 7.4c.4-1.2 1.2-2 2.2-2.4" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>`,
    ticket: () => P("M3 6.6h18v3.4a2 2 0 0 0 0 4v3.4H3V14a2 2 0 0 0 0-4Z", C.pink) + `<path d="M15.6 7.6v8.8" stroke="${O}" stroke-width="1.3" stroke-dasharray="1.6 1.6"/>` + P(star5(9, 12, 2.8), C.yellow, 1.1),
    envelope: () => P("M3 6h18v12.4H3Z", C.cream) + L("M3.4 6.6l8.6 6.6 8.6-6.6") + P("M12 15.8c-1.6-1-2.3-1.8-2.3-2.6a1.15 1.15 0 0 1 2.3-.3 1.15 1.15 0 0 1 2.3.3c0 .8-.7 1.6-2.3 2.6Z", C.red, 1.1),
    lantern: () => L("M12 1.6v2.4") + P("M8.6 4h6.8v2.2H8.6Z", C.yellow) + P("M12 6.2c-5 0-7 2.6-7 6.2s2 6.2 7 6.2 7-2.6 7-6.2-2-6.2-7-6.2Z", C.red) + L("M12 6.4c-2 1.6-2 10.6 0 12M9 7.2c-1.4 2.2-1.4 8.2 0 10.4M15 7.2c1.4 2.2 1.4 8.2 0 10.4", 1.1) + P("M8.6 18.4h6.8v2H8.6Z", C.yellow) + L("M12 20.4v2"),
    dice: () => P("M5 3.6h14a1.6 1.6 0 0 1 1.6 1.6v13.6a1.6 1.6 0 0 1-1.6 1.6H5a1.6 1.6 0 0 1-1.6-1.6V5.2A1.6 1.6 0 0 1 5 3.6Z", C.cream) + [[8, 7.4], [16, 7.4], [12, 12], [8, 16.6], [16, 16.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="${O}"/>`).join(""),
    pencil: () => P("M15.6 3.6l4.8 4.8L9.2 19.6l-6 1.2 1.2-6Z", C.yellow) + P("M15.6 3.6l1.8-1.8a1.4 1.4 0 0 1 2 0l2.8 2.8a1.4 1.4 0 0 1 0 2l-1.8 1.8Z", C.pink) + P("M4.4 14.8l4.8 4.8-6 1.2Z", "#f6dcb8") + L("M13.4 5.8l4.8 4.8"),
    snowflake: () => T("M12 2.8v18.4M4 7.4l16 9.2M20 7.4l-16 9.2", C.blue, 2) + T("M9.6 4.4L12 6.6l2.4-2.2M9.6 19.6l2.4-2.2 2.4 2.2", C.blue, 1.4),
    sun: () => T("M12 1.8v2.6M12 19.6v2.6M1.8 12h2.6M19.6 12h2.6M4.8 4.8l1.8 1.8M17.4 17.4l1.8 1.8M19.2 4.8l-1.8 1.8M6.6 17.4l-1.8 1.8", C.yellow, 1.6) + `<circle cx="12" cy="12" r="5" fill="${C.yellow}" ${st()}/>`,
    moon: () => P("M15.6 3.4A8.6 8.6 0 1 0 20.6 15 7 7 0 0 1 15.6 3.4Z", C.yellow),
    fish: () => P("M3 7.4l4.6 4.6L3 16.6Z", C.orange) + P("M6.6 12c2.4-4.4 6-6.2 9.4-6.2 3.2 0 5.2 2.4 5.2 6.2s-2 6.2-5.2 6.2c-3.4 0-7-1.8-9.4-6.2Z", C.orange) + `<circle cx="16.8" cy="10.8" r="1.3" fill="${O}"/>`,
    gem: () => P("M7 4h10l4.2 5.2L12 20.6 2.8 9.2Z", C.blue) + L("M2.8 9.2h18.4M9 4.2l-1.4 5 4.4 11.2 4.4-11.2-1.4-5", 1.2) + `<path d="M8.6 6.4l-.8 1.8" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>`,
    tile: (o) => P("M4.4 4.4h15.2v15.2H4.4Z", o.color || C.blue) + `<path d="M4.4 4.4h15.2v15.2H4.4Z" fill="none" stroke="${O}" stroke-width="${W}" stroke-linejoin="round" rx="3"/>`,
    party: () => P("M3.4 20.6l4.2-12.4 8.2 8.2Z", C.yellow) + L("M6.2 12.6l5.2 5.2M5 16.2l2.8 2.8", 1.2) + `<circle cx="17.6" cy="5" r="1.4" fill="${C.pink}" ${st(1.1)}/><circle cx="20" cy="11.4" r="1.2" fill="${C.blue}" ${st(1.1)}/>` + T("M12.4 7.4c1-2 .2-3.6 2-4.6", C.green, 1.2) + T("M15.8 11.4c1.6-.8 3-.2 3.6-1.4", C.lilac, 1.2),
    heart: () => P("M12 20.2C6 16.4 3.4 13.4 3.4 10a4.3 4.3 0 0 1 8.6-1.4A4.3 4.3 0 0 1 20.6 10c0 3.4-2.6 6.4-8.6 10.2Z", C.pink),
    spool: () => P("M5.4 3.6h13.2v2.8H5.4Z", C.tan) + P("M7.6 6.4h8.8v11.2H7.6Z", C.pink) + L("M7.8 9.4l8.4 2M7.8 12.8l8.4 2", 1.1) + P("M5.4 17.6h13.2v2.8H5.4Z", C.tan),
    yarn: () => `<circle cx="12" cy="12" r="8.4" fill="${C.pink}" ${st()}/>` + L("M5.2 8.4c4.4 0 9 2.6 11.6 8.4M4.2 13c3.6-.4 7.4 1.4 9.4 6.4M8.4 4.6c3.4 1.6 6.2 5 7 9.4", 1.1),
    ribbon: () => P("M12 11.4L4.4 7.4v8Z", C.pink) + P("M12 11.4l7.6-4v8Z", C.pink) + P("M10.4 11.4l-2.4 8.4 2.6-1.4 1.4 2.4 1.2-9.4Z", C.pink, 1.3) + `<circle cx="12" cy="11.4" r="2.2" fill="${C.pink}" ${st()}/>`,
    flower: () => [0, 72, 144, 216, 288].map((a) => `<ellipse cx="12" cy="6.6" rx="3.2" ry="4.2" fill="#fffaf3" transform="rotate(${a} 12 12)" ${st(1.3)}/>`).join("") + `<circle cx="12" cy="12" r="3" fill="${C.yellow}" ${st(1.3)}/>`,
    sponge: () => P("M3.6 7.4h16.8a1.4 1.4 0 0 1 1.4 1.4v7.4a1.4 1.4 0 0 1-1.4 1.4H3.6a1.4 1.4 0 0 1-1.4-1.4V8.8a1.4 1.4 0 0 1 1.4-1.4Z", C.yellow) + P("M2.2 13.6h19.6v2.6a1.4 1.4 0 0 1-1.4 1.4H3.6a1.4 1.4 0 0 1-1.4-1.4Z", C.green) + [[7, 10.2], [12, 10.8], [16.6, 9.8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1" fill="#e2b33c"/>`).join(""),
    lock: () => T("M8.2 10.6V8a3.8 3.8 0 0 1 7.6 0v2.6", C.grey, 1.8) + P("M5.4 10.4h13.2v9.8H5.4Z", C.yellow) + `<circle cx="12" cy="14.6" r="1.4" fill="${O}"/>` + L("M12 15.6v1.8"),
    fire: () => P("M12 21.4c-4.2 0-6.8-2.8-6.8-6.4 0-3.4 2.4-5 3.4-8.2 1.4 1.4 2 2.6 2 3.8 1.6-2.2 2-4.6 1.4-7.4 4 2.2 6.8 6.2 6.8 11.4 0 4-2.6 6.8-6.8 6.8Z", C.orange) + P("M12 21.2c-1.8 0-3-1.2-3-2.8 0-1.8 1.6-2.6 2.4-4.4 1.8 1.4 3.6 2.8 3.6 4.6 0 1.6-1.2 2.6-3 2.6Z", C.yellow, 1.2),
    // back to the arcade: a little arcade cabinet
    arcade: () => P("M6.2 2.8h11.6v18.4H6.2Z", C.pink) + P("M6.2 2.8h11.6v3.4H6.2Z", C.yellow) +
      P("M8.4 8h7.2v5.4H8.4Z", C.blue) + L("M6.2 15.6h11.6") + L("M10 17.6v-2") +
      `<circle cx="10" cy="17.8" r="1.3" fill="${C.red}" ${st(1.3)}/><circle cx="14.2" cy="18.2" r="1" fill="${C.yellow}" ${st(1.3)}/>`,
  };
  const NAMES = Object.keys(I);
  function svg(name, o = {}) {
    const f = I[name]; if (!f) return "";
    return `<svg class="hi hi-${name}${o.cls ? " " + o.cls : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${f(o)}</svg>`;
  }
  function url(name, px = 64, o = {}) {
    const s = svg(name, o).replace('<svg class', `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" class`);
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
  }
  // fill every <i data-hi="name"> (and data-hi-color) in the page, now and whenever the game adds more
  function hydrate(root = document) {
    root.querySelectorAll("[data-hi]:not([data-hi-done])").forEach((el) => {
      el.innerHTML = svg(el.dataset.hi, { color: el.dataset.hiColor }); el.setAttribute("data-hi-done", ""); el.setAttribute("aria-hidden", "true");
    });
  }
  const CSS = `
.hi { display: inline-block; width: 1.15em; height: 1.15em; vertical-align: -0.22em; overflow: visible; flex: none; }
i[data-hi] { display: inline-flex; font-style: normal; vertical-align: -0.22em; line-height: 0; }
i[data-hi] .hi { vertical-align: 0; }
/* the shared Hint: a little wiggle every few seconds, rays blinking; a pop when tapped */
.hi-hint .hi-bulb { transform-box: fill-box; transform-origin: 50% 90%; animation: hi-wiggle 4.6s ease-in-out infinite; }
.hi-hint .hi-rays { animation: hi-rays 4.6s ease-in-out infinite; }
@keyframes hi-wiggle { 0%, 72%, 100% { transform: rotate(0); } 78% { transform: rotate(-9deg); } 84% { transform: rotate(8deg); } 90% { transform: rotate(-4deg); } 95% { transform: rotate(0); } }
@keyframes hi-rays { 0%, 70%, 100% { opacity: 0.25; } 80%, 92% { opacity: 1; } }
:active > .hi-hint .hi-bulb, :active > i > .hi-hint .hi-bulb, :active > .ico > .hi-hint .hi-bulb { animation: hi-pop 0.3s ease-out; }
@keyframes hi-pop { 0% { transform: scale(1); } 40% { transform: scale(0.82); } 100% { transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { .hi, .hi * { animation: none !important; } }`;
  function style() { if (document.getElementById("house-icons-css")) return; const s = document.createElement("style"); s.id = "house-icons-css"; s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }
  function start() {
    style(); hydrate();
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches && n.matches("[data-hi]")) hydrate(n.parentNode || document); else if (n.querySelector && n.querySelector("[data-hi]")) hydrate(n); } })
      .observe(document.documentElement, { childList: true, subtree: true });
  }
  if (typeof document !== "undefined") { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start(); }
  window.HOUSE_ICONS = { svg, url, hydrate, NAMES, COLORS: C };
})();
