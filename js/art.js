// Hazel's Cookie Rush: all game art, drawn in code as SVG strings.
// Every function returns a complete <svg> string, so the same art can be
// shown in the style sheet or turned into game textures.
const Art = (() => {
  let uid = 0;
  const nid = (p) => `${p}${++uid}`;
  const OUT = '#6b3f2a';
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
  // Each cookie shape gives its outline as points, optionally pulled in by `inset`.
  const polarShape = (rf, n = 240) => ({
    pts(inset = 0, count = n) {
      const out = [];
      for (let i = 0; i < count; i++) {
        const t = (i / count) * TAU;
        const r = rf(t) - inset;
        out.push([Math.sin(t) * r, -Math.cos(t) * r]);
      }
      return out;
    },
  });

  const SHAPES = {
    // wavy-edged round: 14 soft scallops
    scallop: polarShape((t) => 44 * (0.9 + 0.1 * Math.pow(Math.abs(Math.cos(t * 7)), 0.55))),
    round: polarShape(() => 42),
    star: polarShape((t) => 47 * (0.6 + 0.4 * Math.pow((Math.cos(t * 5) + 1) / 2, 1.6))),
    flower: polarShape((t) => 45 * (0.76 + 0.24 * Math.pow(Math.abs(Math.cos(t * 3)), 0.7))),
    heart: {
      pts(inset = 0, count = 220) {
        const k = (46 - inset * 1.25) / 17;
        const out = [];
        for (let i = 0; i < count; i++) {
          const t = (i / count) * TAU;
          const x = 16 * Math.pow(Math.sin(t), 3);
          const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          out.push([x * k, y * k + 3 - inset * 0.15]);
        }
        return out;
      },
    },
    biscuit: {
      pts(inset = 0, count = 220) {
        // rounded rectangle with a tiny crimped edge
        const w = 46 - inset, h = 34 - inset, r = 12 - inset * 0.4;
        const out = [];
        const per = 2 * (w + h) * 2;
        for (let i = 0; i < count; i++) {
          const s = (i / count) * per;
          out.push(rrPoint(s, w, h, Math.max(r, 3)));
        }
        if (inset < 1) {
          // crimp: push points out a little in a fine wave
          return out.map((p, i) => {
            const a = Math.atan2(p[1], p[0]);
            const bump = 1.4 * Math.abs(Math.sin((i / count) * Math.PI * 34));
            return [p[0] + Math.cos(a) * bump, p[1] + Math.sin(a) * bump];
          });
        }
        return out;
      },
    },
  };
  function rrPoint(s, w, h, r) {
    // walk around a rounded rectangle centred at 0,0, half sizes w,h
    const sw = 2 * (w - r), sh = 2 * (h - r), arc = (Math.PI / 2) * r;
    const segs = [sw, arc, sh, arc, sw, arc, sh, arc];
    const total = segs.reduce((a, b) => a + b, 0);
    s = ((s % total) + total) % total;
    let i = 0;
    while (s > segs[i]) { s -= segs[i]; i++; }
    const c = [[w - r, -(h - r)], [w - r, h - r], [-(w - r), h - r], [-(w - r), -(h - r)]];
    switch (i) {
      case 0: return [-(w - r) + s, -h];
      case 1: { const a = -Math.PI / 2 + s / r; return [c[0][0] + Math.cos(a) * r, c[0][1] + Math.sin(a) * r]; }
      case 2: return [w, -(h - r) + s];
      case 3: { const a = s / r; return [c[1][0] + Math.cos(a) * r, c[1][1] + Math.sin(a) * r]; }
      case 4: return [w - r - s, h];
      case 5: { const a = Math.PI / 2 + s / r; return [c[2][0] + Math.cos(a) * r, c[2][1] + Math.sin(a) * r]; }
      case 6: return [-w, h - r - s];
      default: { const a = Math.PI + s / r; return [c[3][0] + Math.cos(a) * r, c[3][1] + Math.sin(a) * r]; }
    }
  }

  // teddy: a union of circles, outlined by drawing fat outline circles underneath
  const TEDDY = [
    [-17, -37, 9.5], [17, -37, 9.5], // ears
    [0, -20, 22], // head
    [-25, 6, 9], [25, 6, 9], // arms
    [-14, 34, 10.5], [14, 34, 10.5], // feet
    [0, 15, 21], // body
  ];

  // ---------------------------------------------------------------- palette
  const DOUGH = {
    vanilla: { hi: '#fde6b0', mid: '#f2bf72', lo: '#d6924a', speck: '#b9773a' },
    cocoa: { hi: '#b98563', mid: '#8f5c3c', lo: '#6c412a', speck: '#4f2d1c' },
    raw: { hi: '#fff3dc', mid: '#f6dfb5', lo: '#e8c690', speck: '#d7b27a' },
    burnt: { hi: '#8a6048', mid: '#5c3b2a', lo: '#3b241a', speck: '#26160f' },
  };
  const ICING = {
    pink: ['#ffd3e4', '#ff9cc4', '#e46f9d'],
    cherry: ['#ffb7bf', '#f2667c', '#c7455c'],
    white: ['#ffffff', '#fff6ee', '#e9d6c8'],
    lemon: ['#fff6c4', '#ffdf72', '#e3b543'],
    mint: ['#dcf8ea', '#98e0c0', '#62b896'],
    lavender: ['#ece2ff', '#c4aef3', '#957cd2'],
    sky: ['#dff1ff', '#9fd2f6', '#6aa8d8'],
    cocoa: ['#a5704f', '#7a4a30', '#5a3420'],
  };
  const SPRINKLES = ['#ff7eb0', '#ffd15c', '#7fd6b4', '#8fc4ff', '#c7a6ff', '#ffffff', '#ff9a6b'];

  // ---------------------------------------------------------------- pieces
  function doughGrad(id, d, user) {
    const u = user ? 'gradientUnits="userSpaceOnUse" cx="-12" cy="-16" r="66"' : 'cx="0.4" cy="0.36" r="0.7"';
    return `<radialGradient id="${id}" ${u}><stop offset="0" stop-color="${d.hi}"/><stop offset="0.55" stop-color="${d.mid}"/><stop offset="1" stop-color="${d.lo}"/></radialGradient>`;
  }
  function icingGrad(id, c) {
    return `<linearGradient id="${id}" x1="0" y1="0" x2="0.25" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="0.45" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`;
  }
  function speckles(pts, d, seed, n = 14) {
    const r = rng(seed);
    let s = '';
    let tries = 0;
    while (n > 0 && tries++ < 400) {
      const x = (r() - 0.5) * 90, y = (r() - 0.5) * 90;
      if (!inPoly(x, y, pts)) continue;
      const big = r() < 0.3;
      s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${big ? 1.6 : 1}" ry="${big ? 1.2 : 0.8}" fill="${d.speck}" opacity="0.45" transform="rotate(${Math.round(r() * 180)} ${f(x)} ${f(y)})"/>`;
      n--;
    }
    return s;
  }
  function sprinkleField(pts, seed, n, colors = SPRINKLES) {
    const r = rng(seed);
    let s = '';
    let tries = 0;
    while (n > 0 && tries++ < 1500) {
      const x = (r() - 0.5) * 92, y = (r() - 0.5) * 92;
      if (!inPoly(x, y, pts)) continue;
      const c = colors[Math.floor(r() * colors.length)];
      const a = Math.round(r() * 180);
      s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${a})"><rect x="-3.2" y="-1.15" width="6.4" height="2.3" rx="1.15" fill="${c}" stroke="rgba(107,63,42,.35)" stroke-width=".5"/><rect x="-2.3" y="-0.85" width="3" height=".7" rx=".35" fill="#fff" opacity=".6"/></g>`;
      n--;
    }
    return s;
  }
  function pearl(x, y, r = 2.6, c = '#fffaf4', edge = '#dccbbd') {
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${c}" stroke="${edge}" stroke-width=".7"/><circle cx="${f(x - r * 0.3)}" cy="${f(y - r * 0.35)}" r="${f(r * 0.38)}" fill="#fff"/>`;
  }
  // a line of piped icing: a soft shadow, the bead itself, and a shine on top
  function piped(d, color = '#fffaf4', w = 3.2, shade = '#e7d3c4') {
    return `<path d="${d}" fill="none" stroke="rgba(107,63,42,.22)" stroke-width="${w + 1.6}" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 1)"/>` +
      `<path d="${d}" fill="none" stroke="${shade}" stroke-width="${w + 0.8}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="${d}" fill="none" stroke="#fff" stroke-width="${f(w * 0.3)}" stroke-linecap="round" stroke-linejoin="round" opacity=".75" transform="translate(-.5 -.7)"/>`;
  }
  function dotsAlong(pts, every, r, color, edge) {
    let s = '';
    for (let i = 0; i < pts.length; i += every) s += pearl(pts[i][0], pts[i][1], r, color, edge);
    return s;
  }
  function icingLayer(pts, colorKey) {
    const c = ICING[colorKey];
    const g = nid('ig');
    const d = smoothClosed(pts.filter((_, i) => i % 3 === 0));
    // icing: a soft dark rim, glossy fill, and a curved shine
    return {
      defs: icingGrad(g, c),
      body: `<path d="${d}" fill="${c[2]}" transform="translate(0 1.4)"/>` +
        `<path d="${d}" fill="url(#${g})" stroke="${c[2]}" stroke-width="1.2"/>`,
    };
  }
  function shine(pts) {
    // a crescent highlight in the upper-left of the icing
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    pts.forEach(([x, y]) => { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); });
    const cx = lerp(minX, maxX, 0.3), cy = lerp(minY, maxY, 0.26);
    const w = (maxX - minX) * 0.2;
    const cid = nid('sc');
    return `<clipPath id="${cid}"><path d="${ptsToPath(pts)}"/></clipPath><g clip-path="url(#${cid})"><path d="M${f(cx - w)} ${f(cy + w * 0.5)} Q${f(cx - w * 0.6)} ${f(cy - w * 0.6)} ${f(cx + w * 0.7)} ${f(cy - w * 0.75)}" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".75"/>` +
      `<circle cx="${f(cx + w * 1.25)}" cy="${f(cy - w * 0.8)}" r="1.7" fill="#fff" opacity=".8"/></g>`;
  }

  // ---------------------------------------------------------------- cookie
  // cookie(shape, opts): opts.dough, opts.deco (a function returning {defs, body})
  function cookie(shape, opts = {}) {
    const size = opts.size || 120;
    const d = DOUGH[opts.dough || 'vanilla'];
    const g = nid('dg');
    let defs = '', body = '';
    if (shape === 'teddy') {
      defs += doughGrad(g, d, true);
      const shadow = TEDDY.map(([x, y, r]) => `<circle cx="${x}" cy="${y + 4}" r="${r + 1.5}"/>`).join('');
      const outline = TEDDY.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 1.5}"/>`).join('');
      const fill = TEDDY.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
      const rim = TEDDY.map(([x, y, r]) => `<circle cx="${x - 1}" cy="${y - 1.5}" r="${Math.max(r - 4, 2)}"/>`).join('');
      body += `<g fill="rgba(107,63,42,.18)">${shadow}</g><g fill="${OUT}">${outline}</g><g fill="url(#${g})">${fill}</g><ellipse cx="-6" cy="-28" rx="11" ry="7" fill="${d.hi}" opacity=".45"/><ellipse cx="-6" cy="8" rx="10" ry="8" fill="${d.hi}" opacity=".3"/>`;
      if (opts.dough !== 'raw') {
        // ear centres, muzzle and pressed-in face: plain teddies still have a face
        body += `<circle cx="-17" cy="-37" r="4.5" fill="${d.lo}" opacity=".45"/><circle cx="17" cy="-37" r="4.5" fill="${d.lo}" opacity=".45"/>`;
      }
      if (!opts.deco) {
        const fc = opts.dough === 'raw' ? d.lo : '#7a4526';
        body += `<ellipse cx="0" cy="-12" rx="9" ry="7" fill="${d.hi}" opacity=".55"/>` +
          `<circle cx="-8" cy="-22" r="2.4" fill="${fc}"/><circle cx="8" cy="-22" r="2.4" fill="${fc}"/>` +
          `<ellipse cx="0" cy="-14" rx="2.6" ry="2" fill="${fc}"/>` +
          `<path d="M-3.5 -10.5 Q0 -8 3.5 -10.5" fill="none" stroke="${fc}" stroke-width="1.4" stroke-linecap="round"/>`;
        if (opts.dough !== 'raw') body += speckles(TEDDY_POLY, d, 7, 8);
      }
    } else {
      const S = SHAPES[shape];
      const pts = S.pts(0);
      const path = ptsToPath(pts);
      defs += doughGrad(g, d, false);
      body += `<path d="${path}" fill="rgba(107,63,42,.18)" transform="translate(0 4)"/>` +
        `<path d="${path}" fill="url(#${g})" stroke="${OUT}" stroke-width="2.8" stroke-linejoin="round"/>`;
      // lighter top surface inside the baked rim
      const inner = S.pts(5);
      body += `<path d="${ptsToPath(inner)}" fill="${d.hi}" opacity=".28"/>`;
      if (!opts.deco) {
        body += speckles(S.pts(6), d, shape.length * 13, opts.dough === 'raw' ? 6 : 16);
        if (shape === 'biscuit') {
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j += 2) {
            body += `<circle cx="${i * 18}" cy="${j * 9}" r="2.1" fill="${d.lo}" opacity=".8"/><circle cx="${i * 18 + 0.6}" cy="${j * 9 + 0.7}" r="1.2" fill="${d.hi}" opacity=".6"/>`;
          }
        }
        if (opts.dough === 'burnt') {
          body += `<path d="M-16 -8 q6 -6 12 0 t12 0" fill="none" stroke="#1d110b" stroke-width="2" stroke-linecap="round" opacity=".6"/>`;
        }
      }
    }
    if (opts.deco) {
      const r = opts.deco(shape);
      defs += r.defs || '';
      body += r.body;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 120 120" width="${size}" height="${size}"><defs>${defs}</defs>${body}</svg>`;
  }
  // approximate teddy outline as polygon for sprinkles / speckles
  const TEDDY_POLY = (() => {
    const pts = [];
    for (let a = 0; a < 64; a++) {
      const t = (a / 64) * TAU;
      // ray-cast against circles for the far hit
      let best = 0;
      for (const [cx, cy, r] of TEDDY) {
        for (let dd = 0; dd < 60; dd += 0.5) {
          const x = Math.cos(t) * dd, y = Math.sin(t) * dd;
          if ((x - cx) ** 2 + (y - cy) ** 2 < (r - 3) ** 2) best = Math.max(best, dd);
        }
      }
      pts.push([Math.cos(t) * best, Math.sin(t) * best]);
    }
    return pts;
  })();

  // ---------------------------------------------------------------- designs
  const DESIGNS = {
    pinkScallop: {
      name: 'Pink Lace', shape: 'scallop',
      deco: (s) => {
        const p = SHAPES[s].pts(7);
        const ic = icingLayer(p, 'pink');
        const ring = SHAPES[s].pts(11, 252);
        return { defs: ic.defs, body: ic.body + shine(p) + dotsAlong(ring, 18, 2.6) + pearl(0, 0, 4.6) + dotsAlong(SHAPES.round.pts(32, 8), 1, 2.1, '#fffaf4', '#e7c9d4') };
      },
    },
    sprinkleRound: {
      name: 'Sprinkle Party', shape: 'scallop',
      deco: (s) => {
        const p = SHAPES[s].pts(8);
        const ic = icingLayer(p, 'white');
        return { defs: ic.defs, body: ic.body + sprinkleField(SHAPES[s].pts(12), 11, 26) + shine(p) };
      },
    },
    sweetheart: {
      name: 'Sweetheart', shape: 'heart',
      deco: (s) => {
        const p = SHAPES[s].pts(6);
        const ic = icingLayer(p, 'cherry');
        const edge = SHAPES[s].pts(10, 90);
        // a piped scalloped border
        let d = `M${f(edge[0][0])} ${f(edge[0][1])}`;
        for (let i = 0; i < edge.length; i++) {
          const a = edge[i], b = edge[(i + 1) % edge.length];
          const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          const nx = -(b[1] - a[1]), ny = b[0] - a[0];
          const L = Math.hypot(nx, ny) || 1;
          d += `Q${f(mx + (nx / L) * 2.2)} ${f(my + (ny / L) * 2.2)} ${f(b[0])} ${f(b[1])}`;
        }
        const small = 'M0 14 C-12 4 -12 -8 -5 -8 C-2 -8 0 -5 0 -3 C0 -5 2 -8 5 -8 C12 -8 12 4 0 14Z';
        return { defs: ic.defs, body: ic.body + shine(p) + piped(d, '#fffaf4', 2.6) + `<path d="${small}" fill="#ffd3dc" stroke="#fffaf4" stroke-width="2.4" stroke-linejoin="round"/>` + `<path d="M-6 -3 q2 -3 4 -1" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>` };
      },
    },
    sprinkleHeart: {
      name: 'Confetti Heart', shape: 'heart',
      deco: (s) => {
        const p = SHAPES[s].pts(6);
        const ic = icingLayer(p, 'pink');
        return { defs: ic.defs, body: ic.body + sprinkleField(SHAPES[s].pts(11), 5, 22, ['#ffffff', '#ffd15c', '#8fc4ff', '#c7a6ff', '#7fd6b4']) + shine(p) };
      },
    },
    honeyTeddy: {
      name: 'Bow Teddy', shape: 'teddy',
      deco: () => {
        const g = nid('ig'), c = ICING.white;
        let b = '';
        // muzzle and belly icing
        b += `<ellipse cx="0" cy="-12.5" rx="9.5" ry="7.5" fill="${c[2]}" transform="translate(0 1)"/><ellipse cx="0" cy="-12.5" rx="9.5" ry="7.5" fill="url(#${g})" stroke="${c[2]}" stroke-width="1"/>`;
        b += `<path d="M0 32 C-14 22 -14 8 -6 8 C-3 8 0 11 0 13 C0 11 3 8 6 8 C14 8 14 22 0 32Z" fill="#f2667c" stroke="#c7455c" stroke-width="1.2"/><path d="M-7 13 q2 -3 5 -1" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`;
        // chocolate face
        b += `<ellipse cx="-8" cy="-23" rx="2.6" ry="3.1" fill="#4a2a1a"/><ellipse cx="8" cy="-23" rx="2.6" ry="3.1" fill="#4a2a1a"/><circle cx="-8.8" cy="-24.2" r="1" fill="#fff"/><circle cx="7.2" cy="-24.2" r="1" fill="#fff"/>`;
        b += `<ellipse cx="0" cy="-15" rx="3" ry="2.2" fill="#4a2a1a"/><path d="M-3.5 -11 Q0 -8 3.5 -11" fill="none" stroke="#4a2a1a" stroke-width="1.4" stroke-linecap="round"/>`;
        b += `<ellipse cx="-14" cy="-15" rx="3.2" ry="2" fill="#ff9cc4" opacity=".75"/><ellipse cx="14" cy="-15" rx="3.2" ry="2" fill="#ff9cc4" opacity=".75"/>`;
        // a pink bow on one ear
        b += `<g transform="translate(15 -40) rotate(18)"><path d="M0 0 C-4 -7 -12 -6 -11 1 C-10 7 -4 5 0 0 C4 5 10 7 11 1 C12 -6 4 -7 0 0Z" fill="#ff9cc4" stroke="#e46f9d" stroke-width="1.2"/><circle r="2.6" fill="#ffd3e4" stroke="#e46f9d" stroke-width="1"/></g>`;
        return { defs: icingGrad(g, c), body: b };
      },
    },
    cocoaTeddy: {
      name: 'Cocoa Teddy', shape: 'teddy', dough: 'cocoa',
      deco: () => {
        let b = '';
        b += `<ellipse cx="0" cy="-12.5" rx="9" ry="7" fill="#f6dfc4" stroke="#d9b896" stroke-width="1"/>`;
        b += `<circle cx="-8" cy="-23" r="2.6" fill="#fffaf4"/><circle cx="8" cy="-23" r="2.6" fill="#fffaf4"/><circle cx="-8" cy="-23" r="1.4" fill="#2e1a10"/><circle cx="8" cy="-23" r="1.4" fill="#2e1a10"/>`;
        b += `<ellipse cx="0" cy="-15" rx="3" ry="2.2" fill="#2e1a10"/><path d="M-3.5 -11 Q0 -8 3.5 -11" fill="none" stroke="#2e1a10" stroke-width="1.3" stroke-linecap="round"/>`;
        // piped belly swirl and button pearls
        b += piped('M-10 18 C-10 8 10 8 10 18 C10 26 -6 28 -6 19 C-6 13 4 13 4 18', '#fffaf4', 2.6);
        b += pearl(-25, 6, 2.6, '#ffd3e4', '#e46f9d') + pearl(25, 6, 2.6, '#ffd3e4', '#e46f9d');
        b += pearl(-17, -37, 2.4, '#ffd3e4', '#e46f9d') + pearl(17, -37, 2.4, '#ffd3e4', '#e46f9d');
        return { body: b };
      },
    },
    twinkleStar: {
      name: 'Twinkle Star', shape: 'star',
      deco: (s) => {
        const p = SHAPES[s].pts(6);
        const ic = icingLayer(p, 'lemon');
        const edge = SHAPES[s].pts(10, 200);
        return { defs: ic.defs, body: ic.body + shine(p) + piped(ptsToPath(edge), '#fffaf4', 2.4) + pearl(0, 0, 4, '#f7f3ff', '#b9b2cf') + dotsAlong(SHAPES.star.pts(26, 5), 1, 2.4, '#f7f3ff', '#b9b2cf') };
      },
    },
    mintFlower: {
      name: 'Mint Daisy', shape: 'flower',
      deco: (s) => {
        const p = SHAPES[s].pts(6);
        const ic = icingLayer(p, 'mint');
        let lines = '';
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          const x = Math.sin(a), y = -Math.cos(a);
          lines += piped(`M${f(x * 14)} ${f(y * 14)} L${f(x * 27)} ${f(y * 27)}`, '#fffaf4', 2.2);
        }
        const centre = `<circle r="10" fill="#e3b543" transform="translate(0 1)"/><circle r="10" fill="#ffdf72" stroke="#e3b543" stroke-width="1.2"/>` +
          dotsAlong(SHAPES.round.pts(36, 6).map(([x, y]) => [x, y]), 1, 1.5, '#fff6c4', '#e3b543') + `<path d="M-5 -4 q2 -3 5 -3" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`;
        return { defs: ic.defs, body: ic.body + shine(p) + lines + centre };
      },
    },
    lavenderSwirl: {
      name: 'Lavender Swirl', shape: 'round',
      deco: (s) => {
        const p = SHAPES[s].pts(6);
        const ic = icingLayer(p, 'lavender');
        let d = '';
        for (let i = 0; i <= 120; i++) {
          const t = (i / 120) * 3.2 * TAU;
          const r = 2 + (i / 120) * 27;
          d += (i ? 'L' : 'M') + `${f(Math.cos(t) * r)} ${f(Math.sin(t) * r)}`;
        }
        return { defs: ic.defs, body: ic.body + shine(p) + piped(d, '#fffaf4', 2.6) };
      },
    },
    chocoBiscuit: {
      name: 'Choc-Dip Biscuit', shape: 'biscuit',
      deco: (s) => {
        const pts = SHAPES[s].pts(0);
        const clip = nid('cl');
        let b = `<clipPath id="${clip}"><path d="M8 -60 C14 -20 2 20 14 60 L70 60 L70 -60Z"/></clipPath>`;
        // dock holes on the plain half
        for (const [x, y] of [[-26, -12], [-26, 12], [-8, -12], [-8, 12]]) {
          b += `<circle cx="${x}" cy="${y}" r="2.1" fill="${DOUGH.vanilla.lo}" opacity=".8"/>`;
        }
        b += `<g clip-path="url(#${clip})"><path d="${ptsToPath(pts)}" fill="#7a4a30" stroke="${OUT}" stroke-width="2.8"/>` +
          `<path d="${ptsToPath(SHAPES[s].pts(4))}" fill="#8f5a3b"/>` +
          `<path d="M14 -30 Q24 -34 36 -28" fill="none" stroke="#c99a7c" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>` +
          sprinkleField(SHAPES[s].pts(6), 3, 12, ['#ff7eb0', '#ffffff', '#ffd15c', '#8fc4ff']) + `</g>`;
        b += `<path d="M8 -34 C14 -20 2 20 12 34" fill="none" stroke="#5a3420" stroke-width="2" opacity=".5"/>`;
        return { body: b };
      },
    },
  };
  function design(key, size) {
    const D = DESIGNS[key];
    return cookie(D.shape, { size, dough: D.dough, deco: D.deco });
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
  // a cookie's inner body without its svg wrapper (for things held or on shelves)
  function innerCookie(shape, dough, deco) {
    const s = cookie(shape, { dough, deco });
    return s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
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


  // ---------------------------------------------------------------- kitchen props
  function oven(state = 'baking', size = 260) {
    const glow = nid('og'), body = nid('ob');
    const inside = state === 'empty' ? '' :
      `<g transform="translate(130 150)">` +
      [-44, 0, 44].map((dx, i) => `<g transform="translate(${dx} 6) scale(.3)">${innerCookie(['heart', 'scallop', 'star'][i], state === 'burnt' ? 'burnt' : 'vanilla')}</g>`).join('') + `</g>`;
    const glowCol = state === 'burnt' ? ['#ffb36b', '#e0663f'] : ['#fff1b8', '#ffb35c'];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 250" width="${size}" height="${f(size * 250 / 260)}"><defs>
      <linearGradient id="${body}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4ea"/><stop offset="1" stop-color="#f6dccb"/></linearGradient>
      <radialGradient id="${glow}" cx=".5" cy=".55" r=".7"><stop offset="0" stop-color="${glowCol[0]}"/><stop offset="1" stop-color="${glowCol[1]}"/></radialGradient></defs>
      <ellipse cx="130" cy="240" rx="112" ry="8" fill="rgba(107,63,42,.16)"/>
      <rect x="34" y="226" width="22" height="14" rx="5" fill="#d96f7c" stroke="${OUT}" stroke-width="2.6"/><rect x="204" y="226" width="22" height="14" rx="5" fill="#d96f7c" stroke="${OUT}" stroke-width="2.6"/>
      <rect x="20" y="20" width="220" height="212" rx="34" fill="url(#${body})" stroke="${OUT}" stroke-width="3"/>
      <path d="M22 66 H238" stroke="${OUT}" stroke-width="2.6"/>
      <path d="M22 66 V54 C22 34 38 22 54 22 H206 C222 22 238 34 238 54 V66 Z" fill="#f6a9b9" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M44 32 H120" stroke="#ffd3dc" stroke-width="4" stroke-linecap="round"/>
      ${dial(60, 44)}${dial(200, 44)}
      <g transform="translate(130 44)"><rect x="-34" y="-11" width="68" height="22" rx="11" fill="#fffaf3" stroke="${OUT}" stroke-width="2.4"/>
        <rect x="-29" y="-6" width="${state === 'empty' ? 0 : state === 'burnt' ? 58 : 38}" height="12" rx="6" fill="${state === 'burnt' ? '#e0663f' : '#ffc14d'}"/>
        <rect x="-29" y="-6" width="58" height="12" rx="6" fill="none" stroke="#e6cfc0" stroke-width="1.5"/>
        <path d="M13 -6 V6" stroke="#7fd6b4" stroke-width="3" stroke-linecap="round"/><path d="M21 -6 V6" stroke="#f2667c" stroke-width="3" stroke-linecap="round"/></g>
      <rect x="40" y="88" width="180" height="124" rx="22" fill="#e6cfc0" stroke="${OUT}" stroke-width="2.6"/>
      <rect x="52" y="100" width="156" height="98" rx="16" fill="url(#${glow})" stroke="${OUT}" stroke-width="2.6"/>
      <path d="M60 172 H200" stroke="#c98340" stroke-width="3" opacity=".6"/>
      ${inside}
      <path d="M62 112 Q80 104 98 106" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
      <path d="M190 118 L176 150" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".35"/>
      <rect x="72" y="76" width="116" height="10" rx="5" fill="#f6a9b9" stroke="${OUT}" stroke-width="2.4"/>
      ${state === 'burnt' ? [116, 130, 144].map((x, i) => `<path d="M${x} 140 c-6 -5 6 -9 0 -14 c-6 -5 6 -9 0 -14" fill="none" stroke="#fff3ea" stroke-width="3.4" stroke-linecap="round" opacity="${i === 1 ? .9 : .7}"/>`).join('') : ''}
    </svg>`;
    function dial(x, y) {
      return `<circle cx="${x}" cy="${y}" r="12" fill="#fffaf3" stroke="${OUT}" stroke-width="2.4"/><path d="M${x} ${y} L${x + 5} ${y - 7}" stroke="${OUT}" stroke-width="2.6" stroke-linecap="round"/><circle cx="${x - 4}" cy="${y - 4}" r="2" fill="#fff"/>`;
    }
  }

  function tin(shape, filled = 'raw', size = 150) {
    // a shaped baking tin: a metal outline a little bigger than the cookie, with a rim
    const pts = shape === 'teddy' ? null : SHAPES[shape].pts(-9);
    const pts2 = shape === 'teddy' ? null : SHAPES[shape].pts(-3);
    const m1 = nid('m'), m2 = nid('m');
    let s = `<defs><linearGradient id="${m1}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3f6fa"/><stop offset=".5" stop-color="#c6d0dc"/><stop offset="1" stop-color="#9eabbb"/></linearGradient>
      <linearGradient id="${m2}" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#e9eef4"/><stop offset="1" stop-color="#aab6c4"/></linearGradient></defs>`;
    if (shape === 'teddy') {
      const big = TEDDY.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 9}"/>`).join('');
      const out = TEDDY.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 11.5}"/>`).join('');
      const mid = TEDDY.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 3}"/>`).join('');
      s += `<g fill="rgba(107,63,42,.18)" transform="translate(0 5)">${out}</g><g fill="${OUT}">${out}</g><g fill="url(#${m1})">${big}</g><g fill="${OUT}">${TEDDY.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 4.5}"/>`).join('')}</g><g fill="url(#${m2})">${mid}</g>`;
    } else {
      s += `<path d="${ptsToPath(pts)}" fill="rgba(107,63,42,.18)" transform="translate(0 5)"/><path d="${ptsToPath(pts)}" fill="url(#${m1})" stroke="${OUT}" stroke-width="2.8"/>` +
        `<path d="${ptsToPath(pts2)}" fill="url(#${m2})" stroke="${OUT}" stroke-width="2"/>`;
    }
    s += `<path d="M-30 -40 Q-14 -50 4 -48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
    if (filled) s += `<g transform="scale(.92)">${innerCookie(shape, filled)}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-66 -66 132 132" width="${size}" height="${size}">${s}</svg>`;
  }

  function shelf(width = 520, cookies = []) {
    const wood = nid('w');
    let s = `<defs><linearGradient id="${wood}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7cfa0"/><stop offset="1" stop-color="#df9f6a"/></linearGradient></defs>`;
    const y = 110;
    // brackets
    for (const x of [40, width - 40]) s += `<path d="M${x - 8} ${y + 16} L${x + 8} ${y + 16} L${x + 8} ${y + 30} Q${x} ${y + 46} ${x - 8} ${y + 30}Z" fill="#df9f6a" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>`;
    // cookies sitting on the shelf
    cookies.forEach((key, i) => {
      const D = DESIGNS[key] || { shape: key };
      const x = 60 + i * ((width - 120) / Math.max(1, cookies.length - 1));
      s += `<g transform="translate(${f(x)} ${y - 29}) scale(.66)">${innerCookie(D.shape, D.dough, D.deco)}</g>`;
    });
    s += `<rect x="8" y="${y}" width="${width - 16}" height="16" rx="6" fill="url(#${wood})" stroke="${OUT}" stroke-width="2.6"/>`;
    s += `<path d="M18 ${y + 4} H${width - 18}" stroke="#ffe6c8" stroke-width="2.6" stroke-linecap="round"/>`;
    // scalloped fabric trim under the shelf
    let d = `M14 ${y + 16}`;
    const n = Math.round((width - 28) / 26);
    const w = (width - 28) / n;
    for (let i = 0; i < n; i++) d += `a${f(w / 2)} ${f(w / 2.2)} 0 0 0 ${f(w)} 0`;
    s += `<path d="${d}Z" fill="#f6a9b9" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>`;
    for (let i = 0; i < n; i++) s += `<circle cx="${f(14 + w * i + w / 2)}" cy="${y + 24}" r="2" fill="#fffaf3"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 160" width="${width}" height="160">${s}</svg>`;
  }

  function specOf(spec) {
    if (typeof spec === 'string') return DESIGNS[spec] || { shape: spec };
    if (spec.design) return DESIGNS[spec.design];
    return { shape: spec.shape };
  }
  function orderBox(key, have = 1, need = 3, size = 190) {
    const D = specOf(key);
    const bx = nid('bx'), st = nid('st');
    let pips = '';
    for (let i = 0; i < need; i++) {
      const x = 95 + (i - (need - 1) / 2) * 20;
      pips += i < have
        ? `<circle cx="${x}" cy="164" r="6.5" fill="#7fd6b4" stroke="${OUT}" stroke-width="2"/><path d="M${x - 3.2} 164 l2.2 2.4 l4.2 -4.6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<circle cx="${x}" cy="164" r="6.5" fill="#fffaf3" stroke="${OUT}" stroke-width="2"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 196" width="${size}" height="${f(size * 196 / 190)}"><defs>
      <pattern id="${st}" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#fff4f6"/><rect width="9" height="18" fill="#ffd8e2"/></pattern>
      <linearGradient id="${bx}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffe9ef"/></linearGradient></defs>
      <ellipse cx="95" cy="188" rx="80" ry="6" fill="rgba(107,63,42,.16)"/>
      <path d="M22 54 L8 24 L60 30 Z" fill="#ffd8e2" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M168 54 L182 24 L130 30 Z" fill="#ffd8e2" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M20 54 H170 V164 Q170 172 162 172 H28 Q20 172 20 164 Z" fill="url(#${st})" stroke="${OUT}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M20 54 L36 36 H154 L170 54 Z" fill="#ffc3d2" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="38" y="64" width="114" height="88" rx="16" fill="url(#${bx})" stroke="${OUT}" stroke-width="2.4"/>
      <rect x="44" y="70" width="102" height="76" rx="12" fill="#fff7ef" stroke="#f1d6c6" stroke-width="1.6" stroke-dasharray="4 4"/>
      <g transform="translate(95 107) scale(.58)">${innerCookie(D.shape, D.dough, D.deco)}</g>
      <path d="M95 36 V54" stroke="#f2667c" stroke-width="7"/><path d="M95 36 V54" stroke="#ff9cb0" stroke-width="2.4"/>
      <path d="M95 34 C84 20 70 26 76 36 C80 42 90 38 95 34 C100 38 110 42 114 36 C120 26 106 20 95 34Z" fill="#f2667c" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>
      <circle cx="95" cy="34" r="4.5" fill="#ff9cb0" stroke="${OUT}" stroke-width="2"/>
      ${pips}
    </svg>`;
  }

  function wasteBin(size = 130) {
    const g = nid('wb');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 150" width="${size}" height="${f(size * 150 / 130)}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8e3d0"/><stop offset=".5" stop-color="#9dd6be"/><stop offset="1" stop-color="#7cc2a6"/></linearGradient></defs>
      <ellipse cx="65" cy="142" rx="46" ry="6" fill="rgba(107,63,42,.16)"/>
      <path d="M22 44 L30 134 Q31 140 38 140 H92 Q99 140 100 134 L108 44 Z" fill="url(#${g})" stroke="${OUT}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M44 58 L48 126 M65 58 V126 M86 58 L82 126" stroke="#6cae94" stroke-width="3" stroke-linecap="round" opacity=".6"/>
      <rect x="14" y="30" width="102" height="18" rx="9" fill="#c4ecdb" stroke="${OUT}" stroke-width="2.6"/>
      <path d="M52 30 Q52 18 65 18 Q78 18 78 30" fill="none" stroke="${OUT}" stroke-width="2.6"/>
      <path d="M24 36 H70" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      <g transform="translate(65 92)"><circle r="18" fill="#fffaf3" stroke="${OUT}" stroke-width="2.2"/>
        <g transform="scale(.17)">${innerCookie('round', 'burnt')}</g>
        <path d="M-12 -12 L12 12" stroke="#f2667c" stroke-width="4" stroke-linecap="round"/></g>
    </svg>`;
  }

  // the ingredient jar: four glass tubes that drain as dough is mixed
  const INGREDIENTS = [
    { key: 'flour', name: 'Flour', color: '#fffaf3', lo: '#eadfd2', icon: 'sack' },
    { key: 'sugar', name: 'Sugar', color: '#ffd3e4', lo: '#f3a3c2', icon: 'cube' },
    { key: 'butter', name: 'Butter', color: '#ffe48a', lo: '#efc44f', icon: 'butter' },
    { key: 'milk', name: 'Milk', color: '#e3f1ff', lo: '#b7d3ee', icon: 'milk' },
  ];
  function ingredientJar(levels = [0.85, 0.5, 0.25, 0.7], size = 220) {
    const g = nid('jr');
    let tubes = '';
    INGREDIENTS.forEach((ing, i) => {
      const x = 38 + i * 38, top = 46, h = 104;
      const lv = levels[i];
      const low = lv < 0.3;
      tubes += `<rect x="${x}" y="${top}" width="26" height="${h}" rx="13" fill="#fdf8f4" stroke="${OUT}" stroke-width="2.4"/>`;
      const fh = (h - 8) * lv;
      tubes += `<rect x="${x + 4}" y="${f(top + 4 + (h - 8 - fh))}" width="18" height="${f(fh)}" rx="9" fill="${ing.color}" stroke="${ing.lo}" stroke-width="1.6"/>`;
      tubes += `<rect x="${x + 6}" y="${top + 8}" width="4" height="${h - 30}" rx="2" fill="#fff" opacity=".85"/>`;
      if (low) tubes += `<circle cx="${x + 13}" cy="${top - 10}" r="8" fill="#f2667c" stroke="${OUT}" stroke-width="2"/><text x="${x + 13}" y="${top - 6}" font-family="Fredoka, sans-serif" font-weight="600" font-size="12" text-anchor="middle" fill="#fff">!</text>`;
      tubes += `<g transform="translate(${x + 13} ${top + h + 22})">${ingIcon(ing.icon)}</g>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200" width="${size}" height="${f(size * 200 / 220)}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffe5d0"/><stop offset="1" stop-color="#ffd0b0"/></linearGradient></defs>
      <ellipse cx="110" cy="192" rx="96" ry="6" fill="rgba(107,63,42,.16)"/>
      <rect x="20" y="30" width="180" height="158" rx="28" fill="url(#${g})" stroke="${OUT}" stroke-width="2.8"/>
      <rect x="30" y="40" width="160" height="120" rx="20" fill="#fff4ea" stroke="#efcdb4" stroke-width="2"/>
      ${tubes}</svg>`;
  }
  function ingIcon(kind) {
    const st = `stroke="${OUT}" stroke-width="1.8" stroke-linejoin="round"`;
    switch (kind) {
      case 'sack': return `<path d="M-8 -6 Q-10 8 -6 9 H6 Q10 8 8 -6 Q4 -9 0 -8 Q-4 -9 -8 -6Z" fill="#fffaf3" ${st}/><path d="M-6 -6 L-3 -10 M6 -6 L3 -10" stroke="${OUT}" stroke-width="1.6" stroke-linecap="round"/><circle cx="0" cy="2" r="2.4" fill="#f6c97f"/>`;
      case 'cube': return `<path d="M-7 -3 L0 -7 L7 -3 V5 L0 9 L-7 5Z" fill="#ffd3e4" ${st}/><path d="M-7 -3 L0 1 L7 -3 M0 1 V9" fill="none" stroke="${OUT}" stroke-width="1.4"/>`;
      case 'butter': return `<path d="M-9 -1 L-3 -6 H9 V3 L3 8 H-9Z" fill="#ffe48a" ${st}/><path d="M-9 -1 H3 V8 M3 -1 L9 -6" fill="none" stroke="${OUT}" stroke-width="1.4"/>`;
      default: return `<path d="M-6 -4 L-3 -9 H3 L6 -4 V8 Q6 9 5 9 H-5 Q-6 9 -6 8Z" fill="#e3f1ff" ${st}/><path d="M-6 -1 H6" stroke="#9fd2f6" stroke-width="2"/>`;
    }
  }

  function mixingBowl(level = 0.7, size = 180) {
    const g = nid('mb'), dg = nid('md');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140" width="${size}" height="${f(size * 140 / 180)}"><defs>
      <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9e9ff"/><stop offset="1" stop-color="#8fc4ec"/></linearGradient>
      <radialGradient id="${dg}" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#fff6e2"/><stop offset="1" stop-color="#efd3a2"/></radialGradient></defs>
      <ellipse cx="90" cy="132" rx="60" ry="6" fill="rgba(107,63,42,.16)"/>
      <path d="M128 18 L104 64" stroke="${OUT}" stroke-width="10" stroke-linecap="round"/><path d="M128 18 L104 64" stroke="#e8b47e" stroke-width="5.4" stroke-linecap="round"/>
      ${level > 0 ? `<path d="M22 56 Q90 ${f(36 - level * 10)} 158 56 Q156 62 150 64 Q90 52 30 64 Q24 62 22 56Z" fill="url(#${dg})" stroke="${OUT}" stroke-width="2.4"/>
      <path d="M58 52 q8 -8 18 -2 q8 -8 18 -1 q8 -6 16 1" fill="none" stroke="#e6c48e" stroke-width="2" stroke-linecap="round"/>` : `<ellipse cx="90" cy="58" rx="66" ry="7" fill="#7fb3db"/>`}
      <path d="M16 56 H164 Q160 120 106 126 H74 Q20 120 16 56Z" fill="url(#${g})" stroke="${OUT}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M14 56 H166" stroke="${OUT}" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M30 72 Q36 100 60 112" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
      <path d="M60 88 H120" stroke="#ffd3dc" stroke-width="6" stroke-linecap="round" opacity=".9"/>
      <circle cx="74" cy="88" r="3" fill="#fff"/><circle cx="90" cy="88" r="3" fill="#fff"/><circle cx="106" cy="88" r="3" fill="#fff"/>
    </svg>`;
  }

  function pipingBag(colorKey, size = 90) {
    const c = ICING[colorKey], g = nid('pb');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 120" width="${size}" height="${f(size * 120 / 90)}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c[0]}"/><stop offset=".5" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient></defs>
      <path d="M20 22 Q45 10 70 22 L50 96 Q45 102 40 96 Z" fill="url(#${g})" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M20 22 Q45 34 70 22 Q66 12 45 12 Q24 12 20 22Z" fill="#fffaf3" stroke="${OUT}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M30 32 L42 82" stroke="#fff" stroke-width="3.4" stroke-linecap="round" opacity=".65"/>
      <path d="M40 94 L45 110 L50 94Z" fill="#c6d0dc" stroke="${OUT}" stroke-width="2.2" stroke-linejoin="round"/>
    </svg>`;
  }

  function plate(size = 180) {
    const g = nid('pl');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 120" width="${size}" height="${f(size * 120 / 180)}"><defs><radialGradient id="${g}" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#f4e6f8"/></radialGradient></defs>
      <ellipse cx="90" cy="108" rx="58" ry="7" fill="rgba(107,63,42,.16)"/>
      <path d="M70 84 L62 104 H118 L110 84Z" fill="#c4aef3" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
      <ellipse cx="90" cy="70" rx="84" ry="26" fill="#c4aef3" stroke="${OUT}" stroke-width="2.8"/>
      <ellipse cx="90" cy="64" rx="76" ry="20" fill="url(#${g})" stroke="${OUT}" stroke-width="2.2"/>
      <ellipse cx="90" cy="64" rx="62" ry="14" fill="none" stroke="#e7d9ef" stroke-width="2" stroke-dasharray="3 5"/>
      <path d="M30 58 Q46 50 66 48" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/>
    </svg>`;
  }
  // stand-in for the baker until her final design is chosen: a chef-hat badge
  function bakerBadge(size = 120) {
    const g = nid('bb');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}"><defs><radialGradient id="${g}" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#ffd3dc"/><stop offset="1" stop-color="#f6a9b9"/></radialGradient></defs>
      <circle cx="60" cy="64" r="50" fill="rgba(107,63,42,.16)"/>
      <circle cx="60" cy="60" r="50" fill="url(#${g})" stroke="${OUT}" stroke-width="3"/>
      <circle cx="60" cy="60" r="41" fill="none" stroke="#fffaf3" stroke-width="2.4" stroke-dasharray="4 6" stroke-linecap="round"/>
      <path d="M36 66 C24 62 26 40 42 42 C44 26 66 22 70 36 C84 28 98 46 84 64 Z" fill="#fffdf9" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M36 64 C50 60 70 60 85 64 L84 78 C70 74 50 74 37 78 Z" fill="#fff" stroke="${OUT}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M39 70 C52 67 70 67 82 70" fill="none" stroke="#f2667c" stroke-width="3" stroke-linecap="round"/>
      <path d="M50 44 q2 -8 9 -9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      <g transform="translate(60 94) scale(.2)">${innerCookie('heart', 'vanilla')}</g>
    </svg>`;
  }

  return { plate, bakerBadge, specOf, cookie, design, DESIGNS, SHAPES, ICING, hazel, oven, tin, shelf, orderBox, wasteBin, ingredientJar, mixingBowl, pipingBag, INGREDIENTS };
})();
if (typeof module !== 'undefined') module.exports = Art;
