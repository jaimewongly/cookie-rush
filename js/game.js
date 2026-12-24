// Hazel's Cookie Rush: the game.
// Mix dough, fill the shaped tins, bake (don't burn!), decorate, then pack the order boxes before closing.
(() => {
  const W = 1280, H = 800;
  const stage = document.getElementById('stage');
  const kitchen = document.getElementById('kitchen');
  const ui = document.getElementById('layer-ui');
  const ghost = document.getElementById('ghost');
  const screen = document.getElementById('screen');

  // ------------------------------------------------------------ fit the stage to the window
  let scale = 1;
  // Fit to what's actually visible (the visual viewport). Phones turned mid-game often report the old
  // size in the first resize event and never send another (iPhone Safari), which left the kitchen
  // scaled for the wrong screen with its bottom row (the tins) under Safari's bottom-edge gesture zone.
  // So: measure on every size event, and check again a few times after it settles.
  const wrap = document.getElementById('wrap');
  function fit() {
    const vv = window.visualViewport;
    const w = vv ? vv.width : window.innerWidth, h = vv ? vv.height : window.innerHeight;
    if (!w || !h) return;
    scale = Math.min(w / W, h / H);
    stage.style.transform = `scale(${scale})`;
    // centre the kitchen in the visible area, even if the page got zoomed or nudged while turning
    wrap.style.left = (vv ? vv.offsetLeft : 0) + 'px'; wrap.style.top = (vv ? vv.offsetTop : 0) + 'px';
    wrap.style.width = w + 'px'; wrap.style.height = h + 'px';
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
  }
  let refits = [];
  function refit() {
    fit();
    refits.forEach(clearTimeout);
    refits = [60, 250, 600, 1200].map((ms) => setTimeout(fit, ms));
    requestAnimationFrame(fit);
  }
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);
  window.addEventListener('pageshow', refit);
  if (window.visualViewport) { visualViewport.addEventListener('resize', refit); visualViewport.addEventListener('scroll', refit); }
  const so = window.screen && window.screen.orientation;   // (the game's own `screen` is the overlay div)
  if (so && so.addEventListener) so.addEventListener('change', refit);
  fit();

  // ------------------------------------------------------------ art as cached images
  const IMG = {};
  const url = (key, make) => IMG[key] || (IMG[key] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(make()));
  const img = (key, make, w, cls = '') => `<img class="${cls}" src="${url(key, make)}" width="${w}" draggable="false" alt="">`;
  const cookieImg = (c, w) => img(`ck:${c.shape}:${c.design || ''}:${c.dough || ''}`,
    () => (c.design ? Art.design(c.design, 120) : Art.cookie(c.shape, { dough: c.dough, size: 120 })), w);

  // ------------------------------------------------------------ cookies and icings
  // Which icing turns which plain cookie into which design.
  const SHAPES4 = ['scallop', 'heart', 'teddy', 'flower'];
  const FIN = ['sprinkle', 'chocDip', 'chocStripe', 'pinkLace'];
  const DECOR = Object.fromEntries(SHAPES4.map((s) => [s, Object.fromEntries(FIN.map((f) => [f, `${f}-${s}`]))]));
  const SHAPE_NAME = { scallop: 'wavy round', heart: 'heart', teddy: 'teddy', flower: 'daisy' };
  const ICING_NAME = { pinkLace: 'pink lace', sprinkle: 'sprinkle party', chocDip: 'chocolate dip', chocStripe: 'chocolate stripe' };
  const des = (shapes, fins) => shapes.flatMap((s) => fins.map((f) => `${f}-${s}`));
  const PTS = { box: 200, deco: 100, plain: 50, waste: -40 };

  // ------------------------------------------------------------ the shift (the whole game)
  // Orders never stop and there's no clock. It opens small: two ovens, hearts and wavy rounds, one icing.
  // Each level opens something new (flagged "New!") until the whole kitchen is in play; after that the
  // ovens get faster and customers less patient. Each box has a patience bar; miss three and the shop closes.
  const ENDLESS = { hearts: 3, first: 2, early: 3, perLevel: 4, speedFrom: 5, open1: 2, shrinkFrom: 3,
    p0: 80, p1: 22, pIced: 12, shrink: 0.95, stagger: 10, p2: 0.2, grow2: 0.04, grow3: 0.07, max3: 0.35, iced0: 0.3, growIced: 0.04 };
  const START = { shapes: ['heart', 'scallop'], icings: ['pinkLace'], ovens: 2 };
  // ...and later levels hand the baker upgrades between the speed-ups, so you get better as it gets harder
  const UNLOCKS = { 2: { shapes: ['teddy'] }, 3: { icings: ['sprinkle'], ovens: 3 }, 4: { shapes: ['flower'] }, 5: { icings: ['chocDip'] }, 6: { icings: ['chocStripe'] },
    7: { scoops: 5 }, 9: { plates: 2 }, 11: { ovenUp: true }, 13: { pipe: 0.45 } };
  const LAST_UNLOCK = 6;   // the kitchen is fully open after this level (quick levels until then)
  function kitchenAt(level) {
    const k = { shapes: [...START.shapes], icings: [...START.icings], ovens: START.ovens, scoops: 3, plates: 1, ovenUp: false, pipe: 0.9 };
    for (let l = 2; l <= level; l++) {
      const u = UNLOCKS[l];
      if (!u) continue;
      if (u.shapes) k.shapes.push(...u.shapes);
      if (u.icings) k.icings.push(...u.icings);
      if (u.ovens) k.ovens = u.ovens;
      if (u.scoops) k.scoops = u.scoops;
      if (u.plates) k.plates = u.plates;
      if (u.ovenUp) k.ovenUp = true;
      if (u.pipe) k.pipe = u.pipe;
    }
    return k;
  }
  // boxes to pack to finish a level: quick levels while the kitchen is still opening up
  const boxesFor = (level) => (level === 1 ? ENDLESS.first : level <= LAST_UNLOCK ? ENDLESS.early : ENDLESS.perLevel);
  // level 1 has two customers at a time, then three
  const openBoxes = (level) => (level === 1 ? ENDLESS.open1 : 3);
  function endlessDay(level) {
    const k = kitchenAt(level), s = Math.max(0, level - ENDLESS.speedFrom);
    return { name: 'Endless', endless: true, level, time: Infinity, orders: Infinity,
      shapes: k.shapes, icings: k.icings, designs: des(k.shapes, k.icings), ovens: k.ovens, scoops: k.scoops, plates: k.plates, pipe: k.pipe,
      // better ovens: bake a fifth faster, and stay in the green a second and a half longer
      bake: Math.max(2.4, 4.4 - 0.2 * s) * (k.ovenUp ? 0.8 : 1), window: Math.max(3.6, 6.5 - 0.3 * s) + (k.ovenUp ? 1.5 : 0) };
  }
  function endlessOrder(level) {
    const k = level - 1, r = Math.random();
    const p3 = Math.max(0, Math.min(ENDLESS.max3, ENDLESS.grow3 * (level - 4))), p2 = level === 1 ? 0 : Math.min(0.55, ENDLESS.p2 + ENDLESS.grow2 * k);
    const need = r < p3 ? 3 : r < p3 + p2 ? 2 : 1;
    const iced = Math.random() < Math.min(0.65, ENDLESS.iced0 + ENDLESS.growIced * k);
    const patience = (ENDLESS.p0 + ENDLESS.p1 * need + (iced ? ENDLESS.pIced : 0)) * Math.pow(ENDLESS.shrink, Math.max(0, level - ENDLESS.shrinkFrom));
    return { need, iced, patience };
  }
  // the guided first order: one pink lace heart, quick ovens, one oven
  function tutorialDay() {
    return { name: 'How to play', tutorial: true, time: Infinity, orders: 1, shapes: ['heart', 'scallop'], icings: ['pinkLace'],
      designs: des(['heart', 'scallop'], ['pinkLace']), ovens: 1, scoops: 3, plates: 1, pipe: 0.9, bake: 2.2, window: 9 };
  }

  // ------------------------------------------------------------ saved progress
  const Save = {
    key: 'cookierush.save',
    data: { stars: {}, best: {} },
    load() { try { Object.assign(this.data, JSON.parse(localStorage.getItem(this.key) || '{}')); } catch (e) { /* keep defaults */ } },
    write() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* private mode */ } },
    // the guided first order shows once (players from before it existed already know the kitchen)
    tutorialDone() { return !!this.data.tutorial || Object.keys(this.data.stars || {}).length > 0 || !!(this.data.endless && this.data.endless.score); },
    markTutorial() { this.data.tutorial = 1; this.write(); },
    endless() { return this.data.endless || { level: 0, score: 0, boxes: 0 }; },
    finishEndless(level, score, boxes) {
      const b = this.endless();
      const best = { level: Math.max(b.level, level), score: Math.max(b.score, score), boxes: Math.max(b.boxes, boxes) };
      const isNew = score > b.score;
      this.data.endless = best;
      this.write();
      return isNew;
    },
  };
  Save.load();

  // ------------------------------------------------------------ layout
  const L = {
    oven: { x: 14, w: 196, ys: [186, 392, 598] },
    shelf: { x: 238, w: 680, ys: [168, 330], plank: 110, cols: 5, step: 136, first: 306 },
    bowl: { x: 232, y: 606, w: 184 },
    tins: { x: 462, y: 566, w: 96, step: 112, rowGap: 96 },
    plate: { x: 958, y: 186, w: 204 },
    bags: { x: 944, y: 318, w: 62, step: 78, rowGap: 88 },
    bin: { x: 1154, y: 610, w: 112 },
    badge: { x: 1040, y: 690, w: 78 },
    boxes: { xs: [262, 492, 722], y: 0, w: 176 },
  };

  // ------------------------------------------------------------ state
  let S = null;
  let raf = 0, lastT = 0;

  function newState(mode) {
    const isE = mode === 'endless';
    const day = isE ? endlessDay(1) : tutorialDay();
    return {
      endless: isE ? { level: 1, packed: 0, inLevel: 0, misses: 0 } : null,
      tutorial: isE ? null : { read: false },
      mode, day,
      time: day.time, elapsed: 0, newUntil: 30,
      playing: false, paused: false, over: false,
      score: { box: 0, deco: 0, plain: 0, waste: 0 },
      bowl: { scoops: 0, mixing: 0 },
      tins: Object.fromEntries(day.shapes.map((s) => [s, 'empty'])),
      ovens: [0, 1, 2].map((i) => ({ on: i < day.ovens, shape: null, t: 0, state: 'empty', warned: false })),
      slots: Array(10).fill(null),
      plates: Array.from({ length: day.plates }, () => ({ c: null, piping: 0, design: null })),
      boxes: [null, null, null], ordersLeft: day.orders,
      held: null,
      tipKey: '', mistakeTipped: false, mistakeShowing: 0,
    };
  }
  const total = () => S.score.box * PTS.box + S.score.deco * PTS.deco + S.score.plain * PTS.plain + S.score.waste * PTS.waste;
  const ordersToGo = () => S.ordersLeft + S.boxes.filter((b) => b && !b.leaving).length;

  // ------------------------------------------------------------ build the kitchen for a day
  const $ = {};
  function el(parent, cls, x, y, html = '', k = null) {
    const d = document.createElement('div');
    d.className = 'el ' + cls;
    d.style.left = x + 'px'; d.style.top = y + 'px';
    d.innerHTML = html;
    if (k) { d.dataset.k = k; d.classList.add('hit'); }
    parent.appendChild(d);
    return d;
  }

  function build() {
    kitchen.innerHTML = '';
    ui.innerHTML = '';
    const day = S.day;

    // ovens
    $.ovens = S.ovens.map((o, i) => {
      const d = el(kitchen, 'oven', L.oven.x, L.oven.ys[i], img('oven', () => Art.oven('empty', 260), L.oven.w), `oven:${i}`);
      const k = L.oven.w / 260;
      const win = el(d, 'win', 0, 0);
      win.style.cssText += `left:${52 * k}px;top:${100 * k}px;width:${156 * k}px;height:${98 * k}px;display:flex;align-items:center;justify-content:center;`;
      const bar = el(d, 'bar', 56, 25);
      bar.style.width = '84px';
      bar.innerHTML = `<div class="zones"></div><div class="needle"></div>`;
      const smoke = el(d, 'smoke', 66, 66);
      if (!o.on) el(d, 'lock', 0, 0, `Opens later`).style.cssText += 'left:6px;top:6px;right:6px;bottom:6px;';
      return { d, win, bar, smoke, zones: bar.firstChild, needle: bar.lastChild };
    });

    // shelves and their slots
    L.shelf.ys.forEach((y) => el(kitchen, 'shelf', L.shelf.x, y, img('shelf', () => Art.shelf(L.shelf.w, []), L.shelf.w)));
    $.slots = S.slots.map((_, i) => {
      const row = Math.floor(i / L.shelf.cols), col = i % L.shelf.cols;
      const cx = L.shelf.first + col * L.shelf.step, plankY = L.shelf.ys[row] + L.shelf.plank;
      const d = el(kitchen, 'slot', cx - 62, plankY - 112, '', `slot:${i}`);
      d.style.width = '124px'; d.style.height = '116px';
      d.style.display = 'flex'; d.style.alignItems = 'flex-end'; d.style.justifyContent = 'center';
      return d;
    });

    // mixing bowl
    const big = day.scoops > 3;
    $.bowlW = big ? 214 : L.bowl.w;
    $.bowl = el(kitchen, 'bowl', L.bowl.x - (big ? 16 : 0), L.bowl.y - (big ? 22 : 0), '', 'bowl');
    $.bowlBadge = el(ui, 'badge ok', L.bowl.x + 150, L.bowl.y - 6, '');
    el(ui, 'tag', L.bowl.x + L.bowl.w / 2, L.bowl.y + 150, 'Mixing bowl').style.pointerEvents = 'none';

    // tins
    $.tins = {};
    day.shapes.forEach((s, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      $.tins[s] = el(kitchen, 'tin', L.tins.x + col * L.tins.step, L.tins.y + row * L.tins.rowGap, '', `tin:${s}`);
    });

    // decorating plate and icing bags
    // one decorating plate, or two side by side once the second plate is earned
    const PL = S.plates.length === 1 ? [{ x: L.plate.x, y: L.plate.y, w: L.plate.w }] : [{ x: 938, y: L.plate.y + 18, w: 162 }, { x: 1104, y: L.plate.y + 18, w: 162 }];
    $.plates = PL.map((p, i) => {
      const d = el(kitchen, 'plate', p.x, p.y, img('plate', () => Art.plate(180), p.w), `plate:${i}`);
      const cs = Math.round(104 * p.w / L.plate.w);
      const pc = el(d, 'pc', (p.w - cs) / 2, -14 * p.w / L.plate.w, '');
      return { d, pc, cs };
    });
    const icings = FIN.filter((f) => day.designs.some((dk) => dk.startsWith(f + '-')));
    $.bags = {};
    icings.forEach((c, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      $.bags[c] = el(kitchen, 'bag', L.bags.x + col * L.bags.step, L.bags.y + row * L.bags.rowGap, img(`bag:${c}`, () => Art.pipingBag(c, 90), L.bags.w), `bag:${c}`);
    });

    // a little "New!" flag on today's new tins and icings, until they're used (or after a while)
    $.newTags = {};
    const flag = (key, node, w) => {
      const t = el(ui, 'new-tag', parseFloat(node.style.left) + w / 2, parseFloat(node.style.top) - 24, 'New!');
      $.newTags[key] = t;
    };
    (day.newShapes || []).forEach((s) => flag(`tin:${s}`, $.tins[s], L.tins.w));
    (day.newIcings || []).forEach((c) => $.bags[c] && flag(`bag:${c}`, $.bags[c], L.bags.w));
    if (day.newBowl) flag('bowl', $.bowl, $.bowlW);
    if (day.newPlate) flag(`plate:${S.plates.length - 1}`, $.plates[S.plates.length - 1].d, 162);

    // waste bin
    $.bin = el(kitchen, 'bin', L.bin.x, L.bin.y, img('bin', () => Art.wasteBin(130), L.bin.w), 'bin');

    // the bear cub baker and his tip bubble
    el(kitchen, 'badge-baker', L.badge.x, L.badge.y, img('baker', () => Bakers.bear(120), L.badge.w));
    $.tip = el(ui, 'bubble', 940, 0, '');
    $.tip.style.top = 'auto'; $.tip.style.bottom = (H - 676) + 'px'; $.tip.style.width = '200px'; $.tip.style.pointerEvents = 'none';
    $.tip.style.display = 'none';

    // order boxes
    $.boxes = [0, 1, 2].map((i) => el(kitchen, 'box', L.boxes.xs[i], L.boxes.y, '', `box:${i}`));
    // endless: a patience bar beside each box, green to red as the customer waits
    $.patience = S.endless ? [0, 1, 2].map((i) => {
      const p = el(ui, 'patience', L.boxes.xs[i] + L.boxes.w + 6, 56, '<div></div>');
      p.style.pointerEvents = 'none';
      return p;
    }) : null;

    // top bar
    $.clock = el(ui, 'pill', 14, 14, '');
    $.clock.style.cssText += 'width:210px;height:62px;font-size:26px;justify-content:center;';
    $.scoreP = el(ui, 'pill', 14, 92, '');
    $.scoreP.style.cssText += 'width:210px;height:56px;font-size:26px;justify-content:center;';
    const pauseB = el(ui, 'btn icon-btn', 1060, 14, pauseIcon());
    pauseB.title = 'Pause';
    pauseB.addEventListener('pointerdown', (e) => { e.stopPropagation(); pause(); });
    musicButtons(ui, 1130, 14);
    $.goal = el(ui, 'pill', 960, 92, '');
    $.goal.style.cssText += 'width:306px;height:64px;font-size:20px;line-height:1.15;justify-content:center;flex-direction:column;';
    if (S.tutorial) {
      $.goal.style.display = 'none';
      const skip = el(ui, 'btn skip', 1060, 92, 'Skip tutorial');
      skip.addEventListener('pointerdown', (e) => { e.stopPropagation(); Sfx.pick(); finishTutorial(true); });
      $.coach = el(ui, 'coach', 0, 0, `<div class="coach-arrow">${arrowIcon()}</div><div class="coach-say"></div>`);
      $.coach.style.pointerEvents = 'none';
      S.coachKey = '';
    }

    renderAll();
  }
  const arrowIcon = () => `<svg width="64" height="74" viewBox="0 0 64 74"><path d="M20 4 H44 V36 H60 L32 70 L4 36 H20 Z" fill="#f6a9b9" stroke="#9a4a32" stroke-width="4" stroke-linejoin="round"/><path d="M27 10 V40" stroke="#fffaf3" stroke-width="4" stroke-linecap="round" opacity=".8"/></svg>`;
  const pauseIcon = () => `<svg width="26" height="26" viewBox="0 0 26 26"><rect x="5" y="4" width="6" height="18" rx="2.5" fill="#9a4a32"/><rect x="15" y="4" width="6" height="18" rx="2.5" fill="#9a4a32"/></svg>`;
  const noteIcon = () => `<svg width="28" height="28" viewBox="0 0 28 28"><path d="M10 20 V6 L22 3 V17" fill="none" stroke="#9a4a32" stroke-width="3" stroke-linejoin="round"/><ellipse cx="7" cy="20.5" rx="4.5" ry="3.6" fill="#e0577a" stroke="#9a4a32" stroke-width="2"/><ellipse cx="19" cy="17.5" rx="4.5" ry="3.6" fill="#e0577a" stroke="#9a4a32" stroke-width="2"/></svg>`;
  const soundIcon = (on) => `<svg width="30" height="28" viewBox="0 0 30 28"><path d="M4 10 H9 L16 4 V24 L9 18 H4Z" fill="#ffd3dc" stroke="#9a4a32" stroke-width="2.5" stroke-linejoin="round"/>${on ? '<path d="M20 9 Q24 14 20 19 M23 6 Q29 14 23 22" fill="none" stroke="#9a4a32" stroke-width="2.5" stroke-linecap="round"/>' : '<path d="M20 10 L27 18 M27 10 L20 18" stroke="#9a4a32" stroke-width="2.5" stroke-linecap="round"/>'}</svg>`;
  function musicButtons(parent, x, y) {
    const m = el(parent, 'btn icon-btn' + (Music.on ? '' : ' off'), x, y, noteIcon());
    m.title = 'Music on/off';
    m.addEventListener('pointerdown', (e) => { e.stopPropagation(); Music.setOn(!Music.on); m.classList.toggle('off', !Music.on); });
    const s = el(parent, 'btn icon-btn' + (Sfx.muted ? ' off' : ''), x + 70, y, soundIcon(!Sfx.muted));
    s.title = 'Sound effects on/off';
    s.addEventListener('pointerdown', (e) => { e.stopPropagation(); Sfx.setMuted(!Sfx.muted); s.classList.toggle('off', Sfx.muted); s.innerHTML = soundIcon(!Sfx.muted); Sfx.pick(); });
  }

  // ------------------------------------------------------------ render
  function renderAll() {
    renderSlots(); renderBowl(); renderTins(); renderPlate(); renderBoxes(); renderOvens(true); renderTop(); renderSelection();
  }
  function renderSlots() {
    S.slots.forEach((c, i) => { $.slots[i].innerHTML = c ? cookieImg(c, 104) : ''; });
  }
  function renderBowl() {
    const level = S.bowl.mixing > 0 ? Math.max(0.4, S.bowl.scoops / S.day.scoops) : S.bowl.scoops / S.day.scoops;
    const lv = Math.round(level * 3) / 3;
    $.bowl.innerHTML = img(`bowl:${lv}`, () => Art.mixingBowl(lv, 180), $.bowlW);
    $.bowl.classList.toggle('wobble', S.bowl.mixing > 0);
    $.bowlBadge.textContent = S.bowl.scoops;
    $.bowlBadge.style.display = S.bowl.scoops > 0 ? 'flex' : 'none';
  }
  function renderTins() {
    for (const s of S.day.shapes) {
      const st = S.tins[s];
      const d = $.tins[s];
      d.innerHTML = st === 'oven' ? img(`tinghost:${s}`, () => Art.tin(s, null, 120), L.tins.w, 'faded') : img(`tin:${s}:${st}`, () => Art.tin(s, st === 'raw' ? 'raw' : null, 120), L.tins.w);
      d.style.opacity = st === 'oven' ? 0.3 : 1;
    }
  }
  function renderPlate() {
    S.plates.forEach((p, i) => {
      const v = $.plates[i];
      v.pc.innerHTML = p.c ? cookieImg(p.c, v.cs) : '';
      v.d.classList.toggle('wobble', p.piping > 0);
    });
    for (const [c, d] of Object.entries($.bags)) {
      const ok = S.plates.some((p) => p.c && !p.c.design && p.piping <= 0 && S.day.designs.includes((DECOR[p.c.shape] || {})[c]));
      d.classList.toggle('glow', ok);
    }
  }
  function renderBoxes() {
    S.boxes.forEach((b, i) => {
      const d = $.boxes[i];
      if (!b) { d.innerHTML = ''; return; }
      if (d.dataset.v === b.id + ':' + b.have) return;
      d.dataset.v = b.id + ':' + b.have;
      d.innerHTML = img(`box:${b.want.shape}:${b.want.design || ''}:${b.have}:${b.need}`, () => Art.orderBox(b.want, b.have, b.need, 190), L.boxes.w);
      d.setAttribute('role', 'img');
      d.setAttribute('aria-label', `Order box: ${b.need} ${b.want.design ? Art.DESIGNS[b.want.design].name.toLowerCase() + ' ' + SHAPE_NAME[b.want.shape] : 'plain ' + SHAPE_NAME[b.want.shape]}, ${b.have} packed`);
    });
  }
  function renderOvens(force) {
    S.ovens.forEach((o, i) => {
      const v = $.ovens[i];
      const day = S.day;
      const total = day.bake + day.window * 1.35;
      const key = o.state === 'empty' ? 'e' : o.state + ':' + o.shape;
      if (force || v.key !== key) {
        v.key = key;
        const base = v.d.querySelector('img');
        base.src = o.state === 'empty' ? url('oven', () => Art.oven('empty', 260)) : url(`oven:${o.state === 'burnt' ? 'burnt' : 'lit'}`, () => Art.oven(o.state === 'burnt' ? 'burntlit' : 'lit', 260));
        if (o.state === 'empty') v.win.innerHTML = '';
        else {
          v.win.innerHTML = `<div style="position:relative;width:70px;height:70px">` +
            ['raw', 'vanilla', 'burnt'].map((dg) => `<div class="ck-${dg}" style="position:absolute;inset:0">${cookieImg({ shape: o.shape, dough: dg }, 70)}</div>`).join('') + `</div>`;
        }
        v.zones.style.background = `linear-gradient(90deg, #ffd98a 0 ${(day.bake / total) * 100}%, #7fd6b4 ${(day.bake / total) * 100}% ${((day.bake + day.window) / total) * 100}%, #f2667c ${((day.bake + day.window) / total) * 100}%)`;
        v.smoke.innerHTML = o.state === 'burnt' ? `<svg width="64" height="40" viewBox="0 0 64 40">${[14, 32, 50].map((x) => `<path d="M${x} 38 c-6 -5 6 -9 0 -14 c-6 -5 6 -9 0 -14" fill="none" stroke="#8d8385" stroke-width="3.4" stroke-linecap="round" opacity=".8"/>`).join('')}</svg>` : '';
      }
      v.bar.style.visibility = o.state === 'empty' ? 'hidden' : 'visible';
      if (o.state !== 'empty') {
        const t = Math.min(o.t, total);
        v.needle.style.left = (t / total) * 100 + '%';
        const wins = v.win.firstChild;
        if (wins) {
          const baked = Math.max(0, Math.min(1, (o.t - day.bake * 0.3) / (day.bake * 0.7)));
          const burnt = Math.max(0, Math.min(1, (o.t - day.bake - day.window * 0.45) / (day.window * 0.55)));
          wins.children[1].style.opacity = baked;
          wins.children[2].style.opacity = burnt;
        }
      }
      v.d.classList.toggle('glow', o.state === 'baked');
      v.d.classList.toggle('wobble', o.state === 'baking' && o.t > day.bake + day.window * 0.6);
    });
  }
  function renderTop() {
    if (S.endless) { renderTopEndless(); return; }
    $.clock.innerHTML = `<span>How to play</span>`;
    $.clock.style.color = '';
    $.scoreP.textContent = `${total()} points`;
  }
  function renderTopEndless() {
    const E = S.endless, best = Save.endless();
    $.clock.innerHTML = `${HOUSE_ICONS.svg('endless')}<span>Level ${E.level}</span>`;
    $.clock.style.color = '';
    $.scoreP.textContent = `${total()} points`;
    const hearts = [...Array(ENDLESS.hearts)].map((_, i) => `<span class="e-heart" style="opacity:${i < ENDLESS.hearts - E.misses ? 1 : 0.22}">${HOUSE_ICONS.svg('heart')}</span>`).join('');
    const toNext = boxesFor(E.level) - E.inLevel;
    $.goal.innerHTML = `<div><span class="hi-stars">${hearts}</span>&nbsp;${toNext} box${toNext === 1 ? '' : 'es'} to level ${E.level + 1}</div><div style="color:#9a7263">${best.score ? `Best: level ${best.level}, ${best.score} points` : 'Miss 3 boxes and it ends'}</div>`;
  }
  function renderPatience() {
    if (!$.patience) return;
    S.boxes.forEach((b, i) => {
      const p = $.patience[i];
      if (!b || b.leaving) { p.style.visibility = 'hidden'; return; }
      p.style.visibility = 'visible';
      const left = Math.max(0, 1 - b.wait / b.patience);
      const bar = p.firstChild;
      bar.style.height = (left * 100).toFixed(1) + '%';
      bar.style.background = left > 0.5 ? '#7fd6b4' : left > 0.25 ? '#ffd98a' : '#f2667c';
      p.classList.toggle('low', left <= 0.25);
    });
  }
  // endless: the bakery gets busier. While the kitchen is still opening up, each level brings something new.
  function levelUp() {
    const E = S.endless;
    E.level++;
    E.inLevel = 0;
    const next = endlessDay(E.level), u = UNLOCKS[E.level];
    Object.assign(S.day, { bake: next.bake, window: next.window, level: E.level });
    setTimeout(() => {
      if (!S || S.over) return;
      if (u) {
        Object.assign(S.day, { shapes: next.shapes, icings: next.icings, designs: next.designs, ovens: next.ovens, scoops: next.scoops, pipe: next.pipe,
          newShapes: u.shapes || [], newIcings: u.icings || [], newBowl: !!u.scoops, newPlate: !!u.plates });
        while (S.plates.length < next.plates) S.plates.push({ c: null, piping: 0, design: null });
        next.shapes.forEach((s) => { if (!(s in S.tins)) S.tins[s] = 'empty'; });
        S.ovens.forEach((o, i) => { o.on = i < next.ovens; });
        S.held = null; press = null; hideGhost();
        build();
        S.newUntil = S.elapsed + 30;
        S.tipKey = ''; S.mistakeShowing = 0; hideTip();
        toast(`Level ${E.level}! ${u.shapes || u.icings ? 'New' : 'Upgrade'}: ${unlockText(u)}`);
      } else toast(`Level ${E.level}! Faster ovens, busier customers`);
      Sfx.win();
      fillBoxes();   // (level 2 opens the third box)
      renderOvens(true); renderTop();
    }, 600);
  }
  function unlockText(u) {
    const bits = [...(u.shapes || []).map((s) => `${SHAPE_NAME[s]} cookies`), ...(u.icings || []).map((c) => `${ICING_NAME[c]} icing`)];
    if (u.ovens) bits.push('a third oven');
    if (u.scoops) bits.push(`a big bowl (${u.scoops} scoops)`);
    if (u.plates) bits.push('a second icing plate');
    if (u.ovenUp) bits.push('better ovens, longer in the green');
    if (u.pipe) bits.push('quick icing');
    return bits.join(' and ');
  }
  // endless: a customer gave up waiting
  function missBox(i) {
    const b = S.boxes[i];
    b.leaving = true;
    S.endless.misses++;
    Sfx.nope();
    anim($.boxes[i], 'shake');
    const [x, y] = centerOf($.boxes[i]);
    floatText(x, y + 30, 'Missed!', '#e0577a');
    mistakeTip('Boxes with a red bar are nearly out of patience: pack those first.');
    renderTop(); renderPatience();
    setTimeout(() => {
      if (!S || S.over) return;
      $.boxes[i].classList.add('leave');
      setTimeout(() => {
        if (!S || S.over) return;
        $.boxes[i].classList.remove('leave');
        S.boxes[i] = null;
        fillBoxes();
        renderTop();
      }, 700);
    }, 300);
    if (S.endless.misses >= ENDLESS.hearts) setTimeout(() => S && !S.over && endDay(), 900);
  }
  function renderSelection() {
    document.querySelectorAll('.sel').forEach((n) => n.classList.remove('sel'));
    const h = S.held;
    if (!h) return;
    const n = h.type === 'tin' ? $.tins[h.shape] : h.from === 'plate' ? $.plates[h.p].d : $.slots[h.i];
    if (n) n.classList.add('sel');
  }

  // ------------------------------------------------------------ tips from the baker
  // Each hint is shown once ever (saved), then the bear stays quiet.
  const Tips = {
    data: (() => { try { return JSON.parse(localStorage.getItem('cookierush.tips')) || {}; } catch (e) { return {}; } })(),
    seen(k) { return k === 'busy' || !!this.data[k]; },
    mark(k) { this.data[k] = 1; try { localStorage.setItem('cookierush.tips', JSON.stringify(this.data)); } catch (e) { /* private mode */ } },
  };
  function tip() {
    if (S.tutorial) { coach(); return; }
    const d = S.day;
    const o = S.ovens.filter((v) => v.on);
    const anyRaw = d.shapes.some((s) => S.tins[s] === 'raw');
    const cookies = S.slots.filter(Boolean);
    let t;
    if (S.held && S.held.type === 'tin') t = ['tin2', 'Drop it on an empty oven.'];
    else if (S.held) t = ['cookie2', 'Drop it on a box, the plate or the bin.'];
    else if (S.boxes.some((b) => b && !b.leaving && b.patience && b.wait > b.patience * 0.5)) t = ['patience', 'The bar beside a box is its patience: pack it before it runs out!'];
    else if (o.some((v) => v.state === 'baking' && v.t > d.bake + d.window * 0.55)) t = ['burn', 'Quick, a batch is about to burn!'];
    else if (o.some((v) => v.state === 'baked')) t = ['baked', 'Ding! Tap the glowing oven to take them out.'];
    else if (o.some((v) => v.state === 'burnt')) t = ['burnt', 'Oh no! Tap the smoky oven to clear it.'];
    else if (S.plates.some((p) => p.c && !p.c.design && p.piping <= 0) && Object.keys($.bags).length) t = ['ice', 'Tap a glowing icing bag to decorate.'];
    else if (S.plates.some((p) => p.c && p.c.design && p.piping <= 0)) t = ['plateBox', 'Pretty! Tap it to send it to its box.'];
    else if (cookies.some((c) => S.boxes.some((b) => b && !b.leaving && b.want.shape === c.shape && (b.want.design || null) === (c.design || null)))) t = ['pack2', 'Tap a cookie to send it to its box.'];
    else if (anyRaw && o.some((v) => v.state === 'empty')) t = ['toOven2', 'Tap a dough tin to pop it in the oven.'];
    else if (S.bowl.scoops > 0 && d.shapes.some((s) => S.tins[s] === 'empty')) t = ['fill', 'Tap a tin that matches a box to fill it.'];
    else if (S.bowl.scoops === 0 && S.bowl.mixing <= 0) t = ['mix', 'Tap the bowl to mix more dough. You can top it up any time.'];
    else if (cookies.some((c) => !c.design) && S.boxes.some((b) => b && b.want.design)) t = ['plate2', 'Tap a plain cookie to put it on the plate, then tap an icing.'];
    else if (cookies.length) t = ['pack2', 'Tap a cookie to send it to its box.'];
    else t = ['busy', ''];
    if (t[0] === S.tipKey) return;
    S.tipKey = t[0];
    if (S.mistakeShowing > 0) return; // let a mistake tip finish first
    if (Tips.seen(t[0])) { hideTip(); return; }
    Tips.mark(t[0]);
    sayTip(t[1]);
  }
  function sayTip(text) {
    $.tip.textContent = text;
    $.tip.style.display = '';
    $.tip.classList.remove('pop'); void $.tip.offsetWidth; $.tip.classList.add('pop');
  }
  function hideTip() { $.tip.style.display = 'none'; }
  // after a mistake the bear helps out, at most once a day
  function mistakeTip(text) {
    if (!S || S.mistakeTipped || S.tutorial) return;
    S.mistakeTipped = true;
    S.mistakeShowing = 5;
    sayTip(text);
  }

  // ------------------------------------------------------------ effects
  function floatText(x, y, text, color = '#9a4a32') {
    const d = el(ui, 'float', x, y, text);
    d.style.color = color;
    d.style.transform = 'translateX(-50%)';
    d.style.pointerEvents = 'none';
    setTimeout(() => d.remove(), 1200);
  }
  function centerOf(node) {
    const r = node.getBoundingClientRect(), s = stage.getBoundingClientRect();
    return [(r.left + r.width / 2 - s.left) / scale, (r.top + r.height / 2 - s.top) / scale];
  }
  function toast(msg) {
    ui.querySelectorAll('.toast').forEach((n) => n.remove());
    const d = document.createElement('div');
    d.className = 'toast';
    d.textContent = msg;
    ui.appendChild(d);
    setTimeout(() => d.remove(), 2100);
  }
  function anim(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
    setTimeout(() => node.classList.remove(cls), 450);
  }

  // ------------------------------------------------------------ orders
  let boxId = 0;
  function newOrder() {
    const d = S.day;
    if (S.tutorial) return { id: ++boxId, want: { shape: 'heart', design: 'pinkLace-heart' }, need: 1, have: 0, patience: 0, wait: 0 };
    const { need, iced, patience } = endlessOrder(S.endless.level);
    const taken = S.boxes.filter(Boolean).map((b) => b.want.shape + (b.want.design || ''));
    for (let tries = 0; tries < 12; tries++) {
      const shape = d.shapes[Math.floor(Math.random() * d.shapes.length)];
      const options = Object.values(DECOR[shape]).filter((k) => d.designs.includes(k));
      const design = iced && options.length ? options[Math.floor(Math.random() * options.length)] : null;
      const key = shape + (design || '');
      if (taken.includes(key) && tries < 11) continue;
      return { id: ++boxId, want: { shape, design }, need, have: 0, patience, wait: 0 };
    }
  }
  function fillBoxes() {
    S.boxes.forEach((b, i) => {
      if (!b && S.ordersLeft > 0 && (!S.endless || i < openBoxes(S.endless.level))) {
        S.ordersLeft--;
        S.boxes[i] = newOrder();
        $.boxes[i].dataset.v = '';
        anim($.boxes[i], 'enter');
      }
    });
    renderBoxes();
  }

  // ------------------------------------------------------------ actions
  function mix() {
    if (S.bowl.mixing > 0) return;
    // top the bowl back up to full, whatever's left in it
    if (S.bowl.scoops >= S.day.scoops) { Sfx.nope(); toast('The bowl is full: tap a tin to use the dough'); anim($.bowl, 'shake'); return; }
    S.bowl.mixing = 1.3;
    Sfx.whisk();
    renderBowl();
  }
  function fillTin(s) {
    if (S.bowl.scoops <= 0) {
      Sfx.nope(); anim($.bowl, 'shake');
      toast(S.bowl.mixing > 0 ? 'Mixing… nearly ready!' : 'Mix some dough first: tap the bowl');
      return false;
    }
    S.bowl.scoops--;
    S.tins[s] = 'raw';
    Sfx.squish();
    anim($.tins[s], 'pop');
    renderBowl(); renderTins();
    return true;
  }
  function bake(i, shape) {
    const o = S.ovens[i];
    Object.assign(o, { shape, t: 0, state: 'baking', warned: false });
    S.tins[shape] = 'empty'; // the tin comes straight back, ready to fill again
    Sfx.ovenIn();
    renderOvens(); renderTins();
  }
  function takeOut(i) {
    const o = S.ovens[i];
    if (o.state === 'baked') {
      const slot = S.slots.indexOf(null);
      if (slot < 0) { Sfx.nope(); toast('The shelves are full! Pack or bin some cookies'); anim($.ovens[i].d, 'shake'); return; }
      S.slots[slot] = { shape: o.shape };
      anim($.slots[slot], 'pop');
      Sfx.drop();
    } else if (o.state === 'burnt') {
      S.score.waste++;
      mistakeTip('Burnt! Take cookies out while the needle is in the green.');
      const [x, y] = centerOf($.bin);
      floatText(x, y - 60, `${PTS.waste}`, '#e0577a');
      anim($.bin, 'pop');
      Sfx.trash();
    } else return;
    Object.assign(o, { shape: null, t: 0, state: 'empty' });
    renderOvens(); renderTins(); renderSlots(); renderTop();
  }
  function decorate(c) {
    const plain = S.plates.map((p, i) => i).filter((i) => S.plates[i].c && !S.plates[i].c.design && S.plates[i].piping <= 0);
    if (!plain.length) {
      if (S.plates.some((p) => p.piping > 0)) return;
      Sfx.nope(); anim($.bags[c], 'shake');
      if (S.plates.some((p) => p.c)) toast('That one is already decorated!');
      else { toast('Tap a plain cookie to put it on the plate first'); $.plates.forEach((v) => anim(v.d, 'shake')); }
      return;
    }
    const fits = plain.filter((i) => S.day.designs.includes((DECOR[S.plates[i].c.shape] || {})[c]));
    if (!fits.length) {
      Sfx.nope(); anim($.bags[c], 'shake');
      toast(`That icing isn't for a ${SHAPE_NAME[S.plates[plain[0]].c.shape]} cookie`);
      return;
    }
    // two plates that both fit: ice the one whose cookie a box is waiting for
    const wanted = (i) => S.boxes.some((b) => b && !b.leaving && b.want.design === DECOR[S.plates[i].c.shape][c]);
    const p = S.plates[fits.find(wanted) ?? fits[0]];
    p.piping = S.day.pipe;
    p.design = DECOR[p.c.shape][c];
    Sfx.pipe();
    renderPlate();
  }
  function takeCookie(h) {
    if (h.from === 'plate') { const p = S.plates[h.p], c = p.c; p.c = null; renderPlate(); return c; }
    const c = S.slots[h.i]; S.slots[h.i] = null; renderSlots(); return c;
  }
  function peekCookie(h) { return h.from === 'plate' ? S.plates[h.p].c : S.slots[h.i]; }

  // can the held thing go to target k?
  function canDrop(h, k) {
    const [t, a] = k.split(':');
    if (h.type === 'tin') return t === 'oven' && S.ovens[+a].on && S.ovens[+a].state === 'empty';
    if (t === 'box') return !!S.boxes[+a] && !S.boxes[+a].leaving;
    if (t === 'bin') return true;
    if (t === 'plate') return h.from !== 'plate' && !!S.plates[+a] && !S.plates[+a].c && Object.keys($.bags).length > 0;
    if (t === 'slot') return !S.slots[+a] && !(h.from === 'slot' && h.i === +a);
    return false;
  }
  function drop(h, k) {
    const [t, a] = k.split(':');
    if (h.type === 'tin') { bake(+a, h.shape); return true; }
    const c = peekCookie(h);
    if (!c) return false;
    if (t === 'box') {
      const b = S.boxes[+a];
      if (b.want.shape !== c.shape || (b.want.design || null) !== (c.design || null)) {
        Sfx.nope(); anim($.boxes[+a], 'shake');
        toast(b.want.design ? `This box wants a ${Art.DESIGNS[b.want.design].name.toLowerCase()} ${SHAPE_NAME[b.want.shape]}` : `This box wants a plain ${SHAPE_NAME[b.want.shape]}`);
        mistakeTip('Match the cookie to the picture on the box.');
        return false;
      }
      takeCookie(h);
      b.have++;
      if (c.design) S.score.deco++; else S.score.plain++;
      const [x, y] = centerOf($.boxes[+a]);
      floatText(x, y + 30, `+${c.design ? PTS.deco : PTS.plain}`, '#3cae80');
      Sfx.pack(b.have);
      renderBoxes();
      if (b.have >= b.need) {
        b.leaving = true;
        S.score.box++;
        if (S.endless) { S.endless.packed++; if (++S.endless.inLevel >= boxesFor(S.endless.level)) levelUp(); }
        setTimeout(() => {
          floatText(x, y - 20, `+${PTS.box} box!`, '#e0577a');
          Sfx.boxDone();
          $.boxes[+a].classList.add('leave');
        }, 250);
        setTimeout(() => {
          if (!S || S.over) return;
          $.boxes[+a].classList.remove('leave');
          S.boxes[+a] = null;
          fillBoxes();
          renderTop();
          if (S.tutorial) finishTutorial(false);
        }, 1000);
      }
      renderTop();
      return true;
    }
    if (t === 'bin') {
      takeCookie(h);
      S.score.waste++;
      const [x, y] = centerOf($.bin);
      floatText(x, y - 60, `${PTS.waste}`, '#e0577a');
      anim($.bin, 'pop');
      Sfx.trash();
      renderTop();
      return true;
    }
    if (t === 'plate') { S.plates[+a].c = takeCookie(h); Sfx.drop(); anim($.plates[+a].d, 'pop'); renderPlate(); return true; }
    if (t === 'slot') { S.slots[+a] = takeCookie(h); Sfx.drop(); renderSlots(); return true; }
    return false;
  }

  // ------------------------------------------------------------ tap-to-send
  // One tap does the obvious next thing: a dough tin goes to a free oven, a cookie goes to the
  // first box that wants it (or, if it's plain and wants icing, to the plate). Drag still works.
  function fly(html, fromNode, toNode) {
    const [x0, y0] = centerOf(fromNode), [x1, y1] = centerOf(toNode);
    const d = el(ui, 'fly', x0, y0, html);
    d.style.transform = 'translate(-50%, -50%)';
    requestAnimationFrame(() => requestAnimationFrame(() => { d.style.transform = `translate(calc(-50% + ${x1 - x0}px), calc(-50% + ${y1 - y0}px)) scale(.7)`; d.style.opacity = '.2'; }));
    setTimeout(() => d.remove(), 420);
  }
  function autoSend(h) {
    if (h.type === 'tin') {
      const i = S.ovens.findIndex((o) => o.on && o.state === 'empty');
      if (i < 0) { Sfx.nope(); anim($.tins[h.shape], 'shake'); toast('All the ovens are busy'); return; }
      fly(img(`tin:${h.shape}:raw`, () => Art.tin(h.shape, 'raw', 120), 90), $.tins[h.shape], $.ovens[i].d);
      drop(h, `oven:${i}`);
      return;
    }
    const c = peekCookie(h);
    if (!c) return;
    const src = h.from === 'plate' ? $.plates[h.p].d : $.slots[h.i];
    const bi = S.boxes.findIndex((b) => b && !b.leaving && b.want.shape === c.shape && (b.want.design || null) === (c.design || null));
    if (bi >= 0) { fly(cookieImg(c, 90), src, $.boxes[bi]); drop(h, `box:${bi}`); return; }
    const icable = !c.design && Object.keys($.bags).length && S.day.designs.some((k) => k.endsWith('-' + c.shape));
    const fp = S.plates.findIndex((p) => !p.c);
    if (h.from === 'slot' && icable && fp >= 0) { fly(cookieImg(c, 90), src, $.plates[fp].d); drop(h, `plate:${fp}`); return; }
    // nothing wants the plate cookie yet: it goes back on the shelf
    const free = h.from === 'plate' ? S.slots.indexOf(null) : -1;
    if (free >= 0) { fly(cookieImg(c, 90), src, $.slots[free]); drop(h, `slot:${free}`); return; }
    Sfx.nope(); anim(src, 'shake');
  }

  // ------------------------------------------------------------ input: tap, or drag, mouse and touch
  let press = null;
  // what's under a point: ask the browser, and if that misses, check every target's live position
  function keyAt(x, y) {
    const n = document.elementFromPoint(x, y);
    const k = n && n.closest && n.closest('[data-k]');
    if (k) return k.dataset.k;
    if (n && n.closest && n.closest('#screen > *')) return null;   // an overlay screen is on top
    for (const d of stage.querySelectorAll('[data-k]')) {
      const r = d.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return d.dataset.k;
    }
    return null;
  }
  // a tap: the element the browser says was touched comes first
  function keyOf(e) {
    const t = e.target && e.target.closest && e.target.closest('[data-k]');
    return t && stage.contains(t) ? t.dataset.k : keyAt(e.clientX, e.clientY);
  }
  function showGhost(html, x, y) {
    ghost.innerHTML = html;
    ghost.style.display = 'block';
    moveGhost(x, y);
  }
  function moveGhost(x, y) {
    const s = stage.getBoundingClientRect();
    const gx = (x - s.left) / scale, gy = (y - s.top) / scale;
    ghost.style.transform = `translate(${gx - ghost.offsetWidth / 2}px, ${gy - ghost.offsetHeight / 2}px) rotate(-6deg)`;
  }
  function hideGhost() { ghost.style.display = 'none'; ghost.innerHTML = ''; }

  stage.addEventListener('pointerdown', (e) => {
    if (!S || !S.playing || S.paused || S.over) return;
    const k = keyOf(e);
    Sfx.wake();
    // the guided order: only the thing the arrow points at does anything
    if (S.tutorial) {
      const want = coachStep()[1];
      if (!want || k !== want) { if ($.coach) anim($.coach, 'nudge'); return; }
      if (want === 'box:0') { S.tutorial.read = true; Sfx.pick(); coach(); return; }
    }
    // something already picked up: try to put it here
    if (S.held) {
      const h = S.held;
      if (k && canDrop(h, k)) { S.held = null; drop(h, k); renderSelection(); tip(); return; }
      const same = k && ((h.type === 'tin' && k === `tin:${h.shape}`) || (h.from === 'plate' && k === `plate:${h.p}`) || (h.from === 'slot' && k === `slot:${h.i}`));
      S.held = null;
      renderSelection();
      if (same) return;
      if (k && (k.startsWith('box') || k.startsWith('oven'))) { Sfx.nope(); anim(document.querySelector(`[data-k="${k}"]`), 'shake'); return; }
    }
    if (!k) return;
    unflag(k);
    const [t, a] = k.split(':');
    if (t === 'bowl') mix();
    else if (t === 'tin') {
      // one tap fills the tin and, if an oven is free, pops it straight in
      if (S.tins[a] === 'empty') { if (fillTin(a) && S.ovens.some((o) => o.on && o.state === 'empty')) autoSend({ type: 'tin', shape: a }); }
      else if (S.tins[a] === 'raw') pick({ type: 'tin', shape: a }, e, img(`tin:${a}:raw`, () => Art.tin(a, 'raw', 120), 90));
    } else if (t === 'oven') takeOut(+a);
    else if (t === 'slot' && S.slots[+a]) pick({ type: 'cookie', from: 'slot', i: +a }, e, cookieImg(S.slots[+a], 110));
    else if (t === 'plate' && S.plates[+a] && S.plates[+a].c && S.plates[+a].piping <= 0) pick({ type: 'cookie', from: 'plate', p: +a }, e, cookieImg(S.plates[+a].c, 110));
    else if (t === 'bag') decorate(a);
    tip();
  });
  function unflag(k) {
    const t = $.newTags && $.newTags[k];
    if (!t) return;
    t.classList.add('bye');
    setTimeout(() => t.remove(), 400);
    delete $.newTags[k];
  }
  function pick(h, e, html) {
    S.held = h;
    Sfx.pick();
    press = { x: e.clientX, y: e.clientY, html, drag: false, id: e.pointerId, from: e.target };
    renderSelection();
  }
  window.addEventListener('pointermove', (e) => {
    if (!press || !S || !S.held) return;
    if (!press.drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) {
      press.drag = true;
      showGhost(press.html, e.clientX, e.clientY);
    }
    if (press.drag) moveGhost(e.clientX, e.clientY);
  });
  window.addEventListener('pointerup', (e) => {
    if (!press) return;
    const p = press;
    press = null;
    if (!S || !S.held) { hideGhost(); return; }
    if (!p.drag) { hideGhost(); const h = S.held; S.held = null; autoSend(h); renderSelection(); tip(); return; }
    hideGhost();
    const k = keyAt(e.clientX, e.clientY);
    const h = S.held;
    S.held = null;
    if (k && canDrop(h, k)) drop(h, k);
    else if (k && (k.startsWith('box') || k.startsWith('oven'))) { Sfx.nope(); anim(document.querySelector(`[data-k="${k}"]`), 'shake'); }
    renderSelection();
    tip();
  });
  // a turned phone (or a system gesture) cancels the touch: drop whatever was picked up, so nothing stays stuck
  const letGo = () => { press = null; hideGhost(); if (S && S.held) { S.held = null; renderSelection(); } };
  window.addEventListener('pointercancel', letGo);
  // the same when the game loses the screen mid-drag (a call, the app switcher) and the finger lift never arrives
  window.addEventListener('blur', () => { if (press && press.drag) letGo(); });

  // ------------------------------------------------------------ the clock
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - lastT) / 1000 || 0);
    lastT = now;
    if (!S || !S.playing || S.paused || S.over) return;
    update(dt);
  }
  function update(dt) {
    const d = S.day;
    S.elapsed += dt;
    // mixing
    if (S.bowl.mixing > 0) {
      S.bowl.mixing -= dt;
      if (S.bowl.mixing <= 0) { S.bowl.mixing = 0; S.bowl.scoops = S.day.scoops; Sfx.drop(); anim($.bowl, 'pop'); renderBowl(); }
    }
    // a mistake tip shows for a few seconds, then the bear goes quiet again
    if (S.mistakeShowing > 0) {
      S.mistakeShowing -= dt;
      if (S.mistakeShowing <= 0) { S.mistakeShowing = 0; hideTip(); }
    }
    // icing
    S.plates.forEach((p, i) => {
      if (p.piping <= 0) return;
      p.piping -= dt;
      if (p.piping <= 0) {
        p.piping = 0;
        p.c = { shape: p.c.shape, design: p.design };
        Sfx.sparkle();
        anim($.plates[i].d, 'pop');
        renderPlate();
      }
    });
    // ovens
    S.ovens.forEach((o, i) => {
      if (o.state !== 'baking' && o.state !== 'baked') return;
      o.t += dt;
      if (o.state === 'baking' && o.t >= d.bake) { o.state = 'baked'; Sfx.ding(); }
      if (o.state === 'baked' && !o.warned && o.t >= d.bake + d.window * 0.6) { o.warned = true; Sfx.sizzle(); }
      if (o.t >= d.bake + d.window) { o.state = 'burnt'; Sfx.trash(); anim($.ovens[i].d, 'shake'); }
    });
    renderOvens();
    // endless: customers wait, then give up
    if (S.endless) {
      S.boxes.forEach((b, i) => {
        if (!b || b.leaving) return;
        b.wait += dt;
        if (b.wait >= b.patience && S.endless.misses < ENDLESS.hearts) missBox(i);
      });
      renderPatience();
    }
    if (S.elapsed > S.newUntil) Object.keys($.newTags).forEach(unflag);
    tip();
  }
  requestAnimationFrame(loop);

  // ------------------------------------------------------------ screens
  // overlay buttons are plain divs: mark them so the house kit gives a soft tap to any that make no sound
  function showScreen(html) { screen.innerHTML = html; screen.style.display = 'block'; screen.querySelectorAll('.btn, .mode').forEach((b) => b.setAttribute('data-tap', '')); }
  function hideScreen() { screen.style.display = 'none'; screen.innerHTML = ''; }

  // ------------------------------------------------------------ the guided first order
  // What to tap next, worked out from the kitchen (so it can't get out of step): [key, target, words].
  function coachStep() {
    const o = S.ovens[0], slot = S.slots.findIndex(Boolean);
    if (S.score.box) return ['done', null, 'Order packed!'];
    if (!S.tutorial.read) return ['order', 'box:0', 'A customer wants a pink lace heart. Tap their box.'];
    const pl = S.plates[0];
    if (pl.c && pl.c.design && pl.piping <= 0) return ['pack', 'plate:0', 'Pretty! Tap it to pack the box.'];
    if (pl.piping > 0) return ['piping', null, 'Icing…'];
    if (pl.c) return ['ice', 'bag:pinkLace', 'Tap the pink lace icing.'];
    if (slot >= 0) return ['plate', `slot:${slot}`, 'Tap the cookie to put it on the plate.'];
    if (o.state === 'baked') return ['take', 'oven:0', 'Ding! Tap the oven while the needle is in the green.'];
    if (o.state === 'burnt') return ['burnt', 'oven:0', 'Burnt! Tap the oven to clear it.'];
    if (o.state === 'baking') return ['wait', null, 'Baking…'];
    if (S.tins.heart === 'raw') return ['bake', 'tin:heart', 'Tap the tin to bake it.'];
    if (S.bowl.scoops > 0) return ['fill', 'tin:heart', 'It wants a heart: tap the heart tin to bake one.'];
    if (S.bowl.mixing > 0) return ['mixing', null, 'Mixing…'];
    return ['mix', 'bowl', 'Tap the bowl to mix some dough.'];
  }
  // the arrow sits over its target (under it, for things along the top), with the words beside it
  function coach() {
    if (!$.coach) return;
    const [key, target, words] = coachStep();
    const at = target || ({ wait: 'oven:0', piping: 'plate:0', mixing: 'bowl' })[key];
    const sig = key + ':' + at;
    if (sig === S.coachKey) return;
    S.coachKey = sig;
    const c = $.coach, say = c.querySelector('.coach-say'), arrow = c.querySelector('.coach-arrow');
    say.textContent = words;
    arrow.style.visibility = target ? 'visible' : 'hidden';
    const n = at && document.querySelector(`[data-k="${at}"]`);
    if (!n) { c.style.display = 'none'; return; }
    c.style.display = '';
    // from the layout, not the screen, so a box still dropping in (or a turned phone) can't throw it off
    const x = n.offsetLeft + n.offsetWidth / 2, top = n.offsetTop, bottom = n.offsetTop + (n.offsetHeight || n.offsetWidth);   // (a picture not decoded yet has no height)
    const below = top < 220;
    c.classList.toggle('below', below);
    c.style.left = Math.max(190, Math.min(W - 190, x)) + 'px';
    arrow.style.marginLeft = (x - Math.max(190, Math.min(W - 190, x))) + 'px';
    c.style.top = (below ? bottom - 6 : top + 6) + 'px';
    anim(c, 'pop');
  }
  function finishTutorial(skipped) {
    if (!S || !S.tutorial || S.over) return;
    S.over = true; S.held = null; press = null; hideGhost();
    if (skipped) { Save.markTutorial(); startEndless(); return; }
    Save.markTutorial();
    ['mix', 'fill', 'toOven2', 'tin2', 'baked', 'plate2', 'ice', 'plateBox', 'pack2', 'cookie2'].forEach((k) => Tips.mark(k));
    Sfx.win();
    const rule = (pic, text) => `<div class="rule"><div class="pic">${pic}</div><div>${text}</div></div>`;
    const bar = `<svg width="22" height="58" viewBox="0 0 22 58"><rect x="2" y="2" width="18" height="54" rx="9" fill="#fffaf3" stroke="#9a4a32" stroke-width="3"/><rect x="6" y="24" width="10" height="28" rx="5" fill="#ffd98a"/></svg>`;
    showScreen(`<div class="veil"><div class="panel" style="width:640px">
      <h2>You're hired!</h2>
      <p style="color:#9a4a32;margin-bottom:6px">Now the orders keep coming.</p>
      <div class="rules">
        ${rule(bar, 'Pack each box before the bar beside it runs out.')}
        ${rule(`<span class="hi-stars">${HOUSE_ICONS.svg('heart').repeat(3)}</span>`, 'Miss 3 boxes and the shop closes.')}
        ${rule(`<span class="new-pill">New!</span>`, 'New cookies, icings and an oven open as you go.')}
      </div>
      <div class="row"><div class="btn pink" id="go" style="padding:10px 44px">Start baking</div></div>
    </div></div>`);
    document.getElementById('go').addEventListener('click', startEndless);
  }

  // ------------------------------------------------------------ screens
  function begin() {
    build();
    fillBoxes();
    hideScreen();
    S.playing = true;
    Music.setFast(false);
    Music.start();
    tip();
  }
  function startTutorial() {
    S = newState('tutorial');
    begin();
  }
  function startEndless() {
    S = newState('endless');
    begin();
    // the first customers arrive a little apart, so the first boxes aren't all on the clock at once
    S.boxes.forEach((b, n) => { if (b) b.wait = -ENDLESS.stagger * n; });
    Sfx.boxDone();
  }
  function play() { Sfx.pick(); if (Save.tutorialDone()) startEndless(); else startTutorial(); }

  function titleScreen() {
    S = null;
    kitchen.innerHTML = ''; ui.innerHTML = '';
    Music.setFast(false);
    const best = Save.endless(), first = !Save.tutorialDone();
    const steps = [
      [img('t-bowl', () => Art.mixingBowl(1, 180), 120), 'Mix', 'Tap the bowl to mix dough.'],
      [img('t-tin', () => Art.tin('heart', 'raw', 120), 84), 'Bake', 'Tap the tin the box wants: it goes in the oven.'],
      [img('t-oven', () => Art.oven('baking', 260), 100), 'Take out', 'Tap the oven in the green!'],
      [img('t-pipe', () => Art.pipingBag('pinkLace', 90), 50) + img('d:pinkLace-scallop', () => Art.design('pinkLace-scallop', 120), 74), 'Decorate', 'Plate a plain cookie, then tap an icing.'],
      [img('t-box', () => Art.orderBox('pinkLace-heart', 1, 2, 190), 88), 'Pack', 'Fill each box before its bar runs out.'],
    ].map(([pic, h, p]) => `<div class="step"><div class="pic">${pic}</div><b>${h}</b>${p}</div>`).join('');
    showScreen(`<div class="title">
      <div class="deco-cookie" style="left:60px;top:40px;transform:rotate(-12deg)">${img('d:pinkLace-heart', () => Art.design('pinkLace-heart', 120), 120)}</div>
      <div class="deco-cookie" style="left:1080px;top:150px;transform:rotate(10deg)">${img('d:chocStripe-heart', () => Art.design('chocStripe-heart', 120), 110)}</div>
      <div class="deco-cookie" style="left:90px;top:200px;transform:rotate(8deg)">${img('d:sprinkle-teddy', () => Art.design('sprinkle-teddy', 120), 96)}</div>
      <h1>Cookie <span>Rush</span></h1>
      <div class="tagline">Mix, bake, ice and pack the orders. How long can you keep up?</div>
      <div class="tray"><div class="endless-panel">
        <div class="e-stats"><div><b>${best.level || '–'}</b><small>best level</small></div><div><b>${best.score || '–'}</b><small>best score</small></div><div><b>${best.boxes || '–'}</b><small>most boxes</small></div></div>
        <div class="e-go">
          <div class="btn pink big" id="play">${first ? 'Play' : best.score ? 'Play again' : 'Play'}</div>
          <div class="btn" id="how">How to play</div>
        </div>
      </div></div>
      <div class="steps">${steps}</div>
      <div class="corner" id="corner"></div>
    </div>`);
    musicButtons(document.getElementById('corner'), 0, 0);
    document.getElementById('corner').querySelectorAll('.el').forEach((n) => { n.style.position = 'static'; });
    document.getElementById('play').addEventListener('click', play);
    document.getElementById('how').addEventListener('click', () => { Sfx.pick(); startTutorial(); });
  }

  function pause() {
    if (!S || !S.playing || S.over || S.paused) return;
    S.paused = true;
    S.held = null; renderSelection(); hideGhost(); press = null;
    showScreen(`<div class="veil"><div class="panel" style="width:460px">
      <h2>Paused</h2><p>The ovens are waiting for you.</p>
      <div class="row" style="flex-direction:column;align-items:center">
        <div class="btn pink" id="resume" style="width:260px">Keep baking</div>
        <div class="btn" id="restart" style="width:260px">Start over</div>
        <div class="btn" id="menu" style="width:260px">Menu</div>
      </div></div></div>`);
    document.getElementById('resume').addEventListener('click', () => { hideScreen(); S.paused = false; });
    document.getElementById('restart').addEventListener('click', () => (S.tutorial ? startTutorial() : startEndless()));
    document.getElementById('menu').addEventListener('click', titleScreen);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'p') pause(); });

  function endDay() {
    if (S.endless) endEndless();
  }

  function endEndless() {
    S.over = true; S.held = null;
    renderSelection(); hideGhost(); press = null;
    Music.setFast(false);
    const sc = S.score, tot = total(), E = S.endless;
    const before = Save.endless();
    const isNew = Save.finishEndless(E.level, tot, sc.box);
    const row = (pic, label, n, pts, delay) => `<div class="score-row" style="animation-delay:${delay}s"><div>${pic}</div><div>${label} × ${n}</div><div class="v">${n * pts >= 0 ? '' : '−'}${Math.abs(n * pts)}</div></div>`;
    showScreen(`<div class="veil"><div class="panel" style="width:600px">
      <h2>Out of patience!</h2>
      <p style="font-size:26px;color:#9a4a32;margin:0 0 8px">You reached <b>level ${E.level}</b></p>
      ${row(img('r-box', () => Art.orderBox('pinkLace-heart', 3, 3, 190), 58), 'Boxes packed', sc.box, PTS.box, 0.2)}
      ${row(img('d:pinkLace-scallop', () => Art.design('pinkLace-scallop', 120), 58), 'Decorated cookies', sc.deco, PTS.deco, 0.5)}
      ${row(img('ck:scallop::', () => Art.cookie('scallop', { size: 120 }), 58), 'Plain cookies', sc.plain, PTS.plain, 0.8)}
      ${row(img('bin', () => Art.wasteBin(130), 46), 'Wasted', sc.waste, PTS.waste, 1.1)}
      <div class="score-row total" style="animation-delay:1.4s"><div></div><div>Total</div><div class="v">${tot}</div></div>
      <p>${isNew ? (before.score ? `A new best! Your old best was ${before.score}.` : 'Your first score! Can you beat it?') : before.score ? `Your best is level ${before.level}, ${before.score} points.` : ''}</p>
      <div class="row">
        <div class="btn pink" id="again">Play again</div>
        <div class="btn" id="menu">Menu</div>
      </div></div></div>`);
    if (isNew) setTimeout(() => Sfx.win(), 1500);
    document.getElementById('again').addEventListener('click', () => { Sfx.pick(); startEndless(); });
    document.getElementById('menu').addEventListener('click', titleScreen);
  }

  // first sound needs a tap
  window.addEventListener('pointerdown', () => { Sfx.wake(); if (Music.on) Music.start(); }, { once: true });
  if (window.HOUSE_KIT) HOUSE_KIT.tapSound(() => Sfx.pick());
  titleScreen();

  // handy for testing from the console
  window.__cookie = { get S() { return S; }, ENDLESS, UNLOCKS, renderAll: () => renderAll(), endDay: () => S && endDay(), startEndless, startTutorial, coachStep: () => coachStep(), tick: (dt) => S && S.playing && !S.paused && !S.over && update(dt) };
})();
