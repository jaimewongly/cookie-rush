// Hazel's Cookie Rush: all game art, drawn in code as SVG strings.
// Every function returns a complete <svg> string, so the same art can be
// shown in the style sheet or turned into game textures.
const Art = (() => {
  let uid = 0;
  const nid = (p) => `${p}${++uid}`;
  const OUT = '#9a4a32';
  const TAU = Math.PI * 2;
  const f = (n) => Math.round(n * 100) / 100;

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  const ptsToPath = (pts) => 'M' + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
  function inPoly(x, y, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  // smooth closed curve through points (Catmull-Rom -> cubic Bezier)
  function smoothClosed(pts) {
    const n = pts.length;
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d + 'Z';
  }

  // ---------------------------------------------------------------- shapes
  // Flat, old-school look: every cookie is one smooth silhouette.
  // A shape is a signed-distance function; outlines (and inset outlines for icing)
  // are found by casting rays out from a centre point.
  // marching squares: trace every outline where sdf == iso
  const SEG = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]], [[2, 3]], [[0, 2]], [[0, 1], [2, 3]], [[1, 2]], [[1, 3]], [[0, 1]], [[3, 0]], []];
  function contours(sdf, iso, step = 0.7, lo = -64, hi = 64) {
    const n = Math.ceil((hi - lo) / step) + 1;
    const v = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) v[j * n + i] = sdf(lo + i * step, lo + j * step) - iso;
    const P = new Map(), adj = new Map();
    const edgePt = (i, j, e) => {
      // edges: 0 top (i,j)-(i+1,j), 1 right (i+1,j)-(i+1,j+1), 2 bottom (i,j+1)-(i+1,j+1), 3 left (i,j)-(i,j+1)
      const [i0, j0, i1, j1, key] = e === 0 ? [i, j, i + 1, j, `h${i},${j}`] : e === 1 ? [i + 1, j, i + 1, j + 1, `v${i + 1},${j}`] : e === 2 ? [i, j + 1, i + 1, j + 1, `h${i},${j + 1}`] : [i, j, i, j + 1, `v${i},${j}`];
      if (!P.has(key)) {
        const a = v[j0 * n + i0], b = v[j1 * n + i1], t = a / (a - b);
        P.set(key, [lo + (i0 + (i1 - i0) * t) * step, lo + (j0 + (j1 - j0) * t) * step]);
      }
      return key;
    };
    const link = (k1, k2) => { (adj.get(k1) || adj.set(k1, []).get(k1)).push(k2); (adj.get(k2) || adj.set(k2, []).get(k2)).push(k1); };
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const c = (v[j * n + i] < 0 ? 1 : 0) | (v[j * n + i + 1] < 0 ? 2 : 0) | (v[(j + 1) * n + i + 1] < 0 ? 4 : 0) | (v[(j + 1) * n + i] < 0 ? 8 : 0);
      for (const [e1, e2] of SEG[c]) link(edgePt(i, j, e1), edgePt(i, j, e2));
    }
    const seen = new Set(), loops = [];
    for (const start of adj.keys()) {
      if (seen.has(start)) continue;
      const loop = [];
      let prev = null, cur = start;
      while (cur && !seen.has(cur)) {
        seen.add(cur);
        loop.push(P.get(cur));
        const nb = adj.get(cur).filter((k) => k !== prev && !seen.has(k));
        prev = cur;
        cur = nb[0];
      }
      if (loop.length > 8) loops.push(loop);
    }
    return loops;
  }
  const area = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
  function resample(pts, count) {
    // even spacing by arc length, starting from the point straight above the middle
    let cx = 0, cy = 0;
    pts.forEach((p) => { cx += p[0]; cy += p[1]; });
    cx /= pts.length; cy /= pts.length;
    let k0 = 0, best = 1e9;
    pts.forEach((p, i) => { const sc = Math.abs(p[0] - cx) * 3 + p[1]; if (sc < best) { best = sc; k0 = i; } });
    let ring = pts.slice(k0).concat(pts.slice(0, k0));
    if (area(ring) < 0) ring = [ring[0]].concat(ring.slice(1).reverse());
    const L = [0];
    for (let i = 1; i <= ring.length; i++) L.push(L[i - 1] + Math.hypot(ring[i % ring.length][0] - ring[i - 1][0], ring[i % ring.length][1] - ring[i - 1][1]));
    const total = L[L.length - 1], out = [];
    let j = 0;
    for (let k = 0; k < count; k++) {
      const d = (k / count) * total;
      while (L[j + 1] < d) j++;
      const a = ring[j], b = ring[(j + 1) % ring.length], t = (d - L[j]) / ((L[j + 1] - L[j]) || 1);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  }
  function rayShape(sdf) {
    const cache = {};
    const loops = (inset) => cache[inset] || (cache[inset] = contours(sdf, -inset).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a))));
    return {
      sdf,
      loops,
      pts(inset = 0, count = 220) { const l = loops(inset)[0]; return l ? resample(l, count) : [[0, 0]]; },
    };
  }
  const polarSdf = (rf) => (x, y) => {
    const t = Math.atan2(x, -y);
    return Math.hypot(x, y) - rf(t);
  };
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  const circ = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
  function cubicPoly(start, segs, per = 36) {
    const pts = [start];
    let p = start;
    for (const [c1, c2, e] of segs) {
      for (let i = 1; i <= per; i++) {
        const t = i / per, u = 1 - t;
        pts.push([
          u * u * u * p[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * e[0],
          u * u * u * p[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * e[1],
        ]);
      }
      p = e;
    }
    pts.pop();
    return pts;
  }
  function polySdf(poly) {
    return (x, y) => {
      let d = 1e9;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [ax, ay] = poly[j], [bx, by] = poly[i];
        const vx = bx - ax, vy = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
        d = Math.min(d, Math.hypot(x - ax - vx * t, y - ay - vy * t));
      }
      return inPoly(x, y, poly) ? -d : d;
    };
  }
  // a plump heart with a soft, blunt point
  const HEART_POLY = cubicPoly([0, -22], [
    [[5, -36], [15, -43], [26, -43]], [[39, -43], [48, -32], [48, -17]], [[48, 4], [30, 23], [10, 37]],
    [[5, 41], [-5, 41], [-10, 37]], [[-30, 23], [-48, 4], [-48, -17]], [[-48, -32], [-39, -43], [-26, -43]],
    [[-15, -43], [-5, -36], [0, -22]],
  ]);
  // a chunky teddy: soft-blended head, ears, arms and legs make one outline
  // a chunky flat teddy: wide round head, round ears, arms angled out, short legs
  const capsule = (ax, ay, bx, by, r) => (x, y) => {
    const vx = bx - ax, vy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    return Math.hypot(x - ax - vx * t, y - ay - vy * t) - r;
  };
  const ellipse = (cx, cy, rx, ry) => (x, y) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
  const teddySdf = (() => {
    const parts = [ellipse(0, -21, 28, 22.5), circ(-21, -38, 9.5), circ(21, -38, 9.5),
      ellipse(0, 12, 21, 19), capsule(-15, 4, -28, 12, 11), capsule(15, 4, 28, 12, 11),
      capsule(-11.5, 29, -12, 35, 11), capsule(11.5, 29, 12, 35, 11)];
    return (x, y) => parts.reduce((d, p) => smin(d, p(x, y), 3.5), 1e9);
  })();
  const roundRectSdf = (w, h, r) => (x, y) => {
    const qx = Math.abs(x) - (w - r), qy = Math.abs(y) - (h - r);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
  };
  const SHAPES = {
    scallop: rayShape(polarSdf((t) => 44 * (0.9 + 0.1 * Math.pow(Math.abs(Math.cos(t * 7)), 0.55)))),
    round: rayShape(polarSdf(() => 43)),
    star: rayShape(polarSdf((t) => 47 * (0.62 + 0.38 * Math.pow((Math.cos(t * 5) + 1) / 2, 1.5))), 0, 0),
    flower: rayShape(polarSdf((t) => 45 * (0.76 + 0.24 * Math.pow(Math.abs(Math.cos(t * 3)), 0.7)))),
    heart: rayShape(polySdf(HEART_POLY), 0, -3),
    teddy: rayShape(teddySdf, 0, -2),
    biscuit: rayShape(roundRectSdf(47, 35, 11)),
  };
  const shapePath = (shape, inset = 0) => SHAPES[shape].loops(inset).map((l) => ptsToPath(resample(l, Math.max(24, Math.round(l.length / 2))))).join('');

  // ---------------------------------------------------------------- palette (flat)
  const DOUGH = {
    vanilla: { fill: '#f8d7a4', dot: '#cf8a52' },
    cocoa: { fill: '#9b5f3f', dot: '#6c3c25' },
    raw: { fill: '#fdeed6', dot: '#ebcfa3' },
    burnt: { fill: '#5f3e2f', dot: '#3b251a' },
  };
  const ICING = {
    pink: ['#ffadc9', '#ec84a8'],
    cherry: ['#f97b8f', '#d9576c'],
    white: ['#fffaf2', '#ebd8c7'],
    lemon: ['#ffe27a', '#e9bd45'],
    mint: ['#a6e5c7', '#72c5a0'],
    lavender: ['#cdb8f5', '#a58ddf'],
    sky: ['#a9d8f7', '#76b3dd'],
    cocoa: ['#8a5236', '#6a3a24'],
  };
  const SPRINKLES = ['#ff7eb0', '#ffc94d', '#6fd0a8', '#7fbcf5', '#b896f5', '#ff9a6b'];
  const PIPE = '#fffaf2', PIPE_EDGE = '#dcbca6';

  // ---------------------------------------------------------------- flat pieces
  function dot(x, y, r, c) { return `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${c}"/>`; }
  function ringDots(shape, inset, n, r, c, phase = 0) {
    const pts = SHAPES[shape].pts(inset, 240);
    let s = '';
    for (let i = 0; i < n; i++) { const p = pts[Math.floor(((i + phase) / n) * 240) % 240]; s += dot(p[0], p[1], r, c); }
    return s;
  }
  function gridDots(shape, inset, gap, r, colors, filter = () => true) {
    const sdf = SHAPES[shape].sdf;
    let s = '', n = 0;
    for (let row = -6; row <= 6; row++) {
      for (let col = -6; col <= 6; col++) {
        const x = col * gap + (row % 2 ? gap / 2 : 0), y = row * gap * 0.87;
        if (sdf(x, y) < -inset && filter(x, y)) s += dot(x, y, r, Array.isArray(colors) ? colors[n++ % colors.length] : colors);
      }
    }
    return s;
  }
  function sprinkleField(shape, inset, seed, n, colors = SPRINKLES) {
    const r = rng(seed), sdf = SHAPES[shape].sdf;
    let s = '', tries = 0;
    while (n > 0 && tries++ < 2000) {
      const x = (r() - 0.5) * 96, y = (r() - 0.5) * 96;
      if (sdf(x, y) >= -inset) continue;
      s += `<rect x="${f(x - 3.6)}" y="${f(y - 1.3)}" width="7.2" height="2.6" rx="1.3" fill="${colors[Math.floor(r() * colors.length)]}" transform="rotate(${Math.round(r() * 180)} ${f(x)} ${f(y)})"/>`;
      n--;
    }
    return s;
  }
  function piped(d, color = PIPE, w = 3.4, edge = PIPE_EDGE) {
    return `<path d="${d}" fill="none" stroke="${edge}" stroke-width="${w + 1.8}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  function pipedDots(shape, inset, n, r = 2.6, color = PIPE, edge = PIPE_EDGE, phase = 0.5) {
    const pts = SHAPES[shape].pts(inset, 240);
    let s = '';
    for (let i = 0; i < n; i++) { const p = pts[Math.floor(((i + phase) / n) * 240) % 240]; s += `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r + 0.8}" fill="${edge}"/><circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="${color}"/>`; }
    return s;
  }
  const icing = (shape, inset, key) => `<path d="${shapePath(shape, inset)}" fill="${ICING[key][0]}" stroke="${ICING[key][1]}" stroke-width="2" stroke-linejoin="round"/>`;
  function clipTo(shape, inset, inner) {
    const id = nid('cp');
    return `<clipPath id="${id}"><path d="${shapePath(shape, inset)}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
  }

  // the simple pressed-in marks every plain cookie has
  function plainMarks(shape, c) {
    switch (shape) {
      case 'scallop':
        return ringDots('scallop', 10, 16, 2.1, c) +
          `<text x="0" y="4.6" text-anchor="middle" font-family="'Arial Rounded MT Bold','Trebuchet MS',Verdana,sans-serif" font-weight="700" font-size="12.5" letter-spacing=".6" fill="${c}">BISCUIT</text>`;
      case 'round':
        return ringDots('round', 7, 18, 1.8, c) +
          `<text x="0" y="4.5" text-anchor="middle" font-family="'Arial Rounded MT Bold','Trebuchet MS',Verdana,sans-serif" font-weight="700" font-size="12.5" letter-spacing=".6" fill="${c}">BISCUIT</text>`;
      case 'heart': return gridDots('heart', 9, 19, 3, c);
      case 'teddy': return teddyFace(c, c);
      case 'star': {
        let s = dot(0, 0, 2.6, c);
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; s += dot(Math.sin(a) * 25, -Math.cos(a) * 25, 2.6, c); }
        return s;
      }
      case 'flower': {
        let s = '';
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; s += dot(Math.sin(a) * 28, -Math.cos(a) * 28, 2.6, c); }
        return s;
      }
      case 'biscuit': {
        let s = '';
        for (const y of [-11, 11]) for (const x of [-27, -9, 9, 27]) s += dot(x, y, 2.5, c);
        return s;
      }
    }
    return '';
  }
  function teddyFace(eye, nose) {
    return dot(-10, -22, 3, eye) + dot(10, -22, 3, eye) +
      `<ellipse cx="0" cy="-14" rx="3.4" ry="2.6" fill="${nose}"/><path d="M-3.8 -10 Q0 -7 3.8 -10" fill="none" stroke="${nose}" stroke-width="1.7" stroke-linecap="round"/>`;
  }

  // ---------------------------------------------------------------- cookie
  // cookie(shape, opts): opts.dough, opts.deco (a function returning {body})
  function cookie(shape, opts = {}) {
    const size = opts.size || 120;
    const d = DOUGH[opts.dough || 'vanilla'];
    let body = `<path d="${shapePath(shape)}" fill="${d.fill}" stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round"/>`;
    body += opts.deco ? opts.deco(shape, d).body : plainMarks(shape, d.dot);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 120 120" width="${size}" height="${size}">${body}</svg>`;
  }
  const TEDDY_POLY = null; // kept for older callers

  // ---------------------------------------------------------------- designs
  const DESIGNS = {
    pinkScallop: {
      name: 'Pink lace', shape: 'scallop',
      deco: (s, d) => {
        let wavy = '';
        for (let i = 0; i <= 160; i++) {
          const t = (i / 160) * TAU, r = 25.5 + 3.4 * Math.pow(Math.abs(Math.cos(t * 7)), 0.5);
          wavy += (i ? 'L' : 'M') + `${f(Math.sin(t) * r)} ${f(-Math.cos(t) * r)}`;
        }
        return { body: ringDots('scallop', 8, 14, 2, d.dot, 0.5) + `<circle r="28" fill="${ICING.pink[0]}" stroke="${ICING.pink[1]}" stroke-width="2"/>` +
          piped(wavy + 'Z', PIPE, 3) + ringDots('round', 33, 6, 2.6, PIPE) + dot(0, 0, 3.4, PIPE) };
      },
    },
    sprinkleRound: {
      name: 'Sprinkle party', shape: 'scallop',
      deco: (s) => ({ body: icing(s, 7, 'white') + sprinkleField(s, 11, 11, 26) }),
    },
    lemonDots: {
      name: 'Lemon drop', shape: 'round',
      deco: (s) => ({ body: icing(s, 6, 'lemon') + gridDots(s, 11, 13, 2.7, ['#ff7eb0', '#7fbcf5', '#6fd0a8', '#b896f5', '#ff9a6b']) }),
    },
    chocStripe: {
      name: 'Chocolate stripe', shape: 'round',
      deco: (s) => {
        let lines = '';
        for (let x = -30; x <= 30; x += 10) lines += piped(`M${x} -40 V40`, '#ffd3e0', 2.8, '#5a3020');
        return { body: icing(s, 5, 'cocoa') + clipTo(s, 9, lines) };
      },
    },
    sweetheart: {
      name: 'Sweetheart', shape: 'heart',
      deco: (s) => ({ body: icing(s, 6, 'cherry') + pipedDots(s, 11, 18, 2.4) +
        `<path d="M0 12 C-12 4 -12 -8 -5.5 -8 C-2 -8 0 -5.5 0 -3.5 C0 -5.5 2 -8 5.5 -8 C12 -8 12 4 0 12Z" fill="${PIPE}" stroke="${PIPE_EDGE}" stroke-width="1.6" stroke-linejoin="round"/>` }),
    },
    sprinkleHeart: {
      name: 'Confetti heart', shape: 'heart',
      deco: (s) => ({ body: icing(s, 6, 'pink') + piped(shapePath(s, 9), PIPE, 2.6) + sprinkleField(s, 13, 5, 20, ['#ffffff', '#ffc94d', '#7fbcf5', '#b896f5', '#6fd0a8']) }),
    },
    honeyTeddy: {
      name: 'Snow teddy', shape: 'teddy',
      deco: (s) => ({ body: icing(s, 3.5, 'white') + gridDots(s, 7, 10, 2.3, ['#ff7eb0', '#7fbcf5', '#ffc94d', '#6fd0a8', '#b896f5'], (x, y) => y > 3) +
        teddyFace('#6a3a24', '#6a3a24') + `<ellipse cx="-13" cy="-11" rx="3.4" ry="2.2" fill="#ffadc9"/><ellipse cx="13" cy="-11" rx="3.4" ry="2.2" fill="#ffadc9"/>` +
        dot(-20.5, -34, 3.8, '#ffadc9') + dot(20.5, -34, 3.8, '#ffadc9') }),
    },
    cocoaTeddy: {
      name: 'Cocoa teddy', shape: 'teddy', dough: 'cocoa',
      deco: () => ({ body: teddyFace(PIPE, PIPE) + piped('M-8 8 L8 16 M8 8 L-8 16', '#ffadc9', 3) + dot(0, 12, 2.4, '#ffadc9') +
        dot(0, 23, 2.6, PIPE) + dot(0, 31, 2.6, PIPE) + dot(-20.5, -34, 3.6, '#ffadc9') + dot(20.5, -34, 3.6, '#ffadc9') }),
    },
    twinkleStar: {
      name: 'Twinkle star', shape: 'star',
      deco: (s) => {
        let tips = '';
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; tips += dot(Math.sin(a) * 27, -Math.cos(a) * 27, 2.6, PIPE); }
        return { body: icing(s, 6, 'lemon') + piped(shapePath(s, 11), PIPE, 2.6) + tips + dot(0, 0, 4.4, '#ff7eb0') };
      },
    },
    mintFlower: {
      name: 'Mint daisy', shape: 'flower',
      deco: (s) => {
        let petals = '';
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; petals += dot(Math.sin(a) * 27, -Math.cos(a) * 27, 3, PIPE) + dot(Math.sin(a) * 18, -Math.cos(a) * 18, 1.8, PIPE); }
        return { body: icing(s, 6, 'mint') + petals + `<circle r="10" fill="${ICING.lemon[0]}" stroke="${ICING.lemon[1]}" stroke-width="2"/>` + dot(0, 0, 2.4, '#ff9a6b') };
      },
    },
    lavenderSwirl: {
      name: 'Lavender swirl', shape: 'round',
      deco: (s) => {
        let d = '';
        for (let i = 0; i <= 120; i++) {
          const t = (i / 120) * 3.2 * TAU, r = 2 + (i / 120) * 27;
          d += (i ? 'L' : 'M') + `${f(Math.cos(t) * r)} ${f(Math.sin(t) * r)}`;
        }
        return { body: icing(s, 6, 'lavender') + piped(d, PIPE, 2.6) };
      },
    },
    chocoBiscuit: {
      name: 'Chocolate dip biscuit', shape: 'biscuit',
      deco: (s, d) => {
        let b = '';
        for (const y of [-11, 11]) for (const x of [-27, -9]) b += dot(x, y, 2.5, d.dot);
        const clip = nid('cl');
        b += `<clipPath id="${clip}"><path d="M6 -60 C12 -20 0 20 12 60 L70 60 L70 -60Z"/></clipPath><g clip-path="url(#${clip})">` +
          `<path d="${shapePath(s)}" fill="${ICING.cocoa[0]}" stroke="${OUT}" stroke-width="3.4"/>` + sprinkleField(s, 5, 3, 12, ['#ff7eb0', '#ffffff', '#ffc94d', '#7fbcf5']) + `</g>` +
          `<path d="M6 -35 C12 -20 0 20 10 35" fill="none" stroke="${ICING.cocoa[1]}" stroke-width="2.2"/>`;
        return { body: b };
      },
    },
  };
  // ---------------------------------------------------------------- v3: four shapes x four finishes
  const SET_SHAPES = ['scallop', 'heart', 'teddy', 'flower'];
  const FINISHES = {
    sprinkle: { name: 'Sprinkle party', bag: 'sprinkle' },
    chocDip: { name: 'Chocolate dip', bag: 'chocDip' },
    chocStripe: { name: 'Chocolate stripe', bag: 'chocStripe' },
    pinkLace: { name: 'Pink lace', bag: 'pinkLace' },
  };
  const LACE = ['#ffadc9', '#e8709a', '#d85a88'];
  function evenSprinkles(shape, inset, seed, gap = 10.5, colors = SPRINKLES, keep = () => true) {
    // a jittered grid, so sprinkles cover the whole cookie evenly
    const r = rng(seed), sdf = SHAPES[shape].sdf;
    let s = '';
    for (let row = -6; row <= 6; row++) for (let col = -6; col <= 6; col++) {
      const x = col * gap + (row % 2 ? gap / 2 : 0) + (r() - 0.5) * gap * 0.5, y = row * gap * 0.87 + (r() - 0.5) * gap * 0.5;
      const pick = r(), rot = Math.round(r() * 180);
      if (sdf(x, y) >= -inset || !keep(x, y)) continue;
      s += `<rect x="${f(x - 3.5)}" y="${f(y - 1.3)}" width="7" height="2.6" rx="1.3" fill="${colors[Math.floor(pick * colors.length)]}" transform="rotate(${rot} ${f(x)} ${f(y)})"/>`;
    }
    return s;
  }
  // the teddy's icing: one smooth flat shape that follows his silhouette with an even dough rim
  const TEDDY_COAT = 3;
  // A snug, even icing coat: strokes are centred on the path, so clipping the cookie's own
  // outline and stroking it gives an inset that is exactly even everywhere, even in the armpits.
  function coat(shape, fill, edge, dough, rim = 3.6, edgeW = 2.2, region = '', inner = '') {
    const p = shapePath(shape), id = nid('ct');
    return `<clipPath id="${id}"><path d="${p}"/></clipPath><g clip-path="url(#${id})"><g ${region}>` +
      `<path d="${p}" fill="${fill}"/>${inner}<path d="${p}" fill="none" stroke="${edge}" stroke-width="${2 * (rim + edgeW)}"/>` +
      `<path d="${p}" fill="none" stroke="${dough}" stroke-width="${2 * rim}"/></g></g>`;
  }
  const outline = (shape) => `<path d="${shapePath(shape)}" fill="none" stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round"/>`;
  // a round tummy patch for the teddy
  const tummy = (fill, edge) => `<ellipse cx="0" cy="14" rx="17" ry="15.5" fill="${fill}" stroke="${edge}" stroke-width="2.2"/>`;
  function finishBody(finish, shape, d) {
    const face = shape === 'teddy';
    const inset = face ? TEDDY_COAT : 5;
    switch (finish) {
      case 'sprinkle':
        if (face) {
          // white icing over the whole bear, sprinkles everywhere except his face
          return coat(shape, ICING.white[0], ICING.white[1], d.fill) + outline(shape) +
            evenSprinkles(shape, 6, 31, 8.5, SPRINKLES, (x, y) => y > -3 || Math.abs(x) > 22 && y > -34) + teddyFace('#6a3a24', '#6a3a24');
        }
        return icing(shape, 6, 'white') + evenSprinkles(shape, 9.5, shape.length * 7, 10.5, SPRINKLES);
      case 'chocDip': {
        // the bottom of the cookie dipped in chocolate, with a few sprinkles on the dip
        let wave = 'M-70 5';
        for (let x = -70; x < 70; x += 10) wave += ` Q${x + 5} ${x % 20 === 0 ? 11 : -1} ${x + 10} 5`;
        const id = nid('dip');
        const bare = plainMarksBare(shape, d.dot);
        return bare + `<clipPath id="${id}"><path d="${wave} L70 70 L-70 70Z"/></clipPath><g clip-path="url(#${id})">` +
          `<path d="${shapePath(shape)}" fill="${ICING.cocoa[0]}" stroke="${OUT}" stroke-width="3.4" stroke-linejoin="round"/>` +
          evenSprinkles(shape, 7, 9, 12, ['#ff7eb0', '#ffffff', '#ffc94d', '#7fbcf5']) + `</g>` +
          `<clipPath id="${id}b"><path d="${shapePath(shape, 1.5)}"/></clipPath><path d="${wave}" fill="none" stroke="${ICING.cocoa[1]}" stroke-width="2.4" clip-path="url(#${id}b)"/>`;
      }
      case 'chocStripe': {
        let stripes = '';
        for (let x = -48; x <= 48; x += 11) stripes += `<rect x="${x - 2.4}" y="-60" width="4.8" height="120" fill="#ffadc9"/>`;
        if (face) {
          // a pink head with his face, a chocolate body with pink stripes
          const id = nid('tb');
          const head = `clip-path="url(#${id}h)"`, body = `clip-path="url(#${id}b)"`;
          return `<clipPath id="${id}h"><path d="M-60 -60 H60 V-4 Q0 4 -60 -4Z"/></clipPath><clipPath id="${id}b"><path d="M-60 60 H60 V-4 Q0 4 -60 -4Z"/></clipPath>` +
            coat(shape, ICING.cocoa[0], ICING.cocoa[1], d.fill, 3.6, 2.2, body, stripes) +
            coat(shape, LACE[0], LACE[2], d.fill, 3.6, 2.2, head) +
            `<g clip-path="url(#${id}c)"><clipPath id="${id}c"><path d="${shapePath(shape, 4)}"/></clipPath><path d="M-60 -4 Q0 4 60 -4" fill="none" stroke="${LACE[2]}" stroke-width="2.2"/></g>` +
            outline(shape) + teddyFace('#a33d62', '#a33d62');
        }
        return icing(shape, inset, 'cocoa') + clipTo(shape, inset + 1, stripes);
      }
      case 'pinkLace':
        // all pink with a darker pink outline: no dots
        if (face) return coat(shape, LACE[0], LACE[2], d.fill) + outline(shape) + teddyFace('#a33d62', '#a33d62');
        return `<path d="${shapePath(shape, inset)}" fill="${LACE[0]}" stroke="${LACE[2]}" stroke-width="2.4" stroke-linejoin="round"/>`;
    }
    return '';
  }
  // plain marks for the part of a cookie that stays bare (used under a dip)
  function plainMarksBare(shape, c) {
    if (shape === 'scallop') return ringDots('scallop', 10, 16, 2.1, c);
    return plainMarks(shape, c);
  }
  for (const sh of SET_SHAPES) for (const [fk, F] of Object.entries(FINISHES)) {
    DESIGNS[`${fk}-${sh}`] = { name: F.name, finish: fk, shape: sh, deco: (s, d) => ({ body: finishBody(fk, s, d) }) };
  }

  function design(key, size) {
    const D = DESIGNS[key];
    return cookie(D.shape, { size, dough: D.dough, deco: D.deco });
  }
  // a cookie's inner body without its svg wrapper (for things held, in ovens or on shelves)
  function innerCookie(shape, dough, deco) {
    return cookie(shape, { dough, deco }).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  }


  // ---------------------------------------------------------------- Hazel
  // a smooth tapered limb along a quadratic curve, with a rounded end
  function limb(p0, c, p1, w0, w1) {
    const L = [], R = [];
    const N = 18;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0];
      const y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1];
      const dx = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]);
      const dy = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
      const l = Math.hypot(dx, dy) || 1;
      const w = lerp(w0, w1, t) / 2;
      L.push([x - (dy / l) * w, y + (dx / l) * w]);
      R.push([x + (dy / l) * w, y - (dx / l) * w]);
    }
    const end = R[N], w = w1 / 2;
    let d = 'M' + L.map((p) => `${f(p[0])} ${f(p[1])}`).join('L');
    d += `A${f(w)} ${f(w)} 0 0 0 ${f(end[0])} ${f(end[1])}`;
    d += 'L' + R.reverse().map((p) => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
    return d;
  }

  const HZ = {
    quill: '#8c5a3b', quillLo: '#6c422b', quillHi: '#b07a52',
    face: '#fdebd3', faceLo: '#f3d3b0', ear: '#f0caa4', earIn: '#f6a7b6',
    skin: '#f3d2ad', dress: '#f6a9b9', dressLo: '#e3869b', dressHi: '#ffc9d4',
    apron: '#fffaf3', apronLo: '#eedfd2', shoe: '#c9575a', sock: '#fffaf3', blush: '#ff9fb4',
  };

  // soft quills: rounded tips that curl outward, fading out towards the chin
  function quillLayer(cx, cy, base, amp, spikes, phase, sweep) {
    const pts = [];
    const n = 420;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU; // 0 = top
      const up = Math.cos(t);
      const k = Math.pow(Math.max(0, Math.min(1, (up + 0.45) / 1.0)), 0.8);
      const s = Math.pow((1 + Math.cos(spikes * t + phase)) / 2, 2.4);
      const r = base + k * (4 + amp * s);
      const t2 = t + sweep * s * k * Math.sign(Math.sin(t));
      pts.push([cx + Math.sin(t2) * r * 1.05, cy - Math.cos(t2) * r]);
    }
    return ptsToPath(pts);
  }

  // pose: 'whisk' | 'tray' | 'cheer' | 'oops'
  function hazel(pose = 'whisk', size = 220) {
    const g = { qt: nid('qt'), q: nid('q'), fc: nid('fc'), dr: nid('dr'), ap: nid('ap'), sk: nid('sk') };
    const defs = `
      <radialGradient id="${g.q}" cx="0.45" cy="0.3" r="0.75"><stop offset="0" stop-color="${HZ.quillHi}"/><stop offset=".6" stop-color="${HZ.quill}"/><stop offset="1" stop-color="${HZ.quillLo}"/></radialGradient>
      <radialGradient id="${g.qt}" gradientUnits="userSpaceOnUse" cx="110" cy="108" r="70"><stop offset="0" stop-color="${HZ.quill}"/><stop offset=".74" stop-color="${HZ.quill}"/><stop offset=".88" stop-color="#b48660"/><stop offset="1" stop-color="#e8cba6"/></radialGradient>
      <radialGradient id="${g.fc}" cx="0.45" cy="0.4" r="0.7"><stop offset="0" stop-color="#fff6e8"/><stop offset=".7" stop-color="${HZ.face}"/><stop offset="1" stop-color="${HZ.faceLo}"/></radialGradient>
      <linearGradient id="${g.dr}" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="${HZ.dressHi}"/><stop offset=".45" stop-color="${HZ.dress}"/><stop offset="1" stop-color="${HZ.dressLo}"/></linearGradient>
      <linearGradient id="${g.ap}" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${HZ.apronLo}"/></linearGradient>
      <linearGradient id="${g.sk}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe3c6"/><stop offset="1" stop-color="#e9bd92"/></linearGradient>`;
    const st = `stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
    const arm = (p0, c, p1) => `<path d="${limb(p0, c, p1, 10, 8)}" fill="url(#${g.sk})" ${st}/>`;
    const paw = (x, y, r = 6.2) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g.sk})" ${st}/>`;

    // ---- arms by pose (drawn before or after the body as needed)
    let armsBack = '', armsFront = '', held = '', extras = '';
    const LS = [86, 176], RS = [134, 176]; // shoulders
    if (pose === 'whisk') {
      armsFront += arm(LS, [74, 204], [80, 228]) + paw(81, 229);
      armsFront += arm(RS, [158, 186], [158, 158]) + '';
      held += whisk(160, 150, -14);
      held += paw(158, 156);
    } else if (pose === 'tray') {
      armsFront += arm(LS, [72, 200], [88, 214]) + arm(RS, [148, 200], [132, 214]);
      held += tray(110, 212);
      held += paw(86, 214) + paw(134, 214);
    } else if (pose === 'cheer') {
      armsBack += arm(LS, [64, 162], [62, 132]) + paw(62, 128) + arm(RS, [156, 162], [158, 132]) + paw(158, 128);
      extras += sparkle(40, 112, 9, '#ffc94d') + sparkle(182, 100, 7, '#ff9cc4') + sparkle(176, 146, 5, '#8fd3ff') + heartIcon(44, 150, 8);
    } else if (pose === 'oops') {
      armsFront += arm(LS, [82, 200], [100, 206]) + arm(RS, [138, 200], [120, 206]);
      held += `<g transform="translate(110 208) scale(.36)">${innerCookie('round', 'burnt')}</g>`;
      held += paw(98, 207) + paw(122, 207);
      held += smoke(110, 192);
    }

    // ---- legs and shoes
    let legs = '';
    for (const [x, tilt] of [[100, -2], [120, 2]]) {
      legs += `<path d="${limb([x, 262], [x + tilt * 0.5, 282], [x + tilt, 302], 10, 8.5)}" fill="url(#${g.sk})" ${st}/>`;
      legs += `<path d="M${x + tilt - 5.5} 296 h11 v6 a5.5 3 0 0 1 -11 0z" fill="${HZ.sock}" ${st} stroke-width="2"/>`;
      legs += `<path d="M${x + tilt - 9} 310 C${x + tilt - 10} 300 ${x + tilt + 10} 300 ${x + tilt + 9} 310 C${x + tilt + 9} 315 ${x + tilt - 9} 315 ${x + tilt - 9} 310Z" fill="${HZ.shoe}" ${st}/>`;
      legs += `<path d="M${x + tilt - 5} 305 q3 -2.5 6 -2" fill="none" stroke="#f3a3a0" stroke-width="2" stroke-linecap="round"/>`;
    }

    // ---- dress, apron, collar, sleeves
    const dress = `<path d="M98 160 C90 162 86 166 85 174 C80 204 74 234 68 256 C66 266 72 270 80 271 C96 274 124 274 140 271 C148 270 154 266 152 256 C146 234 140 204 135 174 C134 166 130 162 122 160 Z" fill="url(#${g.dr})" ${st}/>`;
    const dressFolds = `<path d="M92 230 Q90 250 86 268 M128 230 Q130 250 134 268" fill="none" stroke="${HZ.dressLo}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`;
    const apron = `<path d="M96 178 C104 175 116 175 124 178 L126 204 L94 204 Z" fill="url(#${g.ap})" ${st} stroke-width="2.2"/>` +
      `<path d="M90 204 C102 201 118 201 130 204 C134 226 137 244 138 256 C130 264 90 264 82 256 C83 244 86 226 90 204 Z" fill="url(#${g.ap})" ${st} stroke-width="2.2"/>` +
      ruffle(84, 258, 136, 259) +
      `<path d="M86 204 C100 199 120 199 134 204" fill="none" stroke="${HZ.dressLo}" stroke-width="5.5" stroke-linecap="round"/>` +
      `<path d="M86 204 C100 199 120 199 134 204" fill="none" stroke="${HZ.dressHi}" stroke-width="2" stroke-linecap="round" opacity=".8"/>` +
      `<path d="M101 224 h18 v12 a5 5 0 0 1 -5 5 h-8 a5 5 0 0 1 -5 -5z" fill="#fff" stroke="${HZ.apronLo}" stroke-width="1.8"/>` +
      `<path d="M110 236 C104 232 104 227 107.5 227 C109 227 110 228.5 110 229.5 C110 228.5 111 227 112.5 227 C116 227 116 232 110 236Z" fill="${HZ.blush}"/>` +
      `<path d="M96 178 L89 168 M124 178 L131 168" stroke="${HZ.apronLo}" stroke-width="4" stroke-linecap="round"/><path d="M96 178 L89 168 M124 178 L131 168" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`;
    const collar = `<path d="M110 162 C104 170 94 172 90 164 C90 160 96 158 102 158 Z" fill="#fffaf3" ${st} stroke-width="2.2"/><path d="M110 162 C116 170 126 172 130 164 C130 160 124 158 118 158 Z" fill="#fffaf3" ${st} stroke-width="2.2"/>`;
    const sleeve = (x, flip) => {
      const s = flip ? -1 : 1;
      return `<path d="M${x + s * 8} 164 C${x - s * 6} 162 ${x - s * 12} 172 ${x - s * 10} 182 C${x - s * 8} 188 ${x + s * 2} 188 ${x + s * 8} 184 Z" fill="url(#${g.dr})" ${st} stroke-width="2.4"/>` +
        `<path d="M${x - s * 9} 181 C${x - s * 6} 187 ${x + s * 3} 187 ${x + s * 7} 183" fill="none" stroke="#fffaf3" stroke-width="2.6" stroke-linecap="round"/>`;
    };

    // ---- head
    const eyes = (() => {
      if (pose === 'cheer') return `<path d="M85 112 Q92 103 99 112 M121 112 Q128 103 135 112" fill="none" stroke="#3d2418" stroke-width="3" stroke-linecap="round"/>`;
      let e = '';
      for (const x of [92, 128]) {
        e += `<ellipse cx="${x}" cy="111" rx="6.2" ry="7.6" fill="#3d2418"/><ellipse cx="${x}" cy="113" rx="4.2" ry="4.6" fill="#5d3a28"/>` +
          `<circle cx="${x - 2.2}" cy="107.6" r="2.4" fill="#fff"/><circle cx="${x + 2}" cy="114.5" r="1.1" fill="#fff" opacity=".85"/>`;
      }
      if (pose === 'oops') e += `<path d="M85 101 Q91 97 98 100 M135 101 Q129 97 122 100" fill="none" stroke="${HZ.quillLo}" stroke-width="2.4" stroke-linecap="round"/>`;
      return e;
    })();
    const mouth = pose === 'cheer'
      ? `<path d="M103.5 133 Q110 144 116.5 133 Z" fill="#a8434f" stroke="#3d2418" stroke-width="2" stroke-linejoin="round"/><path d="M106.5 138 Q110 141 113.5 138" fill="#ff8fa3"/>`
      : pose === 'oops'
        ? `<path d="M103 135 q2.4 -2.5 4.8 0 t4.8 0 t4.8 0" fill="none" stroke="#3d2418" stroke-width="2" stroke-linecap="round"/>`
        : `<path d="M104 132.5 Q107 136.5 110 133 Q113 136.5 116 132.5" fill="none" stroke="#3d2418" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
    const head = `
      <path d="${quillLayer(110, 106, 50, 17, 13, 0, -0.1)}" fill="${HZ.quillLo}" ${st}/>
      <path d="${quillLayer(110, 108, 47, 14, 13, Math.PI, -0.09)}" fill="url(#${g.qt})" ${st} stroke-width="2"/>
      <g>${ear(69, 82, -1)}${ear(151, 82, 1)}</g>
      <path d="M110 68 C140 68 157 86 157 108 C157 136 136 152 110 152 C84 152 63 136 63 108 C63 86 80 68 110 68Z" fill="url(#${g.fc})" ${st}/>
      <path d="M70 100 C68 80 88 64 110 64 C132 64 152 80 150 100 Q144 92 138 96 Q134 86 126 92 Q120 82 110 90 Q100 82 94 92 Q86 86 82 96 Q76 92 70 100Z" fill="url(#${g.q})" ${st} stroke-width="2.2"/>
      <path d="M92 84 q6 -5 12 -4 M118 80 q6 1 10 6" fill="none" stroke="${HZ.quillHi}" stroke-width="2.2" stroke-linecap="round" opacity=".8"/>
      <ellipse cx="79" cy="125" rx="8" ry="5" fill="${HZ.blush}" opacity=".6"/><ellipse cx="141" cy="125" rx="8" ry="5" fill="${HZ.blush}" opacity=".6"/>
      ${eyes}
      <ellipse cx="110" cy="128" rx="15" ry="10.5" fill="#fff8ee" stroke="${HZ.faceLo}" stroke-width="1.6"/>
      <ellipse cx="110" cy="122.5" rx="6.4" ry="4.8" fill="#3d2418"/><ellipse cx="108" cy="120.8" rx="2.2" ry="1.3" fill="#fff" opacity=".9"/>
      ${mouth}
      ${pose === 'oops' ? `<path d="M154 92 C150 100 150 106 154 108 C158 106 158 100 154 92Z" fill="#bfe6ff" stroke="#6aa8d8" stroke-width="1.6"/>` : ''}
      ${toque(110, 72)}`;

    const shadow = `<ellipse cx="110" cy="314" rx="44" ry="6.5" fill="rgba(107,63,42,.16)"/>`;
    const body = shadow + armsBack + legs + dress + dressFolds + apron + collar + sleeve(86, false) + sleeve(134, true) + armsFront + held + head + extras;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 8 180 316" width="${size}" height="${f((size * 316) / 180)}"><defs>${defs}</defs>${body}</svg>`;

    function ear(x, y, s) {
      return `<ellipse cx="${x}" cy="${y}" rx="11" ry="10.5" transform="rotate(${s * 20} ${x} ${y})" fill="${HZ.ear}" ${st}/>` +
        `<ellipse cx="${x + s}" cy="${y + 1}" rx="6" ry="5.5" transform="rotate(${s * 20} ${x} ${y})" fill="${HZ.earIn}"/>`;
    }
    function quillStrokes() {
      // a few soft curved strokes to suggest layered quills
      let s = '';
      const r = rng(4);
      for (let i = 0; i < 11; i++) {
        const t = -1.75 + (i / 10) * 3.5;
        const R = 54 + r() * 4;
        const x = 110 + Math.sin(t) * R * 1.06, y = 106 - Math.cos(t) * R * 0.97;
        const x2 = 110 + Math.sin(t + 0.05) * (R - 10), y2 = 106 - Math.cos(t + 0.05) * (R - 10);
        s += `<path d="M${f(x)} ${f(y)} Q${f((x + x2) / 2 + 2)} ${f((y + y2) / 2)} ${f(x2)} ${f(y2)}" fill="none" stroke="${HZ.quillLo}" stroke-width="1.8" stroke-linecap="round" opacity=".55"/>`;
      }
      return s;
    }
    function toque(x, y) {
      return `<g transform="rotate(-9 ${x} ${y})">
        <path d="M${x - 24} ${y - 6} C${x - 40} ${y - 12} ${x - 38} ${y - 38} ${x - 20} ${y - 36} C${x - 18} ${y - 54} ${x + 8} ${y - 58} ${x + 12} ${y - 42} C${x + 28} ${y - 52} ${x + 44} ${y - 30} ${x + 26} ${y - 8} Z" fill="#fffdf9" ${st}/>
        <path d="M${x - 14} ${y - 34} C${x - 12} ${y - 22} ${x - 12} ${y - 16} ${x - 14} ${y - 8} M${x + 10} ${y - 40} C${x + 8} ${y - 28} ${x + 8} ${y - 18} ${x + 10} ${y - 8}" fill="none" stroke="#eadcd0" stroke-width="2" stroke-linecap="round"/>
        <path d="M${x - 25} ${y - 10} C${x - 8} ${y - 14} ${x + 10} ${y - 14} ${x + 27} ${y - 10} L${x + 26} ${y + 2} C${x + 8} ${y - 2} ${x - 8} ${y - 2} ${x - 24} ${y + 2} Z" fill="#fff" ${st}/>
        <path d="M${x - 22} ${y - 5} C${x - 8} ${y - 8} ${x + 8} ${y - 8} ${x + 24} ${y - 5}" fill="none" stroke="${HZ.dress}" stroke-width="3" stroke-linecap="round"/>
        <path d="M${x - 26} ${y - 26} q2 -8 9 -9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      </g>`;
    }
  }
  function ruffle(x0, y0, x1, y1) {
    let d = `M${x0} ${y0}`;
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
      const ya = lerp(y0, y1, i / n), yb = lerp(y0, y1, (i + 1) / n);
      const bow = Math.sin(((i + 0.5) / n) * Math.PI) * 4;
      d += `Q${f((a + b) / 2)} ${f((ya + yb) / 2 + 7 + bow)} ${f(b)} ${f(yb)}`;
    }
    d += `C${x1 - 30} ${y1 - 6} ${x0 + 30} ${y0 - 6} ${x0} ${y0}Z`;
    return `<path d="${d}" fill="#fff" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>` +
      `<path d="M${x0 + 4} ${y0 + 2} C${x0 + 30} ${y0 - 2} ${x1 - 30} ${y1 - 2} ${x1 - 4} ${y1 + 1}" fill="none" stroke="${HZ.dress}" stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"/>`;
  }
  function whisk(x, y, rot) {
    let wires = '';
    for (const w of [-7, -3.5, 0, 3.5, 7]) wires += `<path d="M${x} ${y} C${x + w * 1.6} ${y - 14} ${x + w * 1.4} ${y - 30} ${x} ${y - 36}" fill="none" stroke="#9aa6b5" stroke-width="1.6"/>`;
    return `<g transform="rotate(${rot} ${x} ${y})">
      <path d="M${x} ${y} C${x - 13} ${y - 14} ${x - 11} ${y - 30} ${x} ${y - 36} C${x + 11} ${y - 30} ${x + 13} ${y - 14} ${x} ${y}" fill="rgba(220,230,240,.35)" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
      ${wires}
      <rect x="${x - 4}" y="${y - 2}" width="8" height="22" rx="4" fill="#f6a9b9" stroke="${OUT}" stroke-width="2.2"/>
      <rect x="${x - 2}" y="${y + 1}" width="2" height="14" rx="1" fill="#ffd3dc"/>
    </g>`;
  }
  function tray(x, y) {
    let s = `<path d="M${x - 40} ${y - 2} L${x + 40} ${y - 2} L${x + 36} ${y + 8} L${x - 36} ${y + 8} Z" fill="#c9d3df" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>` +
      `<path d="M${x - 36} ${y + 1} L${x + 36} ${y + 1}" stroke="#eef3f8" stroke-width="2" stroke-linecap="round"/>`;
    const cs = [['heart', 'sweetheart', -24], ['scallop', 'pinkScallop', 0], ['star', 'twinkleStar', 24]];
    for (const [, key, dx] of cs) {
      const D = DESIGNS[key];
      s += `<g transform="translate(${x + dx} ${y - 10}) scale(.27)">${innerCookie(D.shape, D.dough, D.deco)}</g>`;
    }
    return s;
  }
  function sparkle(x, y, r, c) {
    return `<path d="M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r}Z" fill="${c}" stroke="${OUT}" stroke-width="1.4" stroke-linejoin="round"/>`;
  }
  function heartIcon(x, y, r) {
    return `<path transform="translate(${x} ${y}) scale(${r / 10})" d="M0 9 C-12 1 -11 -9 -5 -9 C-2 -9 0 -7 0 -5 C0 -7 2 -9 5 -9 C11 -9 12 1 0 9Z" fill="#ff8fb2" stroke="${OUT}" stroke-width="1.6"/>`;
  }
  function smoke(x, y) {
    const w = (dx, h) => `<path d="M${x + dx} ${y} c-6 -6 6 -10 0 -16 c-6 -6 6 -10 0 -16" fill="none" stroke="#a79c9e" stroke-width="3.2" stroke-linecap="round" opacity=".75" transform="scale(1 ${h})" transform-origin="${x + dx} ${y}"/>`;
    return w(-8, 0.8) + w(2, 1) + w(12, 0.7);
  }


  // ---------------------------------------------------------------- kitchen props (flat)
  const SW = `stroke="${OUT}" stroke-width="3" stroke-linejoin="round"`;
  function oven(state = 'baking', size = 260) {
    const inside = ['empty', 'lit', 'burntlit'].includes(state) ? '' :
      `<g transform="translate(130 150)">` +
      [-44, 0, 44].map((dx, i) => `<g transform="translate(${dx} 6) scale(.3)">${innerCookie(['heart', 'scallop', 'star'][i], state === 'burnt' ? 'burnt' : 'vanilla')}</g>`).join('') + `</g>`;
    const glow = state === 'burnt' || state === 'burntlit' ? '#f08a5d' : state === 'empty' ? '#f7d9b8' : '#ffc46b';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 250" width="${size}" height="${f(size * 250 / 260)}">
      <rect x="34" y="224" width="22" height="16" rx="5" fill="#ec8a99" ${SW}/><rect x="204" y="224" width="22" height="16" rx="5" fill="#ec8a99" ${SW}/>
      <rect x="20" y="20" width="220" height="210" rx="30" fill="#fff1e6" ${SW}/>
      <path d="M22 66 V52 C22 34 36 22 52 22 H208 C224 22 238 34 238 52 V66 Z" fill="#f6a9b9" ${SW}/>
      ${dial(60, 44)}${dial(200, 44)}
      <g transform="translate(130 44)"><rect x="-34" y="-11" width="68" height="22" rx="11" fill="#fffaf2" stroke="${OUT}" stroke-width="2.6"/>
        <rect x="-29" y="-6" width="${['empty', 'lit', 'burntlit'].includes(state) ? 0 : state === 'burnt' ? 58 : 38}" height="12" rx="6" fill="${state === 'burnt' ? '#f0675c' : '#ffc94d'}"/></g>
      <rect x="40" y="86" width="180" height="126" rx="22" fill="#f3d4c2" ${SW}/>
      <rect x="54" y="100" width="152" height="98" rx="14" fill="${glow}" ${SW}/>
      <path d="M62 174 H198" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round" opacity=".45"/>
      ${inside}
      <rect x="72" y="74" width="116" height="10" rx="5" fill="#f6a9b9" stroke="${OUT}" stroke-width="2.6"/>
      ${state === 'burnt' ? [116, 130, 144].map((x) => `<path d="M${x} 140 c-6 -5 6 -9 0 -14 c-6 -5 6 -9 0 -14" fill="none" stroke="#fff1e6" stroke-width="3.4" stroke-linecap="round"/>`).join('') : ''}
    </svg>`;
    function dial(x, y) {
      return `<circle cx="${x}" cy="${y}" r="12" fill="#fffaf2" stroke="${OUT}" stroke-width="2.6"/><path d="M${x} ${y} L${x + 5} ${y - 7}" stroke="${OUT}" stroke-width="2.8" stroke-linecap="round"/>`;
    }
  }

  function tin(shape, filled = 'raw', size = 150) {
    // a shaped baking tin: a flat metal rim a little bigger than the cookie
    let s = `<path d="${shapePath(shape, -9)}" fill="#d3dce6" ${SW}/>` +
      `<path d="${shapePath(shape, -3)}" fill="#b9c6d4" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>`;
    if (filled) s += `<g transform="scale(.92)">${innerCookie(shape, filled)}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-66 -66 132 132" width="${size}" height="${size}">${s}</svg>`;
  }

  function shelf(width = 520, cookies = []) {
    let s = '';
    const y = 110;
    for (const x of [40, width - 40]) s += `<path d="M${x - 8} ${y + 16} L${x + 8} ${y + 16} L${x + 8} ${y + 30} Q${x} ${y + 46} ${x - 8} ${y + 30}Z" fill="#e7a874" ${SW}/>`;
    cookies.forEach((key, i) => {
      const D = DESIGNS[key] || { shape: key };
      const x = 60 + i * ((width - 120) / Math.max(1, cookies.length - 1));
      s += `<g transform="translate(${f(x)} ${y - 29}) scale(.66)">${innerCookie(D.shape, D.dough, D.deco)}</g>`;
    });
    s += `<rect x="8" y="${y}" width="${width - 16}" height="16" rx="6" fill="#f5c895" ${SW}/>`;
    let d = `M14 ${y + 16}`;
    const n = Math.round((width - 28) / 26), w = (width - 28) / n;
    for (let i = 0; i < n; i++) d += `a${f(w / 2)} ${f(w / 2.2)} 0 0 0 ${f(w)} 0`;
    s += `<path d="${d}Z" fill="#f6a9b9" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>`;
    for (let i = 0; i < n; i++) s += `<circle cx="${f(14 + w * i + w / 2)}" cy="${y + 24}" r="2" fill="#fffaf2"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 160" width="${width}" height="160">${s}</svg>`;
  }

  function specOf(spec) {
    if (typeof spec === 'string') return DESIGNS[spec] || { shape: spec };
    if (spec.design) return DESIGNS[spec.design];
    return { shape: spec.shape };
  }
  function orderBox(key, have = 1, need = 3, size = 190) {
    const D = specOf(key);
    const st = nid('st');
    let pips = '';
    for (let i = 0; i < need; i++) {
      const x = 95 + (i - (need - 1) / 2) * 20;
      pips += i < have
        ? `<circle cx="${x}" cy="164" r="6.5" fill="#6fd0a8" stroke="${OUT}" stroke-width="2.2"/><path d="M${x - 3.2} 164 l2.2 2.4 l4.2 -4.6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<circle cx="${x}" cy="164" r="6.5" fill="#fffaf2" stroke="${OUT}" stroke-width="2.2"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 196" width="${size}" height="${f(size * 196 / 190)}"><defs>
      <pattern id="${st}" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#fff4f6"/><rect width="9" height="18" fill="#ffd8e2"/></pattern></defs>
      <path d="M24 62 H166 V164 Q166 176 154 176 H36 Q24 176 24 164 Z" fill="url(#${st})" ${SW}/>
      <rect x="40" y="72" width="110" height="80" rx="16" fill="#fffaf2" stroke="${OUT}" stroke-width="2.6"/>
      <g transform="translate(95 112) scale(.55)">${innerCookie(D.shape, D.dough, D.deco)}</g>
      <path d="M18 50 Q18 42 26 42 H164 Q172 42 172 50 V62 Q172 68 166 68 H24 Q18 68 18 62 Z" fill="#ffc3d2" ${SW}/>
      <path d="M22 60 H168" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      <path d="M88 44 C80 58 74 64 66 70 L74 74 L78 66 C84 60 90 52 92 46Z" fill="#f0675c" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M102 44 C110 58 116 64 124 70 L116 74 L112 66 C106 60 100 52 98 46Z" fill="#f0675c" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M95 42 C86 22 58 18 60 34 C62 46 84 46 95 42Z" fill="#f0675c" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M95 42 C104 22 132 18 130 34 C128 46 106 46 95 42Z" fill="#f0675c" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M70 32 C76 28 84 32 88 38 M120 32 C114 28 106 32 102 38" fill="none" stroke="#c94a42" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="95" cy="40" rx="8" ry="7" fill="#ff8f9f" stroke="${OUT}" stroke-width="2.4"/>
      ${pips}
    </svg>`;
  }

  function wasteBin(size = 130) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 150" width="${size}" height="${f(size * 150 / 130)}">
      <path d="M22 46 L30 134 Q31 142 39 142 H91 Q99 142 100 134 L108 46 Z" fill="#f0675c" ${SW}/>
      <rect x="12" y="30" width="106" height="20" rx="8" fill="#f78a7f" ${SW}/>
      <rect x="32" y="78" width="66" height="28" rx="8" fill="#fffaf2" stroke="${OUT}" stroke-width="2.6"/>
      <text x="65" y="98" text-anchor="middle" font-family="'Arial Rounded MT Bold','Trebuchet MS',Verdana,sans-serif" font-weight="700" font-size="17" letter-spacing="1" fill="#d9483d">WASTE</text>
    </svg>`;
  }

  // the ingredient jar: four glass tubes that drain as dough is mixed
  const INGREDIENTS = [
    { key: 'flour', name: 'Flour', color: '#fffaf2', icon: 'sack' },
    { key: 'sugar', name: 'Sugar', color: '#ffc6db', icon: 'cube' },
    { key: 'butter', name: 'Butter', color: '#ffe27a', icon: 'butter' },
    { key: 'milk', name: 'Milk', color: '#cfe8ff', icon: 'milk' },
  ];
  function ingredientJar(levels = [0.85, 0.5, 0.25, 0.7], size = 220) {
    let tubes = '';
    INGREDIENTS.forEach((ing, i) => {
      const x = 38 + i * 38, top = 46, h = 104;
      const lv = levels[i];
      tubes += `<rect x="${x}" y="${top}" width="26" height="${h}" rx="13" fill="#fffdf9" stroke="${OUT}" stroke-width="2.6"/>`;
      const fh = (h - 8) * lv;
      if (fh > 1) tubes += `<rect x="${x + 4}" y="${f(top + 4 + (h - 8 - fh))}" width="18" height="${f(Math.max(fh, 9))}" rx="9" fill="${ing.color}" stroke="${OUT}" stroke-width="1.6"/>`;
      if (lv < 0.3) tubes += `<circle cx="${x + 13}" cy="${top - 10}" r="8" fill="#f0675c" stroke="${OUT}" stroke-width="2.2"/><rect x="${x + 11.6}" y="${top - 15}" width="2.8" height="6" rx="1.4" fill="#fff"/><circle cx="${x + 13}" cy="${top - 5.6}" r="1.5" fill="#fff"/>`;
      tubes += `<g transform="translate(${x + 13} ${top + h + 22})">${ingIcon(ing.icon)}</g>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200" width="${size}" height="${f(size * 200 / 220)}">
      <rect x="20" y="30" width="180" height="160" rx="28" fill="#ffd8bf" ${SW}/>
      <rect x="30" y="40" width="160" height="120" rx="20" fill="#fff4ea" stroke="${OUT}" stroke-width="2" opacity=".9"/>
      ${tubes}</svg>`;
  }
  function ingIcon(kind) {
    const st = `stroke="${OUT}" stroke-width="1.8" stroke-linejoin="round"`;
    switch (kind) {
      case 'sack': return `<path d="M-8 -6 Q-10 8 -6 9 H6 Q10 8 8 -6 Q4 -9 0 -8 Q-4 -9 -8 -6Z" fill="#fffaf2" ${st}/><circle cx="0" cy="2" r="2.4" fill="#f5c895"/>`;
      case 'cube': return `<path d="M-7 -3 L0 -7 L7 -3 V5 L0 9 L-7 5Z" fill="#ffc6db" ${st}/><path d="M-7 -3 L0 1 L7 -3 M0 1 V9" fill="none" stroke="${OUT}" stroke-width="1.4"/>`;
      case 'butter': return `<path d="M-9 -1 L-3 -6 H9 V3 L3 8 H-9Z" fill="#ffe27a" ${st}/><path d="M-9 -1 H3 V8 M3 -1 L9 -6" fill="none" stroke="${OUT}" stroke-width="1.4"/>`;
      default: return `<path d="M-6 -4 L-3 -9 H3 L6 -4 V8 Q6 9 5 9 H-5 Q-6 9 -6 8Z" fill="#cfe8ff" ${st}/><path d="M-6 -1 H6" stroke="#76b3dd" stroke-width="2"/>`;
    }
  }

  function mixingBowl(level = 0.7, size = 180) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140" width="${size}" height="${f(size * 140 / 180)}">
      <path d="M128 18 L104 64" stroke="${OUT}" stroke-width="10" stroke-linecap="round"/><path d="M128 18 L104 64" stroke="#f0b47e" stroke-width="5" stroke-linecap="round"/>
      ${level > 0 ? `<path d="M22 56 Q90 ${f(36 - level * 10)} 158 56 Q156 62 150 64 Q90 52 30 64 Q24 62 22 56Z" fill="#fdeed6" stroke="${OUT}" stroke-width="2.6"/>
` : `<ellipse cx="90" cy="58" rx="66" ry="7" fill="#7fb7e0"/>`}
      <path d="M16 56 H164 Q160 120 106 126 H74 Q20 120 16 56Z" fill="#a9d8f7" ${SW}/>
      <path d="M14 56 H166" stroke="${OUT}" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  const BAGS = {
    sprinkle: { c: ICING.white, extra: [[38, 40, '#ff7eb0'], [50, 50, '#7fbcf5'], [42, 62, '#ffc94d'], [52, 34, '#6fd0a8']].map(([x, y, k]) => `<rect x="${x - 4}" y="${y - 1.4}" width="8" height="2.8" rx="1.4" fill="${k}" transform="rotate(${x * 7} ${x} ${y})"/>`).join('') },
    chocDip: { c: ICING.cocoa, extra: '' },
    chocStripe: { c: ICING.cocoa, extra: '<path d="M33 30 L39 84 M45 30 L45 90 M57 30 L51 84" stroke="#ffadc9" stroke-width="4.5" stroke-linecap="round"/>' },
    pinkLace: { c: ['#ffadc9', '#d85a88'], extra: '<path d="M30 40 Q45 46 60 40 M33 56 Q45 62 57 56" fill="none" stroke="#d85a88" stroke-width="2.6" stroke-dasharray="0.1 6" stroke-linecap="round"/>' },
  };
  function pipingBag(colorKey, size = 90) {
    const bag = BAGS[colorKey];
    const c = bag ? bag.c : ICING[colorKey];
    if (bag) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120" width="${size}" height="${f(size * 120 / 90)}">
      <path d="M20 22 Q45 10 70 22 L50 96 Q45 102 40 96 Z" fill="${c[0]}" ${SW}/>${bag.extra}
      <path d="M20 22 Q45 34 70 22 Q66 12 45 12 Q24 12 20 22Z" fill="#fffaf2" ${SW}/>
      <path d="M40 94 L45 110 L50 94Z" fill="#c9d3de" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    </svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120" width="${size}" height="${f(size * 120 / 90)}">
      <path d="M20 22 Q45 10 70 22 L50 96 Q45 102 40 96 Z" fill="${c[0]}" ${SW}/>
      <path d="M20 22 Q45 34 70 22 Q66 12 45 12 Q24 12 20 22Z" fill="#fffaf2" ${SW}/>
      <path d="M40 94 L45 110 L50 94Z" fill="#c9d3de" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
    </svg>`;
  }

  function plate(size = 180) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 120" width="${size}" height="${f(size * 120 / 180)}">
      <path d="M70 84 L62 104 H118 L110 84Z" fill="#cdb8f5" ${SW}/>
      <ellipse cx="90" cy="70" rx="84" ry="26" fill="#cdb8f5" ${SW}/>
      <ellipse cx="90" cy="64" rx="76" ry="20" fill="#fffaf2" stroke="${OUT}" stroke-width="2.4"/>
      <ellipse cx="90" cy="64" rx="62" ry="14" fill="none" stroke="#e6d9f3" stroke-width="2" stroke-dasharray="3 5"/>
    </svg>`;
  }
  // stand-in for the baker until her final design is chosen: a chef-hat badge
  function bakerBadge(size = 120) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">
      <circle cx="60" cy="60" r="50" fill="#f6a9b9" ${SW}/>
      <circle cx="60" cy="60" r="41" fill="none" stroke="#fffaf2" stroke-width="2.4" stroke-dasharray="4 6" stroke-linecap="round"/>
      <path d="M36 66 C24 62 26 40 42 42 C44 26 66 22 70 36 C84 28 98 46 84 64 Z" fill="#fffdf9" ${SW}/>
      <path d="M36 64 C50 60 70 60 85 64 L84 78 C70 74 50 74 37 78 Z" fill="#fffdf9" ${SW}/>
      <path d="M39 70 C52 67 70 67 82 70" fill="none" stroke="#f0675c" stroke-width="3" stroke-linecap="round"/>
      <g transform="translate(60 94) scale(.2)">${innerCookie('heart', 'vanilla')}</g>
    </svg>`;
  }

  return { plate, bakerBadge, specOf, cookie, design, DESIGNS, SET_SHAPES, FINISHES, OUT, contours, smin, circ, ellipse, capsule, SHAPES, ICING, hazel, oven, tin, shelf, orderBox, wasteBin, ingredientJar, mixingBowl, pipingBag, INGREDIENTS };
})();
if (typeof module !== 'undefined') module.exports = Art;
