// House kit: the same small behaviours in every one of Jaime's games (2026-12-20).
//  1. Back to the arcade: any <a data-arcade></a> becomes the house arcade button (links to the arcade).
//     <script src="js/house-kit.js" data-arcade="corner"> also pins one to the top-left corner, for
//     games with a big start-screen logo instead of the house title plate.
//  3. Soft tap: HOUSE_KIT.tapSound(fn) plays the game's own soft sound on any button that made none.
//  2. Tap to wake sound: phones pause a page's audio when you leave it. Any tap, swipe or key press
//     (pointerdown, touchstart, touchend, pointerup, click, keydown) wakes every audio context the game
//     made, unless the game itself put it to sleep (sound switched off). If a touch didn't wake it
//     (a swipe can't on some phones), the house reminder "Tap anywhere to bring the sound back" shows.
//     data-wake-hint="off" on the script tag keeps a game's own reminder instead.
// Load it first, before the game's own scripts, so it sees every audio context the game makes.
(function () {
  "use strict";
  const ARCADE = "https://jaimewongly.github.io/arcade/";
  const me = document.currentScript;
  const opt = (k) => (me && me.dataset ? me.dataset[k] : undefined);

  // ---------- 2. tap to wake sound ----------
  const ctxs = [];
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    const House = class extends AC {
      constructor(...a) { super(...a); this.__houseHeld = false; ctxs.push(this); }
      suspend() { this.__houseHeld = true; return super.suspend(); }   // the game switched sound off
      resume() { this.__houseHeld = false; return super.resume(); }
    };
    try { if (window.AudioContext) window.AudioContext = House; else window.webkitAudioContext = House; } catch (e) { /* leave it */ }
  }
  const live = () => { for (let i = ctxs.length - 1; i >= 0; i--) if (ctxs[i].state === "closed") ctxs.splice(i, 1); return ctxs; };
  const sleepy = (c) => !c.__houseHeld && c.state !== "running" && c.state !== "closed";
  const asleep = () => { const l = live(); const c = l[l.length - 1]; return !!c && sleepy(c); };
  function wake() { live().forEach((c) => { if (sleepy(c)) { try { AC.prototype.resume.call(c).catch(() => {}); } catch (e) { /* ignore */ } } }); }

  let hint = null, hinted = false, check = 0;
  function showHint() {
    if (hinted || opt("wakeHint") === "off") return;
    if (!window.matchMedia || !matchMedia("(pointer: coarse)").matches) return;
    hinted = true;
    if (!hint) {
      hint = document.createElement("div");
      hint.className = "house-wake"; hint.setAttribute("role", "status");
      document.body.appendChild(hint);
    }
    const ic = window.HOUSE_ICONS ? HOUSE_ICONS.svg("sound") + " " : "";
    hint.innerHTML = ic + "Tap anywhere to bring the sound back";
    requestAnimationFrame(() => hint.classList.add("on"));
    clearTimeout(hint._t); hint._t = setTimeout(hideHint, 3200);
  }
  function hideHint() { if (hint) hint.classList.remove("on"); }
  function onGesture(e) {
    wake();
    if (e.type === "touchend" || e.type === "pointerup" || e.type === "keydown") {
      clearTimeout(check);
      check = setTimeout(() => { if (asleep()) showHint(); else hideHint(); }, 450);
    }
  }
  ["pointerdown", "touchstart", "touchend", "pointerup", "click", "keydown"].forEach((ev) =>
    document.addEventListener(ev, onGesture, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { hinted = false; wake(); } });
  window.addEventListener("pageshow", () => { hinted = false; wake(); });

  // ---------- 3. a soft tap on menu buttons that make no sound of their own ----------
  // The game hands over its own softest UI sound (so it follows the game's sound on/off and volume):
  //   HOUSE_KIT.tapSound(() => SND.tick())
  // Then any button, [role=button] or [data-tap] click that started no sound gets that tap.
  // data-no-tap on a button (or a parent) opts it out.
  // Only sounds started while the press or click is being handled count, so background music
  // (which starts notes on its own timers) never hides a tap.
  let starts = 0, tapFn = null, pdStart = 0, pdSounded = false, clickStart = 0;
  const ASN = window.AudioScheduledSourceNode;
  if (ASN && ASN.prototype.start) {
    const st = ASN.prototype.start;
    ASN.prototype.start = function (...a) { starts++; return st.apply(this, a); };
  }
  ["pointerdown", "keydown"].forEach((ev) => {
    document.addEventListener(ev, () => { pdStart = starts; pdSounded = false; }, true);
    window.addEventListener(ev, () => { queueMicrotask(() => { if (starts !== pdStart) pdSounded = true; }); });   // some games sound on press
  });
  document.addEventListener("click", () => { clickStart = starts; }, true);
  window.addEventListener("click", (e) => {
    if (!tapFn || !e.isTrusted || !e.target || !e.target.closest) return;   // clicks made by code don't count
    const b = e.target.closest('button, [role="button"], [data-tap], a.hf-btn, label.seg, input[type="radio"]');
    if (!b || b.disabled || b.closest("[data-no-tap], [data-arcade]")) return;
    queueMicrotask(() => { if (starts === clickStart && !pdSounded) { try { tapFn(); } catch (err) { /* sound is a nice-to-have */ } } });
  });
  function tapSound(fn) { tapFn = fn; }
  const hasTap = () => !!tapFn;

  // ---------- 1. back to the arcade ----------
  const icon = () => (window.HOUSE_ICONS ? HOUSE_ICONS.svg("arcade") : '<i data-hi="arcade"></i>');
  function arcadeLinks(root) {
    (root || document).querySelectorAll("a[data-arcade]:not([data-arcade-done])").forEach((a) => {
      a.href = ARCADE; a.setAttribute("data-arcade-done", "");
      a.setAttribute("aria-label", "Back to the arcade"); a.title = "Back to the arcade";
      if (!a.innerHTML.trim()) a.innerHTML = icon();
    });
  }
  function corner() {
    if (opt("arcade") !== "corner" || document.querySelector(".house-arcade-corner")) return;
    const a = document.createElement("a"); a.className = "house-arcade-corner"; a.setAttribute("data-arcade", "");
    if (cornerOff) a.hidden = true;
    document.body.appendChild(a);
  }
  const CSS = `
a[data-arcade] { text-decoration: none; display: inline-grid; place-items: center; color: inherit; -webkit-tap-highlight-color: transparent; }
.house-arcade-corner { position: fixed; z-index: 50; top: max(10px, env(safe-area-inset-top)); left: max(10px, env(safe-area-inset-left));
  width: 42px; height: 42px; border-radius: 50%; background: #fffaf3; border: 2.5px solid #7a4e32; box-shadow: 0 3px 0 #7a4e32;
  transition: transform .12s, box-shadow .12s; }
.house-arcade-corner:hover { transform: translateY(-1px); box-shadow: 0 4px 0 #7a4e32; }
.house-arcade-corner:active { transform: translateY(2px); box-shadow: 0 1px 0 #7a4e32; }
.house-arcade-corner svg { width: 24px; height: 24px; }
.house-arcade-corner[hidden] { display: none; }
.house-wake { position: fixed; left: 50%; bottom: max(28px, env(safe-area-inset-bottom)); transform: translate(-50%, 8px); z-index: 9999;
  display: flex; align-items: center; gap: 8px; padding: 10px 18px; border-radius: 999px; background: #fff4e3; color: #7a4e32;
  border: 3px solid #7a4e32; box-shadow: 0 4px 0 #7a4e32; font: 600 15px/1.2 Fredoka, Nunito, system-ui, sans-serif; white-space: nowrap;
  pointer-events: none; opacity: 0; transition: opacity .25s, transform .25s; }
.house-wake.on { opacity: 1; transform: translate(-50%, 0); }
.house-wake svg { width: 20px; height: 20px; }`;
  function start() {
    if (!document.getElementById("house-kit-css")) {
      const s = document.createElement("style"); s.id = "house-kit-css"; s.textContent = CSS; document.head.appendChild(s);
    }
    corner(); arcadeLinks();
    new MutationObserver(() => arcadeLinks()).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  // canvas games call this as their screens change: the corner button shows on the title screen only
  function showCorner(on) { const a = document.querySelector(".house-arcade-corner"); if (a) a.hidden = !on; else if (!on) cornerOff = true; }
  let cornerOff = false;
  window.HOUSE_KIT = { asleep, wake, showHint, showCorner, tapSound, hasTap, ARCADE };
})();
