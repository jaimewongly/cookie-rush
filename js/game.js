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

  // ------------------------------------------------------------ the days
  // Which icing turns which plain cookie into which design.
  const SHAPES4 = ['scallop', 'heart', 'teddy', 'flower'];
  const FIN = ['sprinkle', 'chocDip', 'chocStripe', 'pinkLace'];
  const DECOR = Object.fromEntries(SHAPES4.map((s) => [s, Object.fromEntries(FIN.map((f) => [f, `${f}-${s}`]))]));
  const SHAPE_NAME = { scallop: 'wavy round', heart: 'heart', teddy: 'teddy', flower: 'daisy' };
  const des = (shapes, fins) => shapes.flatMap((s) => fins.map((f) => `${f}-${s}`));
  // Every day has all three ovens. New cookies and icings join the menu day by day, and later days
  // bring more orders and faster ovens. Each day's orders are planned up front (how many cookies each
  // box wants, and whether they're iced), so the star goals are the same every time you play it.
  // Balanced with a model player (2026-12-20): one useful tap every ~2.5 s packs every order in time
  // for 3 stars; ~3 s gets 2 stars; even ~4.5 s still gets 1 star.
  const DAYS = [
    { name: 'Day 1', blurb: 'Wavy rounds and hearts', intro: 'Opening day! Bake wavy rounds and hearts and pack them into the boxes. Some boxes want pink lace icing: tap a plain cookie to put it on the plate, then tap the icing.',
      time: 115, shapes: ['scallop', 'heart'], icings: ['pinkLace'], bake: 5, window: 7,
      needs: [1, 1, 1, 1, 2, 2], iced: [0, 1, 0, 0, 1, 0] },
    { name: 'Day 2', blurb: 'Teddies and sprinkles', intro: 'New: teddy cookies and sprinkle party icing!',
      newShapes: ['teddy'], newIcings: ['sprinkle'],
      time: 155, shapes: ['scallop', 'heart', 'teddy'], icings: ['pinkLace', 'sprinkle'], bake: 4.5, window: 6.5,
      needs: [1, 1, 1, 2, 2, 2, 2], iced: [0, 1, 0, 1, 1, 0, 0] },
    { name: 'Day 3', blurb: 'Daisies and chocolate dip', intro: 'New: daisy cookies and chocolate dip! The ovens are a little faster, and a box might want three.',
      newShapes: ['flower'], newIcings: ['chocDip'],
      time: 190, shapes: SHAPES4, icings: ['pinkLace', 'sprinkle', 'chocDip'], bake: 4, window: 6,
      needs: [1, 1, 1, 2, 2, 2, 2, 3], iced: [0, 1, 1, 0, 1, 0, 1, 0] },
    { name: 'Day 4', blurb: 'Chocolate stripe', intro: 'New: chocolate stripe icing! More orders and faster ovens. It is getting busy!',
      newIcings: ['chocStripe'],
      time: 225, shapes: SHAPES4, icings: FIN, bake: 3.5, window: 5.5,
      needs: [1, 1, 1, 2, 2, 2, 2, 2, 3], iced: [0, 1, 1, 0, 1, 0, 1, 1, 0] },
    { name: 'Day 5', blurb: 'The big rush', intro: 'Every cookie is on the menu, the ovens are at their fastest, and the orders keep coming. Good luck!',
      time: 270, shapes: SHAPES4, icings: FIN, bake: 3, window: 5,
      needs: [1, 1, 1, 2, 2, 2, 2, 2, 3, 3], iced: [1, 0, 1, 0, 1, 1, 0, 1, 0, 1] },
  ];
  const SCOOPS = 3;
  const PTS = { box: 200, deco: 100, plain: 50, waste: -40, time: 5 }; // time: per second left when every order is done early
  // stars: about a third of a perfect day, two thirds, then nearly every order packed (a burnt batch or two is fine)
  const STAR_SHARE = [0.35, 0.65, 0.85];
  DAYS.forEach((d) => {
    d.ovens = 3;
    d.orders = d.needs.length;
    d.designs = des(d.shapes, d.icings);
    const perfect = d.needs.reduce((s, n, i) => s + PTS.box + n * (d.iced[i] ? PTS.deco : PTS.plain), 0);
    d.goals = STAR_SHARE.map((f) => Math.round((perfect * f) / 50) * 50);
  });

  // ------------------------------------------------------------ endless
  // Orders never stop and there's no clock. Every few boxes packed the level goes up: faster ovens, less
  // patience, bigger and fancier boxes. Each box has a patience bar; miss three boxes and the shop closes.
  const ENDLESS = { perLevel: 4, hearts: 3 };
  function endlessDay(level) {
    const k = level - 1;
    return { name: 'Endless', endless: true, level, time: Infinity, orders: Infinity, goals: [],
      shapes: SHAPES4, icings: FIN, designs: des(SHAPES4, FIN), ovens: 3,
      bake: Math.max(2.4, 4 - 0.2 * k), window: Math.max(3.6, 6 - 0.3 * k) };
  }
  function endlessOrder(level) {
    const k = level - 1, r = Math.random();
    const p3 = Math.max(0, Math.min(ENDLESS.max3, ENDLESS.grow3 * (level - 3))), p2 = Math.min(0.55, 0.3 + ENDLESS.grow2 * k);
    const need = r < p3 ? 3 : r < p3 + p2 ? 2 : 1;
    const iced = Math.random() < Math.min(0.65, 0.3 + ENDLESS.growIced * k);
    const patience = (ENDLESS.p0 + ENDLESS.p1 * need + (iced ? ENDLESS.pIced : 0)) * Math.pow(ENDLESS.shrink, k);
    return { need, iced, patience };
  }
  Object.assign(ENDLESS, { p0: 70, p1: 22, pIced: 12, shrink: 0.95, stagger: 12, grow2: 0.04, grow3: 0.07, max3: 0.35, growIced: 0.04 });

  // ------------------------------------------------------------ saved progress
  const Save = {
    key: 'cookierush.save',
    data: { stars: {}, best: {} },
    load() { try { Object.assign(this.data, JSON.parse(localStorage.getItem(this.key) || '{}')); } catch (e) { /* keep defaults */ } },
    write() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* private mode */ } },
    open(i) { return i === 0 || (this.data.stars[i - 1] || 0) > 0; },
    endless() { return this.data.endless || { level: 0, score: 0, boxes: 0 }; },
    finishEndless(level, score, boxes) {
      const b = this.endless();
      const best = { level: Math.max(b.level, level), score: Math.max(b.score, score), boxes: Math.max(b.boxes, boxes) };
      const isNew = score > b.score;
      this.data.endless = best;
      this.write();
      return isNew;
    },
    finish(i, stars, score) {
      this.data.stars[i] = Math.max(this.data.stars[i] || 0, stars);
      this.data.best[i] = Math.max(this.data.best[i] || 0, score);
      this.write();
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

  function newState(dayIndex) {
    const isE = dayIndex === 'endless';
    const day = isE ? endlessDay(1) : DAYS[dayIndex];
    return {
      endless: isE ? { level: 1, packed: 0, misses: 0 } : null,
      dayIndex, day,
      time: day.time,
      playing: false, paused: false, over: false,
      score: { box: 0, deco: 0, plain: 0, waste: 0, time: 0 },
      bowl: { scoops: 0, mixing: 0 },
      tins: Object.fromEntries(day.shapes.map((s) => [s, 'empty'])),
      ovens: [0, 1, 2].map((i) => ({ on: i < day.ovens, shape: null, t: 0, state: 'empty', warned: false })),
      slots: Array(10).fill(null),
      plate: null, piping: 0,
      boxes: [null, null, null], ordersLeft: day.orders, plan: isE ? [] : planOrders(day),
      held: null,
      tipKey: '', lastTick: -1, mistakeTipped: false, mistakeShowing: 0,
    };
  }
  const total = () => S.score.box * PTS.box + S.score.deco * PTS.deco + S.score.plain * PTS.plain + S.score.waste * PTS.waste + S.score.time * PTS.time;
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
    $.bowl = el(kitchen, 'bowl', L.bowl.x, L.bowl.y, '', 'bowl');
    $.bowlBadge = el(ui, 'badge ok', L.bowl.x + 150, L.bowl.y - 6, '');
    el(ui, 'tag', L.bowl.x + L.bowl.w / 2, L.bowl.y + 150, 'Mixing bowl').style.pointerEvents = 'none';

    // tins
    $.tins = {};
    day.shapes.forEach((s, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      $.tins[s] = el(kitchen, 'tin', L.tins.x + col * L.tins.step, L.tins.y + row * L.tins.rowGap, '', `tin:${s}`);
    });

    // decorating plate and icing bags
    $.plate = el(kitchen, 'plate', L.plate.x, L.plate.y, img('plate', () => Art.plate(180), L.plate.w), 'plate');
    $.plateCookie = el($.plate, 'pc', 50, -14, '');
    const icings = FIN.filter((f) => day.designs.some((dk) => dk.startsWith(f + '-')));
    $.bags = {};
    icings.forEach((c, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      $.bags[c] = el(kitchen, 'bag', L.bags.x + col * L.bags.step, L.bags.y + row * L.bags.rowGap, img(`bag:${c}`, () => Art.pipingBag(c, 90), L.bags.w), `bag:${c}`);
    });
    if (!icings.length) el(kitchen, 'lock', L.plate.x - 4, L.plate.y + 8, 'No icing today').style.cssText += 'width:220px;height:160px;position:absolute;';

    // a little "New!" flag on today's new tins and icings, until they're used (or after a while)
    $.newTags = {};
    const flag = (key, node, w) => {
      const t = el(ui, 'new-tag', parseFloat(node.style.left) + w / 2, parseFloat(node.style.top) - 24, 'New!');
      $.newTags[key] = t;
    };
    (day.newShapes || []).forEach((s) => flag(`tin:${s}`, $.tins[s], L.tins.w));
    (day.newIcings || []).forEach((c) => $.bags[c] && flag(`bag:${c}`, $.bags[c], L.bags.w));

    // waste bin
    $.bin = el(kitchen, 'bin', L.bin.x, L.bin.y, img('bin', () => Art.wasteBin(130), L.bin.w), 'bin');

    // the bear cub baker and his tip bubble
    el(kitchen, 'badge-baker', L.badge.x, L.badge.y, img('baker', () => Bakers.bear(120), L.badge.w));
    $.tip = el(ui, 'bubble', 940, 0, '');
    $.tip.style.top = 'auto'; $.tip.style.bottom = (H - 676) + 'px'; $.tip.style.width = '200px'; $.tip.style.pointerEvents = 'none';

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

    renderAll();
  }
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
    const level = S.bowl.mixing > 0 ? 0.4 : S.bowl.scoops / SCOOPS;
    const lv = Math.round(level * 3) / 3;
    $.bowl.innerHTML = img(`bowl:${lv}`, () => Art.mixingBowl(lv, 180), L.bowl.w);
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
    $.plateCookie.innerHTML = S.plate ? cookieImg(S.plate, 104) : '';
    $.plate.classList.toggle('wobble', S.piping > 0);
    const plain = S.plate && !S.plate.design;
    for (const [c, d] of Object.entries($.bags)) {
      const ok = plain && S.day.designs.includes((DECOR[S.plate.shape] || {})[c]);
      d.classList.toggle('glow', !!ok);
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
    const t = Math.max(0, Math.ceil(S.time));
    const m = Math.floor(t / 60), s = t % 60;
    $.clock.innerHTML = `<svg width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="18" r="13" fill="#fffaf3" stroke="#9a4a32" stroke-width="3"/><path d="M17 11 V18 L22 21" fill="none" stroke="#e0577a" stroke-width="3" stroke-linecap="round"/><rect x="13" y="1.5" width="8" height="5" rx="2" fill="#9a4a32"/></svg><span>${m}:${String(s).padStart(2, '0')}</span>`;
    $.clock.style.color = t <= 15 ? '#e0577a' : '';
    $.scoreP.textContent = `${total()} pts`;
    const g = S.day.goals;
    const stars = g.filter((v) => total() >= v).length;
    const next = g.find((v) => total() < v);
    const left = ordersToGo();
    $.goal.innerHTML = `<div><span class="hi-stars">${HOUSE_ICONS.svg('star').repeat(stars)}${HOUSE_ICONS.svg('star-empty').repeat(3 - stars)}</span>&nbsp;${next ? `Next star at ${next}` : 'All three stars!'}</div><div style="color:#9a7263">${left} order${left === 1 ? '' : 's'} to go</div>`;
  }
  function renderTopEndless() {
    const E = S.endless, best = Save.endless();
    $.clock.innerHTML = `${HOUSE_ICONS.svg('endless')}<span>Level ${E.level}</span>`;
    $.clock.style.color = '';
    $.scoreP.textContent = `${total()} pts`;
    const hearts = [...Array(ENDLESS.hearts)].map((_, i) => `<span class="e-heart" style="opacity:${i < ENDLESS.hearts - E.misses ? 1 : 0.22}">${HOUSE_ICONS.svg('heart')}</span>`).join('');
    const toNext = ENDLESS.perLevel - (E.packed % ENDLESS.perLevel);
    $.goal.innerHTML = `<div><span class="hi-stars">${hearts}</span>&nbsp;${toNext} box${toNext === 1 ? '' : 'es'} to level ${E.level + 1}</div><div style="color:#9a7263">${best.score ? `Best: level ${best.level}, ${best.score} pts` : 'Miss 3 boxes and it ends'}</div>`;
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
  // endless: the bakery gets busier
  function levelUp() {
    const E = S.endless;
    E.level++;
    const next = endlessDay(E.level);
    S.day.bake = next.bake; S.day.window = next.window; S.day.level = E.level;
    setTimeout(() => {
      if (!S || S.over) return;
      toast(`Level ${E.level}! Faster ovens, busier customers`);
      Sfx.win();
      renderOvens(true); renderTop();
    }, 600);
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
    const n = h.type === 'tin' ? $.tins[h.shape] : h.from === 'plate' ? $.plate : $.slots[h.i];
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
    const d = S.day;
    const o = S.ovens.filter((v) => v.on);
    const anyRaw = d.shapes.some((s) => S.tins[s] === 'raw');
    const cookies = S.slots.filter(Boolean);
    let t;
    if (S.held && S.held.type === 'tin') t = ['tin2', 'Drop it on an empty oven.'];
    else if (S.held) t = ['cookie2', 'Drop it on a box, the plate or the bin.'];
    else if (o.some((v) => v.state === 'baking' && v.t > d.bake + d.window * 0.55)) t = ['burn', 'Quick, a batch is about to burn!'];
    else if (o.some((v) => v.state === 'baked')) t = ['baked', 'Ding! Tap the glowing oven to take them out.'];
    else if (o.some((v) => v.state === 'burnt')) t = ['burnt', 'Oh no! Tap the smoky oven to clear it.'];
    else if (S.plate && !S.plate.design && Object.keys($.bags).length) t = ['ice', 'Tap a glowing icing bag to decorate.'];
    else if (S.plate && S.plate.design && S.piping <= 0) t = ['plateBox', 'Pretty! Tap it to send it to its box.'];
    else if (cookies.some((c) => S.boxes.some((b) => b && !b.leaving && b.want.shape === c.shape && (b.want.design || null) === (c.design || null)))) t = ['pack2', 'Tap a cookie to send it to its box.'];
    else if (anyRaw && o.some((v) => v.state === 'empty')) t = ['toOven2', 'Tap a dough tin to pop it in the oven.'];
    else if (S.bowl.scoops > 0 && d.shapes.some((s) => S.tins[s] === 'empty')) t = ['fill', 'Tap a tin that matches a box to fill it.'];
    else if (S.bowl.scoops === 0 && S.bowl.mixing <= 0) t = ['mix', 'Tap the bowl to mix more dough.'];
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
    if (!S || S.mistakeTipped) return;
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
  // the day's boxes in order: the plan's sizes and icing shuffled, then small boxes first so the day warms up
  function planOrders(d) {
    const plan = d.needs.map((need, i) => ({ need, iced: !!d.iced[i] }));
    for (let i = plan.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [plan[i], plan[j]] = [plan[j], plan[i]]; }
    return plan.sort((a, b) => a.need - b.need);
  }
  function newOrder() {
    const d = S.day;
    const { need, iced, patience = 0 } = S.endless ? endlessOrder(S.endless.level) : S.plan.shift();
    const taken = S.boxes.filter(Boolean).map((b) => b.want.shape + (b.want.design || ''));
    for (let tries = 0; tries < 12; tries++) {
      const shape = d.shapes[Math.floor(Math.random() * d.shapes.length)];
      const options = Object.values(DECOR[shape]).filter((k) => d.designs.includes(k));
      const design = iced ? options[Math.floor(Math.random() * options.length)] : null;
      const key = shape + (design || '');
      if (taken.includes(key) && tries < 11) continue;
      return { id: ++boxId, want: { shape, design }, need, have: 0, patience, wait: 0 };
    }
  }
  function fillBoxes() {
    S.boxes.forEach((b, i) => {
      if (!b && S.ordersLeft > 0) {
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
    if (S.bowl.scoops > 0) { toast('The bowl still has dough: tap a tin to use it'); anim($.bowl, 'shake'); return; }
    S.bowl.mixing = 1.3;
    Sfx.whisk();
    renderBowl();
  }
  function fillTin(s) {
    if (S.bowl.scoops <= 0) {
      Sfx.nope(); anim($.bowl, 'shake');
      toast(S.bowl.mixing > 0 ? 'Mixing… nearly ready!' : 'Mix some dough first: tap the bowl');
      return;
    }
    S.bowl.scoops--;
    S.tins[s] = 'raw';
    Sfx.squish();
    anim($.tins[s], 'pop');
    renderBowl(); renderTins();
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
    if (S.piping > 0) return;
    if (!S.plate) { Sfx.nope(); toast('Tap a plain cookie to put it on the plate first'); anim($.bags[c], 'shake'); anim($.plate, 'shake'); return; }
    if (S.plate.design) { Sfx.nope(); toast('That one is already decorated!'); return; }
    const design = (DECOR[S.plate.shape] || {})[c];
    if (!design || !S.day.designs.includes(design)) {
      Sfx.nope(); anim($.bags[c], 'shake');
      toast(`That icing isn't for a ${SHAPE_NAME[S.plate.shape]} cookie`);
      return;
    }
    S.piping = 0.9;
    S.pipingDesign = design;
    Sfx.pipe();
    renderPlate();
  }
  function takeCookie(h) {
    if (h.from === 'plate') { const c = S.plate; S.plate = null; renderPlate(); return c; }
    const c = S.slots[h.i]; S.slots[h.i] = null; renderSlots(); return c;
  }
  function peekCookie(h) { return h.from === 'plate' ? S.plate : S.slots[h.i]; }

  // can the held thing go to target k?
  function canDrop(h, k) {
    const [t, a] = k.split(':');
    if (h.type === 'tin') return t === 'oven' && S.ovens[+a].on && S.ovens[+a].state === 'empty';
    if (t === 'box') return !!S.boxes[+a] && !S.boxes[+a].leaving;
    if (t === 'bin') return true;
    if (t === 'plate') return h.from !== 'plate' && !S.plate && S.piping <= 0 && Object.keys($.bags).length > 0;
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
        if (S.endless && ++S.endless.packed % ENDLESS.perLevel === 0) levelUp();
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
          // every order of the day packed: close early, with a bonus for the time left
          if (S.ordersLeft === 0 && S.boxes.every((x) => !x)) {
            S.score.time = Math.max(0, Math.ceil(S.time));
            endDay(true);
          }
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
    if (t === 'plate') { S.plate = takeCookie(h); Sfx.drop(); anim($.plate, 'pop'); renderPlate(); return true; }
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
    const src = h.from === 'plate' ? $.plate : $.slots[h.i];
    const bi = S.boxes.findIndex((b) => b && !b.leaving && b.want.shape === c.shape && (b.want.design || null) === (c.design || null));
    if (bi >= 0) { fly(cookieImg(c, 90), src, $.boxes[bi]); drop(h, `box:${bi}`); return; }
    const icable = !c.design && Object.keys($.bags).length && S.day.designs.some((k) => k.endsWith('-' + c.shape));
    if (h.from === 'slot' && icable && !S.plate && S.piping <= 0) { fly(cookieImg(c, 90), src, $.plate); drop(h, 'plate'); return; }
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
    // something already picked up: try to put it here
    if (S.held) {
      const h = S.held;
      if (k && canDrop(h, k)) { S.held = null; drop(h, k); renderSelection(); tip(); return; }
      const same = k && ((h.type === 'tin' && k === `tin:${h.shape}`) || (h.from === 'plate' && k === 'plate') || (h.from === 'slot' && k === `slot:${h.i}`));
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
      if (S.tins[a] === 'empty') fillTin(a);
      else if (S.tins[a] === 'raw') pick({ type: 'tin', shape: a }, e, img(`tin:${a}:raw`, () => Art.tin(a, 'raw', 120), 90));
    } else if (t === 'oven') takeOut(+a);
    else if (t === 'slot' && S.slots[+a]) pick({ type: 'cookie', from: 'slot', i: +a }, e, cookieImg(S.slots[+a], 110));
    else if (t === 'plate' && S.plate && S.piping <= 0) pick({ type: 'cookie', from: 'plate' }, e, cookieImg(S.plate, 110));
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
  window.addEventListener('pointercancel', () => { press = null; hideGhost(); if (S && S.held) { S.held = null; renderSelection(); } });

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
    S.time -= dt;
    // mixing
    if (S.bowl.mixing > 0) {
      S.bowl.mixing -= dt;
      if (S.bowl.mixing <= 0) { S.bowl.mixing = 0; S.bowl.scoops = SCOOPS; Sfx.drop(); anim($.bowl, 'pop'); renderBowl(); }
    }
    // a mistake tip shows for a few seconds, then the bear goes quiet again
    if (S.mistakeShowing > 0) {
      S.mistakeShowing -= dt;
      if (S.mistakeShowing <= 0) { S.mistakeShowing = 0; hideTip(); }
    }
    // icing
    if (S.piping > 0) {
      S.piping -= dt;
      if (S.piping <= 0) {
        S.piping = 0;
        S.plate = { shape: S.plate.shape, design: S.pipingDesign };
        Sfx.sparkle();
        anim($.plate, 'pop');
        renderPlate();
      }
    }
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
    // last 15 seconds: faster music and a ticking clock
    const sec = Math.ceil(S.time);
    if (sec !== S.lastTick) {
      S.lastTick = sec;
      if (sec <= 15 && sec > 0) { Sfx.tick(); Music.setFast(true); }
      renderTop();
    }
    if (d.time - S.time > 30) Object.keys($.newTags).forEach(unflag);
    tip();
    if (S.time <= 0) endDay();
  }
  requestAnimationFrame(loop);

  // ------------------------------------------------------------ screens
  // overlay buttons are plain divs: mark them so the house kit gives a soft tap to any that make no sound
  function showScreen(html) { screen.innerHTML = html; screen.style.display = 'block'; screen.querySelectorAll('.btn, .mode').forEach((b) => b.setAttribute('data-tap', '')); }
  function hideScreen() { screen.style.display = 'none'; screen.innerHTML = ''; }

  function titleScreen() {
    S = null;
    kitchen.innerHTML = ''; ui.innerHTML = '';
    Music.setFast(false);
    const dayCards = DAYS.map((d, i) => {
      const open = Save.open(i), st = Save.data.stars[i] || 0;
      const icon = ['pinkLace-heart', 'sprinkle-teddy', 'chocDip-flower', 'chocStripe-heart', 'pinkLace-scallop'][i];
      return `<div class="day ${open ? '' : 'locked'}" data-day="${i}">${img(`d:${icon}`, () => Art.design(icon, 120), 78)}<b>${d.name}</b><small>${open ? d.blurb : 'Earn a star on ' + DAYS[i - 1].name}</small>
        <div class="st">${[0, 1, 2].map((n) => `<span class="${n < st ? 'on' : ''}">${HOUSE_ICONS.svg(n < st ? 'star' : 'star-empty')}</span>`).join('')}</div></div>`;
    }).join('');
    const steps = [
      [img('t-bowl', () => Art.mixingBowl(1, 180), 120), 'Mix', 'Tap the bowl to mix dough.'],
      [img('t-tin', () => Art.tin('heart', 'raw', 120), 84), 'Fill a tin', 'Tap a tin to fill it with dough.'],
      [img('t-oven', () => Art.oven('baking', 260), 100), 'Bake', 'Tap the tin to bake. Take it out in the green!'],
      [img('t-pipe', () => Art.pipingBag('pinkLace', 90), 50) + img('d:pinkLace-scallop', () => Art.design('pinkLace-scallop', 120), 74), 'Decorate', 'Tap a plain cookie onto the plate, then an icing.'],
      [img('t-box', () => Art.orderBox('pinkLace-heart', 1, 2, 190), 88), 'Pack', 'Tap a cookie to send it to its box. Fill every order!'],
    ].map(([pic, h, p]) => `<div class="step"><div class="pic">${pic}</div><b>${h}</b>${p}</div>`).join('');
    showScreen(`<div class="title">
      <div class="deco-cookie" style="left:60px;top:40px;transform:rotate(-12deg)">${img('d:pinkLace-heart', () => Art.design('pinkLace-heart', 120), 120)}</div>
      <div class="deco-cookie" style="left:1080px;top:150px;transform:rotate(10deg)">${img('d:chocStripe-heart', () => Art.design('chocStripe-heart', 120), 110)}</div>
      <div class="deco-cookie" style="left:90px;top:200px;transform:rotate(8deg)">${img('d:sprinkle-teddy', () => Art.design('sprinkle-teddy', 120), 96)}</div>
      <h1>Cookie <span>Rush</span></h1>
      <div class="tagline">Mix, bake, decorate and pack the orders before closing time!</div>
      ${modePicker(dayCards)}
      <div class="steps">${steps}</div>
      <div class="corner" id="corner"></div>
    </div>`);
    musicButtons(document.getElementById('corner'), 0, 0);
    document.getElementById('corner').querySelectorAll('.el').forEach((n) => { n.style.position = 'static'; });
    screen.querySelectorAll('.mode').forEach((n) => n.addEventListener('click', () => {
      if (mode === n.dataset.mode) return;
      mode = n.dataset.mode;
      try { localStorage.setItem('cookierush.mode', mode); } catch (e) { /* private mode */ }
      Sfx.pick();
      titleScreen();
    }));
    const playE = document.getElementById('play-endless');
    if (playE) playE.addEventListener('click', () => { Sfx.pick(); Music.start(); dayIntro('endless'); });
    screen.querySelectorAll('.day').forEach((n) => n.addEventListener('click', () => {
      const i = +n.dataset.day;
      if (!Save.open(i)) { Sfx.nope(); anim(n, 'shake'); return; }
      Sfx.pick();
      Music.start();
      dayIntro(i);
    }));
  }

  // the menu: pick a mode (Days or Endless), then that mode's panel. Tapping a mode card only picks it.
  let mode = (() => { try { return localStorage.getItem('cookierush.mode') === 'endless' ? 'endless' : 'days'; } catch (e) { return 'days'; } })();
  function modePicker(dayCards) {
    const starsWon = DAYS.reduce((n, _, i) => n + (Save.data.stars[i] || 0), 0);
    const best = Save.endless();
    const card = (id, icon, name, stat) => `<div class="mode ${mode === id ? 'on' : ''}" data-mode="${id}" role="radio" aria-checked="${mode === id}" tabindex="0">
      <span class="mi">${HOUSE_ICONS.svg(icon)}</span><span><b>${name}</b><small>${stat}</small></span>${mode === id ? `<span class="tick">${HOUSE_ICONS.svg('check')}</span>` : ''}</div>`;
    const panel = mode === 'endless'
      ? `<h2>${HOUSE_ICONS.svg('endless')} Endless</h2><div class="endless-panel">
          <div class="e-stats"><div><b>${best.level || '–'}</b><small>best level</small></div><div><b>${best.score || '–'}</b><small>best score</small></div><div><b>${best.boxes || '–'}</b><small>most boxes</small></div></div>
          <div class="e-go"><p>Orders never stop. Every ${ENDLESS.perLevel} boxes the ovens get faster and customers get pickier. Pack each box before its bar runs out: miss ${ENDLESS.hearts} and the shop closes.</p>
          <div class="btn pink" id="play-endless">Play Endless</div></div></div>`
      : `<h2>The five days · ${starsWon} of ${DAYS.length * 3} stars</h2><div class="days">${dayCards}</div>`;
    return `<div class="modes" role="radiogroup" aria-label="How do you want to play?">
        ${card('days', 'levels', 'Days', 'Five days, three stars each')}
        ${card('endless', 'endless', 'Endless', best.score ? `Best: level ${best.level}` : 'How far can you get?')}
      </div><div class="tray">${panel}</div>`;
  }

  function dayIntro(i) {
    S = newState(i);
    build();
    fillBoxes();
    // endless: the first customers arrive a little apart, so the first boxes aren't all on the clock at once
    if (S.endless) S.boxes.forEach((b, n) => { if (b) b.wait = -ENDLESS.stagger * n; });
    tip();
    const d = S.day;
    const best = Save.endless();
    showScreen(`<div class="veil"><div class="panel" style="width:640px">
      <h2>${d.name}</h2>
      ${S.endless
        ? `<p style="color:#9a4a32">Orders never stop! Each box has a patience bar beside it: pack the box before the bar runs out. Every ${ENDLESS.perLevel} boxes the bakery gets busier. Miss ${ENDLESS.hearts} boxes and the shop closes.</p>
           <p>${best.score ? `Your best: level ${best.level}, ${best.score} points.` : 'How far can you get?'}</p>`
        : `<p style="color:#9a4a32">${d.intro}</p>
           <p>You have ${Math.floor(d.time / 60)}:${String(d.time % 60).padStart(2, '0')} until closing. Stars at ${d.goals.join(', ')} points.</p>`}
      <div class="row"><div class="btn pink" id="go" style="padding:10px 40px">Open the shop!</div></div>
    </div></div>`);
    document.getElementById('go').addEventListener('click', () => {
      hideScreen();
      Sfx.boxDone();
      S.playing = true;
      Music.setFast(false);
      Music.start();
    });
  }

  function pause() {
    if (!S || !S.playing || S.over || S.paused) return;
    S.paused = true;
    S.held = null; renderSelection(); hideGhost(); press = null;
    showScreen(`<div class="veil"><div class="panel" style="width:460px">
      <h2>Paused</h2><p>The ovens are waiting for you.</p>
      <div class="row" style="flex-direction:column;align-items:center">
        <div class="btn pink" id="resume" style="width:260px">Keep baking</div>
        <div class="btn" id="restart" style="width:260px">${S.endless ? 'Start over' : 'Restart day'}</div>
        <div class="btn" id="menu" style="width:260px">Menu</div>
      </div></div></div>`);
    document.getElementById('resume').addEventListener('click', () => { hideScreen(); S.paused = false; });
    document.getElementById('restart').addEventListener('click', () => dayIntro(S.dayIndex));
    document.getElementById('menu').addEventListener('click', titleScreen);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'p') pause(); });

  function endDay(early = false) {
    if (S.endless) { endEndless(); return; }
    S.over = true; S.time = 0; S.held = null;
    renderTop(); renderSelection(); hideGhost(); press = null;
    Music.setFast(false);
    const sc = S.score, tot = total();
    const stars = S.day.goals.filter((g) => tot >= g).length;
    Save.finish(S.dayIndex, stars, tot);
    const row = (pic, label, n, pts, delay) => `<div class="score-row" style="animation-delay:${delay}s"><div>${pic}</div><div>${label} × ${n}</div><div class="v">${n * pts >= 0 ? '' : '−'}${Math.abs(n * pts)}</div></div>`;
    const anyDeco = S.day.designs[0] || 'pinkLace-scallop';
    const next = S.dayIndex + 1 < DAYS.length && stars > 0;
    showScreen(`<div class="veil"><div class="panel" style="width:600px">
      <h2>${early ? 'All orders done!' : 'Closing time!'}</h2>
      ${row(img('r-box', () => Art.orderBox('pinkLace-heart', 3, 3, 190), 58), 'Boxes packed', sc.box, PTS.box, 0.2)}
      ${row(img(`d:${anyDeco}`, () => Art.design(anyDeco, 120), 58), 'Decorated cookies', sc.deco, PTS.deco, 0.5)}
      ${row(img('ck:scallop::', () => Art.cookie('scallop', { size: 120 }), 58), 'Plain cookies', sc.plain, PTS.plain, 0.8)}
      ${row(img('bin', () => Art.wasteBin(130), 46), 'Wasted', sc.waste, PTS.waste, 1.1)}
      ${early ? `<div class="score-row" style="animation-delay:1.25s"><div><svg width="46" height="46" viewBox="0 0 34 34"><circle cx="17" cy="18" r="13" fill="#fffaf3" stroke="#9a4a32" stroke-width="3"/><path d="M17 11 V18 L22 21" fill="none" stroke="#e0577a" stroke-width="3" stroke-linecap="round"/><rect x="13" y="1.5" width="8" height="5" rx="2" fill="#9a4a32"/></svg></div><div>Time left × ${sc.time}s</div><div class="v">${sc.time * PTS.time}</div></div>` : ''}
      <div class="score-row total" style="animation-delay:1.4s"><div></div><div>Total</div><div class="v">${tot}</div></div>
      <div class="stars">${[0, 1, 2].map((n) => `<span class="${n < stars ? 'on' : ''}">${HOUSE_ICONS.svg(n < stars ? 'star' : 'star-empty')}</span>`).join('')}</div>
      <p>${stars === 3 ? 'A perfect day at the bakery!' : stars ? `Lovely work! ${S.day.goals[stars]} points for the next star.` : `So close! You need ${S.day.goals[0]} points for a star.`}</p>
      <div class="row">
        ${next ? `<div class="btn pink" id="next">Next day</div>` : ''}
        ${S.dayIndex === DAYS.length - 1 && stars > 0 ? `<div class="btn pink" id="to-endless">Try Endless</div>` : ''}
        <div class="btn ${next || (S.dayIndex === DAYS.length - 1 && stars > 0) ? '' : 'pink'}" id="again">Play again</div>
        <div class="btn" id="menu">Menu</div>
      </div></div></div>`);
    if (stars) setTimeout(() => Sfx.win(), 1500);
    if (next) document.getElementById('next').addEventListener('click', () => dayIntro(S.dayIndex + 1));
    const toE = document.getElementById('to-endless');
    if (toE) toE.addEventListener('click', () => { mode = 'endless'; try { localStorage.setItem('cookierush.mode', mode); } catch (e) { /* private mode */ } dayIntro('endless'); });
    document.getElementById('again').addEventListener('click', () => dayIntro(S.dayIndex));
    document.getElementById('menu').addEventListener('click', titleScreen);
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
      <p>${isNew ? (before.score ? `A new best! Your old best was ${before.score}.` : 'Your first Endless score!') : `Your best is level ${before.level}, ${before.score} points.`}</p>
      <div class="row">
        <div class="btn pink" id="again">Play again</div>
        <div class="btn" id="menu">Menu</div>
      </div></div></div>`);
    if (isNew) setTimeout(() => Sfx.win(), 1500);
    document.getElementById('again').addEventListener('click', () => dayIntro('endless'));
    document.getElementById('menu').addEventListener('click', titleScreen);
  }

  // first sound needs a tap
  window.addEventListener('pointerdown', () => { Sfx.wake(); if (Music.on) Music.start(); }, { once: true });
  if (window.HOUSE_KIT) HOUSE_KIT.tapSound(() => Sfx.pick());
  titleScreen();

  // handy for testing from the console
  window.__cookie = { get S() { return S; }, DAYS, ENDLESS, renderAll: () => renderAll(), endDay: () => S && endDay(), dayIntro };
})();
